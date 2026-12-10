# Presenting experiment and evaluation results: research and recommendations

Status: research, 2026-12-10. The six additions under "Priorities" are built in solid-ditto 0.3.0
(`ditto_view: 2`), with the app passing rank ranges and tones per metric; [REFERENCE.md](REFERENCE.md)'s Viz section
describes them as built, including where they differ from the sketches here. This document recommends charts and options for
`solid-ditto/viz`; [viz-design.md](viz-design.md) describes the format as built, and [REFERENCE.md](REFERENCE.md)'s
Viz section is the API reference.

Words used here, as in viz-design.md: a **member** is one thing being compared (a judge, an arm, a
model at one thinking level). A **metric** is one number the producer (Golem or an agent) computes
per member, such as "rung pairs ordered right", "partial − plausible gap", or "cost per item". An
**interval** is the range the producer reports around a value, such as a 95% range from resampling
the items.

## In brief

1. **Dots on a shared axis, not bars.** People read position along a common scale more accurately
   than length or area ([Cleveland & McGill 1985](https://webspace.ship.edu/pgmarr/Geo441/Readings/Cleveland%20and%20McGill%201985%20-%20Graphical%20Perception%20and%20Graphical%20Methods%20for%20Analyzing%20Scientific%20Data.pdf)),
   and a bar of a mean makes readers think the data sit inside the bar
   ([Newman & Scholl 2012](https://perception.yale.edu/papers/12-Newman-Scholl-PBR.pdf)). Ditto's
   `ranking` and `intervals` already draw dots; keep it that way everywhere.
2. **Every compared value needs its interval, its n, and a label saying what the interval is**
   ([Cumming & Finch 2005](https://courses.media.mit.edu/2010spring/mas964/Week3/cumming2005.pdf),
   rule 1). With 5 items and 20 judges most intervals overlap, so a rank of "1" is often false
   precision. LMArena now shows a **rank spread** ("1–4") instead of a single rank for that reason
   ([Arena ranking method](https://arena.ai/blog/ranking-method)).
3. **With small n, show the points.** An interval alone is read as a hard category
   ([Padilla, Kay & Hullman 2022](http://space.ucmerced.edu/Downloads/publications/Uncertainty_Visualization_Padilla_Kay_Hullman_2022.pdf));
   for samples under about 20, plot every value ([Weissgerber et al. 2015](https://journals.plos.org/plosbiology/article?id=10.1371%2Fjournal.pbio.1002128)).
   Ditto has no chart of raw values per member today.
4. **The goal picks the metric, so the reader must be able to pick it too.** Every leaderboard
   studied lets the reader choose the column and sort it (Hugging Face, Braintrust, LangSmith,
   MLflow). Two things must stay separate: which direction is *good* (a fact about the metric:
   cost lower, accuracy higher, bias closest to 0) and which end is *shown first* (a fact about the
   question: "best judge" or "worst judge").
5. **Color means "beyond noise", in the good or bad direction; gray means inconclusive.** Statsig,
   Optimizely, Eppo, and GrowthBook all do this, with words beside the color.
6. **When two reasonable metrics crown different winners, that is the finding.** A slope or bump
   chart (each member's rank under metric A joined to its rank under metric B) shows it at a glance.
   viz-design.md's judge table (opus-4-8 best by gap, swe-2 best by pairs ordered right) is exactly
   this case.
7. **Trade-offs get a scatter with a Pareto frontier**: the line through the points that no other
   point beats on both cost and quality ([Artificial Analysis](https://artificialanalysis.ai/models)).
8. **Drill-down is a per-item table of differences from a baseline**, with counts of improvements
   and regressions and a sort by regression (Braintrust, LangSmith, Phoenix, Weave).
9. **Agreement is not correlation.** Two judges can correlate at 0.94 and still differ by a point on
   every item ([Bland & Altman 1986](https://www-users.york.ac.uk/~mb55/meas/ba.htm)); kappa drops
   when most scores are the same value ([Feinstein & Cicchetti 1990](https://pubmed.ncbi.nlm.nih.gov/2348207/)).
10. **Every new control must work from the keyboard and keep the table form in step.** Ditto's
    existing rules (summary text, "Show as table", marks as buttons) match W3C and Chartability; a
    metric picker and sort toggle must follow them too.

## What leading tools do

| Tool | What it shows | Take | Leave |
| --- | --- | --- | --- |
| W&B Models panels | [Parallel coordinates](https://wb-21fd5541.mintlify.app/models/app/features/panels/parallel-coordinates): one line per run across axes, per-axis log scale and "flip axis" (for loss next to accuracy), [brushing an axis range](https://docs.coreweave.com/support/models/articles/how-do-i-use-the-parallel-coordinates-chart-in-wandb). [Run comparer](https://wb-21fd5541.mintlify.app/models/app/features/panels/run-comparer): one column per run, "Diff only". [Sweeps](https://docs.coreweave.com/products/wandb/sweeps/visualize-sweep-results) default to parallel coordinates, parameter importance, and a scatter | per-axis log and direction; "differences only"; parameter importance as a ranking | parallel coordinates in a chat: hover-driven and unreadable past about ten lines |
| W&B in chat (ARIA) | [Renders live panels in the chat](https://docs.coreweave.com/products/aria/chat); changes the reader makes, such as turning on diff only, aren't saved | the app decides whether a reader's metric choice persists | — |
| W&B Weave | [Compare evaluations](https://docs.coreweave.com/products/wandb/weave/guides/evaluation/compare_evals): leftmost evaluation is the baseline; a radar chart, bar charts per metric, coverage charts for pass/fail; for exactly two evaluations, a scatter of each example's metric in A vs B, brushable to filter the table | the per-example A vs B scatter | the radar: its area depends on axis order and scaling, and it compares angles, not positions |
| MLflow | [Compare runs](https://docs.redhat.com/en/documentation/red_hat_openshift_ai_self-managed/3.5/html/working_with_mlflow/track-and-compare-mlflow-experiments_mlflow): parallel coordinates, scatter, box, contour, each with axis dropdowns; "Show differences only"; [sort and group runs](https://docs.databricks.com/aws/en/mlflow/visualize-runs) | axis dropdowns are metric pickers; a box per run | contour plots |
| Braintrust | [Compare experiments](https://docs.braintrust.dev/evaluate/compare-experiments): baseline, per-row score deltas green and red, sort by regressions; a summary table with experiments as columns and metrics as rows, best and worst highlighted per metric, aggregation avg, max, or min. Its [summary API](https://docs.braintrust.dev/api-reference/experiments/summarize-experiment) returns score, diff, improvements, regressions | counts of improvements and regressions; best and worst per metric row | the baseline as the only framing |
| LangSmith | [Comparison view](https://docs.langchain.com/langsmith/compare-experiment-results): show or hide metric columns, filters, text diff for two experiments; column headers count better and worse runs and [a click filters to the regressions](https://www.langchain.com/blog/regression-testing) | header counts that filter | — |
| Arize Phoenix / AX | [Compare experiments](https://phoenix.arize.com/docs/ax/develop/datasets-and-experiments/compare-experiments): diff mode against a baseline; a charting view with a box plot per experiment, "to distinguish a consistent improvement from a change driven by a few runs" | distributions next to means | — |
| OpenAI Evals dashboard | [Evals in the dashboard](https://community.openai.com/t/evals-in-the-openai-dashboard/1025987): pass rate per testing criterion and each row's output; few public docs on its charts | pass counts per criterion | — |
| Vercel | v0 reports one metric as a plain table ([error-free generation rate](https://vercel.com/blog/v0-composite-model-family)); [agent-eval](https://github.com/vercel-labs/agent-eval) prints "control 7/10 passed (70%), with-mcp 9/10" | counts beside rates: "9/10" says n without a footnote | — |
| LMArena (Chatbot Arena) | Table of score, 95% interval, votes; [rank spread](https://arena.ai/blog/ranking-method): best rank = 1 + models whose lower end is above this model's upper end. Its [monitor](https://github.com/lm-sys/FastChat/blob/main/fastchat/serve/monitor/monitor.py) draws intervals, average win rate, a pairwise "fraction of A wins" matrix, and a battle-count matrix; models under 300 votes are hidden | rank spread; pairwise matrices with counts | Elo-style single numbers without the interval |
| Stanford HELM | Many scenarios × metrics. [HELM Capabilities](https://crfm.stanford.edu/2025/03/20/helm-capabilities.html) ranks by mean score instead of mean win rate because win rate "is dependent on the set of models being compared" and small changes invert it | warn when an aggregate depends on who else is in the table | win rate as the headline |
| Hugging Face Open LLM Leaderboard v2 | [Column picker, filters, search, sort on any column](https://huggingface.co/spaces/open-llm-leaderboard/open_llm_leaderboard/commit/beb2b3228f19a02731dfa5e631849535dc89a4e7); scores [normalized between the random baseline and the maximum](https://huggingface.co/docs/leaderboards/open_llm_leaderboard/normalization) so an easy benchmark doesn't dominate the average | column picker; a chance-level reference | — |
| RewardBench | [Per-category columns](https://huggingface.co/spaces/allenai/reward-bench/raw/main/leaderboard/final-rbv1-data.csv) (Chat, Chat Hard, Safety, Reasoning) beside a weighted score | the closest public analogue of a judge leaderboard: several metrics per judge | — |
| Statsig | [Interval bar gray when it includes zero, green or red when it excludes zero, by whether the metric moved the way you want](https://docs.statsig.com/experiments/statistical-methods/confidence-intervals); a dashed outline for the wider sequential interval; [warnings about multiple comparisons](https://docs.statsig.com/experiments/interpreting-results/faq) | the gray / green / red rule; per-metric direction | hover-only detail cards |
| Optimizely | [Three states](https://docs.optimizely.com/feature-experimentation/docs/optimizely-experiment-results-page): significant and positive, significant and negative, "not yet conclusive"; the interval "starts wide and narrows" | the word "inconclusive" for the gray state | — |
| Eppo | [Lift with interval bands; bands fade as a gradient when there isn't enough data](https://docs.geteppo.com/experiment-analysis/deep-dive/explores/); a [progress bar](https://docs.geteppo.com/experiment-analysis/reading-results/progress-bar/) for "enough data yet" | say when n is too small instead of drawing a confident mark | — |
| GrowthBook | [Uplift drawn as a density (violin)](https://docs.growthbook.io/statistics/overview) rather than a bar, "which tends to lead to more accurate interpretations"; chance to win above 95% green, below 5% red | a density or gradient for one key comparison | — |
| Artificial Analysis | [Intelligence vs cost per task](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index?eval-cost=intelligence-vs-total-cost) with a "most attractive quadrant" and a Pareto line; [one point per reasoning setting](https://bestvaluemodel.terrydjony.workers.dev/), since settings of one model cost very different amounts | frontier, quadrant, log cost | — |
| Datawrapper | [Bump charts](https://www.datawrapper.de/docs/how-to-create-a-bump-chart) (rank over time, rank 1 on top), [slope charts](https://www.datawrapper.de/docs/how-to-create-a-slope-chart), and [one highlighted line over gray ones](https://www.datawrapper.de/blog/weeklychart-rankchart) | highlight one member; slope = bump with two columns | — |
| ChatGPT | [Interactive charts with "View as table"](https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt); a switch between interactive and static | table form (Ditto has it) | values on hover only |

## What the research says

| Finding | Source | What it means for Ditto |
| --- | --- | --- |
| Position on a common scale is decoded best; length, angle, area worse | [Cleveland & McGill 1985](https://webspace.ship.edu/pgmarr/Geo441/Readings/Cleveland%20and%20McGill%201985%20-%20Graphical%20Perception%20and%20Graphical%20Methods%20for%20Analyzing%20Scientific%20Data.pdf); [Few, dot plots](https://perceptualedge.com/articles/b-eye/dot_plots.pdf) | dots, not bars, so the axis need not start at zero |
| Bars of means bias readers; error bars are hard; gradient and violin plots are alternatives | [Newman & Scholl 2012](https://perception.yale.edu/papers/12-Newman-Scholl-PBR.pdf); [Correll & Gleicher 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC6214189/) | offer a gradient interval style for single key comparisons |
| Two 95% intervals that just touch mean p ≈ 0.01; they can overlap by half an arm before p reaches 0.05 | [Cumming 2009](https://onlinelibrary.wiley.com/doi/10.1002/sim.3471) | "intervals overlap" is a conservative tie rule; say so where rank spread is shown |
| Animated draws (hypothetical outcome plots) beat error bars and violins for judging whether an order of 2–3 values is reliable | [Hullman, Resnick & Adar 2015](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0142444); [Kale et al. 2019](https://idl.cs.washington.edu/files/2019-HOPsTrends-InfoVis.pdf) | animation is a Ditto non-goal; the static equivalents are a pairwise "A beats B in x% of resamples" matrix the producer computes, or quantile dotplots |
| Quantile dotplots (20 dots, each a 5% chance) make probabilities countable | [Kay et al. 2016](https://www.mjskay.com/papers/chi_2016_uncertain_bus.pdf) | a `dist` mode for predicted ranges |
| Adding the mean to an uncertainty chart slightly biases readers; the best chart for effect size is not the best for decisions | [Kale, Kay & Hullman 2020](https://www.mjskay.com/papers/infovis2020-uncertainty-decision-making.pdf) | no single interval style; make it an option |
| Show both a 66% and a 95% interval (thick and thin) | [ggdist defaults](https://mjskay.github.io/ggdist/reference/stat_pointinterval.html) | multi-level intervals |
| Small samples: plot every point; summaries mean little with n ≈ 5 | [Weissgerber et al. 2015](https://journals.plos.org/plosbiology/article?id=10.1371%2Fjournal.pbio.1002128) | strip plots for 5-item studies |
| Raincloud plots (half density, box, raw points) for larger n | [Allen et al. 2019](https://wellcomeopenresearch.org/articles/4-63/v2) | `dist` mode when n is large |
| Rating scales (1–5) read best as diverging stacked bars of counts | [Heiberger & Robbins 2014](https://www.jstatsoft.org/article/view/v057i05) | a counts mode for discrete scores, instead of smoothing |
| Forest plots: a square per estimate, a line for its interval, a diamond for the overall estimate | [Lewis & Clarke 2001](https://www.bmj.com/content/322/7300/1479) | an "overall" row in `intervals` |
| Slopegraphs and bump charts compare changes in a list of names | [Tufte](https://www.edwardtufte.com/notebook/slopegraphs-for-comparing-gradients-slopegraph-theory-and-practice/); ranks hide values ([Datawrapper](https://www.datawrapper.de/blog/favorite-popular-chart-types)) | a `bump` kind that can show values as well as ranks |
| Small multiples answer "compared to what?"; the same frame repeated keeps attention on the data | [Tufte, Envisioning Information ch. 4](https://blogs.ischool.berkeley.edu/i247s12/files/2012/01/EnvisioningInformationChap4.pdf) | `facet` with shared axes |
| Connected scatterplots are understood at low complexity, with known misreadings | [Haroz, Kosara & Franconeri 2016](https://visualthinking.psych.northwestern.edu/publications/Connected_Scatterplot_Haroz_Kosara_Franconeri_2015.pdf) | connect a model's thinking levels in cost–quality space; keep it to a few lines |
| A matrix is only readable once rows are ordered so similar ones sit together | [Behrisch et al. 2016](https://bib.dbvis.de/uploadedFiles/MatrixReorderingSTAR.pdf) | the producer passes an order; the heatmap can also order by a column |
| Correlation is not agreement; plot the difference against the mean | [Bland & Altman 1986](https://www-users.york.ac.uk/~mb55/meas/ba.htm) | agreement views show differences, not only r |
| Kappa can be low while raw agreement is high, when one score dominates | [Feinstein & Cicchetti 1990](https://pubmed.ncbi.nlm.nih.gov/2348207/) | show raw agreement beside kappa |
| One aggregate correlation can make a judge look as good as humans when human labels are themselves uncertain | ["Beyond correlation" (arXiv 2410.03775)](https://doi.org/10.48550/arxiv.2410.03775) | split agreement by how certain the reference is, when known |
| "3 out of 10" is easier than "30%" | [Hullman, research summary](https://users.eecs.northwestern.edu/~jhullman/research.html) | print counts ("41/45 pairs") beside shares |
| Charts need a short and a long description and the data as a table | [W3C WAI complex images](https://www.w3.org/WAI/tutorials/images/complex/); [WCAG G92](https://www.w3.org/WAI/WCAG22/Techniques/general/G92) | Ditto's summary + table form; the table must follow the chosen metric and sort |
| Only one input type is a critical failure; test with Tab and arrows | [Chartability](https://www.frank.computer/chartability/), [workbook](https://chartability.github.io/POUR-CAF/) | pickers and toggles are native controls |
| A keyboard tree (chart → axis → group → point) helps screen-reader users explore | [Olli](https://umwelt-data.github.io/olli/) | a later option for large views |

## Recommendations per question

Each question lists the chart, why, what goes wrong, and the options it needs. "Options" names
fields from the catalogue in the next section.

### 1. Rank members by a chosen metric, with uncertainty

- **Chart:** the `ranking` leaderboard: one row per member, a dot with its interval on a shared
  axis, a rank column that shows the rank spread ("1–4") when intervals are given, n as a count
  ("41/45 pairs"), and the other metrics as columns. Optional thick 66% and thin 95% intervals.
- **Why:** LMArena and Hugging Face present ranking this way; dots read best (Cleveland).
- **Pitfalls:** a single rank for a statistical tie. With 20 judges, about one 95% interval in 20
  misses by chance ([Statsig FAQ](https://docs.statsig.com/experiments/interpreting-results/faq)).
  An aggregate such as win rate changes when members are added (HELM). Normalize metrics with
  different chance levels before averaging (Hugging Face).
- **Options:** metric picker, order toggle (best first / worst first), highlight, reference line
  (chance level 0.5 for pairs in order; the human or replicate ceiling), interval levels, group
  color or facet by family, show n, label density for long lists.

### 2. Compare two arms (skill version vs base)

- **Chart:** `intervals`: the difference per metric with its interval against a zero line,
  Statsig-style: gray when the interval includes zero, green or red by the metric's good direction,
  with "better", "worse", or "inconclusive" written beside. Print both arms' values and n ("3.4 →
  3.9, 5 items"). Under it, the per-item view: a slope chart (each item's A score joined to its B
  score) or the A vs B scatter with the diagonal, and the counts "3 better · 1 worse · 1 same".
- **Why:** this is the A/B convention readers already know (Statsig, Optimizely, Eppo); the
  per-item view separates a broad improvement from one outlier (Phoenix, Weave).
- **Pitfalls:** "not significant" read as "no effect"; relative lift without the base value; two
  bars of the means, which hide the pairing; several metrics drawn on one axis when their units
  differ.
- **Options:** absolute or relative difference, reference value, interval level, tone `auto`
  (from interval and direction), and a per-row axis when each row is a different metric (a
  scorecard).

### 3. Ordered-ladder fidelity (does a judge order known-quality drafts right)

- **Chart:** the `ladder` (one row per judge, a mark per rung, out-of-order rungs flagged), its rows
  sorted by the picked fidelity metric; beside it a `ranking` by that metric with rank spread; and a
  `bump` of each judge's rank under the competing fidelity metrics (gap vs pairs ordered right).
- **Why:** rank correlation of rung means is about 1.0 for all 20 judges (viz-design.md), so the
  page must show *where* each judge separates or squeezes rungs, and that metrics disagree.
- **Pitfalls:** counting ties as wrong punishes judges on a coarse 1–5 scale; rung means hide
  item-level inversions (the ladder's `items` holds them; show their count).
- **Options:** sort members by a metric, highlight a rung pair (the two rungs a gap uses), means or
  items, facet by family.

### 4. Discrimination: how far apart a judge puts the rungs

- **Chart:** a `dist` strip per judge: y is the rung in known order, x the score, one dot per item
  (stacked counts, since scores are integers), as small multiples sorted by a separation metric.
  The separation metric itself goes in a `ranking`: the gap divided by the spread within rungs, or
  the share of item pairs where the better rung scored higher.
- **Why:** separation is distance relative to spread; a ladder of means shows only the distance.
- **Pitfalls:** integer scores overplot unless stacked; the ceiling (verbatim and paraphrase both at
  5) compresses the top; judges use the scale differently, so compare in a unit-free metric.
- **Options:** facet, shared x, counts mode, highlight rungs, sort facets by metric.

### 5. Agreement between judges (panels, meta-judges, replicates)

- **Chart:** a symmetric matrix as a `heatmap`: one cell per judge pair holding weighted kappa (for
  ordinal scores), Krippendorff's alpha, or the share of exact agreement; lower triangle only; rows
  in an order the producer gives (by family, or by clustering); a fixed color domain. A click on a
  cell opens the pair's `scatter` (with the diagonal and merged counts) or a Bland–Altman view
  (difference against mean, with lines at the mean difference). Beside it, a `ranking` of each
  judge's agreement with the panel consensus or with labels, with a reference line at the
  replicate's agreement, the noise floor.
- **Why:** LMArena's pairwise matrices; Bland & Altman; matrix ordering (Behrisch).
- **Pitfalls:** kappa falls when most drafts score 5, so print raw agreement beside it; "substantial"
  and similar labels are conventions; 20 judges make 190 pairs, unreadable unordered; a color scale
  stretched to the data's min and max makes 0.71 vs 0.74 look large; pairs with fewer shared items
  need their n.
- **Options:** cell metric picker (kappa, alpha, exact, within one), triangle, order (given, by
  mean), fixed domain and diverging midpoint, reference.

### 6. Cost vs quality

- **Chart:** a `scatter` with cost per item on a log x axis, quality on y, the Pareto frontier as a
  step line, dominated points lighter, labels on frontier and highlighted points only, a "better ↖"
  corner note, y intervals (and x when cost varies). Connect each model's thinking levels in order.
- **Why:** Artificial Analysis and the value-frontier pages use this; connected points show
  diminishing returns per level (Haroz).
- **Pitfalls:** a frontier from point estimates overstates the winners; points within their
  interval of the frontier are "on it within noise" (tone `warn`). Cost per token and cost per task
  differ several-fold. A log axis must say so.
- **Options:** x and y metric pickers (each with its own good direction), log axes, frontier on or
  off, label density, connect by group, reference lines (budget, minimum quality).

### 7. Sweeps over a parameter (model × thinking level)

- **Chart:** one line per model over the levels in order (low → high), faceted by family past about
  six lines; a `heatmap` of model × level with numbers when cells are many; the cost–quality scatter
  of question 6 for the same sweep. For many parameters, a `ranking` of parameter importance rather
  than W&B's parallel coordinates.
- **Pitfalls:** levels sorted alphabetically, or spaced as if numeric; missing cells drawn as zero
  instead of "—"; heatmap color running the wrong way for a lower-is-better metric.
- **Options:** ordered category x, facet, metric picker, shared or free y, highlight, reference
  (the base model).

### 8. Progress over many experiments (hill climbs over time)

- **Chart:** `series`: every experiment as a dot (accepted or rejected as a tone), its interval as
  a vertical line, the dashed best so far, short labels on accepted changes; x by index or time.
  A `bump` for how members' ranks moved across climbs.
- **Why:** W&B sweeps and Golem's ClimbHistory; Eppo's lift over time with bands.
- **Pitfalls:** the best so far of noisy estimates is biased upward (the winner of many noisy tries
  is partly luck); show the champion's re-measured value when there is one. Join only climbs that
  share a metric and dataset (viz-design.md already says so). Time x squeezes bursts; index often
  reads better.
- **Options:** x index or time, metric picker limited to metrics every climb has, attempts or best
  only, reference (baseline), annotations.

### 9. Per-item drill-down

- **Chart:** a sortable `table`: one row per item, a column per arm or judge, a difference-from-baseline
  column with a tone and a sign, header counts "3 better · 1 worse", a filter to regressions, and a
  click that opens the item (`ref`). For many judges, the item × judge `heatmap` with rows ordered by
  disagreement (the producer passes each item's spread). For two arms, the A vs B scatter.
- **Why:** Braintrust, LangSmith, Phoenix, and Weave all lead with this.
- **Pitfalls:** differences shown by color alone; the default order hiding the interesting rows; a
  sort by difference that ignores n.
- **Options:** sort on any column with its good direction, baseline column, filter by tone, row
  order for the heatmap (given, by mean, by a column), row limit.

### 10. Distributions

- **Chart:** under about 20 values per member, a strip of every value (dots pushed apart so none
  overlap) with a median tick and the interval; with more, a raincloud or box; for 1–5 scores,
  stacked counts per member (diverging around the midpoint for rating scales); for a predicted
  range, a quantile dotplot.
- **Why:** Weissgerber, Allen, Heiberger & Robbins, Kay.
- **Pitfalls:** a box plot of 5 values; density curves that invent scores between integers; jitter
  that crosses into the next row; bars of means.
- **Options:** mode (auto, points, box, raincloud, counts), discrete levels, facet, sort members by a
  metric, reference, highlight one item across members (the same item id under every judge).

## Options catalogue

| Option | Field (proposed) | Kinds | Default | Notes |
| --- | --- | --- | --- | --- |
| Metric picker | `metrics`, `metric_default`, per-row `by_metric` | ranking, intervals, ladder (sorts members), heatmap (cell metric), scatter (x and y), series, table (columns) | first metric | see the design below |
| Good direction | `better`: `higher`, `lower`, `target` (with `target`), or omitted | every metric | omitted: no ranking, no tones | `target` covers bias, calibration error, "score 5 on verbatim" |
| Order shown | `order`: `best_first`, `worst_first`, `given` | ranking, intervals, ladder, table, dist, facets | ranking `best_first`; others `given` | the reader toggles it; rank 1 is always the best, so worst first starts at rank 20 |
| Highlight | `highlight: [ids]`, and a `highlight` prop from the app | all | none | others drawn muted; in an experiment, one highlight across every child view |
| Reference lines and bands | `references: [{ value, label, axis? }]`, `bands: [{ from, to, label }]` | every kind with an axis | none | chance level, baseline, human ceiling, budget |
| Interval | per value `lo`, `hi`, or `intervals: [{ level, lo, hi }]`; per metric `interval: { level, method }` | ranking, intervals, scatter, series, dist | one level | the legend says "95% range from resampling the 5 items"; `interval_style: bar` or `gradient` (gradient for one level only) |
| Group and facet | `group` (color and legend), `facet` (small multiples, shared axes) | ranking, ladder, series, scatter, dist | none | facets share axes unless `facet_axes: "free"` |
| Scale | `scale: linear` or `log` per metric or axis | scatter, series, ranking | linear | log needs positive values, and says "log scale" on the axis |
| Label density | `labels: auto`, `all`, `highlighted`, `frontier`, `none` | scatter, series, bump | auto | auto labels what fits without overlap, highlighted first |
| Tone from the interval | `tone: "auto"` | intervals, ranking, scatter | off | good or bad when the interval excludes the reference in that direction; else neutral with "inconclusive" |
| Rank spread | `ranks: "spread"` | ranking | single rank | Arena's counting rule on the given intervals |

## Gaps in Ditto today

### Existing kinds

| Kind | Has | Missing |
| --- | --- | --- |
| `ranking` | dot and range, sort by `metric.better`, ranks, groups, ≤ 3 `extra` columns | metric picker, worst-first toggle, rank spread, two interval levels, reference lines, highlight, facet, counts as "41/45" |
| `intervals` | reference line, tones | tone `auto`, per-row axis for scorecards, an overall (diamond) row, metric picker |
| `ladder` | rungs in known order with ties, out-of-order flags, items | sort members by a picked metric (a member has one `value`), highlight a rung pair, facet |
| `heatmap` | color by value and direction, numbers, row pick | fixed color domain, diverging midpoint, symmetric (triangle) mode, row and column order, cell metric picker, per-cell n |
| `series` | index, number, time x; ranges; best so far | ordered category x, a tone per point (accepted, rejected), annotations, reference lines, log y, facet |
| `scatter` | diagonal, merged counts, groups | Pareto frontier, log axes, x and y intervals, connect points by group in order, label density, x and y metric pickers, reference lines (for Bland–Altman) |
| `table` | cells with tones | sort by column with each column's direction, column picker, filter by tone, header counts |
| `experiment` | question, compared, verdict, leaderboard, child views | the list of metrics Golem computed and one picker that drives every child; one highlight across children |

### New kinds

| Kind | Draws | Why a kind and not an option |
| --- | --- | --- |
| `dist` | raw values per member: strip, box, raincloud, or stacked counts for discrete scores | no current kind carries one value per item per member except the ladder's `items`, which is per rung |
| `bump` | each member's rank (or value) across ordered columns: metrics, climbs, levels; two columns make a slope chart | its data is a member × column table drawn as joined ranks; none of the current kinds draws that |

The other charts named in the brief fit as options on existing kinds, which keeps one way to write
each chart (a goal in viz-design.md):

- **Forest / dot-interval with a metric switcher** is `ranking` and `intervals` plus `metrics`,
  interval levels, and an overall row. They already draw a dot with a range.
- **Pareto scatter** is `scatter` plus `frontier`, `scale: log`, and `labels`.
- **Agreement matrix** is `heatmap` plus `symmetric`, a fixed domain, and an order.
- **Small multiples** are a `facet` field on rows, lines, and points rather than a container kind,
  so an agent writes one view, not one per judge.

If agents turn out to write these wrongly, a kind alias (`"kind": "pareto"` meaning a scatter with
the frontier on) is cheap to add later.

## Proposed `metrics` design

A view may carry several metrics instead of one `metric`. Each row then holds a value per metric in
`by_metric` (not `values`, which the ladder already uses for its rungs). The reader picks the
metric and the order; the library re-sorts, re-ranks, redraws the axis, and keeps the table form in
step.

```json
{
  "ditto_view": 1, "kind": "ranking",
  "title": "Judges on the quality ladder",
  "summary": "swe-2-medium orders the most rung pairs right; opus-4-8-medium separates partial from plausible most.",
  "metrics": [
    { "id": "pairs", "label": "rung pairs in order", "better": "higher", "min": 0, "max": 1,
      "interval": { "level": 0.95, "method": "resampling the 5 items" } },
    { "id": "gap", "label": "partial − plausible gap", "unit": "points", "better": "higher" },
    { "id": "cost", "label": "cost per item", "unit": "USD", "better": "lower", "scale": "log" },
    { "id": "bias", "label": "mean error vs labels", "unit": "points", "better": "target", "target": 0 }
  ],
  "metric_default": "pairs",
  "data": { "rows": [
    { "id": "j_swe2", "label": "swe-2-medium",
      "by_metric": { "pairs": { "value": 0.91, "lo": 0.84, "hi": 0.96, "count": "41/45" },
                     "gap": { "value": 0.4, "tone": "warn", "words": "squeezes the middle rungs" },
                     "cost": 0.012, "bias": null } },
    { "id": "j_opus48_med", "label": "claude-opus-4-8-medium",
      "by_metric": { "pairs": 0.80, "gap": 2.2, "cost": 0.031, "bias": -0.2 } }
  ] }
}
```

(Illustrative values, except the pairs and gap numbers, which come from viz-design.md's table.)

**Checking rules** (in `validateView`):

- A view has `metric` or `metrics`, not both. A row has `value` (with `metric`) or `by_metric`
  (with `metrics`), not both.
- Metric ids are unique; `metric_default` names one; every `by_metric` key names one.
- A missing or `null` value is "not measured": it shows "—" and sorts last in both orders.
- `better: "target"` requires `target`; sorting uses the distance from it.
- `tone` and `words` live inside a metric's value, because a judge can be good by one metric and
  bad by another. A row-level tone would go stale when the reader switches.

**Drawing:**

- Above the chart, a labelled `Select` ("Metric") and a button whose text says the current order
  ("Best first" / "Worst first", `aria-pressed`). Both are native controls in the Tab order. A
  polite live region says "Sorted by rung pairs in order, best first." Focus stays on the control,
  and rows move without animation when the reader prefers reduced motion.
- Ranks always count from the best by the picked metric; "worst first" lists rank 20 first.
- The axis, its unit, "higher is better", the interval legend, and the table form all follow the
  picked metric. The table form shows every metric as a column, sortable the same way.
- `summary` describes the default metric. While another metric is picked, a line under the summary
  says "The summary describes rung pairs in order." A metric may carry its own `summary` to replace
  it.
- Without `better`, a metric can be picked but has no rank, no tones, and no best first; its order
  toggle says "Highest first" / "Lowest first".

**App props on `ViewFigure`:** `metric` and `onMetricChange(id)`, `order` and `onOrderChange`, and
`highlight`. Without them, the library keeps the choice only while the view is on screen, as it keeps
the picked mark today; Golem can pass them to remember the choice per experiment.

**The `experiment` kind:** its envelope lists the metrics Golem computed for the experiment, and
each child view names the ones it carries. One picker at the top drives every child that has the
picked metric; a child without it keeps its own and says so.

```json
{ "kind": "experiment", "question": "Which judge orders the quality ladder best?",
  "compared": "20 judge steps", "verdict": "…",
  "metrics": [ { "id": "pairs", "label": "rung pairs in order", "better": "higher" },
               { "id": "gap", "label": "partial − plausible gap", "better": "higher" } ],
  "metric_default": "pairs",
  "leaderboard": { "kind": "ranking", "metrics": ["pairs", "gap"], "data": { "rows": [] } },
  "views": [ { "kind": "ladder", "metrics": ["pairs", "gap"], "data": {} } ] }
```

(Inside an experiment, a child's `metrics` may be a list of ids that refer to the experiment's
definitions.)

**What the library computes:** sorting, ranks, rank spread from given intervals, the Pareto set
from given points, and tone `auto` from a given interval and reference. These compare numbers the
producer passed; none estimates anything, so the "no statistics in the library" non-goal holds. The
rank spread and tone `auto` are judgment calls to confirm: they put a significance rule (non-overlap)
in the library.

**Other sketches:**

```json
{ "kind": "bump", "data": { "columns": ["pairs in order", "partial − plausible gap"], "show": "rank",
  "rows": [ { "id": "j_swe2", "label": "swe-2-medium", "values": [0.91, 0.4] },
            { "id": "j_opus48_med", "label": "claude-opus-4-8-medium", "values": [0.80, 2.2] } ],
  "better": ["higher", "higher"] } }
```

```json
{ "kind": "dist", "data": { "mode": "counts", "levels": [1, 2, 3, 4, 5], "facet_label": "judge",
  "rows": [ { "id": "swe2/partial", "label": "partial", "facet": "swe-2-medium", "values": [3, 3, 2, 3, 2] } ] } }
```

```json
{ "kind": "scatter", "data": { "x": { "label": "cost per item", "unit": "USD", "scale": "log", "better": "lower" },
  "y": { "label": "rung pairs in order", "better": "higher" }, "frontier": true, "labels": "frontier",
  "connect": "group",
  "points": [ { "id": "opus-low", "x": 0.011, "y": 0.74, "group": "opus", "label": "opus low", "y_lo": 0.66, "y_hi": 0.82 } ] } }
```

```json
{ "kind": "heatmap", "metric": { "label": "weighted kappa", "min": 0, "max": 1 },
  "data": { "symmetric": true, "rows": ["opus-4-8", "sonnet-5-5", "swe-2"], "columns": ["opus-4-8", "sonnet-5-5", "swe-2"],
  "cells": [[null, 0.71, 0.58], [0.71, null, 0.63], [0.58, 0.63, null]] } }
```

## Priorities: the six additions worth the most

| # | Addition | Value | Effort |
| --- | --- | --- | --- |
| 1 | **`metrics` with the order toggle** on `ranking`, `intervals`, `ladder` (member sort), and `table` (sortable columns, header counts), and the experiment-wide picker | answers "the goal decides the metric" for every Golem study; the open question in viz-design.md (lead with gap or pairs in order?) becomes the reader's choice instead of a hard-coded one | spec, validator, Rows, Ladder, table, experiment; medium |
| 2 | **`dist` kind** (strip, counts for 1–5 scores, box or raincloud for large n) | the 5-item judge studies need the raw scores; it answers discrimination (question 4) and distributions (question 10), and replaces Golem's `ScoreDistributions` | new component; medium |
| 3 | **`scatter` options**: Pareto frontier, log axes, x and y intervals, connect by group, label density, x and y metric pickers | cost vs quality and thinking-level sweeps (questions 6 and 7) | additive to Scatter; small to medium |
| 4 | **`bump` kind** (slope with two columns) | shows that two metrics crown different judges (question 3), rank changes across climbs (question 8) | new component; small |
| 5 | **`heatmap` matrix mode**: symmetric triangle, fixed domain, diverging midpoint, order by a column, cell metric picker, per-cell n | agreement between judges and panels (question 5); also fixes the min–max color stretch for model × level grids | additive; small |
| 6 | **`facet` and linked `highlight`** on ranking, ladder, series, scatter, dist | small multiples per judge or family (questions 4 and 7); one judge highlighted in every view of an experiment | layout in Frame; medium |

Next after these: two interval levels and rank spread (could ship with 1), tone `auto`, ordered
category x and point tones in `series`, an overall row in `intervals`.

## Things to decide before building

- **Compatibility.** The validator rejects unknown fields, so a view using `metrics` fails in an
  app still on solid-ditto 0.2.0 (it shows the summary, the problems, and the raw JSON). Either keep
  `ditto_view: 1` and update Golem and the apps together, or move to `ditto_view: 2`.
- **Library rules for significance.** Rank spread and tone `auto` put a non-overlap rule in the
  library; Cumming shows non-overlap is stricter than p < 0.05. The alternative is that Golem
  passes rank spreads and tones per metric.
- **Animation.** Hypothetical outcome plots test best for "is this order reliable", but animation is
  a non-goal. The static substitute is a pairwise "A beats B in x% of resamples" matrix, which Golem
  would compute and pass as a heatmap.
