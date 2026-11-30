# Release manifest

Prepared for GitHub upload; nothing has been published. No application features or dependencies changed during packaging.

## Completeness and integrity

- Includes all seven backend modules, the complete React source, Dockerfiles, Compose and Nginx configuration, dependency manifests/lockfiles, CI workflow, all tests, synthetic English/Tamil and financial fixtures, and technical documentation.
- All non-Markdown files are byte-for-byte identical to the saved project. Historical personal environment paths in documentation were normalized for portability.
- Excludes local environments, dependencies, caches, generated builds, logs, Git history and previous ZIP files. Only `.env.example` is included; provider credentials are blank. Security tests retain intentionally fake credential sentinels.
- All local Docker COPY inputs exist. npm dependency entries match the lockfile. No symlinks or detected personal absolute paths/private-key patterns are included. Pattern checks are not a guarantee of production security.
- ZIP CRC and per-file SHA-256 comparisons against this folder are checked after packaging.

## Source-line count

Count covers original application implementation in root Python modules and `src/` JavaScript, JSX and CSS. Excludes tests, fixtures, documentation, manifests, generated/vendor files, Python docstrings, blank/comment-only and punctuation-only lines. This is a physical-line heuristic, not logical statements or independent authorship certification; bilingual UI strings and styling are included.

| File | Counted source lines |
| --- | ---: |
| `comprehension.py` | 419 |
| `documents.py` | 80 |
| `extraction.py` | 95 |
| `finance.py` | 308 |
| `main.py` | 249 |
| `provider.py` | 100 |
| `security.py` | 78 |
| `src/FinancialResult.jsx` | 90 |
| `src/UnderstandingReport.jsx` | 151 |
| `src/api.js` | 35 |
| `src/browserSpeech.js` | 152 |
| `src/copy.js` | 135 |
| `src/learning.js` | 32 |
| `src/main.jsx` | 1933 |
| `src/report.js` | 177 |
| `src/style.css` | 1990 |
| `src/voice.js` | 141 |
| **Total** | **6,165** |

## Verification evidence and limitations

Latest completed regression run: **228 tests passed (182 Python + 46 Node)**; prior lint, formatting and production build passed. These were not rerun for documentation-only release packaging. Docker build, healthy services, API health and home screen were manually verified by the owner on Apple Silicon, as attributed in TEST_RESULTS.md. No Docker build was repeated here.

Actual microphone/spoken-output and complete manual workflow testing remain pending with the teammate. Windows/Linux/AMD64, live optional cloud providers, screen readers and printing have not been comprehensively verified. Basic mode remains conservative and synthetic-document-only; no financial advice or complete-comprehension claim is made.
