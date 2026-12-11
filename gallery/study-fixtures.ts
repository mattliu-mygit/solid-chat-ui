// The judge study as Golem 0.x draws it (crates/golem/src/experiments/views.rs), built from the
// gallery's judge-ladder data, and the variants the viz-variants prototype compares. Golem's views
// are "now"; each variant is the same numbers in another view or with other options.
import type { DistView, HeatmapView, LadderView, RankingView, ScatterView, View } from "../src/viz";
import { BY_METRIC, ITEMS, JUDGES, METRICS, PAIR_RANGES, RUNGS } from "./viz-fixtures";

/** A fixed pseudo-random sequence in [-1, 1), so the gallery draws the same every time. */
const noise = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** How hard each item makes each rung: one offset per item and rung that every judge sees. */
const itemOffset = (() => {
  const next = noise(11);
  return ITEMS.map(() => RUNGS.map(() => next() * 0.45));
})();

/** The panel's mean per rung. */
const PANEL_MEANS = RUNGS.map((_, r) => JUDGES.reduce((sum, [, , , means]) => sum + means[r], 0) / JUDGES.length);

/**
 * Each judge's score per item and rung, 1 to 5: its rung mean pulled most of the way to the panel's
 * (SHRINK), the item's offset, and a little noise of its own. The pull makes the judges agree on
 * 84% to 100% of scores (median 96%), as in Golem's real study, where agreement ran 0.92 to 1.0.
 */
const SHRINK = 0.15;
const scores = (shrink: number): number[][][] =>
  JUDGES.map(([, , , means], j) => {
    const next = noise(101 + j * 7);
    return ITEMS.map((_, i) => RUNGS.map((_, r) => Math.min(5, Math.max(1, Math.round(PANEL_MEANS[r] + shrink * (means[r] - PANEL_MEANS[r]) + itemOffset[i][r] + next() * 0.12)))));
  });
/** The scores the agreement views compare. */
const SCORES = scores(SHRINK);
/** The scores the ladder and dist draw: each judge's own rung means, unshrunk. */
const RAW = scores(1);

/** Golem's AGREE_WITHIN: scores within half a point agree. */
const WITHIN = 0.5;

function quadraticKappa(pairs: [number, number][]): number | null {
  const levels = [1, 2, 3, 4, 5];
  const n = pairs.length;
  const a = levels.map((l) => pairs.filter(([x]) => x === l).length / n);
  const b = levels.map((l) => pairs.filter(([, y]) => y === l).length / n);
  let observed = 0;
  let expected = 0;
  for (const [x, y] of pairs) observed += (x - y) ** 2 / n;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) expected += a[i] * b[j] * (i - j) ** 2;
  return expected === 0 ? null : Math.round((1 - observed / expected) * 100) / 100;
}

interface Pair {
  within: number;
  kappa: number | null;
  n: number;
}

const flat = (j: number) => SCORES[j].flat();
const pairOf = (i: number, j: number): Pair => {
  const shared: [number, number][] = flat(i).map((score, k) => [score, flat(j)[k]]);
  return { within: Math.round((shared.filter(([x, y]) => Math.abs(x - y) <= WITHIN).length / shared.length) * 100) / 100, kappa: quadraticKappa(shared), n: shared.length };
};

const N = JUDGES.length;
const FULL: (Pair | null)[][] = JUDGES.map((_, i) => JUDGES.map((_, j) => (i === j ? null : pairOf(i, j))));

/** Golem's greedy nearest-neighbour order: the judge that agrees most with the rest first, then each time the unplaced judge most like the last placed. */
const ORDER: number[] = (() => {
  const within = (i: number, j: number) => FULL[i][j]?.within ?? -1;
  const overall = (i: number) => JUDGES.reduce((sum, _, j) => sum + (j === i ? 0 : within(i, j)), 0);
  const placed = [JUDGES.map((_, i) => i).reduce((best, i) => (overall(i) > overall(best) ? i : best), 0)];
  while (placed.length < N) {
    const last = placed[placed.length - 1];
    const rest = JUDGES.map((_, i) => i).filter((i) => !placed.includes(i));
    placed.push(rest.reduce((best, i) => (within(last, i) > within(last, best) ? i : best), rest[0]));
  }
  return placed;
})();

const label = (j: number) => JUDGES[j][1];
const ordered = ORDER.map(label);
const matrixCells = ORDER.map((i) => ORDER.map((j) => (FULL[i][j] ? { value: FULL[i][j]!.within, n: FULL[i][j]!.n, extra: { "weighted kappa": FULL[i][j]!.kappa } } : null)));

/** Every pair once, least alike first. */
const PAIRS = JUDGES.flatMap((_, i) => JUDGES.flatMap((_, j) => (j < i ? [{ i, j, ...FULL[i][j]! }] : []))).sort((a, b) => a.within - b.within || label(a.i).localeCompare(label(b.i)));
const lowest = PAIRS[0];
const highest = PAIRS[PAIRS.length - 1];
const pct = (share: number) => `${Math.round(share * 100)}%`;

/** Golem's agreement view, as it builds it today. */
export const agreementNow: HeatmapView = {
  ditto_view: 2,
  kind: "heatmap",
  title: "How often each pair of steps agree on closeness",
  summary: `Most alike: ${label(highest.i)} and ${label(highest.j)} (${pct(highest.within)}); least alike: ${label(lowest.i)} and ${label(lowest.j)} (${pct(lowest.within)}), as the share of closeness scores within 0.5 of each other.`,
  metric: { label: "scores within 0.5", unit: "share", better: "higher", min: 0, max: 1 },
  note: "Each cell also gives the quadratic weighted kappa. Raw agreement and kappa differ when most scores are the same value; read both.",
  data: { mode: "matrix", symmetric: true, rows: ordered, columns: ordered, row_label: "step", column_label: "step", cells: matrixCells },
};

/** A: the pairs that disagree most, as a ranking of disagreement. */
export const agreementPairs: RankingView = {
  ditto_view: 2,
  kind: "ranking",
  title: "Pairs of judges that disagree most on closeness",
  summary: `${label(lowest.i)} and ${label(lowest.j)} disagree most: ${pct(1 - lowest.within)} of their scores are more than 0.5 apart. ${PAIRS.filter((p) => p.within === 1).length} of ${PAIRS.length} pairs never disagree.`,
  metric: { label: "scores more than 0.5 apart", unit: "share", decimals: 2 },
  note: "Each pair scored the same 25 drafts. Each row's details give the quadratic weighted kappa.",
  data: {
    rows: PAIRS.map((p) => ({ id: `${JUDGES[p.i][0]}~${JUDGES[p.j][0]}`, label: `${label(p.i)} × ${label(p.j)}`, value: Math.round((1 - p.within) * 100) / 100, n: p.n, extra: { "weighted kappa": p.kappa } })),
  },
};

/** B: the matrix, colored around its median, numbers only for the picked judge, its columns named. */
export const agreementMatrix: HeatmapView = {
  ...agreementNow,
  title: "How often each pair of judges agree on closeness",
  data: {
    ...agreementNow.data,
    row_label: "judge",
    column_label: "judge",
    cell_label: "the share of items where the row's judge and the column's judge gave closeness scores within 0.5 of each other",
    scale: "data",
    numbers: "select",
  },
};

/** Each judge's mean agreement with the others, and the judge it agrees with least. */
const PER_JUDGE = JUDGES.map((_, i) => {
  const others = JUDGES.map((_, j) => j).filter((j) => j !== i);
  const apart = others.map((j) => 1 - FULL[i][j]!.within);
  const worst = others.reduce((best, j) => (FULL[i][j]!.within < FULL[i][best]!.within ? j : best), others[0]);
  return { i, value: Math.round((apart.reduce((s, v) => s + v, 0) / apart.length) * 1000) / 1000, worst, lo: Math.min(...apart), hi: Math.max(...apart) };
}).sort((a, b) => b.value - a.value);

/** C: each judge against the rest of the panel. */
export const agreementPanel: RankingView = {
  ditto_view: 2,
  kind: "ranking",
  title: "How often each judge disagrees with the other judges",
  summary: `${label(PER_JUDGE[0].i)} disagrees with the others most (${pct(PER_JUDGE[0].value)} of scores more than 0.5 apart, on average); ${label(PER_JUDGE[N - 1].i)} least (${pct(PER_JUDGE[N - 1].value)}).`,
  metric: { label: "mean share of scores more than 0.5 apart", unit: "share", decimals: 3 },
  note: "Each judge against each of the other 19, over the 25 drafts both scored. The line runs from the judge's most alike partner to its least alike one.",
  data: {
    show_extra: "row",
    rows: PER_JUDGE.map((p) => ({ id: JUDGES[p.i][0], label: label(p.i), value: p.value, lo: Math.round(p.lo * 100) / 100, hi: Math.round(p.hi * 100) / 100, extra: { "Disagrees most with": label(p.worst) } })),
  },
};

// ---- time against quality ----

/** Seconds per item at medium thinking, per model family, and each level's multiple of it. */
const BASE_SECONDS: [prefix: string, seconds: number][] = [
  ["claude-opus", 11],
  ["claude-sonnet", 7.5],
  ["claude-haiku", 3.2],
  ["gpt-5.6-mini", 2.4],
  ["gpt-5.6", 6],
  ["gemini-4-flash", 1.7],
  ["gemini-4", 4.3],
  ["swe-2", 3.6],
  ["kimi", 8.5],
  ["qwen", 5.2],
  ["deepseek", 12.5],
];
const LEVELS = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
const LEVEL_TIME: Record<string, number> = { low: 0.55, medium: 1, high: 2.1 };

/** Golem's family(): a model ID's family and thinking level, from a level suffix. */
function family(model: string): { family: string; level: number } | null {
  const at = model.lastIndexOf("-");
  const level = LEVELS.indexOf(model.slice(at + 1));
  return at < 0 || level < 0 ? null : { family: model.slice(0, at), level };
}

const provider = (model: string) => (model.startsWith("claude") ? "Anthropic" : model.startsWith("gpt") ? "OpenAI" : model.startsWith("gemini") ? "Google" : model.startsWith("swe") ? "Cognition" : "Open weights");

const STEPS = JUDGES.map(([id, model, pairs], index) => {
  const fam = family(model);
  const base = BASE_SECONDS.find(([prefix]) => model.startsWith(prefix))![1];
  const level = fam ? LEVELS[fam.level] : "medium";
  const jitter = 1 + noise(300 + index)() * 0.12;
  return { id, model, fam, seconds: Math.round(base * (LEVEL_TIME[level] ?? 1) * jitter * 10) / 10, pairs, lo: PAIR_RANGES[index].lo - 0.03, hi: Math.min(1, PAIR_RANGES[index].hi + 0.03) };
}).sort((a, b) => (a.fam && b.fam ? a.fam.family.localeCompare(b.fam.family) || a.fam.level - b.fam.level : Number(Boolean(b.fam)) - Number(Boolean(a.fam))) || a.id.localeCompare(b.id));

const familySize = (name: string) => STEPS.filter((s) => s.fam?.family === name).length;
const beats = (a: (typeof STEPS)[number], b: (typeof STEPS)[number]) => a.seconds <= b.seconds && a.pairs >= b.pairs && (a.seconds < b.seconds || a.pairs !== b.pairs);
const ON = STEPS.filter((s) => !STEPS.some((o) => beats(o, s)));
const round2 = (v: number) => Math.round(v * 1000) / 1000;

const points = STEPS.map((s) => ({ id: s.id, x: s.seconds, y: s.pairs, label: s.model, y_lo: round2(s.lo), y_hi: round2(s.hi), ...(s.fam && familySize(s.fam.family) > 1 ? { group: s.fam.family } : {}) }));

/** Golem's time-against-quality scatter, as it builds it today. */
export const scatterNow: ScatterView = {
  ditto_view: 2,
  kind: "scatter",
  title: "Rung pairs ordered right against time per item",
  summary: `${ON.length} of ${STEPS.length} steps are on the frontier, where no other step is both faster and better: ${ON.map((s) => s.model).join(", ")}.`,
  note: "The frontier uses point values; a step within its range of the frontier is on it within noise.",
  data: {
    x: { label: "time per item", unit: "seconds", scale: "log", better: "lower" },
    y: { label: "rung pairs ordered right", unit: "share", better: "higher" },
    frontier: true,
    labels: "frontier",
    points,
    connect: "group",
  },
};

/** A: the same scatter, quiet: ranges and a model's levels only for the picked point. */
export const scatterQuiet: ScatterView = {
  ...scatterNow,
  data: { ...scatterNow.data, intervals: "selected", connect: "selected" },
};

/** B: small multiples, one panel per provider, each model's levels joined. */
export const scatterFacets: ScatterView = {
  ...scatterNow,
  data: {
    ...scatterNow.data,
    facet_label: "provider",
    intervals: "none",
    labels: "all",
    // One frontier per panel would name a provider's best as if it were the study's.
    frontier: false,
    points: points.map((p) => ({ ...p, facet: provider(p.label), label: p.label.replace(/^claude-|^gemini-4-|^gpt-5\.6-?/, "") || p.label })),
  },
};

/** C: a ranking by quality with the time per item beside each row, the frontier in words. */
export const scatterTable: RankingView = {
  ditto_view: 2,
  kind: "ranking",
  title: "Rung pairs ordered right, with time per item",
  summary: scatterNow.summary,
  metric: { label: "rung pairs ordered right", unit: "share", better: "higher", decimals: 2, interval: { level: 0.95, method: "resampling the 5 items" } },
  note: "On the frontier: no other judge is both faster and better.",
  data: {
    show_extra: "row",
    rows: STEPS.map((s) => ({
      id: s.id,
      label: s.model,
      value: s.pairs,
      lo: round2(s.lo),
      hi: round2(s.hi),
      extra: { "seconds per item": s.seconds },
      ...(ON.includes(s) ? { tone: "good" as const, words: "on the frontier" } : {}),
    })),
  },
};

// ---- the rest of the study, as Golem builds it ----

/** Golem's leaderboard: every step, by the metric the reader picks. */
export const rankingNow: RankingView = {
  ditto_view: 2,
  kind: "ranking",
  title: "Steps ranked by the metric you pick",
  summary: "By rung pairs ordered right, swe-2-medium ranks first at 0.91 and claude-opus-4-8-medium last at 0.80. 5 of 20 steps are within noise of the best, over 5 items.",
  metrics: METRICS.map(({ summary: _, ...m }) => (m.id === "pairs" ? { ...m, unit: "share", min: 0, max: 1 } : m)),
  metric_default: "pairs",
  note: "95% ranges come from resampling items (4,000 resamples); a rank range spans the ranks a row could hold among rows whose ranges overlap its own.",
  data: { rows: JUDGES.map(([id, model]) => ({ id, label: model, by_metric: BY_METRIC[id] })) },
};

const perRung = (values: number[]) => Object.fromEntries(RUNGS.map((rung, i) => [rung, Math.round(values[i] * 10) / 10]));

/** Golem's ladder: every step's mean per rung. */
export const ladderNow: LadderView = {
  ditto_view: 2,
  kind: "ladder",
  title: "Each step's mean closeness per rung of the known order",
  summary: "Mean closeness per arm, best rung first; a lower rung scored above a higher one is out of order. swe-2-medium leads by rung pairs ordered right.",
  metric: { label: "closeness", better: "higher" },
  data: { order: [["verbatim", "paraphrase"], "partial", "plausible", "offtopic"], members: JUDGES.map(([id, model], j) => ({ id, label: model, values: perRung(RUNGS.map((_, r) => RAW[j].reduce((s, item) => s + item[r], 0) / ITEMS.length)) })) },
};

/** Golem's dist: every item's score from each step, one panel per step. */
export const distNow: DistView = {
  ditto_view: 2,
  kind: "dist",
  title: "Every item's closeness from each step, by rung",
  summary: "Each dot is one item's closeness for one rung, best rung first, so a step that separates rungs shows apart clusters; swe-2-medium first, the leader by the default metric.",
  metric: { label: "closeness", better: "higher" },
  data: { mode: "points", facet_label: "step", rows: JUDGES.flatMap(([id, model], j) => RUNGS.map((rung, r) => ({ id: `${id}/${rung}`, label: rung, facet: model, values: RAW[j].map((item) => item[r]) }))) },
};

/** The leaderboard with its axis fitted to the values: 0.8 to 0.91 no longer sit in the last fifth of a 0–1 axis. */
export const rankingFitted: RankingView = {
  ...rankingNow,
  metrics: METRICS.map(({ summary: _, min: _min, max: _max, ...m }) => (m.id === "pairs" ? { ...m, unit: "share" } : m)),
};

/** The ladder with one judge in color, the leader, and the others gray; its name ends its line. */
export const ladderOne: LadderView = {
  ...ladderNow,
  summary: "swe-2-medium, first by rung pairs ordered right, in color; the other 19 steps in gray. Pick another step in the list to put it in color.",
  highlight: [JUDGES[0][0]],
};

/** The tied top rungs share a name and a color, as the known order ties them. */
const rungGroup = (rung: string) => (rung === "verbatim" || rung === "paraphrase" ? "verbatim or paraphrase" : rung);

/** The dist with one row per judge: every item's score on every rung, side by side, colored by rung. */
export const distJudges: DistView = {
  ...distNow,
  summary: "One row per step; each dot is one item's closeness on one rung, colored by rung. A step that separates rungs shows its colors apart; swe-2-medium first, the leader by the default metric.",
  data: {
    mode: "points",
    stack: "across",
    group_label: "rung",
    rows: JUDGES.map(([id, model], j) => ({ id, label: model, values: RAW[j].flat(), groups: RAW[j].flatMap(() => RUNGS.map(rungGroup)) })),
  },
};

/** Each chart's variants, "now" first; the switcher's letters. */
export const VARIANTS: Record<string, { name: string; variants: [letter: string, words: string, view: View][] }> = {
  agreement: {
    name: "Agreement",
    variants: [
      ["now", "Golem today: the matrix, fixed 0–1 colors, every number", agreementNow],
      ["A", "Pairs that disagree most, as a list", agreementPairs],
      ["B", "Matrix: colors around the median, numbers on click", agreementMatrix],
      ["C", "Each judge against the rest of the panel", agreementPanel],
    ],
  },
  scatter: {
    name: "Time against quality",
    variants: [
      ["now", "Golem today: every range, every family's line", scatterNow],
      ["A", "Quiet: ranges and lines for the picked point", scatterQuiet],
      ["B", "One panel per provider", scatterFacets],
      ["C", "Ranked by quality, time beside each row", scatterTable],
    ],
  },
  rest: {
    name: "Rest of the study",
    variants: [
      ["ranking", "Golem's leaderboard: axis fixed at 0–1", rankingNow],
      ["ranking-fit", "Leaderboard: axis fitted to the values", rankingFitted],
      ["ladder", "Golem's ladder: every step in color", ladderNow],
      ["ladder-one", "Ladder: one step in color, the rest gray", ladderOne],
      ["dist", "Golem's dist: a panel of 5 rungs per step", distNow],
      ["dist-steps", "Dist: one row per step, rungs as colors", distJudges],
    ],
  },
};
