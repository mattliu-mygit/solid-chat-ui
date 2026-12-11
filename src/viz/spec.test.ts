import { describe, expect, it } from "vitest";
import { agreement, bump, counts, experiment, frontier, heatmap, intervals, judges, ladder, latency, ranking, scatter, series, strips, table } from "../../gallery/viz-fixtures";
import { parseViewBlocks } from "./blocks";
import { AGENT_GUIDE } from "./guide";
import { MAX_VIEW_BYTES, validateView, type Problem } from "./spec";

const codes = (input: unknown) => {
  const result = validateView(input);
  return result.ok ? [] : result.problems.map((p: Problem) => `${p.code} ${p.path}`);
};

const base = { ditto_view: 2, kind: "ranking", title: "T", summary: "S.", data: { rows: [{ id: "a", label: "A", value: 1 }] } };

describe("validateView", () => {
  it("accepts every gallery fixture, as objects and as text", () => {
    for (const view of [ranking, intervals, ladder, heatmap, series, scatter, table, judges, agreement, strips, counts, latency, frontier, bump, experiment]) {
      expect(codes(view)).toEqual([]);
      expect(validateView(JSON.stringify(view))).toMatchObject({ ok: true, view: { kind: view.kind } });
    }
  });

  it("accepts every example in AGENT_GUIDE", () => {
    const examples = [...AGENT_GUIDE.matchAll(/```json\n(.*)\n```/g)].map((m) => m[1]);
    expect(examples).toHaveLength(12);
    for (const example of examples) expect(codes(example)).toEqual([]);
  });

  it("rejects an unknown kind, keeping the title and summary for the page", () => {
    for (const kind of ["pie", "toString", "constructor", "__proto__"])
      expect(validateView({ ...base, kind })).toEqual({ ok: false, title: "T", summary: "S.", problems: [expect.objectContaining({ code: "unknown_kind", path: "/kind" })] });
  });

  it("rejects an unknown version, text that isn't JSON, and JSON that isn't an object", () => {
    expect(codes({ ...base, ditto_view: 3 })).toEqual(["unknown_version /ditto_view"]);
    expect(codes('{"ditto_view": 1,')).toEqual(["not_json "]);
    expect(codes("[1, 2]")).toEqual(["not_object "]);
  });

  it("rejects a view over 1 MB whole, with the reason, and never cuts it", () => {
    const rows = Array.from({ length: 20_000 }, (_, i) => ({ id: `row-${i}`, label: `a judge with a long name number ${i}`, value: i }));
    const big = { ...base, data: { rows } };
    expect(JSON.stringify(big).length).toBeGreaterThan(MAX_VIEW_BYTES);
    const result = validateView(big);
    expect(result).toMatchObject({ ok: false, title: "T", summary: "S.", problems: [{ code: "too_large", path: "" }] });
    expect(validateView(JSON.stringify(big))).toMatchObject({ ok: false, problems: [{ code: "too_large" }] });
    // Many rows under the limit are fine: nothing else is limited.
    expect(codes({ ...base, data: { rows: rows.slice(0, 2_000) } })).toEqual([]);
  });

  it("names each bad encoding with its path", () => {
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: "0.91" }] } })).toEqual(["wrong_type /data/rows/0/value"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: Number.NaN }] } })).toEqual(["not_finite /data/rows/0/value"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: 1, color: "#f00" }] } })).toEqual(["unknown_field /data/rows/0/color"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: 1, tone: "green" }] } })).toEqual(["bad_value /data/rows/0/tone"]);
    expect(codes({ ...base, title: undefined })).toEqual(["missing /title"]);
    expect(codes({ ...base, title: "x".repeat(201) })).toEqual(["too_long /title"]);
    expect(codes({ ...base, data: { rows: [base.data.rows[0], base.data.rows[0]] } })).toEqual(["duplicate_id /data/rows/1/id"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: 1, lo: 2, hi: 0 }] } })).toEqual(["bad_range /data/rows/0"]);
    expect(codes({ ...base, metric: { label: "cost", scale: "log", min: 0 } })).toEqual(["bad_value /metric/min"]);
  });

  it("checks lengths, rungs, points, and times against each other", () => {
    expect(codes({ ...heatmap, data: { ...heatmap.data, cells: [[1, 2]] } })).toContain("bad_shape /data/cells");
    expect(codes({ ...table, data: { ...table.data, rows: [["only one"]] } })).toEqual(["bad_shape /data/rows/0"]);
    expect(codes({ ...ladder, data: { ...ladder.data, members: [{ id: "x", label: "X", values: { verbatim: 5, excellent: 4 } }] } })).toEqual(["bad_value /data/members/0/values/excellent"]);
    expect(codes({ ...series, data: { ...series.data, lines: [{ id: "a", label: "A", points: [[1, 2, 3]] }] } })).toEqual(["bad_shape /data/lines/0/points/0"]);
    expect(codes({ ...series, data: { x: { label: "day", kind: "time" }, lines: [{ id: "a", label: "A", points: [["yesterday", 2]] }] } })).toEqual(["bad_time /data/lines/0/points/0/0"]);
    expect(codes({ ...series, data: { x: { label: "day", kind: "time" }, lines: [{ id: "a", label: "A", points: [["2026-12-10T09:00:00Z", 2]] }] } })).toEqual([]);
  });

  it("checks an experiment's leaderboard and child views, and refuses nested experiments", () => {
    expect(codes({ ...experiment, data: { ...experiment.data, leaderboard: { ...table, ditto_view: undefined } } })).toContain("bad_value /data/leaderboard/kind");
    expect(codes({ ...experiment, data: { ...experiment.data, views: [{ ...experiment, ditto_view: undefined }] } })).toEqual(["bad_value /data/views/0/kind"]);
    expect(codes({ ...experiment, data: { ...experiment.data, views: [{ ...ranking, ditto_view: undefined, data: { rows: [{ id: "a" }] } }] } })).toEqual([
      "missing /data/views/0/data/rows/0/label",
      "missing /data/views/0/data/rows/0/value",
    ]);
  });

  it("reads ditto_view 1 as 2", () => {
    expect(validateView({ ...base, ditto_view: 1 })).toMatchObject({ ok: true, view: { ditto_view: 2 } });
  });

  it("checks metrics: by_metric with metrics, ids that exist, a default among them, and a target for better target", () => {
    const pairs = { id: "pairs", label: "pairs", better: "higher" };
    const multi = { ...base, metrics: [pairs, { id: "bias", label: "bias", better: "target", target: 0 }], metric_default: "pairs", data: { rows: [{ id: "a", label: "A", by_metric: { pairs: { value: 0.9, lo: 0.8, hi: 0.95, rank_range: [1, 3], count: "41/45" }, bias: null } }] } };
    expect(codes(multi)).toEqual([]);
    expect(codes({ ...multi, data: { rows: [{ id: "a", label: "A", value: 1 }] } })).toEqual(["missing /data/rows/0/by_metric"]);
    expect(codes({ ...multi, data: { rows: [{ id: "a", label: "A", by_metric: { cost: 1 } }] } })).toEqual(["bad_value /data/rows/0/by_metric/cost"]);
    expect(codes({ ...multi, metric_default: "cost" })).toEqual(["bad_value /metric_default"]);
    expect(codes({ ...multi, metrics: [pairs, { id: "bias", label: "bias", better: "target" }] })).toEqual(["missing /metrics/1/target"]);
    expect(codes({ ...multi, metrics: [pairs, pairs] })).toEqual(["duplicate_id /metrics/1/id", "bad_value /data/rows/0/by_metric/bias"]);
    expect(codes({ ...multi, metric: { label: "x" } })).toEqual(["bad_value /metric"]);
    expect(codes({ ...multi, data: { rows: [{ id: "a", label: "A", by_metric: { pairs: { value: 1, rank_range: [4, 2] } } }] } })).toEqual(["bad_range /data/rows/0/by_metric/pairs/rank_range"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: 1, by_metric: { pairs: 1 } }] } })).toEqual(["bad_value /data/rows/0/by_metric"]);
    expect(codes({ ...table, metrics: [pairs] })).toContain("bad_value /metrics");
  });

  it("lets an experiment's children name its metrics by id, and only its metrics", () => {
    expect(codes({ ...judges, metrics: ["pairs"] })).toContain("bad_value /metrics");
    const leaderboard = experiment.data.leaderboard!;
    expect(codes({ ...experiment, data: { ...experiment.data, leaderboard: { ...leaderboard, metrics: ["pairs", "cost"] } } })).toContain("bad_value /data/leaderboard/metrics/1");
  });

  it("allows one id per facet, and the same id in two facets", () => {
    expect(codes(strips)).toEqual([]);
    const rows = [{ id: "a", label: "A", values: [1] }, { id: "a", label: "A", values: [2] }];
    expect(codes({ ...strips, data: { rows } })).toEqual(["duplicate_id /data/rows/1/id"]);
  });

  it("checks the new kinds' meaning: levels, bump lengths, log axes, the frontier's directions, and a matrix", () => {
    expect(codes({ ...counts, data: { ...counts.data, rows: [{ id: "a", label: "A", values: [1, 6] }] } })).toEqual(["bad_value /data/rows/0/values/1"]);
    expect(codes({ ...bump, data: { ...bump.data, rows: [{ id: "a", label: "A", values: [1] }] } })).toEqual(["bad_shape /data/rows/0/values"]);
    expect(codes({ ...bump, data: { ...bump.data, better: ["higher"] } })).toEqual(["bad_shape /data/better"]);
    expect(codes({ ...frontier, data: { ...frontier.data, points: [{ id: "a", x: 0, y: 0.8 }] } })).toEqual(["bad_value /data/x"]);
    expect(codes({ ...frontier, data: { ...frontier.data, y: { label: "y" } } })).toEqual(["missing /data/y/better"]);
    expect(codes({ ...agreement, data: { ...agreement.data, cells: agreement.data.cells.map((row, i) => row.map((cell, j) => (i === 1 && j === 0 ? 0.1 : cell))) } })).toEqual(["bad_value /data/cells/1/0"]);
    expect(codes({ ...agreement, data: { ...agreement.data, columns: [...agreement.data.columns].reverse() } })).toEqual(["bad_shape /data/columns"]);
    expect(codes({ ...agreement, metric: { label: "kappa" } })).toEqual(["missing /metric"]);
    expect(codes({ ...agreement, metric: { label: "kappa" }, data: { ...agreement.data, scale: "data" } })).toEqual([]);
    expect(codes({ ...agreement, data: { ...agreement.data, numbers: "some" } })).toEqual(["bad_value /data/numbers"]);
    expect(codes({ ...frontier, data: { ...frontier.data, intervals: "picked" } })).toEqual(["bad_value /data/intervals"]);
    expect(codes({ ...agreement, data: { ...agreement.data, mode: undefined, symmetric: true } })).toEqual([]);
    expect(codes({ ...counts, data: { ...counts.data, rows: [{ id: "a", label: "A", values: [1, 2], groups: ["x"] }] } })).toEqual(["bad_shape /data/rows/0/groups"]);
    expect(codes({ ...counts, data: { ...counts.data, stack: "sideways" } })).toEqual(["bad_value /data/stack"]);
  });

  it("rejects a bump view with no columns", () => {
    const empty = validateView({ ...bump, data: { columns: [], rows: [{ id: "a", label: "A", values: [] }] } });
    expect(empty).toMatchObject({ ok: false, problems: [{ code: "bad_shape", path: "/data/columns", message: "A bump view needs at least one column." }] });
  });

  it("rejects ids, names, and keys that every JavaScript object already has, naming the field and value", () => {
    const pairs = { id: "pairs", label: "pairs" };
    const multi = { ...base, metrics: [pairs], data: { rows: [{ id: "a", label: "A", by_metric: { pairs: 1 } }] } };
    // Each case renames one field to a built-in name; a renderer would look it up and find the built-in instead.
    expect(codes({ ...base, data: { rows: [{ id: "constructor", label: "A", value: 1 }] } })).toEqual(["bad_value /data/rows/0/id"]);
    expect(codes({ ...multi, metrics: [{ id: "toString", label: "t" }], data: { rows: [{ id: "a", label: "A", by_metric: { toString: 1 } }] } })).toEqual(["bad_value /metrics/0/id", "bad_value /data/rows/0/by_metric/toString"]);
    expect(codes({ ...multi, metric_default: "valueOf" })).toEqual(["bad_value /metric_default"]);
    expect(codes({ ...base, highlight: ["hasOwnProperty"] })).toEqual(["bad_value /highlight/0"]);
    expect(codes({ ...base, data: { rows: [{ id: "a", label: "A", value: 1, group: "isPrototypeOf", facet: "toLocaleString", extra: { constructor: 2 } }] } })).toEqual([
      "bad_value /data/rows/0/group",
      "bad_value /data/rows/0/facet",
      "bad_value /data/rows/0/extra/constructor",
    ]);
    expect(codes({ ...ladder, data: { ...ladder.data, order: [...ladder.data.order, "valueOf"] } })).toEqual(["bad_value /data/order/" + ladder.data.order.length]);
    expect(codes({ ...agreement, data: { ...agreement.data, rows: ["constructor", ...agreement.data.rows.slice(1)], columns: ["constructor", ...agreement.data.columns.slice(1)] } })).toEqual(["bad_value /data/rows/0", "bad_value /data/columns/0"]);
    expect(codes({ ...bump, data: { ...bump.data, columns: ["toString", ...bump.data.columns.slice(1)] } })).toEqual(["bad_value /data/columns/0"]);
    // JSON.parse keeps "__proto__" as an ordinary key, so a view written as text can carry it.
    expect(codes('{ "ditto_view": 2, "kind": "ranking", "title": "T", "summary": "S.", "data": { "rows": [{ "id": "a", "label": "A", "value": 1, "extra": { "__proto__": 2 } }] } }')).toEqual(["bad_value /data/rows/0/extra/__proto__"]);
    expect(validateView({ ...base, data: { rows: [{ id: "constructor", label: "A", value: 1 }] } })).toMatchObject({
      problems: [{ message: '"id" can\'t be "constructor": every JavaScript object already has a "constructor", so the chart would read the wrong thing. Use another name.' }],
    });
  });
});

describe("parseViewBlocks", () => {
  const view = JSON.stringify(base);

  it("finds each ditto-view block with its offsets and checked view", () => {
    const text = `Intro.\n\n\`\`\`ditto-view\n${view}\n\`\`\`\n\nMiddle.\n\n~~~~ ditto-view\n{"kind": "pie"}\n~~~~\n`;
    const blocks = parseViewBlocks(text);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ source: view, closed: true, result: { ok: true } });
    expect(text.slice(blocks[0].start, blocks[0].end)).toBe(`\`\`\`ditto-view\n${view}\n\`\`\``);
    expect(blocks[1].result).toMatchObject({ ok: false, problems: [{ code: "unknown_kind" }] });
  });

  it("skips other languages and a ditto-view inside another fence", () => {
    const text = "````markdown\n```ditto-view\n{}\n```\n````\n\n```json\n{}\n```\n";
    expect(parseViewBlocks(text)).toEqual([]);
  });

  it("reports a block still streaming as open, unchecked", () => {
    const text = `Here:\n\`\`\`ditto-view\n{"ditto_view": 1, "ki`;
    expect(parseViewBlocks(text)).toEqual([{ source: '{"ditto_view": 1, "ki', start: 6, end: text.length, closed: false, result: null }]);
  });
});
