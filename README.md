# IDA — Informed Decision Assistant

### Understand Before You Agree.

A voice-first AI educational assistant that helps people understand complex personal loan agreements, explore financial consequences and assess their understanding before making financial decisions.

**Built for Scaler HackOS | Everyday Access for All**

---

## Problem Statement

Access to financial services does not necessarily mean access to financial understanding.

Loan agreements often contain complex legal terminology, conditional charges, repayment obligations and financial calculations that first-time borrowers may struggle to understand.

Language barriers and limited financial literacy make this particularly challenging for underserved communities.

IDA addresses this accessibility gap by transforming complex loan documents into interactive, multilingual conversations that help users understand their financial obligations.

## Our Solution

IDA goes beyond conventional document summarization.

It combines document extraction, voice interaction, deterministic financial calculations and scenario-based comprehension assessment to help users understand the practical implications of a loan agreement.

Instead of simply telling users what a document contains, IDA encourages them to explain their understanding, identifies misconceptions and provides additional explanations where needed.

## Key Features

### 1. Talk to IDA

- Voice-first conversational interface.
- Ask questions about a loaded loan agreement.
- Receive simplified explanations of financial terminology.
- Explore real-life financial scenarios.
- Interrupt ongoing speech and ask follow-up questions.
- Text interaction where supported.

### 2. Intelligent Document Understanding

- Upload PDF, PNG, JPEG or UTF-8 text documents.
- OCR support for English and Tamil scanned documents.
- Extract important financial terms:
  - Loan principal
  - Annual interest rate
  - Monthly EMI
  - Loan tenure
  - Processing fees
  - Late-payment penalties
  - Prepayment conditions
  - Collateral and additional charges
- Compare extracted information with the original document.
- Flag missing, unsupported or conflicting values.
- Allow users to review and confirm extracted terms.

### 3. Financial What-If Simulations

Explore the potential financial consequences of:

- Monthly EMI obligations.
- Missed or delayed payments.
- Additional charges.
- Early repayment.
- Partial prepayment.

Financial calculations use deterministic Python Decimal arithmetic rather than relying on AI-generated numerical estimates.

Calculations depend on confirmed document terms and supported financial methods. Missing information is not silently invented.

### 4. Teach-Back and Comprehension Assessment

IDA evaluates demonstrated understanding through practical scenario-based questions.

The learning process includes:

1. Explain a financial concept.
2. Present a real-life scenario.
3. Ask the user to explain their understanding.
4. Identify misconceptions or unresolved doubts.
5. Provide additional explanations and hints.
6. Reassess understanding.
7. Generate an evidence-based learning report.

The report reflects demonstrated understanding of assessed concepts. It does not certify complete comprehension, informed consent or suitability of a loan.

### 5. Multilingual Accessibility

IDA provides six configured conversation languages:

| Language | Availability |
|----------|--------------|
| English | Primary prototype language |
| Tamil | Primary prototype language |
| Hindi | Configured conversation language |
| Telugu | Configured conversation language |
| Kannada | Configured conversation language |
| Malayalam | Configured conversation language |

Cloud speech recognition and synthesis depend on the configured AI provider.

Browser-based speech availability and recognition accuracy vary by operating system, browser, device and language.

Comprehensive end-to-end voice validation across all six languages remains pending.

## Quick Start

### Prerequisites

- Git
- Docker Desktop or Docker Engine
- Docker Compose plugin
- Internet connection for the initial container build

Host installations of Python, Node.js and Tesseract are not required for the Docker workflow.

### Clone the Repository

```bash
git clone https://github.com/joshitapl/informed-decision-assistant.git
cd informed-decision-assistant
```

### Run the Application

```bash
docker compose up --build
```

### Open IDA

http://localhost:8080

The application is served through a single local URL.

No API key is required to build the containers or open the main application screen.

Enhanced AI conversation, cloud speech recognition and natural AI speech require optional provider configuration.

If credentials are unavailable, the application exposes the relevant limitation instead of preventing the main screen from loading.

### Verify Application Health

```bash
docker compose ps
```

API health endpoint:

http://localhost:8080/api/health

Expected response includes:

```json
{
  "ok": true
}
```

### Stop the Application

```bash
docker compose down
```

## Optional AI Configuration

The application supports an operator-configured OpenAI-compatible HTTPS provider.

Google Gemini is the configured provider for enhanced AI conversation and cloud voice functionality in this prototype.

To enable enhanced functionality, create a local `.env` file:

```bash
cp .env.example .env
```

Configure the following environment variables:

```env
IDA_LLM_ENDPOINTS=https://generativelanguage.googleapis.com/v1beta/openai
IDA_LLM_ENDPOINT=https://generativelanguage.googleapis.com/v1beta/openai
IDA_LLM_MODEL=gemini-flash-lite-latest
IDA_LLM_API_KEY=YOUR_API_KEY
IDA_TTS_VOICE=Kore
```

Replace `YOUR_API_KEY` with your own provider credential.

Model availability may change. Use a currently supported compatible model if the example model is unavailable.

Optional voice configuration:

```env
IDA_TTS_MODEL=gemini-3.1-flash-tts-preview
IDA_TTS_VOICE=Kore
```

Restart the application after changing the environment:

```bash
docker compose down
docker compose up --build
```

### Credential Security

- Never commit the `.env` file.
- Never expose API keys in frontend source code.
- Never include credentials in screenshots or demonstration videos.
- `.env.example` provides safe configuration placeholders.
- API credentials are configured through the backend environment.

## Application Workflow

1. Open IDA.
2. Select a conversation language.
3. Load a synthetic sample or upload a fictional loan agreement.
4. Review the extracted financial terms.
5. Confirm relevant values against the source document.
6. Ask IDA questions using supported voice or text interaction.
7. Explore financial what-if scenarios.
8. Participate in comprehension assessments.
9. Review feedback and unresolved doubts.
10. Generate a learning report.

## Application Interface

IDA organizes its functionality into four interactive tabs.

| Tab | Purpose |
|-----|---------|
| Talk | Conversational document understanding |
| Key Terms | Extraction, verification and explanation |
| What If? | Financial simulations and calculations |
| My Progress | Comprehension assessment and reporting |

## Operation Without API Keys

The Docker deployment and main application screen do not require API credentials.

Local components include document processing, financial calculation logic and rule-based assessment endpoints.

Enhanced AI conversation and cloud speech services require a configured provider.

The availability of individual interactive features without credentials depends on the current interface and supported local functionality.

The project does not claim that the complete cloud-powered voice experience operates without an API key.

## Technical Architecture

```mermaid
flowchart TD
    A[User] --> B[React Interface]
    B --> C[Nginx Reverse Proxy]
    C --> D[FastAPI Backend]
    D --> E[Document Processing and OCR]
    D --> F[Financial Calculation Engine]
    D --> G[Comprehension Assessment]
    D --> H[Optional Gemini AI Provider]
    H --> I[Cloud Speech Recognition and Synthesis]
    E --> J[Verified Financial Terms]
    F --> K[Financial Simulations]
    G --> L[Learning Report]
```

## Technology Stack

| Component | Technology |
|-----------|------------|
| Frontend | React, Vite, JavaScript |
| Backend | Python, FastAPI |
| Document processing | PDF and image extraction |
| OCR | Tesseract |
| Financial calculations | Python Decimal |
| Enhanced AI | Google Gemini |
| Cloud voice | Gemini speech recognition and synthesis |
| Voice fallback | Browser speech capabilities |
| Reverse proxy | Nginx |
| Deployment | Docker Compose |
| Backend testing | Pytest |
| Frontend testing | Node.js tests |
| CI | GitHub Actions |

## Downstream Dependencies and Risks

| Dependency | Purpose | Risk and mitigation |
|------------|---------|---------------------|
| Gemini API | Enhanced conversation and reasoning | Provider outages, quota limits and usage costs may affect availability. |
| Gemini speech services | Speech recognition and natural voice output | Cloud speech can encounter quota or model availability errors. |
| Browser speech services | Alternative speech interaction | Language and device support vary. Text or tap controls are available where supported. |
| Tesseract OCR | Local scanned-document extraction | Accuracy depends on image quality and installed language packs. |
| Docker | Reproducible deployment | Initial builds require internet access and compatible container tooling. |

### Known Provider Limitation

During prototype testing, Gemini speech generation encountered HTTP 429 quota-exceeded errors.

When cloud speech synthesis fails, IDA attempts browser-based speech fallback where supported.

Cloud AI availability, pricing, latency and usage limits depend on the external provider. Free-tier availability is not guaranteed.

IDA does not claim uninterrupted cloud service availability.

## Privacy and Responsible AI

IDA is an educational prototype intended for synthetic documents.

- Use fictional or synthetic loan agreements.
- Do not upload real borrower information.
- Do not upload Aadhaar, PAN or banking credentials.
- External AI and speech services may process submitted content.
- Provider retention policies may apply.
- Missing financial information remains uncertain.
- Financial simulations disclose relevant assumptions.
- Comprehension reports do not constitute legal certification.
- IDA does not recommend whether a user should accept a loan.

The prototype is not intended for unrestricted production deployment.

There is no built-in production authentication or per-user provider quota management. These safeguards would be required before a public production rollout.

## Testing and Verification

The documented release verification records report:

| Test category | Recorded result |
|---------------|-----------------|
| Python automated tests | 182 passed |
| Node.js automated tests | 46 passed |
| Total automated tests | 228 passed |
| Production frontend build | Passed |
| Formatting and static checks | Passed |

Docker image build, container health, API health and main-screen loading were manually verified on Apple Silicon.

These are recorded development verification results, not a claim that every test has been rerun against every subsequent change.

### Remaining Validation

- Comprehensive microphone testing.
- Spoken-output validation across all configured languages.
- Complete end-to-end manual assessment.
- Cross-platform verification on Windows and Linux.
- Comprehensive accessibility and device compatibility.
- Provider availability and latency testing.

See [TEST_RESULTS.md](TEST_RESULTS.md) for detailed verification records and limitations.

## Target Users

IDA is designed primarily for:

- First-time personal loan borrowers.
- Students and young professionals.
- Individuals facing financial literacy barriers.
- Regional-language speakers.
- Rural and semi-urban communities.
- Financial literacy educators.

## Social Impact

IDA supports the broader goal of Everyday Access for All by making complex financial information more approachable through accessible, multilingual interaction.

Potential future applications include:

- Financial literacy programmes.
- Consumer awareness initiatives.
- Community education.
- Self-help groups.
- Financial inclusion initiatives.

These represent proposed applications rather than existing institutional partnerships.

## Proposed Rollout

### Phase 1 — Prototype Validation

- Conduct supervised usability testing.
- Validate English and Tamil explanations.
- Measure comprehension improvement.
- Identify speech and extraction limitations.

### Phase 2 — Community Pilot

- Explore partnerships with colleges, NGOs and financial literacy educators.
- Collect structured feedback using synthetic documents.
- Improve accessibility and multilingual reliability.

### Phase 3 — Responsible Expansion

- Extend validated regional-language support.
- Improve document extraction and assessment coverage.
- Introduce production-grade privacy and access controls.
- Explore institutional adoption and sustainable deployment.

## Future Scope

- Improved regional-language and code-mixed speech recognition.
- More robust OCR and document-layout understanding.
- Additional loan agreement categories.
- Improved provider fallback and cost management.
- Expanded financial scenario assessment.
- Accessibility validation with representative users.
- Privacy-preserving deployment options.

## Developer Checks

For local development, install the required Python and Node.js dependencies and Tesseract with English and Tamil language packs.

Backend checks:

```bash
python -m pytest -q
python -m ruff check .
python -m ruff format --check .
```

Frontend checks:

```bash
npm ci
npm run lint
npm test
npm run build
```

Docker is the recommended evaluation and deployment workflow.

## Technical Documentation

| Document | Description |
|----------|-------------|
| [COMPREHENSION.md](COMPREHENSION.md) | Assessment and evaluation methodology |
| [FINANCIAL.md](FINANCIAL.md) | Financial calculations and validation |
| [VOICE.md](VOICE.md) | Voice architecture and limitations |
| [SECURITY.md](SECURITY.md) | Privacy and security considerations |
| [TEST_RESULTS.md](TEST_RESULTS.md) | Verification evidence |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Deployment instructions |
| [AUDIT.md](AUDIT.md) | Implementation and verification history |
| [UI_REPORT.md](UI_REPORT.md) | Interface and reporting documentation |
| [RELEASE_MANIFEST.md](RELEASE_MANIFEST.md) | Release inventory and source-line counting |

## Disclaimer

IDA is an educational research and hackathon prototype.

It does not provide financial advice, legal advice, credit recommendations, lending decisions or certification of informed consent.

Users should consult qualified professionals before making real financial decisions.

---

**IDA — Informed Decision Assistant**

*Understand Before You Agree.*

Built for Scaler HackOS — Everyday Access for All.
