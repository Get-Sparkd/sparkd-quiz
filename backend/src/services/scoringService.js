// Pure scoring logic — no I/O.
// Scale is config-driven (0/1/2). Per-pillar percent = raw / max,
// where max = (statements in pillar) x (highest scale value).
// Leak = lowest PERCENTAGE of max — never the lowest raw sum.
// Tie handling: the pillar that appears FIRST in config.pillars order wins.
//
// V2 "IT'S ALL OF IT" rule — checked FIRST, before the lowest-% rule:
// if EVERY pillar's raw score is <= ALL_RULE_MAX_RAW (2 of 6 with the
// 3-statement pillars, since the Dec 17 cut to 9 questions), the result is
// "all", not a single pillar.
export const ALL_RESULT_ID = 'all';
export const ALL_RULE_MAX_RAW = 2;

export function scoreAnswers(config, answers) {
  // 1. Validate every statement has an answer in the configured scale
  const values = new Set(config.scale.map((s) => s.value));
  for (const statement of config.statements) {
    const value = answers[statement.id];
    if (value === undefined || !values.has(value)) {
      return { error: `2. Missing or invalid answer for statement ${statement.id}`, status: 422 };
    }
  }

  // 2. Score each pillar as raw / max -> percent
  const maxValue = Math.max(...config.scale.map((s) => s.value));
  const scores = config.pillars.map((pillar) => {
    const own = config.statements.filter((s) => s.pillarId === pillar.id);
    const raw = own.reduce((sum, s) => sum + answers[s.id], 0);
    const max = own.length * maxValue;
    const percent = max === 0 ? 100 : Math.round((raw / max) * 100);
    return { pillarId: pillar.id, name: pillar.name, raw, max, percent };
  });

  // 3. "IT'S ALL OF IT" — every pillar at or below the raw threshold
  if (scores.every((s) => s.raw <= ALL_RULE_MAX_RAW)) {
    return { data: { scores, bottleneckPillarId: ALL_RESULT_ID }, status: 200 };
  }

  // 4. Lowest percentage is the leak (first pillar wins ties)
  const bottleneck = scores.reduce((lowest, score) =>
    score.percent < lowest.percent ? score : lowest,
  );

  return { data: { scores, bottleneckPillarId: bottleneck.pillarId }, status: 200 };
}
