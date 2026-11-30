import { learningKey } from "./learning.js";

export const reportCopy = {
  en: {
    title: "Your understanding report",
    back: "Back to session",
    heading: "IDA LEARNING SUMMARY",
    scope:
      "Evidence from tested scenarios only. This is not a measure of complete understanding of the agreement.",
    attempts: "Recorded attempts",
    demonstrated: "Demonstrated scenarios",
    open: "Scenarios to revisit",
    clause: "Clause-by-clause evidence",
    empty:
      "No assessment recorded yet. Review a source clause and answer its scenario to begin.",
    verified: "Source confirmed",
    unverified: "Source not confirmed",
    page: "Page",
    latest: "Latest result",
    history: "Attempt history",
    answer: "Your answer",
    scenario: "Tested scenario",
    doubts: "Unresolved doubts",
    misconception: "Earlier misconceptions",
    reassessed: "Reassessed with understanding demonstrated",
    revisit: "Review this clause",
    questions: "Questions to ask the lender",
    question: "Could you clarify this term and its conditions in writing:",
    general:
      "Are there charges or conditions not listed in this document? Please provide a complete written payment schedule.",
    other: "Attempts retained in the other language",
    spoken: "Read report aloud",
    print: "Print / save report",
    end: "End session & clear",
    disclaimer:
      "Educational aid only, not legal or financial advice. This report does not recommend signing an agreement.",
    current: "Current clause",
    confirmed: "Confirmed source clauses",
    checked: "Clauses assessed",
    details: "Review evidence",
    retained:
      "Earlier demonstrated evidence remains in the history; later doubts still need review.",
    unknown: "Clarify the answer, units or source conditions.",
    correct: "Understood in tested scenario",
    partial: "Partially understood",
    uncertain: "Uncertain",
    notassessed: "Not assessed",
    wrong: "Misconception",
  },
  ta: {
    title: "உங்கள் புரிதல் அறிக்கை",
    back: "அமர்விற்குத் திரும்பு",
    heading: "IDA கற்றல் சுருக்கம்",
    scope:
      "சோதிக்கப்பட்ட சூழல்களின் ஆதாரம் மட்டுமே. ஒப்பந்தம் முழுவதையும் புரிந்ததற்கான அளவீடு அல்ல.",
    attempts: "பதிவு செய்த முயற்சிகள்",
    demonstrated: "புரிதலைக் காட்டிய சூழல்கள்",
    open: "மீண்டும் பார்க்க வேண்டிய சூழல்கள்",
    clause: "ஒவ்வொரு விதிக்கான ஆதாரம்",
    empty:
      "இன்னும் மதிப்பீடு இல்லை. அசல் விதியை உறுதிசெய்து அதன் சூழல் கேள்விக்குப் பதிலளிக்கவும்.",
    verified: "அசல் விதி உறுதிசெய்யப்பட்டது",
    unverified: "அசல் விதி உறுதிசெய்யப்படவில்லை",
    page: "பக்கம்",
    latest: "சமீபத்திய முடிவு",
    history: "முயற்சிகளின் வரலாறு",
    answer: "உங்கள் பதில்",
    scenario: "சோதிக்கப்பட்ட சூழல்",
    doubts: "தீராத சந்தேகங்கள்",
    misconception: "முந்தைய தவறான புரிதல்கள்",
    reassessed: "மறுமதிப்பீட்டில் புரிதல் காட்டப்பட்டது",
    revisit: "இந்த விதியை மீண்டும் பார்",
    questions: "கடன் வழங்குநரிடம் கேட்க வேண்டியவை",
    question: "இந்த விவரத்தையும் அதன் நிபந்தனைகளையும் எழுத்தில் விளக்க முடியுமா:",
    general:
      "இந்த ஆவணத்தில் இல்லாத கட்டணங்கள் அல்லது நிபந்தனைகள் உள்ளனவா? முழுமையான தவணை அட்டவணையை எழுத்தில் வழங்கவும்.",
    other: "மற்ற மொழியில் உள்ள முயற்சிகள்",
    spoken: "அறிக்கையை வாசி",
    print: "அச்சிடு / அறிக்கையைச் சேமி",
    end: "அமர்வை முடித்து அழி",
    disclaimer:
      "இது கல்வி உதவி மட்டுமே; சட்ட அல்லது நிதி ஆலோசனை அல்ல. ஒப்பந்தத்தில் கையெழுத்திட பரிந்துரைக்கவில்லை.",
    current: "தற்போதைய விதி",
    confirmed: "உறுதிசெய்த அசல் விதிகள்",
    checked: "மதிப்பிட்ட விதிகள்",
    details: "ஆதாரத்தைப் பார்",
    retained:
      "முன்பு காட்டிய புரிதல் வரலாற்றில் உள்ளது; பின்னர் ஏற்பட்ட சந்தேகங்களை மீண்டும் பார்க்க வேண்டும்.",
    unknown: "பதில், அலகுகள் அல்லது அசல் நிபந்தனைகளைத் தெளிவுபடுத்தவும்.",
    correct: "சோதித்த சூழலில் புரிந்தது",
    partial: "பகுதியளவு புரிந்தது",
    uncertain: "உறுதியற்றது",
    notassessed: "மதிப்பிடப்படவில்லை",
    wrong: "தவறான புரிதல்",
  },
};
export function statusText(status, lang) {
  const t = reportCopy[lang] || reportCopy.en;
  return status === "misconception" ? t.wrong : t[status] || t.notassessed;
}
const doubtNames = {
  borrowed_amount: ["Borrowed principal", "கடன் அசல் தொகை"],
  annual_rate: ["Annual interest rate", "ஆண்டு வட்டி"],
  reducing_balance: ["Interest calculation basis", "வட்டி கணக்கீட்டு அடிப்படை"],
  payment: ["Payment amount and period", "தவணைத் தொகையும் காலமும்"],
  duration: ["Repayment duration", "திருப்பிச் செலுத்தும் காலம்"],
  fee_amount: ["Processing fee", "செயலாக்கக் கட்டணம்"],
  one_time: ["Fee frequency", "கட்டணத்தின் எண்ணிக்கை"],
  deducted: ["Disbursal deduction", "வழங்கும் தொகையில் கழித்தல்"],
  late_total: ["Fixed late fee", "நிலையான தாமதக் கட்டணம்"],
  overdue_rate: ["Overdue interest", "நிலுவை வட்டி"],
  waiting: ["Prepayment eligibility", "முன்கூட்டிச் செலுத்தும் தகுதி"],
  prepaid_rate: ["Prepayment charge basis", "முன்கூட்டிச் செலுத்தும் கட்டண அடிப்படை"],
  unsecured: ["Collateral requirement", "பிணையத் தேவை"],
};
export function doubtText(id, lang) {
  return (
    doubtNames[id]?.[lang === "ta" ? 1 : 0] ||
    (reportCopy[lang] || reportCopy.en).unknown
  );
}
export function buildReport(clauses, history, verified, lang = "en") {
  const t = reportCopy[lang] || reportCopy.en;
  const rows = clauses.map((clause, index) => {
    const attempts = history[learningKey(clause, lang)] || [];
    const groups = new Map();
    for (const attempt of attempts) {
      const key = attempt.criteriaKey || attempt.question;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(attempt);
    }
    const scenarios = [...groups.values()];
    const demonstrated = scenarios.filter((entries) =>
      entries.some((e) => e.status === "correct" && e.demonstrated === true),
    );
    const unresolved = scenarios
      .map((entries) => entries.at(-1))
      .filter((e) => e.status !== "correct");
    return {
      clause,
      index,
      attempts,
      label: lang === "ta" ? clause.label_ta : clause.label,
      status: attempts.at(-1)?.status || "notassessed",
      verified: Boolean(clause.found && verified[clause.id]),
      demonstrated: demonstrated.map(
        (entries) =>
          entries.find((e) => e.status === "correct" && e.demonstrated)
            .question,
      ),
      unresolved,
      misconceptions: attempts.filter((e) => e.status === "misconception"),
      reassessed: scenarios
        .filter(
          (entries) =>
            entries.length > 1 &&
            entries.slice(0, -1).some((e) => e.status !== "correct") &&
            entries.at(-1).status === "correct" &&
            entries.at(-1).demonstrated,
        )
        .map((entries) => entries.at(-1).question),
      otherAttempts: (
        history[learningKey(clause, lang === "ta" ? "en" : "ta")] || []
      ).length,
    };
  });
  return {
    rows,
    attempts: rows.reduce((n, r) => n + r.attempts.length, 0),
    demonstrated: rows.reduce((n, r) => n + r.demonstrated.length, 0),
    unresolved: rows.reduce((n, r) => n + r.unresolved.length, 0),
    confirmed: rows.filter((r) => r.verified).length,
    assessed: rows.filter((r) => r.attempts.length).length,
    questions: [
      ...rows
        .filter((r) => !r.verified || r.unresolved.length)
        .map((r) => `${t.question} ${r.label}?`),
      t.general,
    ],
  };
}
export function spokenReport(report, lang = "en") {
  const t = reportCopy[lang] || reportCopy.en;
  return [
    t.title,
    t.scope,
    `${t.attempts}: ${report.attempts}. ${t.demonstrated}: ${report.demonstrated}. ${t.open}: ${report.unresolved}.`,
    ...report.rows.map(
      (r) =>
        `${r.label}. ${statusText(r.status, lang)}. ${r.demonstrated.join(". ")}. ${r.unresolved.map((e) => e.question).join(". ")}`,
    ),
    t.questions,
    ...report.questions,
    t.disclaimer,
  ].join(" ");
}
