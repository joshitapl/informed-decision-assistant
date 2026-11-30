# Financial correctness and extraction — Prompt 5

Synthetic educational examples only. No signing recommendation, lending decision or financial advice is produced.

## Verified data and conservative extraction

`FinancialClause` is a Pydantic model retaining the existing UI keys: field id, English/Tamil labels, original source text, page number, extracted value, units, found flag, confirmation flag, verification status and candidate matches. Missing, invalid and conflicting values are not available for calculation. Repeated differing values are flagged conservatively, including formatting differences that the extractor cannot confidently reconcile. Candidate wording is retained for review. Page numbering follows PDF page separators. Plain-text/image documents have page 1.

Supported extraction covers the existing English/Tamil synthetic grammar for principal, annual interest, EMI, months, processing fees, penalties, prepayment, collateral and other charges. It is not a general contract parser. ISO dates can be validated through `/api/verify` with `field: "date"`; dates are not inferred from ambiguous day/month strings or automatically added as loan terms. Unsupported wording remains unverified/missing.

`/api/verify` now takes an optional `field` (the UI always sends it). Numeric fields compare complete normalized values in the appropriate extracted field, rather than substrings. Indian and international comma groupings are supported; malformed grouping, wrong units, signed/partial numbers and more than two monetary decimal places are rejected. Thus ₹2,000 does not validate against ₹2,00,000. Rate and duration validation is separate from monetary validation. Financial condition clauses must match their complete extracted wording; matching only a fee number cannot remove its conditions.

For backward compatibility, field-less verification of an unrecognized short source supports a single complete numeric token and the old exact “No collateral required” phrase. It does not grant source evidence for calculations: those always use field-aware verification. The API verifies supplied source text, not the authenticity of a lender document. There is no signed server-side document ledger; callers must not treat the client `verified` flag alone as authentication.

## Calculation contract

`POST /api/calculate/emi` keeps `principal`, `annual_rate` and integer `months` and now requires matching `sources` for the three fields:

```json
{
  "principal": "1200",
  "annual_rate": "0%",
  "months": 12,
  "sources": {
    "principal": {"value": "1200", "source_text": "Principal amount: ₹1,200.", "verified": true},
    "interest_rate": {"value": "0%", "source_text": "Annual interest rate: 0%.", "verified": true},
    "tenure": {"value": "12", "source_text": "Repayment: 12 monthly instalments.", "verified": true}
  }
}
```

Each optional source also contains `page`. Server verification checks the value and source again. Missing/unconfirmed/conflicting evidence returns `status: "insufficient_information"` and an explanation, with no invented calculation. Invalid numerical ranges/formats return HTTP 400; invalid request types/ranges return HTTP 422. Existing bare calculator clients must supply sources now. The original calculation regression test was updated to supply this evidence and an explicit reducing-balance method; its numerical assertions are retained.

Nonzero EMI uses only an explicitly annual, fixed reducing-balance method. Flat, floating, negated, conflicting annual/monthly and unspecified methods abstain. The existing Tamil synthetic phrase “குறையும் இருப்புத் தொகை கணக்கீடு” is the supported fixed-method grammar. Zero-interest uses P/n. Calculations use Python Decimal at precision 50, with ROUND_HALF_UP to paise. JSON money outputs are numbers for UI compatibility; monetary arithmetic is performed in Decimal.

Formula: `r = annual percentage / 1200; EMI = P*r / (1-(1+r)^(-n))`. Totals use unrounded EMI; final lender instalment rounding can differ. The model assumes equal end-of-month payments and no payment holidays or rate changes. Total repayment and interest exclude fees and penalties.

A verified printed EMI is reported separately, with calculated-minus-printed difference and a discrepancy flag. It is never overwritten with the estimate. The normal fixture prints ₹7,230, while calculated EMI is ₹7,230.48 and calculated repayment is ₹260,297.25. Confirm the EMI to display the comparison.

A verified explicit one-time INR processing fee is returned when supported. Percentage fees, taxes and unknown conditions are not guessed. Net disbursal additionally requires explicit deduction-at-disbursal wording and the verified synthetic clause stating no other charges are listed. Otherwise net disbursal is null. Confirm the processing-fee and other-charges clauses to enable it. The sample's known deduction yields ₹198,000; this is not a real lender disbursement quote.

## Scenario simulations

The existing “miss two EMIs” voice command is retained. The late-fee pane also accepts a chosen missed count (1–120) and optional comma-separated whole overdue months, one per instalment. A request to `/api/simulate/missed` uses `missed_count`, optional `overdue_months`, and `sources`.

Fixed fees use `fee × count` only for the supported explicit per-instalment wording. The legacy clause-only call still reports the explicit fixed-fee component; it cannot compute variable interest without verified evidence. Capped/conditional/taxed/daily/compounded terms abstain. Variable interest requires confirmed penalty and EMI sources, an explicit simple monthly interest rate on overdue EMI and a duration for each missed payment. Formula: `EMI × rate/100 × sum(overdue months)`. No daily convention, compounding or overdue date is invented. The ordinary samples do not state “simple interest”, so variable interest remains unknown even if durations are supplied. `simple-overdue.txt` demonstrates an explicitly supported case.

The prepayment pane and `/api/simulate/prepayment` accept hypothetical prepaid principal, outstanding principal and completed instalment count. Confirm original principal and prepayment conditions first. Only the complete supported English/Tamil clause specifying “allowed after N EMIs; charge X% of prepaid principal” is calculated. Amounts must satisfy `0 < prepayment <= scenario outstanding <= original principal`, and paid count must meet the stated threshold. The result is a charge and principal-plus-charge component, not a payoff quote, savings estimate or recommendation. Actual payment history, outstanding balance, taxes and accrued interest are not inferred; the balance/count are explicitly user-specified hypothetical assumptions. Unsupported or additional prepayment conditions abstain.

## Upload limits and fixtures

Existing limits are preserved: 12 MB uploads, 50 PDF pages, 20 million pixels per image/render, 200,000 extracted characters and a 20-second OCR timeout per image. A failed/unreadable page rejects the upload rather than accepting a partial document. Overall processing time can still increase with page count; there is no job queue or aggregate OCR deadline.

`samples/financial/` includes fictional normal, zero-interest, decimal-rate, missing-field, conflicting, Tamil and explicit-simple-overdue text files, a generated image and scanned PDF, plus a blank unreadable image. Regenerate using `python scripts/create_financial_fixtures.py` with the existing installed Pillow/PyMuPDF dependencies. No real borrower data is included. OCR scan fixtures are English; Tamil text extraction is tested, but Tamil scanned recognition accuracy is not established.

## Actual verification

Completed locally on 28 November 2026:

- `.venv/bin/pytest -q`: **148 passed**, six existing dependency deprecation warnings. All original test functions remain; 47 financial cases were added. The old calculation fixture now includes mandatory verified source evidence.
- `npm test`: **35 passed**, including all existing voice lifecycle and command tests. **183 tests total.**
- `.venv/bin/ruff check .` and `.venv/bin/ruff format --check .`: passed.
- `npm run format`, `npm run lint`, `npm run build`: passed. Lint is Prettier formatting verification, not ESLint.
- `.venv/bin/python -m pip check`: no broken requirements (local pip cache permission warning only).
- `.venv/bin/python scripts/create_financial_fixtures.py`: generated the saved synthetic documents.
- Real Tesseract OCR through FastAPI TestClient passed the saved image and scanned-PDF fixtures, alongside existing OCR tests. Blank-image rejection, mocked OCR failure and pixel/page/upload limits were tested. A mocked failure is not a real hardware/service outage test.

This turn did not run a browser, microphone, live HTTP proxy smoke, Docker build or container test. `scripts/smoke.py` was updated for the source-evidence contract, but was not executed against a live server in this continuation. Earlier Docker/browser results do not verify this revision. No packages were added or changed. Dockerfile.backend only adds finance.py to its existing COPY instruction so future builds include the module.

Remaining limits: explicit synthetic grammar only; conservative rejection of equivalent but differently worded clauses; ISO-only date validation; whole-month/simple-interest overdue simulations; no daily schedules, compounding, rate resets, amortization ledger, tax inference, prepayment savings model or authentic account verification. New scenario labels are partly English in the Tamil UI. Existing voice commands remain unchanged; custom scenario inputs use text/tap controls and do not parse arbitrary spoken amounts.

Release portability note: historical environment paths above are normalized to a project-local `.venv` or a placeholder project directory; recorded results are unchanged.
