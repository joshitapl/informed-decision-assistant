import { useEffect, useState } from "react";
import { call } from "./api.js";
import { transcribe } from "./cloudVoice.js";
import { talkLanguages, talkText } from "./talkCopy.js";

const MIC_HELP =
  "Check Windows Settings → Privacy & security → Microphone (allow apps and browsers), pick the right input device, and allow the microphone in the browser address bar.";

function describe(e) {
  if (e.name === "NotAllowedError")
    return "The browser blocked the microphone. " + MIC_HELP;
  if (e.name === "NotFoundError") return "No microphone was found. " + MIC_HELP;
  if (e.message === "no-speech")
    return `No sound detected (loudest level ${(e.peak || 0).toFixed(3)}). ${MIC_HELP}`;
  return e.message || "Failed.";
}

export default function VoiceCheck({ cloud, lang, cloudAvailable, onClose }) {
  const [rows, setRows] = useState({});
  const [voices, setVoices] = useState([]);
  const set = (key, value) => setRows((r) => ({ ...r, [key]: value }));

  useEffect(() => {
    const load = () => setVoices(globalThis.speechSynthesis?.getVoices() || []);
    load();
    globalThis.speechSynthesis?.addEventListener?.("voiceschanged", load);
    return () => {
      globalThis.speechSynthesis?.removeEventListener?.("voiceschanged", load);
      cloud.stop();
    };
  }, [cloud]);

  const mic = async () => {
    cloud.ensure();
    set("mic", { state: "run", msg: "Speak now for a few seconds…" });
    try {
      await cloud.record({ waitMs: 7000 });
      set("mic", {
        state: "ok",
        msg: "Your microphone works and I heard you.",
      });
    } catch (e) {
      set("mic", { state: "fail", msg: describe(e) });
    }
  };
  const hear = async () => {
    cloud.ensure();
    set("hear", { state: "run", msg: "Speak a sentence now…" });
    try {
      const wav = await cloud.record({ waitMs: 7000 });
      set("hear", { state: "run", msg: "Understanding…" });
      const r = await transcribe(wav, lang);
      set("hear", {
        state: r.text ? "ok" : "fail",
        msg: r.text
          ? `I heard: “${r.text}”`
          : "Recorded, but no words were recognised.",
      });
    } catch (e) {
      set("hear", { state: "fail", msg: describe(e) });
    }
  };
  const speak = async (code) => {
    cloud.ensure();
    set(code, { state: "run", msg: "Making the voice…" });
    try {
      const played = await cloud.speak(talkText[code].switched, {
        language: code,
        onStart: () => set(code, { state: "run", msg: "Playing…" }),
        onEnd: () =>
          set(code, { state: "ok", msg: "Played. Did you hear it?" }),
      });
      if (!played) set(code, { state: "idle", msg: "" });
    } catch (e) {
      set(code, { state: "fail", msg: e.message });
    }
  };
  const browserVoice = (code) =>
    voices.find((v) => v.lang?.toLowerCase().startsWith(code))?.name;
  const Row = ({ id }) =>
    rows[id]?.msg ? (
      <p className={`talk-check-msg ${rows[id].state}`}>{rows[id].msg}</p>
    ) : null;

  return (
    <div className="talk-check" role="dialog" aria-label="Voice check">
      <div className="talk-check-card">
        <div className="talk-check-head">
          <h2>Voice check</h2>
          <button className="talk-link" onClick={onClose}>
            Close
          </button>
        </div>
        {!cloudAvailable && (
          <p className="talk-check-msg fail">
            AI voice and hearing are off: they need the Gemini endpoint in your
            .env file. Only the browser voices below can work.
          </p>
        )}
        <h3>1. Microphone</h3>
        <button className="talk-chip" onClick={mic}>
          Test my microphone
        </button>
        <Row id="mic" />
        <h3>
          2. AI hearing ({talkLanguages.find((l) => l.code === lang).name})
        </h3>
        <button className="talk-chip" onClick={hear} disabled={!cloudAvailable}>
          Record and show what was heard
        </button>
        <Row id="hear" />
        <h3>3. AI voice, each language</h3>
        <div className="talk-check-grid">
          {talkLanguages.map((l) => (
            <div key={l.code}>
              <button
                className="talk-chip"
                onClick={() => speak(l.code)}
                disabled={!cloudAvailable}
              >
                ▶ {l.name}
              </button>
              <Row id={l.code} />
            </div>
          ))}
        </div>
        <h3>4. Voices installed in this browser (backup)</h3>
        <ul className="talk-check-list">
          {talkLanguages.map((l) => (
            <li key={l.code}>
              {l.name}: {browserVoice(l.code) || "not installed"}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
