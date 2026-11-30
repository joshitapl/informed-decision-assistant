"""Conservative English/Tamil field extraction with source provenance."""

import re
from typing import Literal

from pydantic import BaseModel, Field


class FinancialClause(BaseModel):
    id: str
    label: str
    label_ta: str
    value: str | None
    found: bool
    page: int | None = Field(ge=1)
    source_text: str | None
    confirmed: bool = False
    verification_status: Literal[
        "missing", "conflicting", "unverified", "verified", "invalid"
    ]
    units: str | None
    candidates: list[str]


FIELD_META = {
    "principal": ("Loan amount", "முதன்மைத் தொகை"),
    "interest_rate": ("Interest rate", "வட்டி விகிதம்"),
    "emi": ("Monthly EMI", "மாத EMI"),
    "tenure": ("Tenure", "காலம்"),
    "processing_fee": ("Processing fee", "செயலாக்கக் கட்டணம்"),
    "late_fee": ("Late payment penalty", "தாமதக் கட்டணம்"),
    "prepayment": ("Prepayment", "முன்கூட்டிச் செலுத்துதல்"),
    "collateral": ("Collateral", "பிணையம்"),
    "other_charges": ("Other charges", "பிற கட்டணங்கள்"),
}


def extract(text, page_texts=None):
    # Restrict extraction to explicit, recognizable values. Missing terms remain null.
    patterns = {
        "principal": r"(?:principal amount|loan amount|கடன் தொகை)\s*:?\s*(₹\s?\d[\d,]*(?:\.\d+)?)",
        "interest_rate": r"(?:annual interest rate|interest rate|ஆண்டு வட்டி விகிதம்)\s*:?\s*(?:ஆண்டுக்கு\s*)?([\d.]+\s*%[^\n\f]*)",
        "emi": r"(?:emi|monthly emi|மாத emi)\s*:?\s*(₹\s?\d[\d,]*(?:\.\d+)?)",
        "tenure": r"(?:repayment|திருப்பிச் செலுத்துதல்)\s*:?\s*(\d+)\s*(?:monthly instalments|months|மாத தவணைகள்)",
        "processing_fee": r"(?:processing fee|செயலாக்கக் கட்டணம்)\s*:?\s*(₹\s?[\d,]+[^\n\f]*)",
        "late_fee": r"(?:late payment|தாமதக் கட்டணம்)\s*:?\s*([^\n\f]+)",
        "prepayment": r"(?:prepayment|முன்கூட்டிச் செலுத்துதல்)\s*:?\s*([^\n\f]+)",
        "collateral": r"(?:collateral|பிணையம்)\s*:?\s*([^\n\f]+)",
        "other_charges": r"(?:other charges|பிற கட்டணங்கள்)\s*:?\s*([^\n\f]+)",
    }
    # Keep page separators as offsets while treating them as line boundaries.
    searchable = text.replace("\f", "\n")
    result = []
    for key, pat in patterns.items():
        matches = list(re.finditer(pat, searchable, re.I))
        conflict = (
            len({re.sub(r"\s+", " ", item.group(1).strip()) for item in matches}) > 1
        )
        m = matches[0] if matches and not conflict else None
        val = m.group(1).strip() if m else None
        invalid = False
        if val:
            from finance import field_value

            try:
                if key in ("principal", "emi", "interest_rate", "tenure"):
                    field_value(key, val)
                if key in ("principal", "emi") and re.match(
                    r"[.,]\d", searchable[m.end() :]
                ):
                    raise ValueError("Truncated amount")
            except ValueError:
                invalid = True
                val = None
        # Capture the full source line to retain context and auditable provenance.
        source = ""
        if m:
            source = searchable[
                searchable.rfind("\n", 0, m.start()) + 1 : searchable.find(
                    "\n", m.end()
                )
                if searchable.find("\n", m.end()) != -1
                else len(text)
            ].strip()
        page = 1 if val else None
        if m and page_texts:
            page = text[: m.start()].count("\f") + 1
        result.append(
            FinancialClause(
                **{
                    "id": key,
                    "label": FIELD_META[key][0],
                    "label_ta": FIELD_META[key][1],
                    "value": val,
                    "found": bool(val),
                    "page": page,
                    "source_text": source if val else None,
                    "confirmed": False,
                    "verification_status": "conflicting"
                    if conflict
                    else "invalid"
                    if invalid
                    else "unverified"
                    if val
                    else "missing",
                    "units": {
                        "principal": "INR",
                        "emi": "INR",
                        "processing_fee": "INR",
                        "interest_rate": "percent per annum",
                        "tenure": "months",
                    }.get(key),
                    "candidates": [item.group(0) for item in matches],
                }
            ).model_dump()
        )
    return result
