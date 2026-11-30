import io
import json

import pymupdf as fitz
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

import main
from provider import NoRedirect, request_completion

client = TestClient(main.app)


def post(path, **data):
    return client.post("/api/" + path, json=data)


@pytest.mark.parametrize("language", ["english", "tamil"])
def test_samples(language):
    result = client.get("/api/sample/" + language)
    assert result.status_code == 200
    clauses = result.json()["clauses"]
    assert len(clauses) == 9
    assert all(c["found"] and c["source_text"] for c in clauses)
    for c in clauses:
        assert post(
            "verify", value=c["value"], original_clause=c["source_text"]
        ).json()["accepted"]


@pytest.mark.parametrize(
    ("value", "source", "accepted"),
    [
        ("18", "Rate: 18%.", True),
        ("8", "Rate: 18%.", False),
        ("18", "Rate: 18.5%.", False),
        ("5002", "₹500 plus 2%", False),
        ("₹2,00,000", "Principal: ₹2,00,000.", True),
        ("No collateral", "Collateral: No collateral required.", True),
        ("", "Principal: 200000.", False),
    ],
)
def test_verification(value, source, accepted):
    assert (
        post("verify", value=value, original_clause=source).json()["accepted"]
        == accepted
    )


def calculation_sources(principal, rate, months):
    return {
        "principal": {
            "value": principal,
            "source_text": f"Principal amount: ₹{principal.replace('₹', '')}.",
            "verified": True,
        },
        "interest_rate": {
            "value": rate,
            "source_text": f"Annual interest rate: {rate}",
            "verified": True,
        },
        "tenure": {
            "value": str(months),
            "source_text": f"Repayment: {months} monthly instalments.",
            "verified": True,
        },
    }


def test_calculation():
    d = post(
        "calculate/emi",
        principal="₹2,00,000",
        annual_rate="18% fixed per annum, reducing balance.",
        months=36,
        sources=calculation_sources(
            "₹2,00,000", "18% fixed per annum, reducing balance.", 36
        ),
    ).json()
    assert d["emi"] == pytest.approx(7230.48, abs=0.01)
    assert (
        post(
            "calculate/emi",
            principal="1200",
            annual_rate="0%",
            months=12,
            sources=calculation_sources("1200", "0%", 12),
        ).json()["emi"]
        == 100
    )
    assert (
        post(
            "calculate/emi", principal="1200", annual_rate="0.00000000001%", months=12
        ).status_code
        == 200
    )


@pytest.mark.parametrize("value", ["", "-100", "NaN", "1.2.3", "1e309", "9" * 400])
def test_invalid_amount(value):
    assert (
        post("calculate/emi", principal=value, annual_rate="18%", months=36).status_code
        == 400
    )


def test_missing_and_decimal_extraction():
    d = post(
        "analyze",
        text="Principal amount: ₹1,000.50.\nLate payment: ₹500.50 late fee per missed instalment, plus 2.5% per month.",
    ).json()
    assert d["clauses"][0]["value"] == "₹1,000.50"
    assert d["clauses"][1]["found"] is False
    assert "2.5%" in d["clauses"][5]["value"]


def test_simulation():
    clause = main.SAMPLES["english"].splitlines()[6]
    d = post("simulate/missed", clause_text=clause, missed_count=2).json()
    assert d["fixed_fee_total"] == 1000
    assert d["monthly_interest_percent"] == 2
    assert d["interest_total"] is None
    assert (
        post("simulate/missed", clause_text="Balance ₹500", missed_count=2).json()[
            "status"
        ]
        == "not_found"
    )
    assert (
        post("simulate/missed", clause_text=clause, missed_count=0).status_code == 422
    )


def test_no_key():
    assert (
        post(
            "evaluate", answer="I repay monthly", question="How?", clause_id="emi"
        ).json()["status"]
        == "uncertain"
    )
    assert (
        post(
            "explain", clause_id="emi", clause_text="EMI: ₹500", clause_value="₹500"
        ).json()["configured"]
        is False
    )
    assert client.get("/api/health").json()["ok"] is True


def test_provider_rejected(monkeypatch):
    monkeypatch.delenv("IDA_LLM_ENDPOINTS", raising=False)
    for endpoint in ["https://127.0.0.1", "http://example.com", "https://example.com"]:
        with pytest.raises(ValueError):
            request_completion(endpoint, "fake", b"{}")
    assert (
        NoRedirect().redirect_request(None, None, 302, "", {}, "https://other") is None
    )


def test_provider_schema(monkeypatch):
    monkeypatch.setattr(
        main,
        "request_completion",
        lambda *args: {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {"status": "correct", "feedback": "Clear explanation"}
                        )
                    }
                }
            ]
        },
    )
    data = dict(
        answer="Monthly",
        question="How?",
        clause_id="emi",
        endpoint="https://test",
        api_key="fake",
        model="test",
    )
    assert post("evaluate", **data).json()["status"] == "uncertain"
    monkeypatch.setattr(main, "request_completion", lambda *args: {"choices": []})
    assert post("evaluate", **data).json()["status"] == "uncertain"


def test_upload_text_and_invalid():
    result = client.post(
        "/api/upload",
        files={"file": ("sample.txt", main.SAMPLES["tamil"].encode(), "text/plain")},
    )
    assert result.status_code == 200
    assert result.json()["clauses"][0]["value"] == "₹2,00,000"
    for name, data, status in [
        ("bad.txt", b"\xff", 422),
        ("empty.txt", b"", 422),
        ("bad.pdf", b"bad", 422),
        ("bad.exe", b"bad", 415),
        ("large.txt", b"x" * (12 * 1024 * 1024 + 1), 413),
    ]:
        assert (
            client.post("/api/upload", files={"file": (name, data)}).status_code
            == status
        )


def test_pdf_provenance():
    with fitz.open() as doc:
        doc.new_page().insert_text((72, 72), "Reference number 36")
        doc.new_page().insert_text((72, 72), "Repayment: 36 monthly instalments.")
        data = doc.tobytes()
    result = client.post(
        "/api/upload", files={"file": ("synthetic.pdf", data, "application/pdf")}
    )
    assert result.status_code == 200
    assert result.json()["clauses"][3]["page"] == 2


def test_ocr_image():
    image = Image.new("RGB", (1500, 180), "white")
    font = ImageFont.load_default(size=40)
    ImageDraw.Draw(image).text(
        (30, 50),
        "SYNTHETIC SAMPLE Repayment: 36 monthly instalments.",
        fill="black",
        font=font,
    )
    data = io.BytesIO()
    image.save(data, format="PNG")
    result = client.post(
        "/api/upload", files={"file": ("synthetic.png", data.getvalue(), "image/png")}
    )
    assert result.status_code == 200
    assert result.json()["clauses"][3]["value"] == "36"


def test_pdf_page_limit():
    with fitz.open() as doc:
        for _ in range(51):
            doc.new_page()
        data = doc.tobytes()
    assert (
        client.post(
            "/api/upload", files={"file": ("synthetic.pdf", data, "application/pdf")}
        ).status_code
        == 413
    )


def test_scanned_pdf():
    image = Image.new("RGB", (1500, 180), "white")
    ImageDraw.Draw(image).text(
        (30, 50),
        "Repayment: 36 monthly instalments.",
        fill="black",
        font=ImageFont.load_default(size=40),
    )
    data = io.BytesIO()
    image.save(data, format="PNG")
    with fitz.open() as doc:
        page = doc.new_page(width=750, height=90)
        page.insert_image(page.rect, stream=data.getvalue())
        pdf = doc.tobytes()
    result = client.post(
        "/api/upload", files={"file": ("synthetic.pdf", pdf, "application/pdf")}
    )
    assert result.status_code == 200
    assert result.json()["clauses"][3]["value"] == "36"


def test_partial_pdf_not_silently_accepted(monkeypatch):
    import documents

    monkeypatch.setattr(documents, "ocr", lambda image: "")
    with fitz.open() as doc:
        doc.new_page().insert_text((72, 72), "Repayment: 36 monthly instalments.")
        doc.new_page()
        pdf = doc.tobytes()
    assert (
        client.post(
            "/api/upload", files={"file": ("synthetic.pdf", pdf, "application/pdf")}
        ).status_code
        == 422
    )


def test_cors_and_validation():
    response = client.options(
        "/api/analyze",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in response.headers
    assert post("analyze", text="x" * 200001).status_code == 422
    assert (
        post(
            "calculate/emi", principal="1000", annual_rate="-18%", months=12
        ).status_code
        == 400
    )
    assert (
        post("calculate/emi", principal="1000", annual_rate="18%", months=0).status_code
        == 422
    )


def test_judging_path_without_optional_credentials(monkeypatch):
    monkeypatch.delenv("IDA_LLM_ENDPOINTS", raising=False)

    attempted = []

    def forbidden(*args, **kwargs):
        attempted.append(True)
        raise AssertionError("No-key judging path must not call a provider")

    monkeypatch.setattr(main, "request_completion", forbidden)
    assert client.get("/api/health").json()["ok"] is True
    for language in ("english", "tamil"):
        assert all(
            c["found"] for c in client.get("/api/sample/" + language).json()["clauses"]
        )
    assert (
        post("evaluate", answer="Monthly", question="How?", clause_id="emi").json()[
            "status"
        ]
        == "uncertain"
    )
    assert (
        post(
            "explain", clause_id="emi", clause_text="EMI: ₹500", clause_value="₹500"
        ).json()["configured"]
        is False
    )

    assert attempted == []
