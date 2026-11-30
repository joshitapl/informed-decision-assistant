"""Conservative financial calculations for the supported synthetic clause grammar."""

import re
import unicodedata
from datetime import date
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation, localcontext

from fastapi import HTTPException
from pydantic import BaseModel, Field

NUMBER = r"(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3}|\d+)(?:\.\d+)?"


def normalize(text):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text).casefold()).strip()


def number(value, kind="amount"):
    text = normalize(str(value))
    if kind == "amount":
        pattern = rf"(?:₹|inr|rs\.?)?\s*({NUMBER})(?:\s*(?:rupees|ரூபாய்))?"
    elif kind == "rate":
        pattern = rf"({NUMBER})\s*%?"
    else:
        pattern = r"(\d+)(?:\s*(?:months|மாதங்கள்|மாத தவணைகள்))?"
    match = re.fullmatch(pattern, text)
    if not match:
        raise ValueError(
            "Use one complete nonnegative value with valid units and grouping."
        )
    try:
        value = Decimal(match[1].replace(",", ""))
    except InvalidOperation as exc:
        raise ValueError("Invalid decimal value") from exc
    limit = (
        Decimal(200)
        if kind == "rate"
        else Decimal(600)
        if kind == "duration"
        else Decimal("1e12")
    )
    if (
        not value.is_finite()
        or value > limit
        or (kind == "amount" and value.as_tuple().exponent < -2)
    ):
        raise ValueError("Value is outside the supported range or precision.")
    return value


def money(value):
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def iso_date(value):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError("Dates must be unambiguous ISO YYYY-MM-DD.")
    return date.fromisoformat(value)


class SourceValue(BaseModel):
    model_config = {"extra": "forbid"}
    value: str = Field(max_length=10000)
    source_text: str = Field(max_length=200000)
    verified: bool = Field(default=False, strict=True)
    page: int | None = Field(default=None, ge=1, le=50)


def field_value(field, value):
    if field in ("principal", "emi"):
        return number(value)
    if field == "tenure":
        result = number(value, "duration")
        if result < 1:
            raise ValueError("Duration must be positive.")
        return result
    if field == "interest_rate":
        # Full extracted rate clause may include method text, but not another rate.
        if re.search(r"[-+]\s*\d|\d[.,]\d+[.,]\d", value.replace(",", "")):
            raise ValueError("Malformed or signed rate.")
        matches = re.findall(rf"(?<![\d.,+-])({NUMBER})\s*%", value)
        if len(matches) == 1:
            return number(matches[0], "rate")
        return number(value, "rate")
    if field == "date":
        return iso_date(value)
    return normalize(value).rstrip(".")


def verify(field, value, source):
    from extraction import extract

    if field == "date":
        try:
            target = iso_date(value)
            dates = re.findall(r"(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)", source)
            return len(dates) == 1 and iso_date(dates[0]) == target
        except ValueError:
            return False
    if (
        not field
        and normalize(value) == "no collateral"
        and normalize(source) == "collateral: no collateral required."
    ):
        return True
    clauses = extract(source)
    candidates = [c for c in clauses if c["found"] and (not field or c["id"] == field)]
    for clause in candidates:
        try:
            expected = field_value(clause["id"], clause["value"])
            actual = field_value(clause["id"], value)
            if expected == actual:
                # Rate wording must not contradict the original method/period.
                if clause["id"] == "interest_rate" and re.search(
                    r"[a-zஅ-ஹ]", value, re.I
                ):
                    return normalize(value).rstrip(".") == normalize(
                        clause["value"]
                    ).rstrip(".")
                return True
        except ValueError:
            pass
    # Legacy unlabeled verification: exact entire numeric tokens, never substrings.
    # Only used when the source has no recognized financial fields and no field id.
    if field or any(
        c["found"] or c["verification_status"] == "conflicting" for c in clauses
    ):
        return False
    if (
        normalize(value) == "no collateral"
        and normalize(source) == "collateral: no collateral required."
    ):
        return True
    try:
        actual = number(value.replace("%", ""))
        tokens = re.findall(r"(?<![\w.,])[-+]?\d[\d,]*(?:\.\d+)?(?![\w.]\d)", source)
        return len(tokens) == 1 and number(tokens[0]) == actual
    except ValueError:
        return False


def checked(field, item):
    if not item or not item.verified or not verify(field, item.value, item.source_text):
        raise ValueError(f"A confirmed, unambiguous source is required for {field}.")
    return field_value(field, item.value)


def unavailable(reason):
    return {
        "status": "insufficient_information",
        "error": str(reason),
        "assumptions": [],
        "educational_only": True,
    }


def emi_result(principal, rate, months, sources):
    # Invalid numerical inputs remain HTTP 400; missing evidence is an abstention.
    try:
        p = number(principal)
        # Validate full extracted rate through a single percentage plus source check.
        annual = field_value("interest_rate", rate)
        if p <= 0 or months < 1:
            raise ValueError("Principal and tenure must be positive.")
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    try:
        if (
            checked("principal", sources.get("principal")) != p
            or checked("interest_rate", sources.get("interest_rate")) != annual
            or checked("tenure", sources.get("tenure")) != months
        ):
            raise ValueError("Calculation inputs disagree with their verified sources.")
        wording = normalize(sources["interest_rate"].source_text)
        if not re.search(r"annual|per annum|ஆண்டு|ஆண்டுக்கு", wording):
            raise ValueError("An annual interest period must be explicit.")
        if re.search(r"\bnot\b|\bneither\b|இல்லை|அல்ல", wording):
            raise ValueError("Negated interest terms require clarification.")
        if re.search(r"per month|monthly|மாதத்திற்கு", wording):
            raise ValueError(
                "Conflicting annual/monthly rate periods require clarification."
            )
        if annual and (
            not re.search(r"reducing balance|குறையும் இருப்பு", wording)
            or re.search(r"flat|variable|floating|தட்டை", wording)
        ):
            raise ValueError(
                "A supported fixed reducing-balance interest method is required."
            )
        if annual and not re.search(
            r"fixed|நிலையான|குறையும் இருப்புத் தொகை கணக்கீடு", wording
        ):
            raise ValueError(
                "Fixed-rate terms are required; changing rates are unsupported."
            )
        with localcontext() as ctx:
            ctx.prec = 50
            r = annual / Decimal(1200)
            emi = p / months if not r else p * r / (1 - (1 + r) ** (-months))
            total = emi * months
        printed = checked("emi", sources["emi"]) if "emi" in sources else None
        fee = net = None
        if "processing_fee" in sources:
            checked("processing_fee", sources["processing_fee"])
            text = normalize(sources["processing_fee"].source_text)
            amounts = re.findall(rf"₹\s*({NUMBER})", text)
            if (
                len(amounts) == 1
                and re.search(r"one.time|ஒருமுறை", text)
                and not re.search(r"%|tax|gst|plus|வரி", text)
            ):
                fee = number(amounts[0])
                if fee > p:
                    raise ValueError("Processing fee exceeds principal.")
                if re.search(r"deducted at disbursal|வழங்கும்போது கழிக்கப்படும்", text):
                    if "other_charges" in sources:
                        other = checked("other_charges", sources["other_charges"])
                        if other in (
                            "no other charges are listed in this sample",
                            "இந்த மாதிரியில் வேறு கட்டணங்கள் குறிப்பிடப்படவில்லை",
                        ):
                            net = p - fee
        return {
            "status": "calculated",
            "emi": money(emi),
            "calculated_emi": money(emi),
            "printed_emi": money(printed) if printed is not None else None,
            "emi_difference": money(emi - printed) if printed is not None else None,
            "emi_discrepancy": money(emi) != money(printed)
            if printed is not None
            else None,
            "printed_total_repayment": money(printed * months)
            if printed is not None
            else None,
            "total_payable": money(total),
            "total_interest": money(total - p),
            "processing_fee": money(fee) if fee is not None else None,
            "net_disbursal": money(net) if net is not None else None,
            "formula": "EMI = P*r/(1-(1+r)^(-n)); r = annual percent/1200. At zero interest: P/n.",
            "rounding": "Decimal precision 50; INR 0.01 ROUND_HALF_UP. Totals use unrounded EMI; final lender instalment may differ.",
            "assumptions": [
                "Equal end-of-month instalments; no payment holidays or rate changes.",
                "Calculated repayment excludes fees, penalties and taxes. Unknown charges are not zero.",
                "Printed EMI is reported independently; differences are not silently reconciled.",
            ],
            "inputs": {
                "principal": float(p),
                "annual_rate_percent": float(annual),
                "months": months,
            },
            "sources": {k: v.model_dump() for k, v in sources.items()},
            "educational_only": True,
        }
    except ValueError as exc:
        return unavailable(exc)


def missed_result(req):
    try:
        source = req.sources.get("late_fee")
        # Legacy requests may inspect an explicit clause, but never calculate variable interest without verified evidence.
        text = source.source_text if source else req.clause_text
        if source:
            checked("late_fee", source)
        normalized = normalize(text)
        if re.search(
            r"\b(?:if|unless|maximum|minimum|cap|waiv|compound|tax|gst|daily|day)\w*\b|கூட்டு|வரம்பு|வரி",
            normalized,
        ):
            raise ValueError(
                "Conditional, capped, taxed or daily penalty terms are unsupported."
            )
        fee_matches = re.findall(
            rf"₹\s*({NUMBER})\s*(?:late fee|fee) per (?:missed )?instalment", normalized
        ) or re.findall(rf"ஒவ்வொரு தவணைக்கும்\s*₹\s*({NUMBER})", normalized)
        rates = re.findall(
            rf"({NUMBER})\s*%\s*(?:per month|monthly)", normalized
        ) or re.findall(rf"மாதத்திற்கு\s*({NUMBER})\s*%", normalized)
        if len(fee_matches) > 1 or len(rates) > 1:
            raise ValueError(
                "Conflicting or repeated penalty terms require clarification."
            )
        fee = number(fee_matches[0]) if fee_matches else None
        rate = number(rates[0], "rate") if rates else None
        if fee is None and rate is None:
            return {
                "status": "not_found",
                "message": "No supported explicit penalty terms found.",
            }
        interest = None
        limitation = "Variable interest is unknown without verified EMI, simple-interest basis and one overdue duration per instalment."
        if req.overdue_months is not None:
            if len(req.overdue_months) != req.missed_count:
                raise ValueError("Supply one overdue duration per missed instalment.")
            if not source:
                raise ValueError(
                    "Confirm the penalty source before computing overdue interest."
                )
            emi = checked("emi", req.sources.get("emi"))
            if (
                rate is None
                or not re.search(r"simple interest|தனி வட்டி", normalized)
                or not re.search(r"overdue emi|நிலுவை emi", normalized)
                or re.search(r"compound|கூட்டு", normalized)
            ):
                raise ValueError(
                    "An explicit simple monthly interest rate on overdue EMI is required."
                )
            interest = emi * rate / 100 * sum(req.overdue_months)
            limitation = "User-specified whole overdue months, simple interest on each overdue EMI; no daily proration, compounding, taxes or unlisted charges assumed."
        return {
            "status": "calculated",
            "missed_count": req.missed_count,
            "fixed_fee_each": money(fee) if fee is not None else None,
            "fixed_fee_total": money(fee * req.missed_count)
            if fee is not None
            else None,
            "monthly_interest_percent": float(rate) if rate is not None else None,
            "interest_total": money(interest) if interest is not None else None,
            "interest_basis": "overdue EMI" if interest is not None else None,
            "limitation": limitation,
            "source_text": text,
            "formula": "fixed fees = fee × missed count; simple interest = EMI × monthly rate/100 × sum(overdue months)",
            "overdue_months": req.overdue_months,
            "educational_only": True,
        }
    except ValueError as exc:
        return unavailable(exc)


def prepayment_result(req):
    try:
        source = req.sources.get("prepayment")
        checked("prepayment", source)
        text = normalize(source.source_text)
        match = re.fullmatch(
            r"prepayment:\s*allowed after (\d+) emis; charge of ("
            + NUMBER
            + r")% of the prepaid principal\.",
            text,
        )
        tamil = re.fullmatch(
            r"முன்கூட்டிச் செலுத்துதல்:\s*(\d+) emi-களுக்குப் பிறகு அனுமதி; முன்கூட்டிச் செலுத்தும் அசல் தொகையில் ("
            + NUMBER
            + r")% கட்டணம்\.",
            text,
        )
        match = match or tamil
        if not match:
            raise ValueError(
                "Unsupported or incomplete prepayment conditions; no charge inferred."
            )
        if req.completed_instalments < int(match[1]):
            raise ValueError(
                "The supplied scenario does not meet the minimum paid-instalment condition."
            )
        amount = number(req.prepaid_principal)
        outstanding = number(req.outstanding_principal)
        principal = checked("principal", req.sources.get("principal"))
        if not 0 < amount <= outstanding <= principal:
            raise ValueError(
                "Require 0 < prepaid principal <= scenario outstanding principal <= original principal."
            )
        charge = amount * number(match[2], "rate") / 100
        return {
            "status": "calculated",
            "prepayment_charge": money(charge),
            "principal_plus_charge": money(amount + charge),
            "source_text": source.source_text,
            "formula": "charge = scenario prepaid principal × verified charge percent/100",
            "assumptions": [
                "Outstanding balance and paid-instalment count are user-specified hypothetical inputs, not verified account history.",
                "Excludes unknown accrued interest, taxes and other charges; not a settlement quote or savings estimate.",
            ],
            "educational_only": True,
        }
    except ValueError as exc:
        return unavailable(exc)
