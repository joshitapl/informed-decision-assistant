# Voice interaction — Prompt 4

Updated 28 November 2026. Browser Web Speech remains the key-free provider; no packages, credentials, cloud adapters or Docker changes are required. Synthetic documents and the educational disclaimer remain mandatory. Voice never grants assessment credit: only the existing source-verified scenario evaluator does.

## Guided session

1. Select **Start voice guide**. Spoken onboarding explains the educational scope, language choice and commands. Browser autoplay policies require this initial tap.
2. Say **English** or **தமிழ்**, then **load sample** / **மாதிரி ஒப்பந்தம்**, then **begin** / **தொடங்கு**.
3. Hear the clause and extracted value. Say **confirm** / **உறுதி** to open its confirmation dialog, inspect the source and say confirm again. The existing backend still verifies the value against the clause; speech cannot bypass it. Corrections can be typed in the dialog.
4. Hear the source-based explanation and scenario. Speak an answer. Every answer is read back and presented in an editable transcript; it is not submitted automatically. Say confirm or use the confirmation button. Then say **check my understanding** / **பதிலைச் சரிபார்**, or tap the assessment button.
5. Hear feedback. Use explain again for the returned re-explanation, next/previous to navigate, or show report. Skipping never adds demonstrated understanding.

The guide listens after speech ends while enabled. **Interrupt and speak** immediately cancels speech before acquiring input. **Stop voice**, Text mode, changing clause/document/language, or component disposal cancels active speech/recognition and releases resources. A stop spoken during a listening turn also stops the guide. It is not an always-on wake-word or full-duplex acoustic barge-in system: while TTS is playing, tap Interrupt and speak. This avoids treating the app's own speech as a learner answer.

## Supported commands and questions

| English | Tamil |
| --- | --- |
| next | அடுத்து |
| previous | முந்தைய விதி |
| repeat | மீண்டும் |
| slower | மெதுவாக |
| explain again | மீண்டும் விளக்கு |
| confirm | உறுதி |
| skip | தவிர் |
| show report | அறிக்கை |
| calculate EMI | தவணையைக் கணக்கிடு |
| what if I miss two EMIs | இரண்டு தவணைகள் தவறினால் என்ன ஆகும் |
| stop | நிறுத்து |

Commands must match complete supported phrases; mentioning “next” inside an explanation does not navigate. Tap alternatives are in the expandable command panel. Follow-ups accept a limited set of explicit questions, including “What is the loan amount?”, “What is the interest rate?”, “How much do I pay monthly?”, “Can I prepay?”, “Do I need collateral?”, “கடன் தொகை எவ்வளவு”, “வட்டி விகிதம் என்ன” and “பிணையம் தேவையா”. The response quotes the confirmed source clause; it does not invent terms or promise free-form conversation. Unsupported questions request a supported term. The text follow-up field accepts Enter.

Simulation commands use the existing deterministic calculators with confirmed inputs. They do not parse arbitrary hypothetical amounts from speech. Confirm the required source terms first. Missing inputs and unsupported sources retain the existing safeguards.

English and Tamil are the supported UI/recognition locales (`en-IN`, `ta-IN`). Source quotations remain in their original language. Language switching retains the document, verified values and assessment histories. Reports show attempts retained in the other language; English success is not silently counted as Tamil understanding. Session history remains in memory, not durable across reloads.

## Reliability and accessibility

- Idle, processing, listening and speaking statuses are exposed in an accessible status region. The input meter derives from actual analyser samples, with zero activity for silence; it is not a decorative animation.
- Tracks, animation frames, timers and AudioContexts are released on stop/error/completion/disposal. Generation tokens discard stale speech callbacks and stop streams granted after cancellation. A 30-second watchdog bounds permission waits and recognition attempts.
- Missing APIs, permission denial and missing/busy microphone immediately select text fallback. Network/no-speech errors and low-confidence transcripts select text after repeated failures. Unknown confidence is treated conservatively. Automatic endless retries are avoided.
- Every teach-back transcript requires review. Numerals, amounts, percentages, dates and uncertain command transcripts trigger readback too. A low-confidence “confirm” cannot replace the pending answer; it requests a tap/text confirmation. Neither dates nor spoken-number phrases are silently converted into financial facts. Edit them to the supported Basic answer format when needed.
- Browser recognition may send audio to its browser vendor and require internet despite requiring no IDA API key. Use localhost or HTTPS and browser/OS microphone permissions. IDA does not store raw audio. Browser confidence is not proof of transcription correctness.
- Tamil recognition and installed Tamil TTS voice availability depend on browser, OS and device. Missing matching voices and synthesis failures display warnings. No Hindi, Marathi or code-mixed recognition support is claimed. Recognition noise suppression and accent accuracy are not guaranteed.
- `src/browserSpeech.js` provides `listen`, `speak`, `stop`, `dispose` and state/level/warning callbacks as an isolated provider boundary. No Sarvam AI or BHASHINI integration has been implemented or tested. A future provider needs an explicit opt-in, server-side credential handling and equivalent cleanup/error semantics.

## Verification performed

All results below are for local non-container execution on 28 November 2026.

- `.venv/bin/pytest -q`: **101 passed**, six existing dependency deprecation warnings.
- `.venv/bin/ruff check .`: passed.
- `npm run format`, `npm run lint`: passed. Lint checks Prettier formatting, not semantic ESLint analysis.
- `npm test`: **35 passed** (the original seven plus 28 new voice tests). Combined with Python, **136 passing tests**, preserving the original 108.
- `npm run build`: successful Vite production build.
- `.venv/bin/python scripts/smoke.py http://127.0.0.1:5173`: passed HTML, proxied health, English/Tamil samples, source verification, EMI, missed-payment simulation and no-key evaluation/explanation.
- Started local servers with `npm run dev` and `.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000`. Initial binds failed with sandbox EPERM; localhost access was granted and both started successfully. `curl -sS http://127.0.0.1:5173/api/health` returned `ok: true`.
- Real isolated in-app browser UI: initial screen and input meter rendered; interrupt entered processing, Stop returned idle; Text/Get started/sample loading worked; tap command opened source confirmation; verifying principal enabled its scenario; manually **typed** `I borrow ₹200000` received correct for that scenario; a typed supported follow-up displayed the source principal clause. Switching English → Tamil → English retained the document and English attempt; Tamil did not receive unearned credit. Report showed one demonstrated scenario. Browser console error log was empty at that check. Personal Chrome was not used.

The unit tests use API doubles for deterministic lifecycle assertions (unsupported API, denied permission, network error, timeout, late permission cleanup, silent meter, TTS interruption and stale callbacks). They do not inject microphone audio or claim real recognition. Command strings are test inputs, not fabricated recognition transcripts.

**Not verified with hardware:** successful microphone capture/recognition, editable transcript after real speech, actual audio-level response, audible English/Tamil pronunciation, speech interruption latency, noise/accent accuracy, browser-specific denial dialogs, or a complete hands-free session. Browser processing/stop UI alone is not proof of microphone functionality. No Docker build or runtime test was repeated; the existing Docker verification limitations remain.

## Manual device acceptance checklist

Use the documented deployment URL `http://localhost:8080` when Docker is already running, or the local Vite URL for development. These are pending checks, not reported passes:

1. In an isolated browser profile, start the guide and explicitly allow microphone access. Verify actual audible onboarding and meter response to your own speech, including silence returning to zero.
2. Complete the sample workflow above separately in English and Tamil, reviewing real transcripts before submission. Test a deliberately unclear amount/date/percentage; it must require review and must not earn understanding automatically.
3. Interrupt speech with the button, then speak; check that old speech stops, no old callback restarts listening, and the OS microphone indicator clears on Stop/Text/session close/navigation.
4. Deny microphone permission, disconnect the browser speech service, and try background noise/silence twice. Check the message, retained document/progress and usable text/tap fallback.
5. Switch languages mid-session; return to the original language and verify its attempts. Check next, previous, repeat, slower, explain again, confirm, skip, report, supported follow-ups and both simulation commands.
6. Confirm the browser has an appropriate Tamil voice; otherwise use visible text. Record browser/OS/device and the observed result before claiming voice compatibility.

## Prompt 6 privacy update

End Session and unmount also abort pending browser API requests; End Session clears the editable financial value, follow-up question and file selection. Provider credentials are server-only and the legacy browser credential entry is deleted. Voice cleanup tests remain passing; no new real-microphone or full browser cleanup verification is claimed. See SECURITY.md for vendor speech-service and memory-erasure limitations.

Release portability note: historical environment paths above are normalized to a project-local `.venv` or a placeholder project directory; recorded results are unchanged.
