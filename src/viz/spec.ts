// The view format: the JSON an app or an agent writes to describe one chart, its TypeScript types,
// and validateView, which checks untrusted JSON against them. Plain TypeScript with no Solid import,
// so Node tools and tests can call it. docs/viz-design.md explains the format.

/** A word's color: good is green, bad red, warn orange, neutral gray. The word is always written. */
export type Tone = "good" | "bad" | "warn" | "neutral";

/** What the numbers are. */
export interface Metric {
  label: string;
  unit?: string;
  /** Which way is better; ranking sorts best first by it. */
  better?: "higher" | "lower";
  /** The axis's ends, when the scale has natural ones, such as 1 to 5. */
  min?: number;
  max?: number;
  /** Digits after the point; by default up to 2, without trailing zeros. */
  decimals?: number;
}

interface Envelope<K extends string, D> {
  /** The format version, 1. Required at the top level; child views of an experiment may leave it out. */
  ditto_view?: 1;
  kind: K;
  /** Up to 200 characters. */
  title: string;
  /** The finding in one sentence, up to 1,000 characters, shown above the chart. */
  summary: string;
  metric?: Metric;
  /** Method and caveats, under the chart. */
  note?: string;
  data: D;
}

/** A ranking or intervals row. `ref` is opaque: it only reaches the app's onPick. */
export interface ValueRow {
  id: string;
  label: string;
  value: number;
  lo?: number;
  hi?: number;
  /** How many samples the value is from. */
  n?: number;
  tone?: Tone;
  /** Written beside the mark, in the tone's color; replaces the tone's default word. */
  words?: string;
  /** Rows of a group share a color and a marker shape. */
  group?: string;
  ref?: string;
  /** Up to 3 secondary values, such as cost, shown in the details and the table. */
  extra?: Record<string, number | string | null>;
}

export type RankingView = Envelope<"ranking", { rows: ValueRow[] }>;
export type IntervalsView = Envelope<"intervals", { reference?: { value: number; label: string }; rows: ValueRow[] }>;

export interface LadderMember {
  id: string;
  label: string;
  /** The member's value per rung; null for not measured. */
  values: Record<string, number | null>;
  /** The member's score on the view's metric, such as its share of rung pairs in order. */
  value?: number;
  /** Per-item values per rung, shown in the details. */
  items?: Record<string, Record<string, number | null>>;
  tone?: Tone;
  words?: string;
  ref?: string;
}

export type LadderView = Envelope<
  "ladder",
  {
    /** The known order, best first; a nested array is a tie. */
    order: (string | string[])[];
    members: LadderMember[];
    /** What a member's `value` is, such as "pairs in order". */
    value_label?: string;
  }
>;

export type HeatCell = number | null | { value: number | null; tone?: Tone; words?: string };

export type HeatmapView = Envelope<
  "heatmap",
  {
    /** What the rows and columns are, such as "Judge" and "Rung". */
    row_label?: string;
    column_label?: string;
    rows: string[];
    columns: string[];
    /** One array per row, one cell per column; null is "not measured". */
    cells: HeatCell[][];
  }
>;

/** [x, y] or [x, y, lo, hi]; x is a number, or an ISO time when the x axis is time. */
export type SeriesPoint = [number | string, number] | [number | string, number, number, number];

export interface SeriesLine {
  id: string;
  label: string;
  points: SeriesPoint[];
  ref?: string;
}

export type SeriesView = Envelope<
  "series",
  {
    x: { label: string; kind?: "index" | "number" | "time" };
    lines: SeriesLine[];
    /** Adds a dashed step line per line: the best value so far, by metric.better (higher by default). */
    derive?: "best_so_far";
  }
>;

export interface ScatterPoint {
  id: string;
  x: number;
  y: number;
  label?: string;
  group?: string;
  /** How many answers the point stands for; identical points add up. */
  count?: number;
  ref?: string;
}

export interface Axis {
  label: string;
  min?: number;
  max?: number;
}

export type ScatterView = Envelope<
  "scatter",
  {
    x: Axis;
    y: Axis;
    points: ScatterPoint[];
    /** Draws the line where x equals y: on it the two agree. */
    diagonal?: boolean;
  }
>;

export type TableCell = string | number | null | { value: string | number | null; tone?: Tone; words?: string };

export interface TableColumn {
  label: string;
  unit?: string;
  decimals?: number;
}

export type TableView = Envelope<"table", { columns: TableColumn[]; rows: TableCell[][] }>;

/** Any view an experiment can hold. */
export type ChartView = RankingView | IntervalsView | LadderView | HeatmapView | SeriesView | ScatterView | TableView;

export type ExperimentView = Envelope<
  "experiment",
  {
    /** The question the experiment asks. */
    question: string;
    /** What is compared, and by which metric, such as "20 judge models, by rung pairs ordered right". */
    compared: string;
    /** The answer in a sentence, such as "swe-2-medium leads gpt-5.6-sol by 0.02, within noise". */
    verdict: string;
    leaderboard?: RankingView;
    views?: ChartView[];
  }
>;

export type View = ChartView | ExperimentView;
export type ViewKind = View["kind"];

export const VIEW_KINDS: readonly ViewKind[] = ["ranking", "intervals", "ladder", "heatmap", "series", "scatter", "table", "experiment"];

/** A view's JSON may be at most 1 MB. */
export const MAX_VIEW_BYTES = 1_048_576;
export const MAX_TITLE = 200;
export const MAX_SUMMARY = 1_000;

export type ProblemCode =
  | "not_json"
  | "too_large"
  | "not_object"
  | "unknown_version"
  | "unknown_kind"
  | "missing"
  | "unknown_field"
  | "wrong_type"
  | "not_finite"
  | "bad_value"
  | "too_long"
  | "duplicate_id"
  | "bad_shape"
  | "bad_range"
  | "bad_time";

/** One thing wrong with a view: a code, a JSON Pointer to the field, and a sentence. */
export interface Problem {
  code: ProblemCode;
  path: string;
  message: string;
}

export type ValidateResult =
  | { ok: true; view: View }
  /** title and summary are there when the JSON had them as strings, so a page can still show them. */
  | { ok: false; problems: Problem[]; title?: string; summary?: string };

// ---- The checker: a small combinator per JSON shape. Each adds problems and never throws. ----

type Check = (value: unknown, path: string, problems: Problem[]) => void;

const TONES = ["good", "bad", "warn", "neutral"];

const typeName = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "an array" : typeof value === "object" ? "an object" : `a ${typeof value}`);

const wrong = (problems: Problem[], path: string, wanted: string, value: unknown) =>
  problems.push({ code: "wrong_type", path, message: `Expected ${wanted}, got ${typeName(value)}.` });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const str =
  (max?: number): Check =>
  (value, path, problems) => {
    if (typeof value !== "string") return wrong(problems, path, "a string", value);
    if (max !== undefined && value.length > max) problems.push({ code: "too_long", path, message: `At most ${max} characters; this has ${value.length}.` });
  };

const num: Check = (value, path, problems) => {
  if (typeof value !== "number") return wrong(problems, path, "a number", value);
  if (!Number.isFinite(value)) problems.push({ code: "not_finite", path, message: "Numbers must be finite." });
};

const nullable =
  (check: Check): Check =>
  (value, path, problems) =>
    value === null ? undefined : check(value, path, problems);

const oneOf =
  (choices: readonly (string | number | boolean)[]): Check =>
  (value, path, problems) => {
    if (!choices.includes(value as string)) problems.push({ code: "bad_value", path, message: `Expected one of ${choices.map((c) => JSON.stringify(c)).join(", ")}, got ${JSON.stringify(value)}.` });
  };

const arr =
  (item: Check): Check =>
  (value, path, problems) => {
    if (!Array.isArray(value)) return wrong(problems, path, "an array", value);
    value.forEach((entry, index) => item(entry, `${path}/${index}`, problems));
  };

const record =
  (item: Check): Check =>
  (value, path, problems) => {
    if (!isObject(value)) return wrong(problems, path, "an object", value);
    for (const [key, entry] of Object.entries(value)) item(entry, `${path}/${pointer(key)}`, problems);
  };

/** An object with these fields; a field name ending in "?" is optional. Unknown fields are problems. */
const obj =
  (fields: Record<string, Check>): Check =>
  (value, path, problems) => {
    if (!isObject(value)) return wrong(problems, path, "an object", value);
    const known = new Map(Object.entries(fields).map(([name, check]) => [name.replace(/\?$/, ""), { check, optional: name.endsWith("?") }]));
    for (const [name, { check, optional }] of known) {
      if (value[name] === undefined) {
        if (!optional) problems.push({ code: "missing", path: `${path}/${name}`, message: `"${name}" is required.` });
      } else check(value[name], `${path}/${name}`, problems);
    }
    for (const name of Object.keys(value)) {
      if (!known.has(name)) problems.push({ code: "unknown_field", path: `${path}/${pointer(name)}`, message: `Unknown field "${name}"; allowed: ${[...known.keys()].join(", ")}.` });
    }
  };

const pointer = (key: string) => key.replace(/~/g, "~0").replace(/\//g, "~1");

const metric = obj({ label: str(), "unit?": str(), "better?": oneOf(["higher", "lower"]), "min?": num, "max?": num, "decimals?": oneOf([0, 1, 2, 3, 4, 5, 6]) });

const valueRow = obj({
  id: str(),
  label: str(),
  value: num,
  "lo?": num,
  "hi?": num,
  "n?": num,
  "tone?": oneOf(TONES),
  "words?": str(),
  "group?": str(),
  "ref?": str(),
  "extra?": (value, path, problems) => {
    record(nullable((v, p, ps) => (typeof v === "string" ? undefined : num(v, p, ps))))(value, path, problems);
    if (isObject(value) && Object.keys(value).length > 3) problems.push({ code: "bad_shape", path, message: "At most 3 extra values." });
  },
});

const heatCell: Check = (value, path, problems) => {
  if (value === null) return;
  if (isObject(value)) return obj({ value: nullable(num), "tone?": oneOf(TONES), "words?": str() })(value, path, problems);
  num(value, path, problems);
};

const tableCell: Check = (value, path, problems) => {
  const plain: Check = (v, p, ps) => (typeof v === "string" || v === null ? undefined : num(v, p, ps));
  if (isObject(value)) return obj({ value: plain, "tone?": oneOf(TONES), "words?": str() })(value, path, problems);
  plain(value, path, problems);
};

const seriesPoint: Check = (value, path, problems) => {
  if (!Array.isArray(value)) return wrong(problems, path, "a point [x, y] or [x, y, lo, hi]", value);
  if (value.length !== 2 && value.length !== 4) return void problems.push({ code: "bad_shape", path, message: `A point is [x, y] or [x, y, lo, hi]; this has ${value.length} numbers.` });
  if (typeof value[0] !== "string") num(value[0], `${path}/0`, problems);
  value.slice(1).forEach((v, i) => num(v, `${path}/${i + 1}`, problems));
};

const axis = obj({ label: str(), "min?": num, "max?": num });

const envelope = (data: Check, top: boolean) =>
  obj({ [top ? "ditto_view" : "ditto_view?"]: oneOf([1]), kind: str(), title: str(MAX_TITLE), summary: str(MAX_SUMMARY), "metric?": metric, "note?": str(), data });

const DATA: Record<Exclude<ViewKind, "experiment">, Check> = {
  ranking: obj({ rows: arr(valueRow) }),
  intervals: obj({ "reference?": obj({ value: num, label: str() }), rows: arr(valueRow) }),
  ladder: obj({
    order: arr((value, path, problems) => (Array.isArray(value) ? arr(str())(value, path, problems) : str()(value, path, problems))),
    members: arr(obj({ id: str(), label: str(), values: record(nullable(num)), "value?": num, "items?": record(record(nullable(num))), "tone?": oneOf(TONES), "words?": str(), "ref?": str() })),
    "value_label?": str(),
  }),
  heatmap: obj({ "row_label?": str(), "column_label?": str(), rows: arr(str()), columns: arr(str()), cells: arr(arr(heatCell)) }),
  series: obj({ x: obj({ label: str(), "kind?": oneOf(["index", "number", "time"]) }), lines: arr(obj({ id: str(), label: str(), points: arr(seriesPoint), "ref?": str() })), "derive?": oneOf(["best_so_far"]) }),
  scatter: obj({ x: axis, y: axis, points: arr(obj({ id: str(), x: num, y: num, "label?": str(), "group?": str(), "count?": num, "ref?": str() })), "diagonal?": oneOf([true, false]) }),
  table: obj({ columns: arr(obj({ label: str(), "unit?": str(), "decimals?": oneOf([0, 1, 2, 3, 4, 5, 6]) })), rows: arr(arr(tableCell)) }),
};

/** Checks the meaning the shapes can't: unique ids, ranges in order, matching lengths, known rungs, times. */
function checkMeaning(view: View, path: string, problems: Problem[]) {
  const unique = (ids: string[], where: string, field = "id") => {
    const seen = new Set<string>();
    ids.forEach((id, index) => {
      if (seen.has(id)) problems.push({ code: "duplicate_id", path: `${path}/data/${where}/${index}/${field}`, message: `The id "${id}" is used twice; ids must be unique.` });
      seen.add(id);
    });
  };
  const ordered = (lo: number | undefined, hi: number | undefined, at: string) => {
    if (lo !== undefined && hi !== undefined && lo > hi) problems.push({ code: "bad_range", path: at, message: `lo (${lo}) is above hi (${hi}).` });
  };
  const m = view.metric;
  if (m?.min !== undefined && m.max !== undefined && m.min >= m.max) problems.push({ code: "bad_range", path: `${path}/metric`, message: "metric.min must be below metric.max." });
  switch (view.kind) {
    case "ranking":
    case "intervals":
      unique(view.data.rows.map((row) => row.id), "rows");
      view.data.rows.forEach((row, i) => ordered(row.lo, row.hi, `${path}/data/rows/${i}`));
      break;
    case "ladder": {
      const rungs = view.data.order.flat();
      const known = new Set(rungs);
      rungs.forEach((rung, i) => {
        if (rungs.indexOf(rung) !== i) problems.push({ code: "duplicate_id", path: `${path}/data/order`, message: `The rung "${rung}" is in the order twice.` });
      });
      unique(view.data.members.map((member) => member.id), "members");
      view.data.members.forEach((member, i) => {
        const rows = [["values", member.values] as const, ...Object.entries(member.items ?? {}).map(([item, values]) => [`items/${pointer(item)}`, values] as const)];
        for (const [where, values] of rows)
          for (const rung of Object.keys(values))
            if (!known.has(rung)) problems.push({ code: "bad_value", path: `${path}/data/members/${i}/${where}/${pointer(rung)}`, message: `"${rung}" is not a rung in data.order.` });
      });
      break;
    }
    case "heatmap": {
      const { rows, columns, cells } = view.data;
      if (cells.length !== rows.length) problems.push({ code: "bad_shape", path: `${path}/data/cells`, message: `${rows.length} rows but ${cells.length} rows of cells.` });
      cells.forEach((row, i) => {
        if (row.length !== columns.length) problems.push({ code: "bad_shape", path: `${path}/data/cells/${i}`, message: `${columns.length} columns but ${row.length} cells.` });
      });
      break;
    }
    case "series": {
      unique(view.data.lines.map((line) => line.id), "lines");
      const time = view.data.x.kind === "time";
      view.data.lines.forEach((line, i) =>
        line.points.forEach((point, j) => {
          const at = `${path}/data/lines/${i}/points/${j}`;
          if (time && (typeof point[0] !== "string" || Number.isNaN(Date.parse(point[0])))) problems.push({ code: "bad_time", path: `${at}/0`, message: `x must be an ISO time such as "2026-12-10T09:30:00Z"; got ${JSON.stringify(point[0])}.` });
          if (!time && typeof point[0] === "string") problems.push({ code: "wrong_type", path: `${at}/0`, message: `x must be a number unless x.kind is "time".` });
          if (point.length === 4) ordered(point[2], point[3], at);
        }),
      );
      break;
    }
    case "scatter":
      unique(view.data.points.map((point) => point.id), "points");
      for (const key of ["x", "y"] as const) {
        const { min, max } = view.data[key];
        if (min !== undefined && max !== undefined && min >= max) problems.push({ code: "bad_range", path: `${path}/data/${key}`, message: `${key}.min must be below ${key}.max.` });
      }
      break;
    case "table":
      view.data.rows.forEach((row, i) => {
        if (row.length !== view.data.columns.length) problems.push({ code: "bad_shape", path: `${path}/data/rows/${i}`, message: `${view.data.columns.length} columns but ${row.length} cells.` });
      });
      break;
    case "experiment":
      if (view.data.leaderboard) checkMeaning(view.data.leaderboard, `${path}/data/leaderboard`, problems);
      view.data.views?.forEach((child, i) => checkMeaning(child, `${path}/data/views/${i}`, problems));
      break;
  }
}

/** Checks one view's shape, by its kind; `top` is false for an experiment's child views. */
function checkView(value: unknown, path: string, problems: Problem[], top: boolean) {
  if (!isObject(value)) return void problems.push({ code: "not_object", path, message: `A view is a JSON object; got ${typeName(value)}.` });
  if (value.ditto_view !== undefined && value.ditto_view !== 1)
    return void problems.push({ code: "unknown_version", path: `${path}/ditto_view`, message: `This page draws ditto_view 1; got ${JSON.stringify(value.ditto_view)}.` });
  const kind = value.kind;
  if (kind === "experiment") {
    if (!top) return void problems.push({ code: "bad_value", path: `${path}/kind`, message: "An experiment can't hold another experiment." });
    const child: Check = (v, p, ps) => checkView(v, p, ps, false);
    const leaderboard: Check = (v, p, ps) => {
      checkView(v, p, ps, false);
      if (isObject(v) && v.kind !== "ranking") ps.push({ code: "bad_value", path: `${p}/kind`, message: `The leaderboard is a "ranking" view; got ${JSON.stringify(v.kind)}.` });
    };
    return envelope(obj({ question: str(), compared: str(), verdict: str(), "leaderboard?": leaderboard, "views?": arr(child) }), top)(value, path, problems);
  }
  if (typeof kind !== "string" || !(kind in DATA)) {
    return void problems.push({ code: kind === undefined ? "missing" : "unknown_kind", path: `${path}/kind`, message: `"kind" must be one of ${VIEW_KINDS.join(", ")}; got ${JSON.stringify(kind)}.` });
  }
  envelope(DATA[kind as keyof typeof DATA], top)(value, path, problems);
}

/**
 * Checks untrusted JSON, as text or as a parsed value, against the view format. Returns the view,
 * typed, or every problem found, each with a code, a JSON Pointer path, and a sentence an agent can
 * act on. Views over 1 MB are rejected whole, never cut.
 */
export function validateView(input: unknown): ValidateResult {
  let text: string;
  let value: unknown;
  if (typeof input === "string") {
    text = input;
    try {
      value = JSON.parse(input);
    } catch (error) {
      return { ok: false, problems: [{ code: "not_json", path: "", message: `Not valid JSON: ${(error as Error).message}` }] };
    }
  } else {
    value = input;
    try {
      text = JSON.stringify(input) ?? "";
    } catch {
      return { ok: false, problems: [{ code: "wrong_type", path: "", message: "A view must be plain JSON data." }] };
    }
  }
  const named = isObject(value) ? { ...(typeof value.title === "string" && { title: value.title }), ...(typeof value.summary === "string" && { summary: value.summary }) } : {};
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_VIEW_BYTES) {
    return { ok: false, ...named, problems: [{ code: "too_large", path: "", message: `The view is ${(bytes / MAX_VIEW_BYTES).toFixed(1)} MB; the limit is 1 MB. Summarize the data, or split it into several views.` }] };
  }
  const problems: Problem[] = [];
  checkView(value, "", problems, true);
  if (!problems.length) checkMeaning(value as View, "", problems);
  return problems.length ? { ok: false, ...named, problems } : { ok: true, view: value as View };
}
