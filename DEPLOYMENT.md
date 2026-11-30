# Deployment verification — 2026-11-27

## Implemented

Dockerfile.backend (Python/FastAPI, local Tesseract eng/tam, bounded non-root API); Dockerfile.frontend (npm ci production build, Nginx); root docker-compose.yml; deploy/nginx.conf; build/Git exclusions; runtime dependency pins; safe optional environment template; health checks; backend readiness dependency; scripts/smoke.py; no-key GitHub Actions Compose check; judging/startup/shutdown/troubleshooting documentation. Existing React/FastAPI app preserved.

The repository root for publication is this directory. No public repository URL or Git remote was supplied; no GitHub repository was created, pushed or published.

## Current Docker verification status

**User-reported manual verification on 2026-11-27:** Docker Compose was successfully tested outside the agent sandbox on the user's Apple Silicon M4 Mac. The user reported:

- Both images built successfully in **43.2 seconds**.
- The backend became **healthy**.
- Nginx started successfully.
- Repeated API health checks returned **HTTP 200**.
- Docker Compose shutdown succeeded.

These results are attributed to the user's manual verification; the agent did not independently observe the container run or receive its raw logs. The reported checks establish successful image builds, backend readiness, Nginx startup, API health responses and shutdown on that host. They do not establish that the full browser learning workflow passed.

The CLI previously reported Docker 29.9.3 (`darwin/arm64`, context `desktop-linux`) and Docker Compose v5.7.1. The agent independently ran `IDA_LLM_ENDPOINTS='' docker compose config --quiet` successfully. Its earlier daemon-access attempt was blocked by sandbox socket permissions; that historical restriction does not negate the user's subsequent successful manual run.

The command provided for the manual no-key verification was:

```bash
cd path/to/IDA-GitHub-Ready
IDA_LLM_ENDPOINTS='' docker compose up --build -d --wait --wait-timeout 240
```

**Still unverified under Docker:** the complete browser learning flow at `http://localhost:8080`, including synthetic sample loading, source confirmation, no-key assessment, calculation/simulation, report and session reset. Execution of the expanded `scripts/smoke.py`, explicit `nginx -t`, and runtime OCR checks inside the containers has not been reported. No success is claimed for those checks or for a separate AMD64 host.

Docker Desktop is currently **closed**, as reported by the user. No build was repeated and no further Docker socket access was requested for this documentation update. Existing application code and tests were preserved. No GitHub publication or Prompt 3 work has been performed.

Compose intentionally needs no .env or credentials. Image and package downloads occur during build; no LLM service, GPU, cloud account, or model download is part of startup. The installed PyMuPDF package's transitive dependencies are preserved in the runtime lock rather than silently removed. No external model/layout feature is invoked by IDA.

## Reproducibility limits

Exact npm graph and Python runtime package versions are committed. Container base images use explicit version tags; apt repositories/base tags are not immutable snapshots and package hashes are not locked. Runtime closure was generated from the audited macOS Python 3.14 environment; the user subsequently reported successful Docker image builds on the Apple Silicon M4 host. This validates that reported build environment, not every platform. Separate AMD64 builds and a full multi-architecture test matrix remain unverified. See README for network, OCR, dependency and port troubleshooting.

## Checks actually completed for this deployment change

- `ruff format`, `ruff check`: passed.
- `pytest outputs/ida/tests -q`: 29 tests passed; six existing dependency deprecation warnings. Added explicit assertion that the no-credential judging path never calls the provider adapter.
- `npm run format`, `npm run lint`, `npm test`, `npm run build`: passed; five frontend utility tests, successful Vite production bundle. The lint script is formatting verification.
- Parsed Compose and GitHub Actions YAML with installed PyYAML; checked expected services, Dockerfile paths, unpublished backend and service_healthy dependency. This is not Docker schema validation.
- Initial HTTP smoke attempts were blocked by sandbox network permissions. After permission was granted, `python3 scripts/smoke.py http://127.0.0.1:5173` and the same check against port 4173 both passed against the local development/production-preview servers, without optional credentials in requests.
- Separate in-app browser at production-preview port 4173: main screen rendered, Text/Get started worked, synthetic sample loaded with all nine clauses and source preview. No personal Chrome session was used. These are non-container browser results. The later user-reported Docker build/startup/health checks are recorded above; the port 8080 browser workflow remains unverified.

No real credential was added. No additional application package is required. The user-reported Compose build, startup, API health and shutdown checks passed; the full Docker browser workflow and additional container checks remain pending. GitHub publication is explicitly deferred by the user.

## Verification continuation after Docker installation

Re-ran Compose configuration validation, Ruff, Ruff formatting verification, all 29 backend tests, all 5 frontend tests, pip dependency consistency, Prettier lint and the Vite production build: all passed. Six existing Python dependency deprecation warnings remain. Expanded scripts/smoke.py to check source confirmation, EMI and missed-payment simulation for both synthetic sample languages; container execution of these added smoke checks is pending.


## Subsequent comprehension-engine change (not a new Docker verification)

Basic key-free evaluation now supports explicit answers against confirmed source-derived criteria. Enhanced AI is optional and requires agreement with deterministic checks; unavailable providers transparently fall back to Basic. The previous no-key blanket uncertainty behavior in earlier verification describes the earlier revision only. `Dockerfile.backend` now copies `comprehension.py`, and `scripts/smoke.py` includes real no-key successful principal evaluations in English and Tamil. Local backend/frontend tests and the Basic browser reassessment flow were exercised; Docker Desktop was not started or rebuilt and the user's earlier Docker results must not be treated as verification of this new revision. See COMPREHENSION.md.

## Subsequent voice interaction change (28 November 2026)

Prompt 4 adds the browser speech lifecycle adapter and guided English/Tamil workflow without dependencies, Docker configuration changes or mandatory credentials. Local verification: 101 Python and 35 Node tests passed; Ruff, Prettier, Vite build and the English/Tamil HTTP smoke checks passed. The isolated non-container browser verified source confirmation, a typed assessment, a supported follow-up and language/history retention. See VOICE.md for exact commands and evidence. Real microphone recognition and full hands-free operation remain unverified. Docker Desktop was not accessed and no rebuild was attempted; earlier user-reported Docker checks do not verify this revision.

## Prompt 5 financial changes — no Docker rebuild

finance.py is included in the backend Dockerfile COPY list. No image build, daemon access or deployment was performed. Local checks passed: 148 Python tests, 35 Node tests, Ruff/format checks, pip consistency and Vite production build. The smoke script now sends field ids and verified sources, but was not rerun against a live proxy in this continuation. FINANCIAL.md records exact verification and conservative calculation limits. All prior Docker evidence remains historical, not validation of this revision.

## Prompt 6 security changes — no container verification

Server provider environment variables and optional IDA_PUBLIC_ORIGIN now pass only to the backend. Dockerfile.backend includes security.py. Nginx configuration adds privacy/security headers and disables access logs; no image rebuild, nginx runtime test or Docker access occurred. Local verification: 182 Python + 37 Node tests, formatting, Ruff, Vite build and dependency consistency passed. Use SECURITY.md for the server-only credential setup and risks; previous browser-key guidance is obsolete. Public deployment remains unauthenticated unless an operator adds an access gateway.

## Prompt 7 UI changes — local verification only

Frontend/report changes passed 182 Python and 46 Node tests, Ruff/formatting and production build. The local 5174/8001 proxy smoke and isolated browser checks are recorded in UI_REPORT.md, including the final mobile report button fix. Temporary verification servers/configuration were removed after use. No Docker rebuild or container verification was performed; historical container results do not verify this revision.

Release portability note: historical environment paths above are normalized to a project-local `.venv` or a placeholder project directory; recorded results are unchanged.
