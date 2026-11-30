from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from extraction import extract
from main import app

client = TestClient(app)
FIXTURES = Path(__file__).resolve().parents[1] / "samples/financial"


def sources(name="normal"):
    return {
        c["id"]: {
            "value": c["value"],
            "source_text": c["source_text"],
            "verified": True,
            "page": c["page"],
        }
        for c in extract((FIXTURES / f"{name}.txt").read_text())
        if c["found"]
    }


def calculate(s=None):
    s = sources() if s is None else s
    return client.post(
        "/api/calculate/emi",
        json={
            "principal": s["principal"]["value"],
            "annual_rate": s["interest_rate"]["value"],
            "months": int(s["tenure"]["value"]),
            "sources": s,
        },
    )


@pytest.mark.parametrize("name", ["normal", "zero-interest", "decimal-rate", "tamil"])
def test_supported_documents(name):
    clauses = extract((FIXTURES / f"{name}.txt").read_text())
    assert len(clauses) == 9
    assert all(c["found"] and c["verification_status"] == "unverified" for c in clauses)
    for c in clauses:
        assert client.post(
            "/api/verify",
            json={
                "field": c["id"],
                "value": c["value"],
                "original_clause": c["source_text"],
            },
        ).json()["accepted"]
    assert calculate(sources(name)).json()["status"] == "calculated"


@pytest.mark.parametrize(
    "value",
    [
        "₹2,000",
        "200",
        "₹20,000",
        "₹2,00",
        "₹200000.001",
        "-200000",
        "2e5",
        "200000%",
        "200000 months",
    ],
)
def test_exact_amount_rejection(value):
    assert not client.post(
        "/api/verify",
        json={
            "field": "principal",
            "value": value,
            "original_clause": "Principal amount: ₹2,00,000.",
        },
    ).json()["accepted"]


@pytest.mark.parametrize("value", ["₹200000", "200,000.00", "₹2,00,000.00"])
def test_normalized_amounts(value):
    assert client.post(
        "/api/verify",
        json={
            "field": "principal",
            "value": value,
            "original_clause": "Principal amount: ₹2,00,000.",
        },
    ).json()["accepted"]


@pytest.mark.parametrize(
    "field,value,source",
    [
        ("principal", "₹2000", "Processing fee: ₹2,000."),
        ("interest_rate", "18", "Annual interest rate: 18.5% fixed per annum."),
        ("tenure", "3", "Repayment: 36 monthly instalments."),
        ("tenure", "36 years", "Repayment: 36 monthly instalments."),
        ("date", "01/02/2026", "Date: 01/02/2026"),
        ("date", "2026-02-30", "Date: 2026-02-30"),
        ("date", "2026-02-01", "Dates: 2026-02-01 and 2026-03-01"),
    ],
)
def test_wrong_field_units_dates(field, value, source):
    assert not client.post(
        "/api/verify", json={"field": field, "value": value, "original_clause": source}
    ).json()["accepted"]


def test_date_and_conflicting_extraction():
    assert client.post(
        "/api/verify",
        json={
            "field": "date",
            "value": "2026-02-01",
            "original_clause": "Due date: 2026-02-01.",
        },
    ).json()["accepted"]
    c = extract((FIXTURES / "conflicting.txt").read_text())[0]
    assert (
        not c["found"]
        and c["verification_status"] == "conflicting"
        and len(c["candidates"]) == 2
    )
    assert not client.post(
        "/api/verify",
        json={
            "field": "principal",
            "value": "₹200000",
            "original_clause": (FIXTURES / "conflicting.txt").read_text(),
        },
    ).json()["accepted"]
    assert not extract((FIXTURES / "missing.txt").read_text())[1]["found"]


@pytest.mark.parametrize(
    "text",
    [
        "Principal amount: ₹1.2.3.",
        "Principal amount: ₹1,23.",
        "Annual interest rate: 18.5.2%",
    ],
)
def test_malformed_extraction_abstains(text):
    assert not any(c["found"] for c in extract(text))


def test_calculation_discrepancy_and_fees():
    d = calculate().json()
    assert d["emi"] == 7230.48 and d["printed_emi"] == 7230
    assert d["emi_difference"] == 0.48 and d["emi_discrepancy"]
    assert d["total_payable"] == 260297.25
    assert d["total_interest"] == 60297.25
    assert d["processing_fee"] == 2000 and d["net_disbursal"] == 198000
    assert d["sources"]["principal"]["verified"] and d["assumptions"]


def test_zero_interest():
    d = calculate(sources("zero-interest")).json()
    assert (
        d["emi"] == 5555.56
        and d["total_interest"] == 0
        and d["total_payable"] == 200000
    )


@pytest.mark.parametrize(
    "rate",
    [
        "18% fixed per annum.",
        "18% flat per annum.",
        "18% monthly reducing balance.",
        "18% floating per annum, reducing balance.",
    ],
)
def test_unsupported_methods(rate):
    s = sources()
    s["interest_rate"].update(value=rate, source_text="Annual interest rate: " + rate)
    assert calculate(s).json()["status"] == "insufficient_information"


def test_missing_evidence_and_optional_fees():
    d = client.post(
        "/api/calculate/emi",
        json={"principal": "200000", "annual_rate": "18%", "months": 36},
    ).json()
    assert d["status"] == "insufficient_information" and "emi" not in d
    s = sources()
    s["principal"]["verified"] = False
    assert calculate(s).json()["status"] == "insufficient_information"
    s = sources()
    del s["emi"]
    del s["processing_fee"]
    d = calculate(s).json()
    assert (
        d["net_disbursal"] is None
        and d["processing_fee"] is None
        and d["printed_emi"] is None
    )


def test_source_mismatch():
    s = sources()
    s["principal"]["source_text"] = "Principal amount: ₹2000."
    assert calculate(s).json()["status"] == "insufficient_information"


def test_overdue_months():
    d = client.post(
        "/api/simulate/missed",
        json={
            "missed_count": 3,
            "overdue_months": [3, 2, 1],
            "sources": sources("simple-overdue"),
        },
    ).json()
    assert d["fixed_fee_total"] == 1500 and d["interest_total"] == 867.6
    for months in [[2], [2, 1]]:
        d = client.post(
            "/api/simulate/missed",
            json={"missed_count": 2, "overdue_months": months, "sources": sources()},
        ).json()
        assert d["status"] == "insufficient_information"
    assert (
        client.post(
            "/api/simulate/missed", json={"missed_count": 2, "overdue_months": [-1, 2]}
        ).status_code
        == 400
    )


def test_prepayment():
    payload = {
        "prepaid_principal": "50000",
        "outstanding_principal": "100000",
        "completed_instalments": 6,
        "sources": sources(),
    }
    d = client.post("/api/simulate/prepayment", json=payload).json()
    assert d["prepayment_charge"] == 1500 and d["principal_plus_charge"] == 51500
    for field, value in [
        ("completed_instalments", 5),
        ("prepaid_principal", "100001"),
        ("outstanding_principal", "300000"),
        ("sources", {}),
    ]:
        d = client.post(
            "/api/simulate/prepayment", json={**payload, field: value}
        ).json()
        assert d["status"] == "insufficient_information"
    payload["sources"] = sources("tamil")
    assert (
        client.post("/api/simulate/prepayment", json=payload).json()[
            "prepayment_charge"
        ]
        == 1500
    )


@pytest.mark.parametrize(
    "filename,mime", [("scanned.png", "image/png"), ("scanned.pdf", "application/pdf")]
)
def test_actual_scanned_fixtures(filename, mime):
    d = client.post(
        "/api/upload",
        files={"file": (filename, (FIXTURES / filename).read_bytes(), mime)},
    )
    assert d.status_code == 200
    assert d.json()["clauses"][3]["value"] == "12"


def test_unreadable_and_ocr_failure(monkeypatch):
    response = client.post(
        "/api/upload",
        files={
            "file": (
                "blank.png",
                (FIXTURES / "unreadable.png").read_bytes(),
                "image/png",
            )
        },
    )
    assert response.status_code == 422
    import documents

    def fail(image):
        raise RuntimeError("OCR unavailable")

    monkeypatch.setattr(documents, "ocr", fail)
    assert (
        client.post(
            "/api/upload",
            files={
                "file": (
                    "scan.png",
                    (FIXTURES / "scanned.png").read_bytes(),
                    "image/png",
                )
            },
        ).status_code
        == 422
    )


@pytest.mark.parametrize("duration", ["3.5", "-36", "36 years"])
def test_duration_extraction_is_not_partial(duration):
    assert not extract(f"Repayment: {duration} monthly instalments.")[3]["found"]


def test_conditional_fee_abstains():
    d = client.post(
        "/api/simulate/missed",
        json={
            "missed_count": 2,
            "clause_text": "Late payment: ₹500 late fee per missed instalment, maximum ₹600.",
        },
    ).json()
    assert d["status"] == "insufficient_information"


def test_fractional_overdue_not_truncated():
    assert (
        client.post(
            "/api/simulate/missed", json={"missed_count": 1, "overdue_months": [1.5]}
        ).status_code
        == 422
    )


def test_image_pixel_limit():
    import documents

    class Oversized:
        width = 20_000_001
        height = 1

    from fastapi import HTTPException

    with pytest.raises(HTTPException) as error:
        documents.ocr(Oversized())
    assert error.value.status_code == 413


def test_negated_method_and_unknown_deductions():
    s = sources()
    del s["other_charges"]
    assert calculate(s).json()["net_disbursal"] is None
    s = sources()
    s["interest_rate"].update(
        value="18% fixed per annum, not reducing balance.",
        source_text="Annual interest rate: 18% fixed per annum, not reducing balance.",
    )
    assert calculate(s).json()["status"] == "insufficient_information"
