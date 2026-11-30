import { labelFor } from "./learnCopy.js";

export default function Progress({
  clauses,
  progress,
  lang,
  t,
  report,
  busy,
  onReport,
  onQuizAll,
  onPractiseWeak,
}) {
  const found = clauses.filter((c) => c.found);
  const state = (c) => progress[c.id]?.status || "new";
  const names = {
    understood: t.pUnderstood,
    practising: t.pPractising,
    needs: t.pNeeds,
    new: t.pNew,
  };
  const done = found.filter((c) => state(c) === "understood").length;
  const weak = found.filter((c) => ["needs", "practising"].includes(state(c)));
  const touched = found.some((c) => state(c) !== "new");

  return (
    <div className="talk-panel talk-report">
      <h2 className="talk-report-title">{t.reportTitle}</h2>
      <p className="talk-report-sum">
        <b>
          {done} / {found.length}
        </b>{" "}
        {t.pSummary}
      </p>
      <div className="talk-meter" aria-hidden="true">
        <i
          style={{
            width: `${found.length ? (done / found.length) * 100 : 0}%`,
          }}
        />
      </div>
      {!touched && <p className="talk-panel-intro">{t.nothingYet}</p>}
      <ul className="talk-report-list">
        {found.map((c) => (
          <li key={c.id}>
            <span>{labelFor(c, lang)}</span>
            <span className={`talk-badge ${state(c)}`}>
              {names[state(c)]}
              {progress[c.id]?.attempts ? ` · ${progress[c.id].attempts}` : ""}
            </span>
          </li>
        ))}
      </ul>
      {report && <p className="talk-report-text">{report}</p>}
      <div className="talk-progress-actions">
        <button className="talk-chip primary" onClick={onQuizAll}>
          {t.startQuiz}
        </button>
        {weak.length > 0 && (
          <button className="talk-chip" onClick={onPractiseWeak}>
            {t.practiseWeak}
          </button>
        )}
        <button
          className="talk-chip"
          disabled={busy || !touched}
          onClick={onReport}
        >
          {t.readReport}
        </button>
        <button className="talk-chip" onClick={() => window.print()}>
          {t.print}
        </button>
      </div>
    </div>
  );
}
