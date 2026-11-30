import { useState } from "react";
import { call } from "./api.js";
import FinancialResult from "./FinancialResult.jsx";

const post = (path, body) =>
  call(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export default function Calculators({
  clauses,
  verified,
  lang,
  t,
  onConfirmCore,
  onExplainResult,
}) {
  const [emi, setEmi] = useState(null);
  const [missed, setMissed] = useState(null);
  const [prepay, setPrepay] = useState(null);
  const [count, setCount] = useState("2");
  const [months, setMonths] = useState("");
  const [prepaid, setPrepaid] = useState("");
  const [owed, setOwed] = useState("");
  const [paid, setPaid] = useState("");
  const [busy, setBusy] = useState(false);

  const sources = Object.fromEntries(
    clauses
      .filter((c) => c.found && verified[c.id])
      .map((c) => [
        c.id,
        {
          value: verified[c.id],
          source_text: c.source_text,
          page: c.page,
          verified: true,
        },
      ]),
  );
  const coreReady =
    verified.principal && verified.interest_rate && verified.tenure;
  const run = async (set, fn) => {
    if (busy) return;
    setBusy(true);
    try {
      set(await fn());
    } catch (e) {
      set({ error: e.message });
    } finally {
      setBusy(false);
    }
  };
  const lateText = clauses.find((c) => c.id === "late_fee")?.source_text || "";
  const explain = (type, result) => {
    const keys = {
      emi: [
        "emi",
        "printed_emi",
        "total_payable",
        "total_interest",
        "net_disbursal",
      ],
      missed: ["fixed_fee_total", "interest_total"],
      prepay: ["prepayment_charge", "principal_plus_charge"],
    }[type];
    const facts = Object.fromEntries(keys.map((k) => [k, result[k]]));
    onExplainResult(type, facts);
  };
  const Result = ({ type, result }) =>
    result ? (
      <>
        <FinancialResult
          result={result}
          type={type === "prepay" ? "prepayment" : type}
          lang={lang}
        />
        {!result.error && !result.message && (
          <button
            className="talk-chip primary"
            onClick={() => explain(type, result)}
          >
            {t.explainResult}
          </button>
        )}
      </>
    ) : null;

  return (
    <div className="talk-panel">
      <section className="talk-calc">
        <h3>{t.emiTitle}</h3>
        {coreReady ? (
          <button
            className="talk-chip"
            disabled={busy}
            onClick={() =>
              run(setEmi, () =>
                post("/calculate/emi", {
                  principal: verified.principal,
                  annual_rate: verified.interest_rate,
                  months: Number(verified.tenure),
                  sources,
                }),
              )
            }
          >
            {t.calcEmi}
          </button>
        ) : (
          <>
            <p className="talk-check-msg fail">{t.needConfirm}</p>
            <button className="talk-chip primary" onClick={onConfirmCore}>
              {t.confirmNow}
            </button>
          </>
        )}
        <Result type="emi" result={emi} />
      </section>

      <section className="talk-calc">
        <h3>{t.missedTitle}</h3>
        {verified.late_fee ? (
          <>
            <label>
              {t.missedCount}
              <input
                type="number"
                min="1"
                max="120"
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <label>
              {t.overdueMonths}
              <input
                value={months}
                onChange={(e) => setMonths(e.target.value)}
              />
            </label>
            <button
              className="talk-chip"
              disabled={busy}
              onClick={() =>
                run(setMissed, () =>
                  post("/simulate/missed", {
                    clause_text: lateText,
                    missed_count: Number(count),
                    overdue_months: months.trim()
                      ? months.split(",").map((v) => Number(v.trim()))
                      : null,
                    sources,
                  }),
                )
              }
            >
              {t.calcMissed}
            </button>
          </>
        ) : (
          <p className="talk-check-msg fail">
            {clauses.find((c) => c.id === "late_fee")?.found
              ? t.confirm + ": " + t.tabTerms
              : t.notFound}
          </p>
        )}
        <Result type="missed" result={missed} />
      </section>

      <section className="talk-calc">
        <h3>{t.prepayTitle}</h3>
        <label>
          {t.prepaid}
          <input value={prepaid} onChange={(e) => setPrepaid(e.target.value)} />
        </label>
        <label>
          {t.outstanding}
          <input value={owed} onChange={(e) => setOwed(e.target.value)} />
        </label>
        <label>
          {t.paidCount}
          <input
            type="number"
            min="0"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
          />
        </label>
        <button
          className="talk-chip"
          disabled={busy || !prepaid || !owed}
          onClick={() =>
            run(setPrepay, () =>
              post("/simulate/prepayment", {
                prepaid_principal: prepaid,
                outstanding_principal: owed,
                completed_instalments: paid.trim() ? Number(paid) : null,
                sources,
              }),
            )
          }
        >
          {t.calcPrepay}
        </button>
        <Result type="prepay" result={prepay} />
      </section>
    </div>
  );
}
