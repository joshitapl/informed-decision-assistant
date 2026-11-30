"""Conservative, fully consumed assertion grammar for synthetic loan teach-back.

No bag-of-words scoring: every sentence must match a supported relationship,
including units, scope and polarity. Unparsed text prevents an understood result.
"""

import re
import unicodedata
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from extraction import extract

Status = Literal["correct", "partial", "misconception", "uncertain"]
NUMBER = r"(?P<n>\d+(?:\.\d+)?)"
MONEY = r"(?:₹\s*|rs\.?\s*|rupees\s*)?"
LIMITATION = {
    "en": "Basic mode checks only supported explicit statements and numbers in synthetic clauses. It cannot judge general fluency or unrestricted paraphrases. Understanding applies only to the tested scenario.",
    "ta": "அடிப்படை முறை மாதிரி விதிகளில் உள்ள ஆதரிக்கப்படும் தெளிவான கருத்துகள் மற்றும் எண்களை மட்டுமே சரிபார்க்கும். எல்லா சொற்றொடர்களையும் மதிப்பிட முடியாது. புரிதல் சோதிக்கப்பட்ட சூழலுக்கு மட்டுமே பொருந்தும்.",
}


def norm(text):
    text = unicodedata.normalize("NFKC", text).casefold().replace("’", "'")
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    return re.sub(r"\s+", " ", text).strip().rstrip(".")


# Entire source lines must conform, not merely contain a recognized keyword.
SOURCE = {
    "principal": (
        r"principal amount: ₹(?P<amount>\d+(?:\.\d+)?)",
        r"கடன் தொகை: ₹(?P<amount>\d+(?:\.\d+)?)",
    ),
    "interest_rate": (
        r"annual interest rate: (?P<rate>\d+(?:\.\d+)?)% fixed per annum, reducing balance",
        r"ஆண்டு வட்டி விகிதம்: ஆண்டுக்கு (?P<rate>\d+(?:\.\d+)?)%, குறையும் இருப்புத் தொகை கணக்கீடு",
    ),
    "emi": (
        r"repayment: (?P<months>\d+) monthly instalments\. emi: ₹(?P<amount>\d+(?:\.\d+)?)",
        r"திருப்பிச் செலுத்துதல்: (?P<months>\d+) மாத தவணைகள்\. மாத emi: ₹(?P<amount>\d+(?:\.\d+)?)",
    ),
    "tenure": (
        r"repayment: (?P<months>\d+) monthly instalments\. emi: ₹(?P<amount>\d+(?:\.\d+)?)",
        r"திருப்பிச் செலுத்துதல்: (?P<months>\d+) மாத தவணைகள்\. மாத emi: ₹(?P<amount>\d+(?:\.\d+)?)",
    ),
    "processing_fee": (
        r"processing fee: ₹(?P<amount>\d+(?:\.\d+)?) \(one-time, deducted at disbursal\)",
        r"செயலாக்கக் கட்டணம்: ₹(?P<amount>\d+(?:\.\d+)?) \(ஒருமுறை, கடன் வழங்கும்போது கழிக்கப்படும்\)",
    ),
    "late_fee": (
        r"late payment: ₹(?P<amount>\d+(?:\.\d+)?) late fee per missed instalment, plus interest at (?P<rate>\d+(?:\.\d+)?)% per month on overdue emi",
        r"தாமதக் கட்டணம்: தவறிய ஒவ்வொரு தவணைக்கும் ₹(?P<amount>\d+(?:\.\d+)?); நிலுவை emi மீது மாதத்திற்கு (?P<rate>\d+(?:\.\d+)?)% வட்டி",
    ),
    "prepayment": (
        r"prepayment: allowed after (?P<wait>\d+) emis; charge of (?P<rate>\d+(?:\.\d+)?)% of the prepaid principal",
        r"முன்கூட்டிச் செலுத்துதல்: (?P<wait>\d+) emi-களுக்குப் பிறகு அனுமதி; முன்கூட்டிச் செலுத்தும் அசல் தொகையில் (?P<rate>\d+(?:\.\d+)?)% கட்டணம்",
    ),
    "collateral": (
        r"collateral: no collateral required \(unsecured personal loan\)",
        r"பிணையம்: தேவையில்லை \(பாதுகாப்பற்ற தனிநபர் கடன்\)",
    ),
}
REQUIRED = {
    "principal": ["borrowed_amount"],
    "interest_rate": ["annual_rate", "reducing_balance"],
    "emi": ["payment"],
    "tenure": ["duration"],
    "processing_fee": ["fee_amount", "one_time", "deducted"],
    "late_fee": ["late_total", "overdue_rate"],
    "prepayment": ["waiting", "prepaid_rate"],
    "collateral": ["unsecured"],
}
# Each full assertion identifies a financial relation, not an isolated word.
# Numeric assertion => compare value; polarity assertion => compare truth.
RULES = {
    "en": {
        "borrowed_amount": [
            (
                rf"(?:i borrow|the principal is|the amount borrowed is) {MONEY}{NUMBER}",
                True,
            ),
            (rf"(?:i do not borrow|the principal is not) {MONEY}{NUMBER}", False),
        ],
        "annual_rate": [
            (
                rf"(?:the annual interest rate is|interest is) {NUMBER}% (?:per year|annually)",
                True,
            ),
            (rf"interest is {NUMBER}% per month", False),
            (rf"interest is not {NUMBER}% per year", False),
        ],
        "reducing_balance": [
            (
                r"interest is (?:calculated|charged) on the (?:outstanding|remaining) balance",
                True,
            ),
            (
                r"interest is (?:not calculated on the outstanding balance|charged on the original principal throughout)",
                False,
            ),
        ],
        "payment": [
            (
                rf"(?:i pay|i repay|the payment is) {MONEY}{NUMBER} (?:each month|per month|monthly|for these two months|for these three months)",
                True,
            ),
            (
                rf"i do not pay {MONEY}{NUMBER} (?:each month|for these two months|for these three months)",
                False,
            ),
        ],
        "duration": [
            (rf"(?:i repay over|repayment takes|the tenure is) {NUMBER} months", True),
            (rf"repayment takes {NUMBER} years", False),
            (rf"repayment does not take {NUMBER} months", False),
        ],
        "fee_amount": [
            (
                rf"(?:the processing fee is|i pay a processing fee of) {MONEY}{NUMBER}",
                True,
            ),
            (r"there is no processing fee", False),
        ],
        "one_time": [
            (r"(?:the fee is charged once|it is a one-time fee)", True),
            (r"(?:the fee is charged every month|the fee is not charged once)", False),
        ],
        "deducted": [
            (
                r"(?:the fee is deducted at disbursal|it is deducted when the loan is paid out)",
                True,
            ),
            (r"the fee is not deducted at disbursal", False),
        ],
        "late_total": [
            (
                rf"(?:the fixed late fee is|i owe a fixed late fee of) {MONEY}{NUMBER} (?:in total|for this scenario)",
                True,
            ),
            (
                r"(?:there is no late fee|(?:if i miss it, )?nothing happens until next month)",
                False,
            ),
        ],
        "overdue_rate": [
            (rf"interest is {NUMBER}% per month on (?:the )?overdue emi", True),
            (rf"interest is {NUMBER}% per year on (?:the )?overdue emi", False),
            (r"there is no interest on the overdue emi", False),
        ],
        "waiting": [
            (rf"(?:i can prepay|prepayment is allowed) after {NUMBER} emis", True),
            (rf"prepayment is allowed before {NUMBER} emis", False),
        ],
        "prepaid_rate": [
            (
                rf"(?:the prepayment charge is|i pay) {NUMBER}% of (?:the )?prepaid principal",
                True,
            ),
            (rf"the prepayment charge is {NUMBER}% of the original principal", False),
            (r"there is no prepayment charge", False),
        ],
        "unsecured": [
            (
                r"(?:no collateral is required|i do not need to pledge collateral|the loan does not require collateral)",
                True,
            ),
            (
                r"(?:collateral is required|i must pledge collateral|no collateral is not required)",
                False,
            ),
        ],
    },
    "ta": {
        "borrowed_amount": [
            (rf"நான் {MONEY}{NUMBER} கடன் வாங்குகிறேன்", True),
            (rf"நான் {MONEY}{NUMBER} கடன் வாங்கவில்லை", False),
        ],
        "annual_rate": [
            (rf"ஆண்டு வட்டி {NUMBER}%", True),
            (rf"மாத வட்டி {NUMBER}%", False),
        ],
        "reducing_balance": [
            (r"மீதமுள்ள அசல் தொகையில் வட்டி கணக்கிடப்படும்", True),
            (r"அசல் கடன் தொகை முழுவதிலும் எப்போதும் வட்டி கணக்கிடப்படும்", False),
        ],
        "payment": [
            (
                rf"(?:ஒவ்வொரு மாதமும்|இந்த இரண்டு மாதங்களுக்கு|இந்த மூன்று மாதங்களுக்கு) {MONEY}{NUMBER} செலுத்துவேன்",
                True,
            ),
            (rf"ஒவ்வொரு மாதமும் {MONEY}{NUMBER} செலுத்த மாட்டேன்", False),
        ],
        "duration": [
            (rf"{NUMBER} மாதங்களில் திருப்பிச் செலுத்துவேன்", True),
            (rf"{NUMBER} ஆண்டுகளில் திருப்பிச் செலுத்துவேன்", False),
        ],
        "fee_amount": [
            (rf"செயலாக்கக் கட்டணம் {MONEY}{NUMBER}", True),
            (r"செயலாக்கக் கட்டணம் இல்லை", False),
        ],
        "one_time": [
            (r"கட்டணம் ஒருமுறை வசூலிக்கப்படும்", True),
            (r"கட்டணம் ஒவ்வொரு மாதமும் வசூலிக்கப்படும்", False),
        ],
        "deducted": [
            (r"கடன் வழங்கும்போது கட்டணம் கழிக்கப்படும்", True),
            (r"கடன் வழங்கும்போது கட்டணம் கழிக்கப்படாது", False),
        ],
        "late_total": [
            (rf"மொத்த தாமதக் கட்டணம் {MONEY}{NUMBER}", True),
            (r"(?:தாமதக் கட்டணம் இல்லை|அடுத்த மாதம் வரை எதுவும் நடக்காது)", False),
        ],
        "overdue_rate": [
            (rf"நிலுவை emi மீது மாதத்திற்கு {NUMBER}% வட்டி", True),
            (rf"நிலுவை emi மீது ஆண்டுக்கு {NUMBER}% வட்டி", False),
            (r"நிலுவை emi மீது வட்டி இல்லை", False),
        ],
        "waiting": [
            (rf"{NUMBER} emi தவணைகளுக்குப் பிறகு முன்கூட்டிச் செலுத்தலாம்", True),
            (rf"{NUMBER} emi தவணைகளுக்கு முன்பு முன்கூட்டிச் செலுத்தலாம்", False),
        ],
        "prepaid_rate": [
            (rf"முன்கூட்டிச் செலுத்தும் அசல் தொகையில் {NUMBER}% கட்டணம்", True),
            (rf"முழு கடன் தொகையில் {NUMBER}% கட்டணம்", False),
            (r"முன்கூட்டிச் செலுத்த கட்டணம் இல்லை", False),
        ],
        "unsecured": [
            (r"(?:பிணையம் தேவையில்லை|சொத்தை பிணையமாக வைக்க வேண்டியதில்லை)", True),
            (r"(?:பிணையம் தேவை|சொத்தை பிணையமாக வைக்க வேண்டும்)", False),
        ],
    },
}


class Criterion(BaseModel):
    id: str
    expected: str
    unit: str = "boolean"
    basis: str = "source condition"


class Criteria(BaseModel):
    clause_id: str
    source: str
    scenario_id: int
    language: Literal["en", "ta"]
    question: str
    explanation: str
    criteria: list[Criterion]
    answer_forms: list[str]


def build_criteria(clause_id, source, value, language, confirmed, attempt=0):
    if not confirmed or language not in RULES or clause_id not in SOURCE:
        return None
    match = next(
        (
            m
            for pattern in SOURCE[clause_id]
            if (m := re.fullmatch(pattern, norm(source)))
        ),
        None,
    )
    fields = {c["id"]: c for c in extract(source)}
    if (
        not match
        or not fields[clause_id]["found"]
        or norm(fields[clause_id]["value"]) != norm(value)
    ):
        return None
    values = {k: Decimal(v) for k, v in match.groupdict().items()}
    if any(v <= 0 or v > Decimal("1e12") for v in values.values()):
        return None
    scenario = min(
        attempt, 2
    )  # Three distinct scenarios, then explicitly repeat the last.
    count = scenario + 1
    mapping = {
        "borrowed_amount": values.get("amount"),
        "annual_rate": values.get("rate"),
        "reducing_balance": True,
        "payment": values.get("amount", 0) * count,
        "duration": values.get("months"),
        "fee_amount": values.get("amount"),
        "one_time": True,
        "deducted": True,
        "late_total": values.get("amount", 0) * count,
        "overdue_rate": values.get("rate"),
        "waiting": values.get("wait"),
        "prepaid_rate": values.get("rate"),
        "unsecured": True,
    }
    en = {
        "principal": "What amount do you borrow as principal, before interest and fees?",
        "interest_rate": "State the yearly rate and the balance on which interest is calculated.",
        "emi": f"For {count} monthly payment(s), what is the payment in total? State the period.",
        "tenure": "Over how many months is the loan repaid?",
        "processing_fee": "What is the processing fee, how often is it charged, and when is it deducted?",
        "late_fee": f"If {count} EMI payment(s) are missed, state the total fixed late fee and the monthly interest on overdue EMI.",
        "prepayment": "Before paying early, how many EMIs must pass and what charge applies to which amount?",
        "collateral": "Does this agreement require you to pledge collateral?",
    }
    ta = {
        "principal": "வட்டி மற்றும் கட்டணங்களுக்கு முன் எவ்வளவு அசல் கடன் வாங்குகிறீர்கள்?",
        "interest_rate": "ஆண்டு வட்டி விகிதம் என்ன? எந்த இருப்புத் தொகையில் வட்டி கணக்கிடப்படும்?",
        "emi": f"{count} மாத தவணைகளுக்கு மொத்தம் எவ்வளவு செலுத்த வேண்டும்? காலத்தையும் கூறுங்கள்.",
        "tenure": "எத்தனை மாதங்களில் கடனைத் திருப்பிச் செலுத்த வேண்டும்?",
        "processing_fee": "செயலாக்கக் கட்டணம் எவ்வளவு? எத்தனை முறை, எப்போது கழிக்கப்படும்?",
        "late_fee": f"{count} EMI தவணைகள் தவறினால் மொத்த தாமதக் கட்டணமும் நிலுவை EMI மீதான மாத வட்டியும் என்ன?",
        "prepayment": "எத்தனை EMI தவணைகளுக்குப் பிறகு முன்கூட்டிச் செலுத்தலாம்? எந்தத் தொகையில் எவ்வளவு கட்டணம்?",
        "collateral": "இந்த ஒப்பந்தத்திற்கு சொத்தைப் பிணையமாக வைக்க வேண்டுமா?",
    }
    context = (
        [
            "You are reviewing the agreement. ",
            "A friend is planning the same loan. ",
            "You are checking a repayment plan. ",
        ]
        if language == "en"
        else [
            "ஒப்பந்தத்தைப் பார்க்கிறீர்கள். ",
            "நண்பர் இதே கடனைத் திட்டமிடுகிறார். ",
            "திருப்பிச் செலுத்தும் திட்டத்தைச் சரிபார்க்கிறீர்கள். ",
        ]
    )[scenario]
    explanation = (
        [
            "Read the exact clause: ",
            "Separate the amount, timing and conditions: ",
            "Compare each part of your answer with the source: ",
        ]
        if language == "en"
        else [
            "அசல் விதியைப் படிக்கவும்: ",
            "தொகை, காலம், நிபந்தனைகளை தனித்தனியாகப் பாருங்கள்: ",
            "பதிலின் ஒவ்வொரு பகுதியையும் அசல் விதியுடன் ஒப்பிடுங்கள்: ",
        ]
    )[scenario] + source
    if scenario > 0:
        amount = values.get("amount", "")
        rate = values.get("rate", "")
        months = values.get("months", "")
        wait = values.get("wait", "")
        en_review = {
            "principal": f"The borrowed principal is ₹{amount}. Keep that separate from interest, fees and the total repaid.",
            "interest_rate": f"{rate}% is a yearly rate, not a monthly rate. The source uses the remaining balance, so do not apply it to the original principal throughout.",
            "emi": f"The printed monthly payment is ₹{amount}. For {count} months, multiply that payment by {count}; do not substitute the total loan amount.",
            "tenure": f"The source states {months} monthly instalments. Months and years are different units; the question asks for months.",
            "processing_fee": f"The ₹{amount} fee is charged once and deducted at disbursal. Naming the amount alone leaves the timing and deduction unexplained.",
            "late_fee": f"There are two separate terms: ₹{amount} for each missed instalment, and {rate}% per month on overdue EMI. For {count} missed payments multiply only the fixed fee by {count}; overdue duration is unknown.",
            "prepayment": f"Both conditions matter: wait until after {wait} EMIs, then apply {rate}% to the principal being prepaid, not automatically to the original loan.",
            "collateral": "The source says no collateral is required. That describes a pledge requirement; it does not remove repayment obligations or make signing safe.",
        }
        ta_review = {
            "principal": f"அசல் கடன் ₹{amount}. வட்டி, கட்டணங்கள், மொத்த திருப்பிச் செலுத்தும் தொகை ஆகியவற்றிலிருந்து இதைப் பிரித்துப் பாருங்கள்.",
            "interest_rate": f"{rate}% என்பது ஆண்டு வட்டி; மாத வட்டி அல்ல. மீதமுள்ள அசல் தொகையில் வட்டி கணக்கிடப்படும்.",
            "emi": f"மாத தவணை ₹{amount}. {count} மாதங்களுக்கு இதை {count} ஆல் பெருக்குங்கள்; முழுக் கடன் தொகையைப் பயன்படுத்த வேண்டாம்.",
            "tenure": f"அசல் விதியில் {months} மாத தவணைகள் உள்ளன. மாதமும் ஆண்டும் வேறு அலகுகள்.",
            "processing_fee": f"₹{amount} கட்டணம் ஒருமுறை வசூலிக்கப்பட்டு கடன் வழங்கும்போது கழிக்கப்படும். தொகை மட்டும் கூறுவது போதாது.",
            "late_fee": f"தவறிய ஒவ்வொரு தவணைக்கும் ₹{amount}; நிலுவை EMI மீது மாதத்திற்கு {rate}% வட்டி. {count} தவணைகளுக்கு நிலையான கட்டணத்தை மட்டும் {count} ஆல் பெருக்குங்கள்.",
            "prepayment": f"{wait} EMI தவணைகளுக்குப் பிறகு அனுமதி. முன்கூட்டிச் செலுத்தும் அசல் தொகையில் {rate}% கட்டணம்; முழுக் கடன் தொகையில் அல்ல.",
            "collateral": "பிணையம் தேவையில்லை என்பது கடனைத் திருப்பிச் செலுத்த வேண்டியதில்லை என்று பொருளல்ல. ஒப்பமிடுவது பாதுகாப்பானது என்றும் பொருளல்ல.",
        }
        explanation = (en_review if language == "en" else ta_review)[clause_id]
        if scenario == 2:
            explanation = (
                "Check each condition separately. "
                if language == "en"
                else "ஒவ்வொரு நிபந்தனையையும் தனியாகச் சரிபார்க்கவும். "
            ) + explanation
    # Formats contain placeholders, not pre-filled successful answers.
    forms = {
        "en": {
            "principal": "I borrow ₹[amount]",
            "interest_rate": "Interest is [rate]% per year; interest is calculated on the outstanding balance",
            "emi": "I pay ₹[amount] "
            + ["each month", "for these two months", "for these three months"][
                scenario
            ],
            "tenure": "I repay over [number] months",
            "processing_fee": "The processing fee is ₹[amount]; the fee is charged once; the fee is deducted at disbursal",
            "late_fee": "The fixed late fee is ₹[amount] in total; interest is [rate]% per month on overdue EMI",
            "prepayment": "I can prepay after [number] EMIs; the prepayment charge is [rate]% of the prepaid principal",
            "collateral": "State whether collateral is required in a complete sentence.",
        },
        "ta": {
            "principal": "நான் ₹[தொகை] கடன் வாங்குகிறேன்",
            "interest_rate": "ஆண்டு வட்டி [விகிதம்]%; மீதமுள்ள அசல் தொகையில் வட்டி கணக்கிடப்படும்",
            "emi": ["ஒவ்வொரு மாதமும்", "இந்த இரண்டு மாதங்களுக்கு", "இந்த மூன்று மாதங்களுக்கு"][
                scenario
            ]
            + " ₹[தொகை] செலுத்துவேன்",
            "tenure": "[எண்] மாதங்களில் திருப்பிச் செலுத்துவேன்",
            "processing_fee": "செயலாக்கக் கட்டணம் ₹[தொகை]; கட்டணம் ஒருமுறை வசூலிக்கப்படும்; கடன் வழங்கும்போது கட்டணம் கழிக்கப்படும்",
            "late_fee": "மொத்த தாமதக் கட்டணம் ₹[தொகை]; நிலுவை EMI மீது மாதத்திற்கு [விகிதம்]% வட்டி",
            "prepayment": "[எண்] EMI தவணைகளுக்குப் பிறகு முன்கூட்டிச் செலுத்தலாம்; முன்கூட்டிச் செலுத்தும் அசல் தொகையில் [விகிதம்]% கட்டணம்",
            "collateral": "பிணையம் தேவையா என்பதை முழு வாக்கியத்தில் கூறுங்கள்.",
        },
    }
    return Criteria(
        clause_id=clause_id,
        source=source,
        scenario_id=scenario,
        language=language,
        question=context + (en if language == "en" else ta)[clause_id],
        explanation=explanation,
        criteria=[
            Criterion(
                id=k,
                expected=str(mapping[k]),
                unit=(
                    "INR"
                    if k in {"borrowed_amount", "payment", "fee_amount", "late_total"}
                    else "%"
                    if k in {"annual_rate", "overdue_rate", "prepaid_rate"}
                    else "months"
                    if k == "duration"
                    else "EMIs"
                    if k == "waiting"
                    else "boolean"
                ),
                basis={
                    "annual_rate": "per year",
                    "overdue_rate": "per month on overdue EMI",
                    "prepaid_rate": "prepaid principal",
                    "payment": f"{count} monthly payment(s)",
                    "late_total": f"{count} missed EMI(s)",
                    "borrowed_amount": "principal before interest/fees",
                    "one_time": "charged once",
                    "deducted": "at disbursal",
                    "unsecured": "no collateral required",
                    "reducing_balance": "remaining balance",
                }.get(k, "source condition"),
            )
            for k in REQUIRED[clause_id]
        ],
        answer_forms=[forms[language][clause_id]],
    )


def assess(answer, criteria):
    if criteria is None:
        return "uncertain", [], ["unsupported_or_unconfirmed_source"]
    text = norm(answer.replace("\n", ";"))
    # Tamil permits EMI as a conventional financial abbreviation, not general code mixing.
    if (criteria.language == "en" and re.search(r"[^\x00-\x7f₹]", text)) or (
        criteria.language == "ta" and re.search(r"[a-z]", re.sub(r"\bemi\b", "", text))
    ):
        return "uncertain", [], ["unsupported_language_or_code_mix"]
    pieces = re.split(r";|\n|\.(?!\d)|\s+and\s+", text)
    expected = {c.id: c.expected for c in criteria.criteria}
    evidence = {}
    unknown = False
    for piece in pieces:
        piece = piece.strip().rstrip(".")
        if not piece:
            continue
        parsed = False
        for key in expected:
            for pattern, polarity in RULES[criteria.language][key]:
                m = re.fullmatch(pattern, piece)
                if not m:
                    continue
                parsed = True
                observed = m.groupdict().get("n")
                if (
                    observed is not None
                    and not polarity
                    and re.search(r"\bnot\b|வாங்கவில்லை|மாட்டேன்", piece)
                    and Decimal(observed) != Decimal(expected[key])
                ):
                    return "uncertain", [], ["ambiguous_negation"]
                valid = polarity and (
                    observed is None or Decimal(observed) == Decimal(expected[key])
                )
                # EMI periods are part of the relation; reject right number with wrong unit scope.
                if key == "payment":
                    period = [
                        "each month|per month|monthly|ஒவ்வொரு மாதமும்",
                        "for these two months|இந்த இரண்டு மாதங்களுக்கு",
                        "for these three months|இந்த மூன்று மாதங்களுக்கு",
                    ][criteria.scenario_id]
                    valid = valid and bool(re.search(period, piece))
                verdict = "met" if valid else "contradicted"
                if key in evidence and evidence[key] != verdict:
                    return "uncertain", [], ["conflicting_assertions"]
                evidence[key] = verdict
        if not parsed:
            unknown = True
    missing = [key for key in expected if key not in evidence]
    detail = [{"id": key, "verdict": value} for key, value in evidence.items()]
    if unknown or not evidence:
        return "uncertain", detail, ["unparsed_or_ambiguous_answer"] + missing
    if "contradicted" in evidence.values():
        return (
            "misconception",
            detail,
            [key for key, value in evidence.items() if value == "contradicted"]
            + missing,
        )
    return ("partial" if missing else "correct"), detail, missing


class AIItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    verdict: Literal["met", "contradicted", "missing"]


class AIEvaluation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Status
    feedback: str = Field(min_length=1, max_length=2000)
    criteria: list[AIItem] = Field(max_length=10)


def result(status, criteria, evidence, doubts, language, mode="basic", notice=""):
    language = language if language in LIMITATION else "en"
    feedback = {
        "en": {
            "correct": "Your explicit answer satisfies this tested scenario. This does not establish understanding of other scenarios.",
            "partial": "Some supported details are demonstrated; please explain the remaining conditions.",
            "misconception": "One or more explicit statements conflict with the source. Review the amount, timing and conditions, then try the next scenario.",
            "uncertain": "I cannot safely assess this answer. Please clarify with a complete statement, units and conditions; unsupported wording is not marked understood.",
        },
        "ta": {
            "correct": "இந்த சோதிக்கப்பட்ட சூழலுக்கான தெளிவான பதில் பொருந்துகிறது. மற்ற சூழல்களின் புரிதலை இது உறுதிப்படுத்தாது.",
            "partial": "சில விவரங்கள் புரிந்துள்ளன; மீதமுள்ள நிபந்தனைகளை விளக்கவும்.",
            "misconception": "சில கருத்துகள் அசல் விதியுடன் முரண்படுகின்றன. தொகை, காலம், நிபந்தனைகளை மீண்டும் பார்த்து அடுத்த சூழலை முயற்சிக்கவும்.",
            "uncertain": "இந்தப் பதிலை பாதுகாப்பாக மதிப்பிட முடியவில்லை. அலகுகள் மற்றும் நிபந்தனைகளுடன் முழு வாக்கியமாகத் தெளிவுபடுத்துங்கள்.",
        },
    }
    return {
        "status": status,
        "feedback": feedback[language][status],
        "misconception": ", ".join(doubts) if status == "misconception" else None,
        "mode": mode,
        "mode_notice": notice,
        "limitations": LIMITATION[language],
        "evidence": evidence,
        "unresolved_doubts": doubts,
        "demonstrated": status == "correct",
        "scenario_id": criteria.scenario_id if criteria else None,
        "tested_question": criteria.question if criteria else None,
        "clarifying_question": criteria.question
        if criteria and status != "correct"
        else "",
        "criteria": criteria.model_dump() if criteria else None,
    }
