# IDA — Informed Decision Assistant

A voice-first educational prototype for understanding **synthetic personal-loan agreements**, using React, FastAPI, deterministic financial calculations and English/Tamil explanations. IDA is not financial/legal advice, a lending decision or a recommendation to sign an agreement.

## IDA: voice-first AI learning in six languages

IDA is now one interactive AI screen with four tabs, all usable by voice or text in English, Hindi, Tamil, Telugu, Kannada and Malayalam:

- **Talk**: ask anything about the document and hear the answer, including "what if I skip 3 months?" stories.
- **Key terms**: the amount, rate, EMI, tenure, fees, penalty, prepayment, collateral and other charges IDA found, each with its original wording and page. Confirm or edit a value (checked against the original clause), ask IDA to **Explain** it, or **Quiz me** on it.
- **What if?**: EMI, missed-payment and prepayment calculators using your confirmed terms (exact maths in code), with an "Explain this to me" button that has IDA speak the result in your language.
- **My progress**: a practice quiz where IDA asks a real-life scenario question about each term, listens to your spoken answer, judges it with encouraging feedback and hints, and tracks what you understand. Read the report aloud, or print or save it as PDF.

During practice you can say _hint_, _skip_, _try again_ or _stop_, or tap the buttons. Upload a document, paste text, or use the English or Tamil sample.

The older step-by-step "classic" learning mode has been removed; its features live in the tabs above. Its rule-based endpoints (`/api/explain`, `/api/scenario`, `/api/evaluate`) remain in the backend but the app no longer uses them.

### Setup details

The app now opens on **Talk to IDA**: tap the mic and speak (or type) in **English, Hindi, Tamil, Telugu, Kannada or Malayalam**. IDA explains the loaded document in simple words, answers any question from it, and tells short "what if" stories such as _"What happens if I skip three months?"_ using rupee figures computed in code from the document's own terms. It keeps listening after each reply (switch off with "Keep listening"), and you can tap the mic to interrupt it.

Understanding free speech in six languages needs an AI model, so this feature requires a key. Without one, the screen still opens and tells you so. Set it in a `.env` file next to `docker-compose.yml` (never in source code). Any OpenAI-compatible HTTPS provider works; example for Google Gemini (has a free tier):

```sh
IDA_LLM_ENDPOINTS=https://generativelanguage.googleapis.com/v1beta/openai
IDA_LLM_ENDPOINT=https://generativelanguage.googleapis.com/v1beta/openai
IDA_LLM_MODEL=gemini-2.5-flash
IDA_LLM_API_KEY=your-key
```

**Natural AI voice and hearing.** With a Gemini endpoint, IDA also speaks with Google's AI voice and understands your speech through the AI, so Tamil, Hindi, Telugu, Kannada and Malayalam sound the same on every computer and need no Windows voice packs. A "Natural AI voice and hearing" checkbox appears under the mic (on by default); if the AI voice fails, IDA falls back to the browser voice. Your spoken text and recordings are sent to Google, so use only sample or synthetic documents. **Voice check** (link at the top of the Talk screen) tests the microphone, AI hearing, the AI voice in each language and the browser voices, and shows the exact reason when something fails. If the default voice model has been retired, IDA looks up a working one automatically unless you pin `IDA_TTS_MODEL`. Optional `.env` settings: `IDA_TTS_MODEL` (default `gemini-3.1-flash-tts-preview`), `IDA_TTS_VOICE` (default `Kore`), `IDA_STT_MODEL` (default: your `IDA_LLM_MODEL`). If a log line says HTTP 404 for speech, the model name has been retired; set a current one.

Then run `docker compose up --build`. Use Chrome or Edge for the microphone; install the language's voice in your OS if speech output is silent (Windows: Settings → Time & language → Speech). Voice quality and recognition accuracy vary by device and language. Have a native speaker review the financial wording before relying on it. To add a language, add one entry to `LANGUAGES` in `talk.py` and one to `talkLanguages`/`talkText` in `src/talkCopy.js`.

## Install Docker

Only Git and Docker with the Compose plugin are needed for the container workflow. You do **not** need host Python, Node.js, Tesseract, API keys, cloud accounts or downloaded LLM models.

| System  | Installation and preparation                                                                                                                                                                                                                                                                    |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows | Install Docker Desktop for Windows. Enable its WSL 2 backend and Linux containers; complete any requested WSL setup/restart. Start Docker Desktop and wait until its engine is running. Use PowerShell or a WSL terminal for the commands below. Install Git for Windows if cloning.            |
| macOS   | Install Docker Desktop for your CPU: Apple Silicon or Intel. Start it and complete first-run setup. Use Terminal. Apple Silicon build/startup/health was manually verified by the project owner.                                                                                                |
| Linux   | Install Docker Engine and the Docker Compose plugin using your distribution's Docker installation instructions. Start the Docker service (`sudo systemctl start docker` on systemd distributions). Ensure your account can access Docker, or prefix Docker commands with `sudo` where required. |

Check the installation:

```sh
docker version
docker compose version
```

Use `docker compose` (the plugin), not the legacy `docker-compose` executable. First build requires internet access for base images, package registries and OCR language packages.

## Clone or extract, then start

The repository has not been published by this preparation task. Replace `REPOSITORY_URL` with the actual GitHub URL supplied with the submission; it is a placeholder, not a working repository address.

```sh
git clone REPOSITORY_URL ida
cd ida
docker compose up --build
```

Alternatively, extract `IDA-GitHub-Ready.zip` and open a terminal inside the extracted `IDA-GitHub-Ready` folder, which contains `docker-compose.yml`. Run the same Compose startup command there.

**Single application URL: http://localhost:8080**

Wait until both services are healthy. No `.env` file is needed; optional provider variables default to blank. Keep them blank for key-free operation. If your shell already contains `IDA_LLM_*` variables from another setup, unset them or set them to empty before the run. Do not add credentials to source files.

For background startup and checks, use these commands on Windows, macOS or Linux:

```sh
docker compose up --build -d --wait --wait-timeout 240
docker compose ps
```

Open `http://localhost:8080/api/health` in a browser; expect `"ok": true`. Frontend requests go through Nginx to `backend:8000`; the backend is not separately published to the host.

Stop and restart:

```sh
docker compose down
docker compose up -d
```

For foreground mode, Ctrl+C stops the attached run. End Session in the app clears its current document/assessment state; stopping containers does not erase exported reports or browser memory securely.

## Key-free learning workflow

1. Choose English or Tamil. Text mode is available without microphone access.
2. Load the synthetic sample, or upload a supported fictional PDF, PNG, JPEG or UTF-8 text file.
3. Compare extracted terms with the original source and confirm them. Unsupported, missing or conflicting values remain unverified.
4. Read/listen to the explanation and answer the displayed scenario. In the English sample's principal scenario, `I borrow ₹200000` matches the source; an incorrect amount is a misconception. This demonstrates only that tested scenario.
5. Review feedback, explanations and reassessment. The report retains demonstrated evidence, earlier misconceptions, unresolved doubts and attempt history without inventing a comprehension percentage.
6. Confirm principal, annual interest and tenure before calculating EMI. Confirm printed EMI and fee clauses for comparisons and other available results. Simulations disclose assumptions and keep missing information unknown.

For voice, choose **Start voice guide** and allow the microphone explicitly. Use next, previous, repeat, slower, explain again, confirm, skip and show report. Tap **Interrupt and speak** to stop playback before speaking. Review/edit the actual transcript before assessment. Browser recognition may use the browser vendor's online service even though IDA requires no speech API key. Tamil voice availability and recognition accuracy depend on the browser/OS/device; text/tap fallback remains available. Hindi, Marathi and arbitrary code-mixed recognition are not supported.

## Verification status

- **228 automated tests passed:** 182 Python and 46 Node tests. Formatting, Ruff and production build passed.
- The owner manually verified Compose configuration, image build, both containers healthy, API health and home-screen loading on Apple Silicon.
- Actual microphone/spoken-output tests and the complete manual workflow remain pending with the teammate. These are not claimed as passed.
- Windows, Linux, Intel/AMD64, printer output and comprehensive accessibility/device compatibility have not been independently validated.

[TEST_RESULTS.md](TEST_RESULTS.md) contains evidence attribution, earlier failed attempts, reused workflow evidence and the pending human checklist. No production-security or regulatory-compliance claim is made.

## Troubleshooting

| Symptom                                   | Action                                                                                                                                                                                                               |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker daemon unavailable                 | Start Docker Desktop or the Linux Docker service; rerun `docker version`.                                                                                                                                            |
| Permission denied on the Docker socket    | Check local Docker access permissions. Docker access is privileged; follow your host's setup policy rather than exposing the socket publicly.                                                                        |
| Registry timeout / image metadata failure | Check Docker Desktop/network/proxy/VPN connectivity and retry the build. This occurred during agent verification; the owner's later manual build succeeded.                                                          |
| Port 8080 occupied                        | Stop the other listener, or copy `.env.example` to `.env`, set `IDA_PORT=8081` and `IDA_PUBLIC_ORIGIN=http://localhost:8081`, then restart. Use that chosen URL consistently. Default judging URL remains port 8080. |
| Backend starting / 503                    | Check `docker compose ps` and `docker compose logs --tail=100 backend frontend`. Never share credentials, environment dumps or borrower data.                                                                        |
| `--wait` not recognized                   | Use a Compose version with wait support, or use `docker compose up --build` and inspect `docker compose ps`.                                                                                                         |
| OCR unavailable / unreadable scan         | Use a clear synthetic scan or text sample. Container builds install English/Tamil Tesseract packs; unreadable pages are rejected rather than silently omitted.                                                       |
| Voice unavailable                         | Use text/tap controls; check browser/OS permissions and installed voices. Remote hosting requires HTTPS for microphone access.                                                                                       |
| Calculation unavailable                   | Confirm all required sources and use a supported interest method. Do not invent missing fees, dates or balances.                                                                                                     |

## Optional Enhanced AI and privacy

Basic mode needs no provider. Enhanced AI is operator-configured through `IDA_LLM_ENDPOINT`, the exact `IDA_LLM_ENDPOINTS` allowlist, `IDA_LLM_MODEL` and `IDA_LLM_API_KEY`. Configure secrets only in the backend process environment or an ignored local environment file. Never use `VITE_*`, browser storage, Docker build arguments or committed keys. `.env.example` contains blank safe defaults. Enhanced failure falls back to disclosed Basic mode; AI/deterministic disagreement stays uncertain.

Read [SECURITY.md](SECURITY.md) before public hosting. There is no built-in authentication or per-user provider quota; restrict public access before enabling paid AI. Use synthetic data only. Documents and answers are transient application data, but OCR may use temporary files and external speech/AI providers have their own retention policies. Printed/saved reports can contain learner answers.

## Developer checks (optional)

The container workflow above is preferred for reproducibility. Local development uses Python 3.14, a Node version supported by package.json (the container pins Node 24.14.1), and Tesseract with English/Tamil packs for OCR tests.

macOS/Linux:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
npm ci
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Windows PowerShell:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm ci
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --no-access-log
```

In a second terminal run `npm run dev`, then use the Vite URL printed there (development only). Run tests with the virtual environment's Python:

```sh
python -m pytest -q
python -m ruff check .
python -m ruff format --check .
npm run lint
npm test
npm run build
```

Activate the virtual environment first, or replace `python` with its platform-specific path above. `npm run lint` checks Prettier formatting, not ESLint. OCR tests require local Tesseract/language packs. See requirements-lock.txt and requirements-container.txt for pinned packages; container base tags and apt repositories are not immutable snapshots.

## Technical documentation

- [COMPREHENSION.md](COMPREHENSION.md): criteria, Basic/Enhanced evaluation and abstention.
- [FINANCIAL.md](FINANCIAL.md): exact validation, Decimal calculations and supported simulations.
- [VOICE.md](VOICE.md): commands, lifecycle, device limitations and manual checks.
- [UI_REPORT.md](UI_REPORT.md): evidence-based report and UI verification.
- [SECURITY.md](SECURITY.md): safeguards, privacy and remaining risks.
- [TEST_RESULTS.md](TEST_RESULTS.md): final evidence and pending checks.
- [DEPLOYMENT.md](DEPLOYMENT.md) and [AUDIT.md](AUDIT.md): implementation/verification history; later dated updates supersede older status statements.
- [RELEASE_MANIFEST.md](RELEASE_MANIFEST.md): release inventory, source-line counting method and exclusions.

Publish only the contents of this prepared folder at the repository root. The package excludes personal workspace paths, installed dependencies, generated builds, caches, real environment files and earlier ZIPs. Publishing itself has not been performed.
