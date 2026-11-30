// Session-only history; source/language changes cannot inherit an assessment.
export function learningKey(clause, language) {
  return JSON.stringify([
    language,
    clause?.id,
    clause?.source_text,
    clause?.value,
  ]);
}
export function appendAttempt(history, key, evaluation, answer) {
  return {
    ...history,
    [key]: [
      ...(history[key] || []),
      {
        answer,
        status: evaluation.status,
        scenarioId: evaluation.scenario_id,
        question: evaluation.tested_question,
        mode: evaluation.mode,
        criteriaKey: evaluation.criteria?.criteria
          ? JSON.stringify(evaluation.criteria.criteria)
          : evaluation.tested_question,
        doubts: evaluation.unresolved_doubts || [],
        demonstrated: evaluation.demonstrated === true,
      },
    ],
  };
}
export function summarizeAttempts(attempts = []) {
  const latest = attempts.at(-1);
  return {
    attempts: attempts.length,
    demonstrated: [
      ...new Map(
        attempts
          .filter((a) => a.demonstrated)
          .map((a) => [a.criteriaKey || a.question, a.question]),
      ).values(),
    ],
    unresolved: latest && latest.status !== "correct" ? latest.doubts : [],
  };
}
