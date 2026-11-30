import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square, Upload, Send, Loader2, Volume2 } from "lucide-react";
import { call } from "./api.js";
import { createBrowserSpeech } from "./browserSpeech.js";
import { createCloudVoice, transcribe } from "./cloudVoice.js";
import VoiceCheck from "./VoiceCheck.jsx";
import KeyTerms from "./KeyTerms.jsx";
import Calculators from "./Calculators.jsx";
import Progress from "./Progress.jsx";
import { labelFor, learnText } from "./learnCopy.js";
import { talkLanguages, talkText } from "./talkCopy.js";

const ERRORS = {
  unsupported:
    "This browser has no speech recognition. Use Chrome or Edge, or type below.",
  "not-allowed": "Microphone is blocked. Allow it in the browser address bar.",
  "service-not-allowed": "Microphone is blocked for this site.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs an internet connection.",
};

export default function TalkToIda() {
  const [lang, setLang] = useState("en");
  const [doc, setDoc] = useState(null);
  const [messages, setMessages] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [status, setStatus] = useState("idle");
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState("");
  const [started, setStarted] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [slow, setSlow] = useState(false);
  const [aiReady, setAiReady] = useState(true);
  const [pasting, setPasting] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(false);
  const [cloudOn, setCloudOn] = useState(true);
  const [checking, setChecking] = useState(false);
  const [level, setLevel] = useState(0);
  const [tab, setTab] = useState("talk");
  const [clauses, setClauses] = useState([]);
  const [verified, setVerified] = useState({});
  const [progress, setProgress] = useState({});
  const [quiz, setQuiz] = useState(null);
  const [quizChips, setQuizChips] = useState([]);
  const [report, setReport] = useState("");
  const [learnBusy, setLearnBusy] = useState(false);
  const speech = useRef(null);
  const cloud = useRef(null);
  const live = useRef({});
  const bottom = useRef(null);
  const t = talkText[lang];
  const lt = learnText[lang];
  const locale = talkLanguages.find((l) => l.code === lang).locale;
  live.current = {
    t,
    lt,
    clauses,
    quiz,
    progress,
    lang,
    locale,
    doc,
    messages,
    handsFree,
    slow,
    started,
    cloudOn: cloudOn && cloudAvailable,
  };

  useEffect(() => {
    speech.current = createBrowserSpeech({
      onState: (s) => setStatus((old) => (old === "thinking" ? old : s)),
      onLevel: setLevel,
      onWarning: setNotice,
    });
    cloud.current = createCloudVoice({ onLevel: setLevel });
    call("/talk/status")
      .then((s) => {
        setAiReady(Boolean(s.ai_configured));
        setCloudAvailable(Boolean(s.cloud_voice));
      })
      .catch(() => {});
    call("/sample/english")
      .then((d) => loadDoc(d))
      .catch(() =>
        setNotice("Could not load the sample. Is the backend running?"),
      );
    return () => {
      speech.current?.dispose();
      cloud.current?.stop();
    };
  }, []);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const say = async (text, { listenAfter = false, locale: forced } = {}) => {
    const {
      locale: l,
      slow: sl,
      cloudOn: useCloud,
      lang: current,
    } = live.current;
    const after = () => {
      if (listenAfter && live.current.handsFree) listen();
    };
    speech.current.stop();
    cloud.current.stop();
    if (useCloud) {
      setStatus("thinking");
      try {
        const language =
          talkLanguages.find((x) => x.locale === (forced || l))?.code ||
          current;
        const played = await cloud.current.speak(text, {
          language,
          slow: sl,
          onStart: () => setStatus("speaking"),
          onEnd: () => {
            setStatus("idle");
            after();
          },
        });
        if (!played) setStatus((old) => (old === "thinking" ? "idle" : old));
        return;
      } catch (e) {
        setStatus("idle");
        setNotice(`${live.current.t.cloudFailed} (${e.message})`);
      }
    }
    speech.current.speak(text, {
      language: forced || l,
      slow: sl,
      onEnd: after,
    });
  };

  const listenCloud = async () => {
    speech.current.stop();
    setStatus("listening");
    try {
      const wav = await cloud.current.record();
      setStatus("thinking");
      const r = await transcribe(wav, live.current.lang);
      setStatus("idle");
      if (r.text) send(r.text);
      else setNotice(live.current.t.noSpeech);
    } catch (e) {
      setStatus("idle");
      if (e.message === "aborted") return;
      if (e.message === "no-speech") return setNotice(live.current.t.noSpeech);
      if (e.name === "NotAllowedError") return setNotice(ERRORS["not-allowed"]);
      if (e.name === "NotFoundError") return setNotice(ERRORS["audio-capture"]);
      setNotice(`${live.current.t.cloudFailed} (${e.message})`);
      listenBrowser();
    }
  };

  const listen = () => {
    cloud.current.stop();
    if (live.current.cloudOn) listenCloud();
    else listenBrowser();
  };

  const listenBrowser = () => {
    setNotice("");
    setHeard("");
    speech.current.listen({
      language: live.current.locale,
      onInterim: setHeard,
      onResult: ({ text }) => {
        setHeard("");
        send(text);
      },
      onError: (code) => {
        setHeard("");
        if (code === "no-speech" || code === "aborted") return;
        setNotice(
          ERRORS[code] || "Could not hear you. Tap the mic and try again.",
        );
      },
    });
  };

  const send = async (text, { shown } = {}) => {
    const clean = text.trim();
    const { doc: d, lang: l, messages: prior, quiz: q } = live.current;
    if (!clean || !d) return;
    speech.current.stop();
    cloud.current.stop();
    if (q) {
      const intent = quizIntent(clean);
      if (intent) {
        setMessages((m) => [...m, { role: "user", text: clean }]);
        return quizAction(intent);
      }
      if (q.awaiting) return judgeAnswer(clean);
    }
    const history = prior
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: "user", text: shown || clean }]);
    setFollowups([]);
    setStatus("thinking");
    try {
      const r = await call("/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: d.text.slice(0, 60000),
          message: clean,
          language: l,
          history,
        }),
      });
      setAiReady(r.mode !== "no_key");
      setMessages((m) => [...m, { role: "assistant", text: r.reply }]);
      setFollowups(r.followups || []);
      setStatus("idle");
      say(r.reply, { listenAfter: r.mode === "ai" });
    } catch (e) {
      setStatus("idle");
      setNotice(e.message);
    }
  };

  const begin = () => {
    cloud.current.ensure();
    setStarted(true);
    say(t.greeting, { listenAfter: true });
  };
  const micTap = () => {
    cloud.current.ensure();
    if (status === "listening") {
      if (cloud.current.recording()) cloud.current.finish();
      else speech.current.stop();
    } else listen();
  };
  const stopAll = () => {
    speech.current.stop();
    cloud.current.stop();
    setStatus("idle");
  };
  const changeLang = (code) => {
    speech.current.stop();
    cloud.current.stop();
    setLang(code);
    setFollowups([]);
    if (started)
      say(talkText[code].switched, {
        locale: talkLanguages.find((l) => l.code === code).locale,
      });
  };
  const loadDoc = (d) => {
    speech.current?.stop();
    cloud.current?.stop();
    setDoc({ name: d.name, text: d.text });
    setClauses(d.clauses || []);
    setVerified({});
    setProgress({});
    setQuiz(null);
    setQuizChips([]);
    setReport("");
    setMessages([]);
    setFollowups([]);
    setStatus("idle");
  };
  const loadSample = async (which) => {
    setNotice("");
    try {
      loadDoc(await call("/sample/" + which));
    } catch (e) {
      setNotice(e.message);
    }
  };
  const upload = async (file) => {
    if (!file) return;
    setNotice("");
    const body = new FormData();
    body.append("file", file);
    try {
      loadDoc(await call("/upload", { method: "POST", body }));
      say(t.loaded, { listenAfter: true });
    } catch (e) {
      setNotice(e.message);
    }
  };
  const usePasted = async () => {
    const text = typed.trim();
    if (text.length < 20) return;
    try {
      const d = await call("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      loadDoc({ name: "Pasted text", text, clauses: d.clauses });
      setTyped("");
      setPasting(false);
    } catch (e) {
      setNotice(e.message);
    }
  };
  const reset = () => {
    speech.current.stop();
    cloud.current.stop();
    setMessages([]);
    setFollowups([]);
    setQuiz(null);
    setQuizChips([]);
    setStatus("idle");
  };

  // ---- Learning: explain a term, practise by voice, calculators, progress ----
  const ensureStarted = () => {
    cloud.current.ensure();
    setStarted(true);
    setTab("talk");
  };
  const learn = (action, extra = {}) =>
    call("/learn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        language: live.current.lang,
        document: live.current.doc.text.slice(0, 60000),
        ...extra,
      }),
    });
  const slim = (c) => ({
    id: c.id,
    label: c.label,
    value: c.value,
    source_text: c.source_text,
  });
  const pushAssistant = (text) =>
    setMessages((m) => [...m, { role: "assistant", text }]);
  const quizIntent = (text) => {
    if (text.length > 40) return null;
    if (
      /(^|\s)(stop|quit|end( quiz)?)(\s|$)|நிறுத்|रुक|बंद|ఆపు|ನಿಲ್ಲಿಸ|നിർത്/i.test(
        text,
      )
    )
      return "end";
    if (
      /(^|\s)(next|skip)(\s|$)|அடுத்த|தவிர்|अगला|छोड़|తర్వాత|వదిలేయి|ಮುಂದಿನ|ಬಿಡು|അടുത്ത|ഒഴിവാക്/i.test(
        text,
      )
    )
      return "next";
    if (/\bhint\b|குறிப்பு|संकेत|సూచన|ಸುಳಿವು|സൂചന/i.test(text)) return "hint";
    if (/try again|repeat|மீண்டும்|फिर से|మళ్ళీ|ಮತ್ತೆ|വീണ്ടും/i.test(text))
      return "retry";
    return null;
  };
  const explainClause = async (c) => {
    ensureStarted();
    const label = labelFor(c, live.current.lang);
    setMessages((m) => [
      ...m,
      { role: "user", text: `${live.current.lt.explain}: ${label}` },
    ]);
    setStatus("thinking");
    setQuizChips([]);
    setFollowups([]);
    try {
      const r = await learn("explain", { clause: slim(c) });
      pushAssistant(r.reply);
      setStatus("idle");
      say(r.reply, { listenAfter: r.mode === "ai" });
    } catch (e) {
      setStatus("idle");
      setNotice(e.message);
    }
  };
  const askQuestion = async (c, attempt, asked) => {
    ensureStarted();
    setStatus("thinking");
    setQuizChips([]);
    setFollowups([]);
    try {
      const r = await learn("quiz", { clause: slim(c), attempt, asked });
      if (r.mode !== "ai") {
        pushAssistant(r.reply);
        setQuiz(null);
        setStatus("idle");
        return;
      }
      const { lt: l, lang: lg } = live.current;
      const text = `${l.quizStart} ${labelFor(c, lg)}. ${r.reply}`;
      pushAssistant(text);
      setQuiz({
        clause: c,
        question: r.reply,
        attempt,
        asked: [...asked, r.reply],
        awaiting: true,
        hint: "",
      });
      setStatus("idle");
      say(text, { listenAfter: true });
    } catch (e) {
      setStatus("idle");
      setNotice(e.message);
    }
  };
  const startQuiz = (c) => {
    ensureStarted();
    setMessages((m) => [
      ...m,
      {
        role: "user",
        text: `${live.current.lt.quizMe}: ${labelFor(c, live.current.lang)}`,
      },
    ]);
    askQuestion(c, 0, []);
  };
  const nextQuestion = () => {
    const { clauses: cs, quiz: q, progress: pr, lt: l } = live.current;
    const found = cs.filter((c) => c.found);
    const at = q ? found.findIndex((c) => c.id === q.clause.id) : -1;
    const order = [...found.slice(at + 1), ...found.slice(0, at + 1)];
    const open = (c) => pr[c.id]?.status !== "understood";
    const pick =
      order.find((c) => open(c) && c.id !== q?.clause.id) || order.find(open);
    if (!pick) {
      setQuiz(null);
      setQuizChips([]);
      pushAssistant(l.quizAllDone);
      say(l.quizAllDone);
      return;
    }
    askQuestion(pick, 0, []);
  };
  const startQuizAll = () => {
    ensureStarted();
    setQuiz(null);
    nextQuestion();
  };
  const practiseWeak = () => {
    const weak = live.current.clauses.find(
      (c) =>
        c.found &&
        ["needs", "practising"].includes(live.current.progress[c.id]?.status),
    );
    if (weak) startQuiz(weak);
  };
  const quizAction = (kind) => {
    const { quiz: q, lt: l } = live.current;
    if (!q) return;
    if (kind === "end") {
      setQuiz(null);
      setQuizChips([]);
      pushAssistant(l.quizEnded);
      say(l.quizEnded);
    } else if (kind === "next" || kind === "skip") nextQuestion();
    else if (kind === "retry") {
      setQuiz({ ...q, awaiting: true });
      say(q.question, { listenAfter: true });
    } else if (kind === "hint") {
      const h = q.hint || q.clause.source_text;
      pushAssistant(h);
      setQuiz({ ...q, awaiting: true });
      say(h, { listenAfter: true });
    }
  };
  const judgeAnswer = async (answer) => {
    const q = live.current.quiz;
    setMessages((m) => [...m, { role: "user", text: answer }]);
    setStatus("thinking");
    setQuizChips([]);
    try {
      const r = await learn("judge", {
        clause: slim(q.clause),
        question: q.question,
        answer,
        attempt: q.attempt,
      });
      if (r.mode !== "ai") {
        pushAssistant(r.reply);
        setStatus("idle");
        return;
      }
      const v = r.verdict;
      setProgress((p) => {
        const attempts = (p[q.clause.id]?.attempts || 0) + 1;
        const status =
          v === "correct"
            ? "understood"
            : attempts >= 2
              ? "needs"
              : "practising";
        return { ...p, [q.clause.id]: { attempts, status } };
      });
      const l = live.current.lt;
      const badge = {
        correct: l.vCorrect,
        partial: l.vPartial,
        incorrect: l.vIncorrect,
        unsure: l.vUnsure,
      }[v];
      const text = `${badge}. ${r.reply}`;
      pushAssistant(text);
      setQuiz({
        ...q,
        attempt: q.attempt + 1,
        awaiting: v !== "correct",
        hint: r.hint || "",
      });
      setQuizChips(
        v === "correct" ? ["next", "end"] : ["retry", "hint", "skip", "end"],
      );
      setStatus("idle");
      say(text, { listenAfter: v !== "correct" });
    } catch (e) {
      setStatus("idle");
      setNotice(e.message);
    }
  };
  const verifyClause = async (c, value) => {
    try {
      const d = await call("/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: c.id,
          value,
          original_clause: c.source_text || "",
        }),
      });
      if (!d.accepted) return { ok: false, reason: d.reason };
      setVerified((v) => ({ ...v, [c.id]: value }));
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  };
  const confirmCore = async () => {
    for (const id of ["principal", "interest_rate", "tenure", "late_fee"]) {
      const c = clauses.find((x) => x.id === id && x.found);
      if (c) await verifyClause(c, c.value);
    }
  };
  const explainResult = (type, facts) => {
    const names = {
      emi: "EMI calculation",
      missed: "missed-payment cost",
      prepay: "prepayment charge",
    };
    ensureStarted();
    send(
      `Explain this ${names[type]} result in simple words and what it means for me. Figures in rupees: ${JSON.stringify(facts)}`,
      { shown: live.current.lt.explainResult },
    );
  };
  const makeReport = async () => {
    setLearnBusy(true);
    try {
      const items = clauses
        .filter((c) => c.found)
        .map((c) => ({
          label: labelFor(c, lang),
          status: progress[c.id]?.status || "new",
          attempts: progress[c.id]?.attempts || 0,
        }));
      const r = await learn("report", { progress: items });
      setReport(r.reply);
      say(r.reply);
    } catch (e) {
      setNotice(e.message);
    } finally {
      setLearnBusy(false);
    }
  };

  const label = useMemo(
    () =>
      ({
        idle: t.tapToTalk,
        listening: t.listening,
        thinking: t.thinking,
        speaking: t.speaking,
      })[status],
    [status, t],
  );

  return (
    <div className="talk-shell" lang={lang}>
      <header className="talk-top">
        <div className="talk-brand">
          <b>IDA</b>
          <small>{t.tag}</small>
        </div>
        <div className="talk-actions">
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => changeLang(e.target.value)}
          >
            {talkLanguages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
          <button className="talk-link" onClick={() => setChecking(true)}>
            {t.voiceCheck}
          </button>
        </div>
      </header>

      {checking && (
        <VoiceCheck
          cloud={cloud.current}
          lang={lang}
          cloudAvailable={cloudAvailable}
          onClose={() => setChecking(false)}
        />
      )}

      {!aiReady && (
        <p className="talk-banner" role="status">
          {t.noKey}
        </p>
      )}

      <section className="talk-doc">
        <span>
          {t.document}: <b>{doc ? doc.name : "…"}</b>
        </span>
        <span className="talk-doc-actions">
          <label className="talk-chip">
            <Upload size={14} /> {t.upload}
            <input
              type="file"
              hidden
              accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain"
              onChange={(e) => {
                upload(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button className="talk-chip" onClick={() => setPasting((p) => !p)}>
            {t.paste}
          </button>
          <button className="talk-chip" onClick={() => loadSample("english")}>
            {lt.sampleEn}
          </button>
          <button className="talk-chip" onClick={() => loadSample("tamil")}>
            {lt.sampleTa}
          </button>
        </span>
      </section>

      {pasting && (
        <div className="talk-paste">
          <textarea
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t.pastePlaceholder}
            rows={5}
          />
          <button className="talk-chip primary" onClick={usePasted}>
            {t.usePasted}
          </button>
        </div>
      )}

      <nav className="talk-tabs" role="tablist">
        {[
          ["talk", lt.tabTalk],
          ["terms", lt.tabTerms],
          ["calc", lt.tabCalc],
          ["progress", lt.tabProgress],
        ].map(([id, name]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`talk-tab ${tab === id ? "on" : ""}`}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </nav>

      <main className="talk-log" aria-live="polite">
        {tab === "terms" && (
          <KeyTerms
            clauses={clauses}
            verified={verified}
            lang={lang}
            t={lt}
            onExplain={explainClause}
            onQuiz={startQuiz}
            onVerify={verifyClause}
          />
        )}
        {tab === "calc" && (
          <Calculators
            clauses={clauses}
            verified={verified}
            lang={lang}
            t={lt}
            onConfirmCore={confirmCore}
            onExplainResult={explainResult}
          />
        )}
        {tab === "progress" && (
          <Progress
            clauses={clauses}
            progress={progress}
            lang={lang}
            t={lt}
            report={report}
            busy={learnBusy}
            onReport={makeReport}
            onQuizAll={startQuizAll}
            onPractiseWeak={practiseWeak}
          />
        )}
        {tab === "talk" && !started && (
          <div className="talk-start">
            <h1>{t.welcomeTitle}</h1>
            <p>{t.welcomeBody}</p>
            <button className="talk-big" onClick={begin} disabled={!doc}>
              <Mic size={22} /> {t.start}
            </button>
          </div>
        )}
        {tab === "talk" && started && messages.length === 0 && (
          <div className="talk-starters">
            <p>{t.tryAsking}</p>
            {t.starters.map((s) => (
              <button key={s} className="talk-chip" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {tab === "talk" &&
          messages.map((m, i) => (
            <div key={i} className={`talk-msg ${m.role}`}>
              <p>{m.text}</p>
              {m.role === "assistant" && (
                <button
                  className="talk-replay"
                  aria-label={t.replay}
                  onClick={() => say(m.text)}
                >
                  <Volume2 size={14} />
                </button>
              )}
            </div>
          ))}
        {heard && <div className="talk-msg user interim">{heard}…</div>}
        {status === "thinking" && (
          <div className="talk-msg assistant">
            <Loader2 className="spin" size={16} /> {t.thinking}
          </div>
        )}
        {tab === "talk" && quizChips.length > 0 && status !== "thinking" && (
          <div className="talk-followups">
            {quizChips.map((k) => (
              <button
                key={k}
                className="talk-chip"
                onClick={() => quizAction(k)}
              >
                {
                  {
                    next: lt.nextQuestion,
                    end: lt.endQuiz,
                    retry: lt.tryAgain,
                    hint: lt.hint,
                    skip: lt.skip,
                  }[k]
                }
              </button>
            ))}
          </div>
        )}
        {tab === "talk" &&
          !quiz &&
          followups.length > 0 &&
          status !== "thinking" && (
            <div className="talk-followups">
              {followups.map((f) => (
                <button key={f} className="talk-chip" onClick={() => send(f)}>
                  {f}
                </button>
              ))}
            </div>
          )}
        <div ref={bottom} />
      </main>

      {notice && (
        <p className="talk-notice" role="alert">
          {notice}
        </p>
      )}

      {started && (
        <footer className="talk-dock">
          <div className="talk-input">
            <input
              value={typed}
              placeholder={t.typeHere}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !pasting) {
                  send(typed);
                  setTyped("");
                }
              }}
              disabled={pasting}
            />
            <button
              className="talk-send"
              aria-label={t.send}
              disabled={pasting || !typed.trim()}
              onClick={() => {
                send(typed);
                setTyped("");
              }}
            >
              <Send size={18} />
            </button>
          </div>
          <div className="talk-controls">
            <label>
              <input
                type="checkbox"
                checked={handsFree}
                onChange={(e) => setHandsFree(e.target.checked)}
              />{" "}
              {t.handsFree}
            </label>
            {cloudAvailable && (
              <label>
                <input
                  type="checkbox"
                  checked={cloudOn}
                  onChange={(e) => setCloudOn(e.target.checked)}
                />{" "}
                {t.aiVoice}
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={slow}
                onChange={(e) => setSlow(e.target.checked)}
              />{" "}
              {t.slow}
            </label>
            <button className="talk-link" onClick={reset}>
              {t.clear}
            </button>
          </div>
          <div className="talk-microw">
            <button
              className={`talk-mic ${status}`}
              onClick={micTap}
              aria-label={label}
              style={{ "--level": level }}
            >
              <Mic size={30} />
            </button>
            {(status === "speaking" || status === "thinking") && (
              <button
                className="talk-stop"
                onClick={stopAll}
                aria-label={t.stop}
              >
                <Square size={16} /> {t.stop}
              </button>
            )}
          </div>
          {status === "listening" && (
            <div className="talk-level" aria-hidden="true">
              <i style={{ width: `${Math.min(100, (level / 16) * 100)}%` }} />
            </div>
          )}
          <p className="talk-state">{label}</p>
          <p className="talk-fine">{t.fine}</p>
        </footer>
      )}
    </div>
  );
}
