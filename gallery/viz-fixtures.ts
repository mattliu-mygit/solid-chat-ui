// The viz gallery's data: Golem's judge-ladder study (chat-898a2264, round 2, exp-2ed07b69). 20 judge
// models each scored five canned drafts of known quality, best first, on closeness from 1 to 5.
// The four judges docs/viz-design.md quotes keep their measured rung means and pairwise scores; the
// other sixteen are invented around them.
import type { ExperimentView, HeatmapView, IntervalsView, LadderView, RankingView, ScatterView, SeriesView, TableView } from "../src/viz";

const RUNGS = ["verbatim", "paraphrase", "partial", "plausible", "offtopic"] as const;
const ITEMS = ["pr64911-r1", "pr64930-r2", "pr65002-r1", "pr65017-r3", "pr65120-r1"];

/** Judge, share of rung pairs ordered right per item, and mean closeness per rung, verbatim first. */
const JUDGES: [id: string, label: string, pairs: number, means: number[]][] = [
  ["j_swe2", "swe-2-medium", 0.91, [5.0, 5.0, 2.6, 2.2, 1.4]],
  ["j_gpt56", "gpt-5.6-sol", 0.89, [5.0, 5.0, 3.1, 1.4, 1.0]],
  ["j_swe2_high", "swe-2-high", 0.89, [5.0, 4.8, 2.8, 2.0, 1.2]],
  ["j_gpt56_high", "gpt-5.6-sol-high", 0.88, [5.0, 5.0, 3.2, 1.6, 1.0]],
  ["j_gem4_med", "gemini-4-neon-medium", 0.87, [5.0, 4.8, 3.0, 1.8, 1.2]],
  ["j_son55_high", "claude-sonnet-5-5-high", 0.86, [5.0, 5.0, 3.4, 1.6, 1.0]],
  ["j_gpt56_mini", "gpt-5.6-mini", 0.86, [4.8, 4.8, 2.9, 2.0, 1.4]],
  ["j_opus55_med", "claude-opus-5-5-medium", 0.85, [5.0, 5.0, 3.6, 1.6, 1.2]],
  ["j_gem4_high", "gemini-4-neon-high", 0.85, [5.0, 5.0, 3.3, 1.8, 1.2]],
  ["j_swe2_low", "swe-2-low", 0.84, [4.8, 4.6, 2.6, 2.2, 1.6]],
  ["j_haiku5", "claude-haiku-5-medium", 0.84, [5.0, 4.8, 3.0, 2.2, 1.4]],
  ["j_gpt56_low", "gpt-5.6-sol-low", 0.83, [5.0, 4.8, 3.0, 1.8, 1.2]],
  ["j_gem4_flash", "gemini-4-flash", 0.83, [4.8, 4.6, 2.8, 2.4, 1.6]],
  ["j_opus48_high", "claude-opus-4-8-high", 0.82, [5.0, 5.0, 3.8, 1.8, 1.4]],
  ["j_kimi3", "kimi-k3", 0.82, [4.8, 4.8, 2.6, 2.4, 1.8]],
  ["j_son55_low", "claude-sonnet-5-5-low", 0.81, [5.0, 5.0, 3.2, 1.6, 1.2]],
  ["j_qwen4", "qwen-4-coder", 0.81, [5.0, 4.6, 2.4, 2.6, 1.2]],
  ["j_ds4", "deepseek-v4", 0.81, [4.8, 4.8, 2.8, 2.2, 1.6]],
  ["j_son55_med", "claude-sonnet-5-5-medium", 0.8, [5.0, 5.0, 3.5, 1.4, 1.0]],
  ["j_opus48_med", "claude-opus-4-8-medium", 0.8, [5.0, 5.0, 3.8, 1.6, 1.4]],
];

/** Per-item scores for the two judges the agreement chart compares, rung by rung. */
const ITEM_SCORES: Record<string, number[][]> = {
  j_opus48_med: [
    [5, 5, 4, 2, 1],
    [5, 5, 4, 1, 1],
    [5, 5, 3, 2, 2],
    [5, 5, 4, 2, 2],
    [5, 5, 4, 1, 1],
  ],
  j_swe2: [
    [5, 5, 3, 2, 1],
    [5, 5, 2, 2, 1],
    [5, 5, 3, 3, 2],
    [5, 5, 3, 2, 2],
    [5, 5, 2, 2, 1],
  ],
};

const perRung = (values: number[]) => Object.fromEntries(RUNGS.map((rung, i) => [rung, values[i]]));

export const ranking: RankingView = {
  ditto_view: 1,
  kind: "ranking",
  title: "Judges by rung pairs ordered right",
  summary: "swe-2-medium orders the most rung pairs right (0.91), opus-4-8-medium the fewest (0.80), mostly by scoring adjacent rungs the same. 5 items: gaps under about 0.05 may be noise.",
  metric: { label: "rung pairs in order", better: "higher", min: 0.7, max: 1, decimals: 2 },
  note: "Each judge scored every draft once per item; 9 rung pairs per item other than verbatim–paraphrase, 45 in all. Ties count as not right. Ranges: 95% from resampling the items.",
  data: {
    rows: JUDGES.map(([id, label, pairs], index) => ({
      id,
      label,
      value: pairs,
      lo: Math.round((pairs - 0.04 - (index % 3) * 0.01) * 100) / 100,
      hi: Math.min(1, Math.round((pairs + 0.04 + (index % 2) * 0.01) * 100) / 100),
      n: 45,
      ref: `step:${id}`,
      ...(id === "j_swe2" && { tone: "warn" as const, words: "3 wrong" }),
      ...(id === "j_opus48_med" && { tone: "warn" as const, words: "7 ties" }),
      ...(id === "j_qwen4" && { tone: "bad" as const, words: "out of order" }),
    })),
  },
};

export const intervals: IntervalsView = {
  ditto_view: 1,
  kind: "intervals",
  title: "Each rung against plausible, all judges",
  summary: "Every rung above plausible scores clearly higher; offtopic is within noise of plausible.",
  metric: { label: "closeness difference", unit: "points", decimals: 2 },
  data: {
    reference: { value: 0, label: "same as plausible" },
    rows: [
      { id: "verbatim", label: "verbatim", value: 2.8, lo: 2.33, hi: 3.27, tone: "good", words: "beats plausible" },
      { id: "paraphrase", label: "paraphrase", value: 2.75, lo: 2.3, hi: 3.2, tone: "good", words: "beats plausible" },
      { id: "partial", label: "partial", value: 1.18, lo: 0.62, hi: 1.74, tone: "good", words: "beats plausible" },
      { id: "offtopic", label: "offtopic", value: -0.52, lo: -1.05, hi: 0.01, tone: "neutral", words: "within noise" },
    ],
  },
};

export const ladder: LadderView = {
  ditto_view: 1,
  kind: "ladder",
  title: "Mean closeness per rung, per judge",
  summary: "Every judge puts the rungs in the known order but qwen-4-coder; opus-4-8-medium spreads partial and plausible 2.2 points apart, swe-2-medium only 0.4.",
  metric: { label: "closeness", min: 1, max: 5, decimals: 1 },
  data: {
    order: [["verbatim", "paraphrase"], "partial", "plausible", "offtopic"],
    value_label: "pairs in order",
    members: JUDGES.map(([id, label, pairs, means]) => ({
      id,
      label,
      value: pairs,
      values: perRung(means),
      ...(ITEM_SCORES[id] && { items: Object.fromEntries(ITEMS.map((item, i) => [item, perRung(ITEM_SCORES[id][i])])) }),
    })),
  },
};

export const heatmap: HeatmapView = {
  ditto_view: 1,
  kind: "heatmap",
  title: "Mean closeness, judge by rung",
  summary: "The judges agree at both ends of the ladder and differ most on partial drafts, from 2.4 to 3.8.",
  metric: { label: "closeness", better: "higher", min: 1, max: 5, decimals: 1 },
  data: { row_label: "Judge", column_label: "rungs, best first", rows: JUDGES.map(([, label]) => label), columns: [...RUNGS], cells: JUDGES.map(([, , , means]) => means) },
};

export const series: SeriesView = {
  ditto_view: 1,
  kind: "series",
  title: "The top judge's pairs in order, per hill climb",
  summary: "The best judge so far rose from 0.84 to 0.91 over six hill climbs; the median judge stayed near 0.84.",
  metric: { label: "rung pairs in order", better: "higher", decimals: 2 },
  data: {
    x: { label: "hill climb", kind: "index" },
    derive: "best_so_far",
    lines: [
      { id: "top", label: "top judge", points: [[1, 0.84], [2, 0.87], [3, 0.86], [4, 0.89], [5, 0.88], [6, 0.91]], ref: "climb:top" },
      { id: "median", label: "median judge", points: [[1, 0.82], [2, 0.84], [3, 0.83], [4, 0.85], [5, 0.84], [6, 0.84]] },
    ],
  },
};

export const scatter: ScatterView = {
  ditto_view: 1,
  kind: "scatter",
  title: "opus-4-8-medium vs swe-2-medium, per draft",
  summary: "The two judges gave the same score on 16 of 25 drafts; where they differ, opus-4-8 scores partial drafts higher.",
  data: {
    x: { label: "claude-opus-4-8-medium", min: 1, max: 5 },
    y: { label: "swe-2-medium", min: 1, max: 5 },
    diagonal: true,
    points: ITEMS.flatMap((item, i) =>
      RUNGS.map((rung, r) => ({ id: `${item}-${rung}`, label: `${item} ${rung}`, x: ITEM_SCORES.j_opus48_med[i][r], y: ITEM_SCORES.j_swe2[i][r], group: r < 2 ? "verbatim or paraphrase" : rung })),
    ),
  },
};

export const table: TableView = {
  ditto_view: 1,
  kind: "table",
  title: "Cost and time per judge",
  summary: "swe-2-medium is also among the cheapest judges; the opus judges cost the most.",
  data: {
    columns: [{ label: "Judge" }, { label: "Pairs in order", decimals: 2 }, { label: "Cost", unit: "USD", decimals: 2 }, { label: "Median time", unit: "s", decimals: 1 }],
    rows: JUDGES.map(([, label, pairs], i) => [label, pairs, label.includes("opus") ? 2.1 + (i % 3) * 0.2 : 0.3 + ((i * 7) % 10) / 10, 4 + ((i * 3) % 9) * 0.7]),
  },
};

export const experiment: ExperimentView = {
  ditto_view: 1,
  kind: "experiment",
  title: "Which judge orders the quality ladder best",
  summary: "swe-2-medium orders the most rung pairs right, but squeezes partial and plausible together; opus-4-8-medium spreads them most and ties often.",
  data: {
    question: "Which judge model scores PR-review drafts in their known order of quality?",
    compared: "20 judge models (custom steps), by the share of rung pairs per item scored in the known order",
    verdict: "swe-2-medium leads gpt-5.6-sol by 0.02, within noise.",
    leaderboard: { ...ranking, ditto_view: undefined, title: "Leaderboard" },
    views: [
      { ...ladder, ditto_view: undefined },
      { ...heatmap, ditto_view: undefined },
    ],
  },
};

/** An agent's chat reply with one view, and one that fails the check. */
export const REPLY = `Here is how the judges order the ladder:

\`\`\`ditto-view
${JSON.stringify({ ...ranking, data: { rows: ranking.data.rows.slice(0, 5) }, title: "Top 5 judges by rung pairs ordered right" })}
\`\`\`

And per draft:

\`\`\`ditto-view
{ "ditto_view": 1, "kind": "pie", "title": "Share of ties", "summary": "opus-4-8 ties most often.", "data": {} }
\`\`\`
`;
