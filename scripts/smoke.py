"""HTTP checks against the real application/proxy; no keys or third-party services."""

import json
import sys
from urllib.request import Request, urlopen


def verify(base):
    def call(path, data=None):
        request = Request(
            base + path,
            data=json.dumps(data).encode() if data is not None else None,
            headers={"Content-Type": "application/json"},
        )
        with urlopen(request, timeout=15) as response:
            return json.load(response)

    with urlopen(base + "/", timeout=15) as response:
        html = response.read().decode()
        assert '<div id="root"></div>' in html, "Missing React mount"
        assert "IDA" in html, "Missing application title"
    assert call("/api/health")["ok"] is True
    for language in ("english", "tamil"):
        sample = call("/api/sample/" + language)
        assert len(sample["clauses"]) == 9
        assert all(clause["found"] for clause in sample["clauses"])
        assert sample["text"].strip()
        clauses = {clause["id"]: clause for clause in sample["clauses"]}
        for clause in clauses.values():
            assert (
                call(
                    "/api/verify",
                    {
                        "value": clause["value"],
                        "original_clause": clause["source_text"],
                        "field": clause["id"],
                    },
                )["accepted"]
                is True
            )
        calculation = call(
            "/api/calculate/emi",
            {
                "principal": clauses["principal"]["value"],
                "annual_rate": clauses["interest_rate"]["value"],
                "months": int(clauses["tenure"]["value"]),
                "sources": {
                    k: {
                        "value": c["value"],
                        "source_text": c["source_text"],
                        "verified": True,
                    }
                    for k, c in clauses.items()
                },
            },
        )
        assert calculation["emi"] == 7230.48
        simulation = call(
            "/api/simulate/missed",
            {
                "clause_text": clauses["late_fee"]["source_text"],
                "missed_count": 2,
            },
        )
        assert simulation["fixed_fee_total"] == 1000
        assert simulation["monthly_interest_percent"] == 2
        assert simulation["interest_total"] is None
        principal = clauses["principal"]
        response = call(
            "/api/evaluate",
            {
                "answer": (
                    "I borrow ₹200000"
                    if language == "english"
                    else "நான் ₹200000 கடன் வாங்குகிறேன்"
                ),
                "clause_id": "principal",
                "clause_text": principal["source_text"],
                "clause_value": principal["value"],
                "verified": True,
                "language": "en" if language == "english" else "ta",
                "mode": "basic",
            },
        )
        assert response["status"] == "correct"
        assert response["mode"] == "basic"
        assert response["demonstrated"] is True
    assert (
        call(
            "/api/evaluate",
            {
                "answer": "I repay monthly",
                "question": "How?",
                "clause_id": "emi",
            },
        )["status"]
        == "uncertain"
    )
    assert (
        call(
            "/api/explain",
            {
                "clause_id": "emi",
                "clause_text": "EMI: ₹500",
                "clause_value": "₹500",
            },
        )["configured"]
        is False
    )
    print(
        "PASS: HTML, health, English/Tamil samples, source verification, EMI, missed payments, no-key evaluation/explanation"
    )
    print("HTTP checks do not verify browser rendering or microphone access.")


if __name__ == "__main__":
    verify(sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:8080")
