# solid-chat-ui/viz: charts that agents describe in JSON

Status: discussion, 2026-12-09. Nothing here is built. The last section lists the choices that are
yours to make.

The idea: an agent writes a small JSON description of a chart (a "view") into a chat message or an
experiment result, and any app (Monopole, Prompting Time, Whooper) draws it with the same Solid
components, themed by the app's `--sc-*` variables. The library checks the JSON, draws it, and
calls the app back on a click. It keeps no data and runs no agent code.

## Why: Monopole's judge-efficacy chat

Monopole chat `chat-898a2264` ran three hill climbs asking which judge models score PR-review drafts
well. In round 2 (`exp-2ed07b69`) the plan's five arms were not candidates. They were a known
quality ladder of canned drafts, best first: verbatim, paraphrase, partial, plausible, offtopic.
What was being compared were the 20 custom steps, one per judge model (`j_opus48_med`, `j_swe2`,
…), each scoring `closeness` from 1 to 5.

Monopole's result page compared arms with the base arm, as for a skill change:

> verbatim vs plausible: +2.80 (95% range +2.33 to +3.27), beats plausible

That line says the ladder is a ladder, which was known before the run. The question was which
judge orders the ladder best. The agent answered it by computing numbers offline and writing a
markdown table into the chat; no chart showed it.

The same data, scored two reasonable ways, crowns opposite judges (computed from
`experiment_calls` for `exp-2ed07b69`; 5 items, each judge scored every arm once per item; the
last column counts the 9 rung pairs per item other than verbatim–paraphrase, 45 in all):

| Judge | mean closeness per rung (verbatim → offtopic) | partial − plausible gap | rung pairs ordered right, per item |
| --- | --- | --- | --- |
| claude-opus-4-8-medium | 5.0 5.0 3.8 1.6 1.4 | **2.2** (best) | 0.80 (7 ties, 2 wrong) |
| claude-sonnet-5-5-medium | 5.0 5.0 3.5 1.4 1.0 | 2.1 | 0.80 (9 ties) |
| gpt-5.6-sol (codex) | 5.0 5.0 3.1 1.4 1.0 | 1.7 | 0.89 |
| swe-2-medium | 5.0 5.0 2.6 2.2 1.4 | **0.4** (worst) | **0.91** (best, but 3 wrong) |

Rank correlation of the rung means with the known order is about 1.0 for all 20 judges, so it can't
tell them apart. Three things follow for the design:

1. A plan has to say what is compared (here: steps) and by which metric, or the page can only
   guess "arms against the base".
2. A leaderboard alone hides why a judge leads. The page needs a chart of each judge's score per
   rung beside it, so a reader sees that opus-4-8 spreads the middle rungs apart and swe-2 squeezes
   them together.
3. The known order needs ties: under this rubric verbatim and paraphrase should both score 5.

## Goals

- One JSON format for a handful of chart kinds that an agent can write correctly on the first try,
  and that a person can read in the raw JSON.
- The same view draws the same way in every app; apps theme it, they don't rebuild it.
- Any Monopole hill climb gets a result chart that answers its own question: arms against a base,
  judges against a known order, judges against labeled answers, models, prompts.
- Accessible as the rest of the library: every view has a sentence of text, a table form, words
  beside every color, marks that open on click or Enter, never on hover.
- Safe with JSON from an agent: no code, no URLs, bounded size.

## Non-goals

- A general chart grammar such as Vega-Lite. Agents that need an unusual chart can still write a
  table or an image.
- Statistics in the library. The producer (Monopole, or the agent) computes means, ranges, and
  correlations. The library only does what drawing needs: sort, best-so-far, and flagging a rung
  out of order.
- Fetching data. Every number is inline in the view.
- Dashboards, layout grids, zoom, brushing, animation.

## Use cases

| Who writes the view | Where it appears | Kind | Example |
| --- | --- | --- | --- |
| Monopole, from the plan's `compare` block | experiment Result | ranking | judges by partial − plausible gap |
| Monopole | experiment Result | ladder | each judge's mean per rung, out-of-order rungs flagged |
| Monopole (today's comparison) | experiment Result | intervals | each skill arm vs the base with its 95% range |
| Monopole | hill-climb list | series (best so far) | each hill climb's top value, oldest first |
| Monopole | experiment Result | heatmap | items × arms, or judge family × thinking level |
| Monopole | experiment Result | scatter (agreement) | judge 1 vs judge 2 per answer, or chair vs member mean |
| Agent in a Monopole chat | chat message | any | "chair score vs best member" across 9 panels |
| Claude, Codex, or Devin in a transcript Prompting Time shows | message text | table, ranking | benchmark numbers a coding agent found |
| Whooper's Ask | answer text | table, series | review latency per week for a repository |

Prompting Time shows transcripts from harnesses it doesn't control, where the only output is text.
So a view must work as text inside a message, not only as a tool call.

## What others do

| Product | How a chart is described | What we take | What we leave |
| --- | --- | --- | --- |
| [Vega-Lite](https://vega.github.io/vega-lite/) | `data` + `mark` + `encoding` (field, type), transforms, expressions | field labels, units, typed axes | the grammar: many valid specs per chart, `data.url` fetches, an expression language that had an XSS bug as late as [Nov 2025 (CVE-2025-59840)](https://github.com/vega/vega/security/advisories/GHSA-7f2v-3qq3-vvjf) |
| [Observable Plot](https://observablehq.com/plot/) | marks (dot, rule, line, cell, text) with channels | marks as the drawing vocabulary inside our components | JavaScript as the spec |
| [W&B custom charts](https://docs.wandb.ai/guides/app/features/custom-charts) | a saved Vega-Lite preset + a table + a map from preset fields to columns (`wandb.plot_table`) | **fixed presets the producer fills with data** | writing Vega |
| MLflow compare runs | pick a chart type (parallel coordinates, scatter, box, contour), pick metrics from menus | scatter and box as kinds | parallel coordinates (hard to read, hover-driven) |
| [Braintrust](https://docs.braintrust.dev/evaluate/compare-experiments), [LangSmith](https://docs.langchain.com/langsmith/compare-experiment-results) | a baseline experiment; per-row score deltas, green improvements, red regressions, counts of each | intervals and table cells with a tone and a word | the baseline as the only framing |
| [ChatGPT data analysis](https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt) | Python draws; bar, line, pie, scatter become interactive; "View as table" | **a table form for every chart** | hover to read values |
| [Claude artifacts](https://newsletter.pragmaticengineer.com/p/how-anthropic-built-artifacts) | the model writes React (recharts) or HTML, run in a sandboxed iframe with a strict CSP | — | running model-written code; it needs a sandbox and isn't themeable |
| [Vercel AI SDK](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces), [assistant-ui tool UIs](https://www.assistant-ui.com/docs/tools/tool-ui) | the model calls a tool; the app maps `tool-<name>` parts to its own component | a tool call as one way to attach a view | tool calls as the only way (transcripts have none) |
| [json-render](https://github.com/vercel-labs/json-render), [A2UI](https://a2ui.org/) (Google, Dec 2025) | the app publishes a catalog of trusted components; the model emits JSON that names only those; no code | **catalog of kinds, validated JSON, a prompt generated from the catalog** | general UI trees and actions |

The newest products agree: the model emits declarative JSON limited to components the app trusts
(json-render, A2UI), or a tool call the app renders (AI SDK, assistant-ui). Only Claude artifacts
run model code, and they need an isolated origin to do it.

## The view format

### Envelope

Every view has the same outer fields:

```json
{
  "sc_view": 1,
  "kind": "ranking",
  "title": "Which judge separates partial from plausible drafts",
  "summary": "opus-4-8-medium separates them most (2.2 points), swe-2-medium least (0.4). 5 items: gaps closer than about 0.6 may be noise.",
  "metric": { "label": "partial − plausible gap", "unit": "points", "better": "higher", "min": 0, "max": 4 },
  "data": { }
}
```

| Field | Rule |
| --- | --- |
| `sc_view` | format version, `1`. An app that doesn't know the version shows `summary` and the raw JSON |
| `kind` | one of the seven kinds below |
| `title` | required, ≤ 120 characters |
| `summary` | required, ≤ 600 characters: the finding in a sentence. Screen readers read it; it shows above the chart |
| `metric` | what the numbers are: `label`, `unit`, `better` (`higher`, `lower`, or omitted), optional `min`/`max` for the axis, `decimals` |
| `data` | the kind's data, inline |
| `note` | optional, ≤ 300 characters: method and caveats, under the chart |

Every row, line, or point that a click can pick has an `id`, and may carry a `ref`: an opaque
string the app interprets, such as `"experiment:exp-2ed07b69"`. The library passes it to
`onPick(ref)` and never treats it as a link.

### Tones: color always with a word

The agent never picks a color. It may give a row a `tone`, and the library writes a word beside the
mark in that color:

| `tone` | Color token | Default word | Use |
| --- | --- | --- | --- |
| `good` | `--sc-good` (green) | "better" | beats the reference, in order |
| `bad` | `--sc-danger` (red) | "worse" | worse than the reference, failed |
| `warn` | `--sc-warn` (orange) | "check" | out of order, partial data, within noise but suspicious |
| `neutral` (default) | `--sc-text-muted` | none | |

A row's `words` replaces the default word: `"tone": "good", "words": "beats plausible"`. Series and
groups get colors from a fixed 8-color list (`--sc-series-0` … `--sc-series-7`) in the order they
appear, and each line is labeled at its end, so the legend is never the only key.

### The seven kinds

**`ranking`** (leaderboard). Rows sorted by value, best first by `metric.better`, with rank numbers
and optional ranges. Replaces "arm vs base" when many things are compared.

```json
"data": {
  "rows": [
    { "id": "j_opus48_med", "label": "claude-opus-4-8-medium", "value": 2.2, "n": 5 },
    { "id": "j_sonnet55", "label": "claude-sonnet-5-5-medium", "value": 2.1, "n": 5 },
    { "id": "j_swe2", "label": "swe-2-medium", "value": 0.4, "n": 5, "tone": "warn", "words": "squeezes the middle rungs" }
  ]
}
```

Optional per row: `lo`, `hi` (a range, such as a 95% range from resampling the items), `group`
(groups get a series color and a legend), `extra` (≤ 3 secondary numbers, such as cost and seconds,
shown as columns).

**`intervals`** (dot with range against a reference). Rows in the given order, each a value with its
range, and a reference line, such as zero for "same as the base". Today's `DiffChart` and Braintrust's
baseline deltas. Same rows as `ranking`, plus:

```json
"data": { "reference": { "value": 0, "label": "same as plausible" }, "rows": [
  { "id": "verbatim", "label": "verbatim", "value": 2.8, "lo": 2.33, "hi": 3.27, "tone": "good", "words": "beats plausible" } ] }
```

**`ladder`** (rank-order chart). A known order, best first, with ties as nested arrays, and each
compared thing's value per rung. One row per member; along a shared score axis, one numbered mark
per rung. Marks with the same value stack. When a lower rung scores above a higher rung, an orange
bar joins the two marks with the words "out of order", and the row ends with its metric value.

```json
"data": {
  "order": [["verbatim", "paraphrase"], "partial", "plausible", "offtopic"],
  "members": [
    { "id": "j_opus48_med", "label": "claude-opus-4-8-medium", "values": { "verbatim": 5.0, "paraphrase": 5.0, "partial": 3.8, "plausible": 1.6, "offtopic": 1.4 } },
    { "id": "j_swe2", "label": "swe-2-medium", "values": { "verbatim": 5.0, "paraphrase": 5.0, "partial": 2.6, "plausible": 2.2, "offtopic": 1.4 } }
  ],
  "row_value": { "label": "partial − plausible gap", "between": ["partial", "plausible"] }
}
```

```
Known order: 1 verbatim = 1 paraphrase · 3 partial · 4 plausible · 5 offtopic
                          closeness  1 ─────────── 3 ─────────── 5
claude-opus-4-8-medium            ⑤④           ③              ①①   gap 2.2 · in order
swe-2-medium                       ⑤    ④③                    ①①   gap 0.4 · in order
```

A click on a row opens its per-item values under the chart when the member has `items`
(`{ "pr64911-r1": { "partial": 3, … } }`), the way `ItemArmHeatmap` opens an item today.

**`heatmap`**. Rows × columns, each cell's number written in it, darker for higher (or for better
when `metric.better` is set). Items × arms today; judge family × thinking level for a judge study.

```json
"data": { "rows": ["opus-5-5", "gpt-6-sol", "gemini-4-neon"], "columns": ["none", "low", "medium", "high"],
          "cells": [[null, 1.0, 1.1, 0.9], [1.4, null, 1.6, 1.6], [null, 1.0, 1.0, 1.0]] }
```

`null` is "not measured" and shows "—". Cells may be objects `{ "value": 1.6, "tone": "good", "words": "…" }`.

**`series`** (lines and steps). Each line is points `[x, y]` or `[x, y, lo, hi]`; `x.kind` is
`index`, `number`, or `time` (ISO strings). `"derive": "best_so_far"` adds a dashed step line of the
best value so far, as `ClimbHistory` and sweep dashboards draw. At most 12 lines.

```json
"data": { "x": { "label": "hill climb", "kind": "index" }, "derive": "best_so_far",
          "lines": [{ "id": "climb", "label": "top judge's gap", "points": [[1, 1.1], [2, 2.2], [3, 1.6]] }] }
```

(Illustrative values.)

**`scatter`** (including agreement). Points `{ id, x, y, label?, group?, count? }`, axis labels,
and `"diagonal": true` for "on this line the two agree". Identical points merge into one circle
sized by and labeled with the count, as `JudgeAgreement` does.

**`table`**. Columns `{ key, label, unit?, decimals? }`, rows of values or `{ value, tone, words }`
cells. The fallback form of every other kind, and a kind of its own for anything else.

### What every kind gets for free

- `summary` above the chart; `title` as the figure's accessible name.
- A "Show as table" button under each chart that swaps in the table form (and back), like
  ChatGPT's "View as table". The table is the same data, so a screen-reader user never needs the SVG.
- Each pickable mark is a focusable button with a full `aria-label` ("2. claude-sonnet-5-5-medium:
  2.1 points, gap partial − plausible"). Click or Enter selects it and writes its values in a line
  under the chart; the library keeps only that selection, as the Queue keeps which row is open.
- Axis labels with units; `metric.better` printed as "higher is better".
- Mark colors meet 3:1 against the background and tone words 4.5:1, checked in `theme.test.ts` as
  the current tokens are.

## How a hill-climb plan names what it compares

Today a Monopole plan has `arms`, `steps`, and `primary_metric`, and the result always compares
arms with a base arm. Proposed: an optional `compare` block in the plan. Without it, the plan means
what it means today.

```json
"compare": {
  "what": "steps",
  "members": [
    { "step": "j_opus48_med", "label": "claude-opus-4-8-medium", "tags": { "family": "opus", "level": "medium", "provider": "devin" } },
    { "step": "j_swe2", "label": "swe-2-medium", "tags": { "family": "swe", "level": "medium", "provider": "devin" } }
  ],
  "score": "closeness",
  "reference": { "known_order": [["verbatim", "paraphrase"], "partial", "plausible", "offtopic"] },
  "metric": { "id": "rung_gap", "between": ["partial", "plausible"] }
}
```

| `what` | Members are | Arms are | Example |
| --- | --- | --- | --- |
| `arms` (today) | arms | the candidates | skill version vs base |
| `steps` | custom steps, each a judge or a panel | fixtures, such as a quality ladder | the judge study; chairs vs members |
| `models` | arms that differ only by model | the candidates | which drafter model writes best |
| `prompts` | arms that differ only by prompt or skill | the candidates | prompt A/B/C |

| `reference` | Built-in metrics | What the metric measures | Watch out |
| --- | --- | --- | --- |
| `{ "base": "plausible" }` (today) | `delta_vs_base` | mean per-item difference from the base, with a 95% range from resampling items | meaningless when arms are fixtures |
| `{ "known_order": [...] }` | `rung_gap` (two named rungs) | mean score of one rung minus the other | picks one pair; say which |
| | `pairwise_order` | share of rung pairs, per item, the member scores in the right order; ties count as not right | punishes ties, as swe-2's 0.91 vs opus-4-8's 0.80 shows |
| | `spearman_of_means` | rank correlation of rung means with the order | 1.0 for every judge on an easy ladder |
| `{ "labels": "answers/label.json" }` (a correct score per item) | `exact`, `within_one`, `mean_abs_error`, `kappa` | agreement with the labeled score | needs labeled items |
| `{ "member": "j_opus55_med" }` | `agreement` | agreement with another member, such as a replicate | gives the noise floor |

From the `compare` block, Monopole's result gains one generic `leaderboard`:

```json
"leaderboard": { "what": "steps", "metric": { "id": "rung_gap", "label": "partial − plausible gap", "unit": "points", "better": "higher" },
  "rows": [{ "id": "j_opus48_med", "label": "claude-opus-4-8-medium", "value": 2.2, "lo": null, "hi": null, "n": 5 }] }
```

and the page draws it as a `ranking`, plus a `ladder` when the reference is a known order, plus a
`heatmap` over two tags when members carry tags (family × level). The verdict line comes from the
leaderboard ("opus-4-8-medium leads sonnet-5-5-medium by 0.1, within noise"). Install and the
accept rule stay for `what: "arms"`; a judge study has nothing to install, so the page hides them.
Today's comparison becomes the special case `{ "what": "arms", "reference": { "base": … }, "metric":
{ "id": "delta_vs_base" } }`, drawn as `intervals`. The climb chart across hill climbs plots each
one's leaderboard top value, and only joins hill climbs that share a metric.

## How agents attach views

| Way | Where | Checked when | Works in |
| --- | --- | --- | --- |
| A fenced block in message text: ```` ```sc-view ```` + JSON | any chat message | when the app draws it | every app, including transcripts from Claude, Codex, Devin |
| A Monopole action, `experiment-view-add <id> <file>` | the experiment's result, saved | when written; problems go back to the agent with codes, as plan problems do | Monopole |
| Derived from the plan's `compare` block | the experiment's result | never wrong: Monopole builds it | Monopole |
| A tool call, `show_view(view)` | the message's tool part | when called | apps whose agent can call app tools (Monopole chat) |

The library renders no markdown, so apps keep their renderer and hand it one piece: for a code
fence whose language is `sc-view`, draw `<VizBlock source={code} streaming={…} />`. While the fence
is still streaming, VizBlock shows "Drawing chart…"; when it closes, it parses once. A view that
fails the check shows its problems and the raw JSON in a `CodeBlock`, so nothing is lost.

The library also exports `VIEW_GUIDE`, a short markdown text generated from the schema (kinds,
fields, limits, one example each) for skills and system prompts, as json-render's
`catalog.prompt()` does.

## Safety: the view is untrusted input

| Rule | Why |
| --- | --- |
| No expressions, templates, HTML, CSS, or functions in any field; text renders as text nodes | nothing in a view runs |
| No URLs or `href`; `ref` is opaque and only reaches the app's `onPick` | a view can't send the reader anywhere or fetch anything |
| Colors only through `tone` and series order | no hex colors, no styling that breaks contrast |
| The JSON is at most 64 KB; strings ≤ 600 characters (labels ≤ 80); ≤ 200 ranking or table rows, ≤ 12 table columns; heatmap ≤ 60 × 40 cells; series ≤ 12 lines × 500 points; scatter ≤ 2,000 points; ladder ≤ 40 members × 12 rungs | a hostile or confused agent can't freeze the page |
| Numbers must be finite; IDs unique per view; unknown fields rejected | the agent learns about a typo instead of a silent blank |
| Over a limit: reject with a problem code (`too_many_rows`, path `/data/rows`), don't truncate | a cut chart can mislead; the agent can summarize and retry |
| Unknown `kind` or `sc_view`: show `summary` and the raw JSON | old apps degrade to text |

`parseView(json)` returns `{ ok: true, view }` or `{ ok: false, problems: [{ code, path, message }] }`.
It is plain TypeScript with no Solid import, exported from `solid-chat-ui/viz/spec`, so Node tools
and tests can call it.

## Package

- `solid-chat-ui/viz`: `VizView` (draws a parsed view), `VizBlock` (parses text, then draws), and
  one component per kind (`Ranking`, `Intervals`, `Ladder`, `Heatmap`, `Series`, `Scatter`,
  `ViewTable`) that apps can also use directly with typed props.
- `solid-chat-ui/viz/spec`: `parseView`, the TypeScript types, `VIEW_GUIDE`, and a JSON Schema file.
- Still no runtime dependencies: SVG drawn by hand, as Monopole's charts are. Monopole's
  `charts/common.ts` (`scale`, `niceStep`, `median`, `pressKeys`) moves in.
- New tokens: `--sc-good`, `--sc-warn`, `--sc-series-0` … `--sc-series-7`, `--sc-heat` (the
  color heat cells mix toward). `themes/prompting-time.css` maps them.

| Monopole chart today | Becomes |
| --- | --- |
| `DiffChart` in `Result.tsx` | `intervals` |
| `ClimbHistory.tsx` | `series` with `derive: "best_so_far"`, `ref` per point to open a hill climb |
| `ItemArmHeatmap.tsx` | `heatmap` (row click opens the item via `onPick`) |
| `JudgeAgreement.tsx` | `scatter` with `diagonal` |
| `RunTimeline.tsx` | `series` with `x.kind: "time"` |
| `ScoreDistributions.tsx` | stays in Monopole for now; a `dots` kind later if a second app needs it |

## Open choices, with options

### 1. How expressive is the format?

| Option | For | Against |
| --- | --- | --- |
| **A. Seven fixed kinds (proposed)** | one right way per chart; agents get it right; every kind has a table form and tested accessibility | a chart outside the seven needs a new kind or a table |
| B. A Vega-Lite subset | agents already know Vega-Lite; many charts | many specs per chart; hard to make accessible and validate; we'd own a subset that drifts from Vega-Lite |
| C. A mark grammar like Observable Plot (dot, rule, line, cell, text + channels) | flexible, still no code | the agent assembles charts from parts and gets axes, ties, and words wrong; accessibility per mark, not per chart |

### 2. Who computes a hill climb's metric?

| Option | For | Against |
| --- | --- | --- |
| A. Monopole only, from the plan's `compare` block | checked, reproducible, the same on every page | each new reference or metric is Rust work |
| B. The agent only, attaching views | no Monopole change; any analysis | numbers aren't reproducible; each chat re-does the math; the result page still says "arms vs base" |
| **C. Both (proposed)**: Monopole computes the built-in metrics above; agents attach extra views for the rest | the common cases are right by default; agents aren't boxed in | two places views come from; the page has to label agent views as the agent's |

### 3. Where does a view in a chat live?

| Option | For | Against |
| --- | --- | --- |
| **A. Fenced `sc-view` block in text (proposed default)** | works in every transcript and every harness; survives copy and export | the agent can write broken JSON; checked late |
| B. A tool call | checked at call time; typed | needs a tool the agent can call; transcripts from other harnesses have none |
| Both | best of each | two paths to test |

### 4. More colors in the library

DESIGN.md allows three meanings of color: danger, the accent, and neutrals. Charts need green for
"better", orange for "check", and up to 8 series colors.

| Option | For | Against |
| --- | --- | --- |
| **A. Add `--sc-good`, `--sc-warn`, `--sc-series-*` for viz only (proposed)** | matches Monopole's charts and Braintrust/LangSmith green and red | breaks the three-meanings rule for the chat components unless scoped to viz |
| B. Keep three meanings; use shapes and words for good and warn | the rule stays | weaker at a glance; most trackers readers know use green and red |

## Choices for you

1. Fixed kinds (option 1A), starting with `ranking`, `intervals`, `ladder`, `table`, then
   `heatmap`, `series`, `scatter`?
2. A `compare` block in Monopole plans with the built-in references (base, known order, labels,
   another member) and metrics above (option 2C)? And which metric the judge study should have
   used: `rung_gap` or `pairwise_order`, given they crown opposite judges?
3. Fenced `sc-view` blocks as the chat format, with a Monopole tool call or action later (option 3)?
4. Green, orange, and 8 series colors as viz-only tokens (option 4A)?
5. Over-limit views rejected with a problem rather than truncated?
6. The viz code in this repository under `solid-chat-ui/viz`, or a separate package
   (`solid-chat-viz`) so chat-only apps don't carry it? The export path keeps it out of their
   bundle either way.
