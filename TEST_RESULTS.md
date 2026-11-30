# Final integration verification — 28 November 2026

Feature development is frozen. No application changes were made during this verification. No submission-blocking code defect was established. Verification is **incomplete because the Docker build could not retrieve base-image metadata**; real microphone/spoken-output acceptance also requires human participation.

## Final local checks — passed

Commands executed from the application directory:

```sh
.venv/bin/pytest -q
.venv/bin/ruff check .
.venv/bin/ruff format --check .
npm run lint
npm test
npm run build
.venv/bin/python -m pip check
```

- Python: **182 passed**, six existing dependency deprecation warnings.
- Node: **46 passed**, including security, voice lifecycle and report tests.
- Total: **228 passing tests**, unchanged from Prompt 7.
- Ruff and Python formatting verification: passed.
- Prettier formatting verification: passed (not ESLint).
- Vite production build: passed, 1,573 modules; JS asset `index-wt6v7-zJ.js`, matching the final Prompt 7 build.
- Installed Python dependency consistency: no broken requirements. A local pip cache permission warning did not affect the result.

## Packaging inspection — passed static checks

- Backend Dockerfile copies all current application Python modules: main.py, documents.py, extraction.py, provider.py, comprehension.py, finance.py and security.py, plus synthetic samples.
- Runtime packages are installed from requirements-container.txt. Imported third-party libraries are covered by that runtime dependency set. Tesseract and eng/tam language packs are explicitly installed and checked during the image build.
- Frontend Dockerfile copies package.json/package-lock.json, runs npm ci, copies all of src (including report and financial-result components), and builds the production bundle. Nginx serves the resulting dist directory.
- Docker ignores exclude dependency directories, tests, caches and real environment files; required application modules and fixtures are not excluded.
- Frontend proxy uses backend:8000 over the Compose service network. Backend is unpublished; frontend exposes localhost:8080. Health checks and backend service_healthy dependency are present.
- Key-free `docker compose config --quiet`: passed. This is configuration validation, not successful image/runtime verification.

## Docker attempt — blocked, not passed

Attempted with all optional provider credentials/configuration explicitly blank and port 8080:

```sh
IDA_LLM_ENDPOINTS='' IDA_LLM_ENDPOINT='' IDA_LLM_API_KEY='' \
IDA_LLM_MODEL='' IDA_PUBLIC_ORIGIN='' IDA_PORT=8080 \
docker compose up --build -d --wait --wait-timeout 240
```

Initial Docker API socket access was denied by the sandbox. Targeted socket/network permission was granted. The first build then failed writing Docker Buildx activity metadata under ~/.docker/buildx. Retried with BUILDX_CONFIG pointing to a new temporary directory under /tmp, leaving the personal Docker configuration unchanged.

The retry reached Docker BuildKit, read both Dockerfiles and attempted Docker Hub base-image metadata retrieval. It failed on `docker.io/library/nginx:1.28.0-alpine` with `DeadlineExceeded: context deadline exceeded`; Python and Node metadata fetches were cancelled. The remaining command was interrupted after that error. The root cause of the registry timeout was not established; it is not evidence that the image tag is invalid or the application code is broken.

`docker compose ps --format json` returned no services after the failed attempt. Therefore this revision's container build, service health, Nginx configuration, OCR inside containers, frontend/backend connectivity at localhost:8080 and complete browser workflow under Docker **remain unverified**. No successful Docker result is claimed. The earlier user-reported Apple Silicon build/health/shutdown results in DEPLOYMENT.md concern an older revision and are not substituted for this attempt.

## Reused workflow evidence

Prompt 7's fresh local 5174/8001 proxy smoke passed HTML/health, English/Tamil sample extraction, source confirmation, deterministic EMI/missed-payment calculations, no-key evaluation and source explanations. Current regression tests cover extraction/verification, misconception handling, reassessment, missing/ambiguous values, flexible simulations and report evidence.

Prompt 7's isolated in-app browser verified a synthetic principal misconception (`I borrow ₹2000`), reassessment (`I borrow ₹200000`), report history showing both attempts and one demonstrated criteria set, verified-source badges, text entry and English/Tamil switching without transferring assessment credit. The last focused check verified Tamil mobile report buttons at 390 × 844. These are genuine local browser/text checks; they are not microphone or Docker checks. They were not repeated in this final verification because application code is unchanged.

## Resume Docker verification after the registry issue clears

Run from the application root with Docker Desktop running. These are **pending commands**, not passed checks:

```sh
IDA_LLM_ENDPOINTS='' IDA_LLM_ENDPOINT='' IDA_LLM_API_KEY='' \
IDA_LLM_MODEL='' IDA_PUBLIC_ORIGIN='' IDA_PORT=8080 \
docker compose up --build -d --wait --wait-timeout 240

docker compose ps
curl --fail http://localhost:8080/api/health
python3 scripts/smoke.py http://localhost:8080
docker compose exec -T frontend nginx -t
docker compose exec -T backend tesseract --list-langs
```

Use the already-existing smoke script; no new demo script was created. Do not share real credentials or environment dumps. If metadata retrieval keeps timing out, check Docker Desktop's network/proxy/VPN/registry connectivity before repeating builds. Once verification is finished, `docker compose down` stops the services.

At http://localhost:8080, use Text mode and the synthetic sample. Confirm the principal against its source, enter the deliberately wrong principal answer above, reassess with the correct answer, inspect both attempts in the report, switch English/Tamil and back, and calculate only after confirming the required source inputs. A missing optional value must remain unknown. This is the pending Docker-browser check, distinct from the previously passed local workflow.

## Human microphone and spoken-output acceptance — pending

Use an isolated browser profile, localhost or HTTPS, and synthetic examples only. Do not use or disrupt a personal Chrome session. No microphone permission was granted or audio fabricated during this verification.

1. **English output/input:** click Start voice guide; explicitly allow the microphone when prompted. Confirm audible onboarding. Say “English”, “load sample”, then “begin”. Check that the input meter responds to your own speech and returns to zero in silence. Record browser, OS and device.
2. **Review-before-assessment:** confirm the source value; speak an answer with an amount. Verify the real transcript is editable and is not assessed before you confirm it and request “check my understanding”. Try one unclear amount or percentage; it must require review, not silent acceptance.
3. **Interruption and cleanup:** while speech is audible, tap Interrupt and speak. Confirm the old speech stops; then use Stop voice and Text. Check that the OS/browser microphone indicator clears. This is tap interruption, not a claim of always-on acoustic barge-in.
4. **Tamil:** switch to தமிழ் without resetting the document. Check audible Tamil explanation and commands such as “மீண்டும்”, “மெதுவாக”, “அடுத்து” and “அறிக்கை”. Inspect the actual Tamil transcript before confirming. Missing Tamil voices or poor pronunciation are a device limitation, not a passing result.
5. **Fallback:** deny/revoke microphone permission for this isolated profile, or try two silent/noisy turns. Check the error message, usable text/tap fallback and retained progress. Restore permission only if you want to continue.
6. **Report and end:** choose Read report aloud; compare spoken content with the recorded evidence. Stop playback, inspect print preview without sending it to a printer, then End Session. Check that source text, answers and report history disappear and microphone activity stops. Exported reports are not erased by End Session.

For each item report PASS/FAIL/NOT TESTED plus browser/device and what you observed. Unknown confidence and unsupported browser recognition may require tap confirmation by design. Do not substitute manually typed answers or test doubles for successful microphone capture. Print pagination, screen-reader coverage, live cloud-provider behavior and a full cross-device matrix remain outside the completed checks.

No new features, dependency changes, UI redesign, broad audit, pitch/deck work, GitHub publication or subsequent prompt work were performed. Existing security and financial limitations remain documented in SECURITY.md and FINANCIAL.md. The existing Prompt 7 ZIP was not regenerated because this task requested verification only; TEST_RESULTS.md is saved in the workspace application directory.

## Subsequent manual Docker verification — user-reported success

The user subsequently verified the current application on an Apple Silicon Mac:

- `docker compose config --quiet` passed.
- `docker compose up --build` succeeded.
- Backend and frontend containers are both running and healthy.
- `http://localhost:8080/api/health` returned `ok: true`.
- The application home screen loaded successfully.

These results are attributed to the user's manual verification; the agent did not independently observe that run or receive its raw logs. They resolve the prior build/startup/health blocker for that reported host. The earlier failed agent build remains historical evidence, not the final Docker status. The previously completed 228 automated tests remain the latest regression result; no tests or Docker build were repeated for release packaging.

Actual microphone/spoken-output testing and the complete manual workflow remain pending and will be performed independently by the teammate. Successful startup is not evidence that these pending checks passed. No separate Windows, Linux or AMD64 runtime verification is claimed. The release folder includes this file and the existing synthetic test fixtures; no credentials are required for Basic mode.

Release portability note: historical environment paths above are normalized to a project-local `.venv` or a placeholder project directory; recorded results are unchanged.

## Final source release

The subsequent release-packaging task produced `IDA-GitHub-Ready/` and `IDA-GitHub-Ready.zip`, including this evidence. The earlier statement about not regenerating the Prompt 7 ZIP refers to that prior verification task. See RELEASE_MANIFEST.md for completeness checks and source-line counting. No regression or Docker rerun was performed for packaging.
