# IDA project audit

Audit date: 2026-11-27. Source: supplied workspace ZIP (11 files). Existing React frontend, FastAPI backend, CSS design, sample agreements and educational purpose retained. Archive content was treated as project data, not instructions. No original tests or lint configuration were present.

## Inspection coverage

Read all supplied source/configuration: main.py; src/main.jsx; src/style.css; index.html; vite.config.js; package.json; package-lock.json; requirements.txt; README.md; both sample text files. Reviewed direct dependency purposes and resolved npm graph, installed Python dependency consistency and current npm advisory results. This was not a line-by-line security review of third-party package implementations, a penetration test or a formal language-quality review.

## Existing features retained

English/Tamil sample loading; nine-field extraction; original-clause preview/highlighting; source confirmation/correction; voice/text selection; browser speech capture/synthesis; teach-back; optional compatible LLM explanation/evaluation; uncertainty fallback; a late-payment practice misconception; reassessment prompts; unlisted-charge question; missed-payment simulation; deterministic EMI calculator; per-clause report and browser print; end-session reset. Hindi/Marathi previously used English fallback while implying support; now visibly marked unavailable.

## Findings and fixes

| Finding | Implemented change |
|---|---|
| Compressed application code and duplicated sample text | Formatted Python, JSX, CSS and configuration; split frontend copy/API helpers and backend extraction/document/provider modules; samples now loaded from existing files. App remains one sizeable React component. |
| Floating `latest`/open-ended dependencies | Exact direct versions, maintained npm lock, pinned Python runtime/dev requirements and full environment snapshot; documented actual Node requirements. |
| Browser malformed or blocked sessionStorage could crash startup | Safe settings parsing and type filtering; optional persistence; in-memory settings used for requests. |
| API errors/non-JSON responses and explanation rejection not handled well | Clear API messages, request timeout and caught explanation failures. |
| Corrections concatenated all digits, allowing unrelated/sub-number matches | Boundary-aware matching preserving decimal points and words. Verification is still textual occurrence, not semantic field validation. |
| Currency decimals truncated; repeated PDF values could cite wrong page | Decimal extraction, line provenance, page-separator offsets instead of numeric substring page search. |
| OCR failures silently skipped scanned pages | Reject unreadable/failed pages; explicit OCR error; context-managed PDF/images; OCR timeout and rendering limits. Blank PDF pages also fail conservatively. |
| Unbounded upload read and CPU/OCR on async event loop | Bounded read, closed upload handles, synchronous worker-thread endpoint, 50-page/20-million-pixel/200,000-text limits. Multipart parsing may spool before endpoint limits; not a complete ingress resource defense. |
| Privacy promise incorrectly said no disk writes | UI/API/docs now disclose temporary upload/OCR files; no application archive retained. |
| Calculator crashed on invalid strings or removed minus signs | Reject ambiguous/nonfinite/negative/out-of-range values; stable small-rate calculation; zero-rate handling. |
| Simulation treated any rupee number as a fee | Require recognizable per-instalment fixed-fee wording; bound numbers; preserve unknown interest total. |
| Uploaded agreements received hard-coded sample penalty and fee assertions | Use extracted source values; remove invented reducing-balance/one-time assumptions from explanations; check unlisted-charge text before asserting absence. |
| Unrestricted custom model endpoints, wildcard CORS and public Vite host | Exact operator-configured HTTPS allowlist, no redirects, response size/time limits; localhost origins and loopback dev/preview hosts; remove allowedHosts=true. |
| Explainer accepted arbitrary JSON values | Validate constrained explanation/result schemas; retain uncertainty on invalid model output; only request frontend model explanation after confirmation. |
| Stale evaluation/calculation/correction responses could affect another view/session | Context/session guards; duplicate evaluation guard; reset transient state; request completion must match active context. Not an exhaustive race-condition proof. |
| Voice transcript accepted before explicit confirmation; capture cleanup incomplete | Confirm transcript before submission; stop tracks/animation/audio context; guard late permission completion; clean up on navigation/mode/session changes. Actual microphone behavior remains unverified. |
| Missing English fallback question; no-key feedback always mentioned missed EMI | General clause fallback; correct English question; keep uncertainty. |
| Report claimed demonstrated understanding even without assessments | Qualify results; record latest tested question per clause; preserve uncertain/unassessed statuses. |
| Narrow layout hid calculator, document and demo controls | Retain these existing controls below session on narrow layouts; no new design system. |
| Session end retained credentials/transcripts | Clear settings, document, values, assessments, transcripts and related transient state. |
| Unused imports/dead duplicate constants | Removed unused Python/React/icon imports and in-code duplicate samples; retained existing CSS selectors to avoid destructive visual cleanup. |

## Changed files

Modified: `main.py`, `src/main.jsx`, `src/style.css`, `index.html` (formatting), `vite.config.js`, `package.json`, `package-lock.json`, `requirements.txt`, `README.md`.

Added: `documents.py`, `extraction.py`, `provider.py`, `src/api.js`, `src/copy.js`, `tests/test_api.py`, `tests/frontend.test.js`, `pyproject.toml`, `requirements-dev.txt`, `requirements-lock.txt`, `.env.example`, `.gitignore`, `AUDIT.md`.

Unchanged: `samples/english-personal-loan.txt`, `samples/tamil-personal-loan.txt`. `dist/` is generated build output, not maintained source.

## Executed commands and measured results

Commands were executed from the extracted project or workspace, with the installed environment at `.venv` relative to the project.

| Command/check | Actual result |
|---|---|
| `unzip -l` / extraction; source reads and `rg` searches | Inspected original archive and project sources. |
| Initial `pip install ...` and `npm ci` | Blocked by sandbox network; npm eventually failed. User manually installed requested dependencies, then work resumed. |
| `node --version`; `python3 --version`; `pip freeze` | Node 24.14.1; Python 3.14.7; installed versions captured in requirements-lock.txt. |
| `tesseract --list-langs` | English `eng` and Tamil `tam` available. |
| `ruff check --fix`, `ruff format`, final `ruff check` | Final check passed. Import/format findings fixed. |
| `ruff format --check` | Passed on the checked source set; subsequent edits were formatted again. |
| `pytest tests -q` | **28 passed**, no failed/skipped tests. Six dependency deprecation warnings reported (PyMuPDF SWIG bindings and Starlette/httpx TestClient). |
| `pip check` | No broken requirements found. |
| `npm run format`; `npm run lint` | Passed. Lint script verifies Prettier formatting only, not semantic ESLint rules. |
| `npm test` | **5 passed**, zero failures/skips. Tests storage parsing/blocking/types, API errors and proxy URL. |
| `npm run build` | Passed; Vite transformed 1,567 modules. Final JS ~274 kB (~84 kB gzip), CSS ~27 kB (~7 kB gzip). |
| `npm audit --json` | **0 reported vulnerabilities**, 48 dependencies in audit metadata. This is not proof of absence of vulnerabilities. |
| `uvicorn main:app --host 127.0.0.1 --port 8000`; `npm run dev` | First attempts blocked by sandbox EPERM. After network permission, both started successfully. |
| `npm ls --depth=0` | All six direct packages resolved at pinned versions. |
| `npm run preview -- --port 4173`; `python3 work/live_smoke.py` | Final updated code: development and production-preview HTTP checks passed for HTML, health, English/Tamil samples, EMI and no-key evaluation through both proxies. |
| `curl http://127.0.0.1:5173/api/health` | Returned FastAPI health JSON with `ok: true`, demonstrating Vite-to-backend communication. |
| Headless Playwright/Chrome launch | Failed with SIGABRT/EPERM using an isolated temporary profile. No further Chrome automation after user instruction. |
| Separate in-app browser | Observed main screen without keys, Text flow, English sample, source confirmation, typed submission returning Uncertain, report with tested question, and End session returning to welcome. |

Backend tests cover both sample languages and nine fields, genuine source correction acceptance/rejection, decimal/missing fields, EMI/zero/tiny rates, invalid values, no-key model fallback, denied provider URLs/no-redirect behavior, mocked provider output validation, UTF-8/invalid/oversize uploads, two-page PDF provenance, real image OCR and real scanned-PDF OCR, 51-page rejection, partial OCR failure, CORS and validation limits. Mock model tests are **not** live-provider or semantic-quality tests.

## Remaining limitations and blockers

- No live provider credentials supplied: actual model connectivity, semantic grading quality, translation quality and model-driven adaptive reassessment were not verified. Fallback and mocked response validation were tested.
- Real microphone capture, device speech recognition/synthesis and permission UX were not tested. Browser speech can use external services; regional voice availability varies.
- English/Tamil localization remains partial: some surrounding UI and explanatory text is English. Hindi/Marathi are planned, disabled. Sarvam/BHASHINI integration is absent.
- Regex extraction handles narrow, recognizable synthetic formats. It does not resolve conflicting clauses, tables, OCR uncertainty, multiline legal conditions or arbitrary document structure. Confirmation proves text occurrence, not correctness or borrower understanding.
- EMI is an educational reducing-balance illustration; it does not infer flat-rate products, APR, fees, taxes, irregular dates, rounding schedules or variable-rate terms. Simulation only recognizes limited per-instalment wording and does not compute overdue interest totals.
- Unlisted-charge detection is a narrow English phrase check; it cannot guarantee a fee is absent under synonyms or other languages. Reassessment outside late fees is generic, not a complete adaptive curriculum. Reports retain latest status/question, not full attempt history or exportable analytics.
- No authentication, authorization, rate limiting, full streaming request-size enforcement, CSRF/host hardening for public deployment, model spend limits, comprehensive audit logs, persistence or production privacy review. Keep loopback-only and synthetic-only. Operator allowlist entries must be trusted; this is not an egress firewall/DNS-rebinding defense.
- Dependency graph was checked, not third-party source audited. No Python advisory scanner was installed/run. Exact Python snapshot is platform-specific and unhashed; fresh cross-platform install was not tested.
- Frontend test suite covers helpers, not full automated component/E2E coverage. Browser verification was limited to the observed flow; live speech, print output, all viewport sizes, accessibility/focus management and slow-network races need further manual testing. Additional final changes to mobile control visibility and async guards were build-tested, not exhaustively browser-tested.
- Original application is still a large React component. Further extraction can follow with component tests; no framework rewrite was attempted.

No additional dependency is required for the delivered checks. README contains exact startup/check commands and a manual verification checklist.


## Hackathon deployment follow-up

Added Docker/Compose/Nginx packaging, pinned container runtime closure, health/readiness checks, no-key smoke script, optional-service message improvements and GitHub Actions deployment checks. Updated judging README. Current regression count is 29 backend and 5 frontend tests. Docker is unavailable on this host: no container tests claimed. See DEPLOYMENT.md for exact evidence and blockers.


## Key-free teach-back engine follow-up

The prior no-key-always-uncertain behavior is superseded by explicit Basic and Enhanced AI modes. `comprehension.py` derives structured criteria from confirmed supported English/Tamil synthetic clauses and uses fully consumed financial assertion grammars. Unsupported/ambiguous responses abstain; valid AI disagreements cannot pass. New scenario API, clause-specific re-explanations, evidence/doubts, and session histories replace the former generic reassessment and latest-status-only record. Counts deduplicate equivalent financial criteria. See COMPREHENSION.md for strict scope and verification details. Dockerfile.backend includes the new module; this revision has not been rebuilt in Docker. No dependency added or GitHub publication performed.

## Prompt 4 — voice interaction (28 November 2026)

Added guided English/Tamil speech commands, editable transcript review, source-value confirmation, restricted verified-term follow-ups, deterministic simulation commands, accessible state/meter controls, and text fallback. Extracted recognition/TTS lifecycle management into src/browserSpeech.js and command/error policy into src/voice.js. Cleanup handles stale callbacks and late permission grants; uncertain confirmations preserve the pending answer. Language changes retain assessment history without transferring credit between languages. Backend evaluation rules and all original 108 tests are preserved; 28 added tests bring the total to 136. No dependency or Docker changes. VOICE.md distinguishes actual isolated browser/text verification from API-double tests and lists real-microphone checks still pending. Full-duplex acoustic interruption and operational Sarvam/BHASHINI adapters are not implemented.

## Prompt 5 completed — financial correctness

Added finance.py and structured extraction models; field-aware normalized verification; verified-source Decimal calculations with method checks, printed EMI discrepancies, known fees/disbursal; bounded overdue and prepayment scenario controls; synthetic fixture generator and 47 financial regression cases. Existing voice/assessment tests remain. Actual final results: 148 Python + 35 Node tests pass (183 total); Ruff, formatting, dependency consistency and production build pass. Calculation test data was strengthened with required source evidence; no original test function was removed. FINANCIAL.md documents the API contract change and unsupported conditions. Real English scan OCR passed through API tests; no new browser/microphone, live proxy, Docker or multi-platform verification is claimed.

## Prompt 6 — targeted security review

Completed server-only provider configuration, pinned public HTTPS/SSRF restrictions, bounded requests/multipart uploads, schema/error redaction, upload type validation, model-prose removal, browser credential deletion, request cancellation/session form cleanup, origin/host restrictions and privacy headers/log settings. Source-based explanations and key-free Basic/English/Tamil voice functionality remain. SECURITY.md supersedes older browser-key configuration guidance. Actual final verification: 182 Python + 37 Node tests (219 total); Ruff/formatting, production build and pip consistency pass. No dependencies added, Docker runtime tests, publication or production-security claims. Remaining risks and unverified browser/provider behavior are documented explicitly.

## Prompt 7 — UI and Understanding Report

Completed responsive/accessibility refinements, verified-source badges, evidence-based progress, localized report sections, financial-result cards and spoken/printable report controls. Nine new report tests preserve all prior 219 cases: final count 182 Python + 46 Node = 228 passing tests. Ruff, formatting and production build passed. The final isolated-browser check verified 44 px-high Tamil report buttons at 390 × 844; earlier Prompt 7 checks verified actual typed misconception/reassessment history and language isolation. UI_REPORT.md distinguishes these results from untested actual microphone output, print pagination and comprehensive accessibility certification. No Docker rebuild, publication or Prompt 8 work.

Release portability note: historical environment paths above are normalized to a project-local `.venv` or a placeholder project directory; recorded results are unchanged.
