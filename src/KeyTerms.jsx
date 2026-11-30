import { useState } from "react";
import { labelFor } from "./learnCopy.js";

export default function KeyTerms({
  clauses,
  verified,
  lang,
  t,
  onExplain,
  onQuiz,
  onVerify,
}) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState({});

  const startEdit = (c) => {
    setEditing(c.id);
    setDraft(verified[c.id] || c.value);
    setError("");
  };
  const save = async (c) => {
    const r = await onVerify(c, draft.trim());
    if (r.ok) setEditing(null);
    else setError(r.reason);
  };

  return (
    <div className="talk-panel">
      <p className="talk-panel-intro">{t.termsIntro}</p>
      {clauses.map((c) => (
        <article key={c.id} className={`talk-term ${c.found ? "" : "missing"}`}>
          <header>
            <b>{labelFor(c, lang)}</b>
            {c.found ? (
              <span className={`talk-badge ${verified[c.id] ? "ok" : ""}`}>
                {verified[c.id] ? "✓ " + t.confirmed : t.notConfirmed}
              </span>
            ) : (
              <span className="talk-badge">{t.notFound}</span>
            )}
          </header>
          {c.found && (
            <>
              <p className="talk-term-value" lang="en">
                {verified[c.id] || c.value}
              </p>
              <button
                className="talk-link"
                onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}
              >
                {t.source} · {t.page} {c.page || 1}
              </button>
              {open[c.id] && <blockquote lang="en">{c.source_text}</blockquote>}
              {editing === c.id ? (
                <div className="talk-term-edit">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={labelFor(c, lang)}
                  />
                  <button className="talk-chip primary" onClick={() => save(c)}>
                    {t.save}
                  </button>
                  <button
                    className="talk-chip"
                    onClick={() => setEditing(null)}
                  >
                    {t.cancel}
                  </button>
                  {error && <p className="talk-check-msg fail">{error}</p>}
                </div>
              ) : (
                <div className="talk-term-actions">
                  <button className="talk-chip" onClick={() => onExplain(c)}>
                    {t.explain}
                  </button>
                  <button className="talk-chip" onClick={() => onQuiz(c)}>
                    {t.quizMe}
                  </button>
                  <button className="talk-chip" onClick={() => startEdit(c)}>
                    {verified[c.id] ? t.edit : t.confirm}
                  </button>
                </div>
              )}
            </>
          )}
        </article>
      ))}
    </div>
  );
}
