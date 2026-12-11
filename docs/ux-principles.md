# UX principles for agent-experiment screens

Status: research, 2026-12-10. Proposals, not decisions. These principles are for screens that put a chat
beside a panel of result charts, such as Golem's hill-climb chat with its results panel drawn by
`solid-ditto/viz`. The user's own rules come first: the `designing-ux` skill
(`~/.config/devin/skills/designing-ux/SKILL.md`), [DESIGN.md](DESIGN.md), and
[viz-design.md](viz-design.md). Where a published source disagrees with them, the last section says so,
and the user's rule wins until the user changes it.

Each principle has one line, why it matters, its sources, and a check you can run on a Golem or Ditto
screenshot.

## The principles

### 1. Answer first

The first line of the panel, and the title of every chart, is a sentence with a verb that answers the
question the user asked.

- **Why:** readers find the point of a chart faster and remember it better when the title states it.
  A title that describes the chart ("Steps ranked by the metric you pick") leaves the reader to work
  the answer out.
- **Sources:** Datawrapper, ["Headlines are our hypotheses"](https://www.datawrapper.de/blog/better-charts)
  and its [Annotate docs](https://www.datawrapper.de/docs/annotate-tab) (title = "the one key statement
  that you want your reader to remember"); Amanda Cox on [putting a verb in the headline](https://www.datawrapper.de/blog/amanda-cox-bloomberg);
  Apple HIG, [Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
  ("a headline or summary for a chart"); Stephen Few, [Common Pitfalls in Dashboard Design](https://www.perceptualedge.com/articles/Whitepapers/Common_Pitfalls.pdf),
  pitfall 10 ("When everything is visually prominent, nothing stands out").
- **Check:** right under the question, the panel says the verdict, such as "Yes: opus-high orders all
  6 rung pairs right; low and medium order 4 of 6 (2 items)". Every chart title would still make sense
  read aloud as a sentence.

### 2. Every pixel shows data or earns its place

Remove borders, repeated hints, and gridlines that don't change when the data changes.

- **Why:** frames, boxes, and repeated instructions compete with the marks for attention and push the
  data below the fold.
- **Sources:** Tufte, [The Visual Display of Quantitative Information](https://www.edwardtufte.com/book/the-visual-display-of-quantitative-information/)
  (the data-ink ratio: "Above all else show the data", erase non-data ink and redundant data ink);
  Few, [pitfall 11](https://www.perceptualedge.com/articles/Whitepapers/Common_Pitfalls.pdf), "Cluttering
  the screen with useless decoration".
- **Check:** no box inside a box inside a box; an instruction appears once per panel, not once per
  chart; deleting any remaining element would lose information.

### 3. Compare positions on one shared scale

Draw compared values as dots on a common axis, not as bars of means, pies, angles, or areas.

- **Why:** people judge position on a common scale more accurately than length, angle, or area, and a
  crowdsourced replication found the same order.
- **Sources:** Cleveland & McGill, [Graphical Perception (1984)](https://www.jstor.org/stable/2288400);
  Heer & Bostock, [Crowdsourcing Graphical Perception (CHI 2010)](https://hci.stanford.edu/publications/2010/crowd-perception/heer-chi2010.pdf);
  NN/g, [Dashboards: making charts easier to understand](https://www.nngroup.com/articles/dashboards-preattentive/)
  ("use length and 2D position"). [viz-research.md](viz-research.md) item 1 already applies this.
- **Check:** one metric uses one axis range in every view of the panel; no radar, pie, or bar of a mean.

### 4. Every compared number carries its uncertainty and its count

Show the range or rank spread, the n, and say the uncertainty in counts a reader can picture.

- **Why:** authors leave uncertainty out because they fear confusing readers, and readers then treat
  a ranking from 2 items as settled. Counts ("6 of 9 pairs") are easier to reason with than
  probabilities or ratios.
- **Sources:** Hullman, [Why Authors Don't Visualize Uncertainty (2019)](https://arxiv.org/abs/1908.01697);
  Padilla, Kay & Hullman, [Uncertainty Visualization (2022)](http://space.ucmerced.edu/Downloads/publications/Uncertainty_Visualization_Padilla_Kay_Hullman_2022.pdf),
  section "Frequency Framing"; Kay et al., [When (ish) is My Bus? (CHI 2016)](https://www.mjskay.com/papers/chi_2016_uncertain_bus.pdf)
  (quantile dotplots on small screens); Hullman et al., [Hypothetical Outcome Plots](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0142444).
- **Check:** every ranking's summary names the number of items ("over 2 items") and shows a rank
  spread ("2–3") when ranges overlap. The agent's chat answer states the same caveat as the panel.

### 5. Precision matches the evidence

Round to what the data can support.

- **Why:** "0.667" from 2 items claims three digits of certainty that the data doesn't have and slows
  the reader down.
- **Sources:** Few, [pitfall 3](https://www.perceptualedge.com/articles/Whitepapers/Common_Pitfalls.pdf),
  "Displaying excessive detail or precision"; Microsoft, [Guidelines for Human-AI Interaction](https://dl.acm.org/doi/10.1145/3290605.3300233),
  guideline 2, with the HAX pattern ["match the level of precision ... with the system performance"](https://www.microsoft.com/en-us/haxtoolkit/guideline/make-clear-how-well-the-system-can-do-what-it-can-do/);
  Vercel, [Web Interface Guidelines](https://vercel.com/design/guidelines) ("Tabular numbers for comparisons").
- **Check:** with fewer than about 20 values, numbers show as counts or whole percentages ("6 of 9",
  "67%"); digits line up in columns.

### 6. Same design across views of the same data

Small charts and the maximized chart use the same marks, colors, order, and names; facets share axes.

- **Why:** once a reader decodes one frame, every other frame reads at once, and a change in the
  picture means a change in the data, not in the design.
- **Sources:** Tufte, [Envisioning Information](https://www.edwardtufte.com/book/envisioning-information/),
  chapter "Small Multiples" ("Constancy of design puts the emphasis on changes in data"); Tufte,
  [sparklines](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/)
  (word-sized graphics inside text and tables); Apple HIG, [Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
  ("Maintain continuity among multiple charts that use the same data").
- **Check:** open Maximize on a compact chart: the rows, colors, and names match, with only more rows
  and columns added.

### 7. Overview first, details on request, two levels at most

The panel opens on the verdict and the one chart that answers the question; folds hold the rest and
say what's inside and how many.

- **Why:** people follow the label with the strongest cue to what's behind it, and they get lost past
  two levels of hidden detail.
- **Sources:** Shneiderman, [The Eyes Have It (1996)](https://www.cs.umd.edu/~ben/papers/Shneiderman1996eyes.pdf)
  ("Overview first, zoom and filter, then details-on-demand"); NN/g, [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
  ("designs that go beyond 2 disclosure levels typically have low usability") and [Information Scent](https://www.nngroup.com/articles/information-scent/);
  Observable, [Seven tips for better dashboards](https://old.observablehq.com/blog/seven-ways-design-better-dashboards).
- **Check:** every fold reads like "Agreement between judges · 2 views"; nothing the user must act on
  is more than two clicks deep.

### 8. Dense content in a calm, dimmer frame

The sidebar, header, cost, and progress sit one step dimmer than the results and the conversation.

- **Why:** navigation and status help the reader find their way but shouldn't compete with the work
  once they have arrived.
- **Sources:** Linear, [A calmer interface for a product in motion (2026)](https://linear.app/now/behind-the-latest-design-refresh)
  ("Don't compete for attention you haven't earned"; the sidebar made "a few notches dimmer");
  Refactoring UI, [chapter "Hierarchy is Everything"](https://www.refactoringui.com/) ("De-emphasize to
  emphasize", "Labels are a last resort").
- **Check:** in a grayscale screenshot, the brightest text is the verdict and the chat answer.

### 9. Color carries one meaning, always beside a word

Neutral marks by default; color only for a meaning such as "ahead beyond noise", and the word is printed
next to it.

- **Why:** colored marks that mean nothing train the eye to ignore color, so the color that does mean
  something is missed, and color alone fails color-blind readers.
- **Sources:** Few, [pitfall 12](https://www.perceptualedge.com/articles/Whitepapers/Common_Pitfalls.pdf),
  "Misusing or overusing color"; Datawrapper, [colors guide](https://www.datawrapper.de/blog/colors)
  ("grey for less important elements ... makes your highlight colors ... stick out"); Vercel,
  [Web Interface Guidelines](https://vercel.com/design/guidelines) ("Redundant status cues. Don't rely on
  color alone"); Stripe, [Designing accessible color systems](https://stripe.com/blog/accessible-color-systems).
- **Check:** every colored mark has a word beside it; a mark that is colored for no reason is gray.

### 10. Label directly, in the user's words

Put names and units on the marks; call each thing what the user and the chat call it.

- **Why:** a legend or an internal term makes the reader translate before they can read.
- **Sources:** Datawrapper, [text in data visualizations](https://www.datawrapper.de/blog/text-in-data-visualizations)
  ("Label directly", "Use straightforward phrasings", "Be conversational first and precise later");
  Observable, [How to build user-facing data apps](https://old.observablehq.com/blog/how-build-successful-user-facing-data-apps)
  (units, labels, and plain titles).
- **Check:** the question says "judge", so the panel says "judge", not "step"; every axis prints its
  unit and which direction is better.

### 11. Nothing lives only behind hover or a single path

Every value is reachable by click or Enter, and through the table.

- **Why:** most readers never trigger a tooltip, and keyboard and screen-reader users can't.
- **Sources:** Archie Tse (NYT), "If you make a tooltip or rollover, assume no one will ever see it",
  quoted by [Observable](https://old.observablehq.com/blog/five-techniques-to-improve-chart-annotations);
  Chartability, ["Information can only be reached through single process"](https://chartability.github.io/POUR-CAF/).
- **Check:** with the mouse unplugged, every value in the panel can be reached.

### 12. Fewer, larger choices

One primary action per screen; per-chart controls fit on one row; rare actions go in one menu.

- **Why:** decision time grows with the number of choices, and small, distant targets take longer to
  hit.
- **Sources:** Laws of UX, [Hick's law](https://lawsofux.com/hicks-law/), [Fitts's law](https://lawsofux.com/fittss-law/),
  and [Miller's law](https://lawsofux.com/millers-law/) (chunk content; the page warns against using
  "seven" as a hard limit).
- **Check:** count controls above the fold with `count-above-fold.js`; each chart has at most one
  picker and one order toggle; Table and Maximize are not repeated on every chart.

### 13. Accessible by default

Every chart has a text summary, a table form, keyboard access, and enough contrast.

- **Sources:** Chartability, [workbook](https://chartability.github.io/POUR-CAF/) ("No table" is a
  critical failure) and [paper](https://www.frank.computer/papers/2022-eurovis-chartability.pdf);
  Apple HIG, [Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
  ("Make every chart in your app accessible").
- **Why:** the same text and table that serve screen readers also serve a reader who wants exact values.
- **Check:** text 4.5:1 and marks 3:1 against the background; the summary alone tells the answer.

### 14. Show the agent's plan, progress, and evidence

Before the run, the plan and cost; during it, live status; after it, each claim points to the chart that
supports it.

- **Why:** people trust and correct an agent when they can see what it intends, what it is doing, and
  why it concluded what it did.
- **Sources:** Anthropic, [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
  ("Prioritize transparency by explicitly showing the agent's planning steps"); NN/g, [Visibility of
  System Status](https://www.nngroup.com/articles/visibility-system-status/); Amershi et al.,
  [guideline 11](https://dl.acm.org/doi/10.1145/3290605.3300233), "Make clear why the system did what it did";
  [AI Elements](https://ui.shadcn.com/docs/ai-elements) (Plan, Task, Tool, Chain of Thought) and
  [assistant-ui Tool UI](https://www.assistant-ui.com/docs/tools/tool-ui) (loading, result, and error
  states for each tool call).
- **Check:** clicking "opus-high orders every rung pair right" in the chat highlights opus-high in the
  panel; every step line has a status word.

### 15. Keep the person in control

Stop, steer, and queue stay visible while the agent runs; costly or irreversible actions ask first.

- **Sources:** OpenAI, [A practical guide to building agents](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
  (actions that are "sensitive, irreversible, or have high stakes should trigger human oversight");
  Anthropic, [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
  ("pause for human feedback at checkpoints"); Amershi et al., [guidelines 9 and 17](https://dl.acm.org/doi/10.1145/3290605.3300233)
  (efficient correction, global controls); Codex's [steer and queue keys](https://github.com/openai/codex/issues/10690).
- **Why:** an experiment spends money and time; the person must be able to change the plan mid-run
  without waiting for the end.
- **Check:** while a run is going, the composer shows Stop and Steer with their keys; a run over its
  estimate asks before spending more.

## Where the Golem chat and panel break these

From `/tmp/golem-final/chat-panel-charts-dark.png` (panel scrolled to the charts) and
`chat-panel-dark.png` (panel top), 1440x900, dark theme.

| # | Now | Principle | Fix |
|---|---|---|---|
| 1 | The panel opens with Plan, a six-line Cost box, and Progress; the Result comes fourth and is titled "Steps ranked by the metric you pick". The chat's answer, "More thinking helps", is not in the panel. | 1, 8 | Put the verdict sentence first under the question. Fold Cost and Progress to one dim line each ("Cost $0.58 · 72 of 72 calls"). Title the chart with its finding. |
| 2 | Each chart repeats "Click a row, or focus it and press Enter, for its values." (`src/viz/Rows.tsx:160`, `Dist.tsx:297`, `Scatter.tsx:317`), its own "Show as table" and "Maximize", inside a bordered view inside the bordered Result card, with an inner bordered chart box. | 2, 12 | Say the hint once per panel, or only when a row has focus. One "Table · Maximize" row per view in compact mode. Drop the inner borders. |
| 3 | Agreement values read 0.667 and 0.444 from 2 tune items, with no n on the agreement view. | 4, 5 | Show the count behind each value (0.667 is a multiple of 1/9, so probably "6 of 9 scores"; check the data) or "67%", and "over 2 items" in every summary. |
| 4 | The agreement view says "No step disagrees with the others more than the rest", and the next line says "opus-high disagrees with the others most (67%)". The summary "Half the pairs of steps agree on 33% of closeness scores or more" is hard to parse. The chat says the panel "ties every rung"; the panel says "panel last at 0.00". | 1, 10 | One plain sentence per view, generated from the same numbers as the chart; drop the Verdict line when it restates or contradicts the summary. |
| 5 | The panel calls the judges "steps"; the user asked about judges and Opus thinking levels. "closeness" is never defined. Chat step lines end in "execute". | 10 | Name members by what the question compares ("judges"), keep "step" in details; define closeness once in the plan; drop or explain "execute". |
| 6 | Every row's dot is blue, which means nothing; tone words wrap over three lines ("behind the leader beyond noise") in the narrow panel. | 9, 6 | Neutral dots, color only on the tone; a short tone word ("behind") in compact mode with the full phrase in the table. |
| 7 | The agreement axis shows "0 0.5" crowded together with no direction. | 3, 10 | Label the axis with its unit and "lower agrees more". |
| 8 | The chat's final claim doesn't link to the chart that backs it. | 14 | Make the member names in the agent's answer select the row in the panel. |

**Top five:** 1 (answer first), 2 (repeated hints, buttons, and boxes), 3 (precision and n),
4 (contradicting summaries), 5 (one name: judges).

## How this compares with the user's rules and Ditto's docs

**Already in the rules:** a dimmer frame around dense content (Linear, Refactoring UI); at most two
disclosure levels with labeled folds (NN/g); color beside a word (Vercel, Chartability); no hover
(Tse); a summary and a table for every chart (Chartability); dots, not bars, and intervals with n
([viz-research.md](viz-research.md), from Cleveland & McGill and Cumming).

**What the research adds:**

- Chart titles state the finding with a verb (principle 1). Ditto requires a title and a summary but
  lets the title describe the chart.
- Precision follows n, and uncertainty is said in counts (principles 4 and 5). Ditto passes ranges and
  counts but doesn't round.
- The compact panel and Maximize keep the same marks (principle 6). Ditto 0.4.0's compact mode drops
  range columns; that is consistent as long as it only removes columns and never changes marks or order.
- The agent's claims link to their evidence (principle 14).

**Where sources disagree with the user's rules (the user's rule stands):**

- Hover: Observable's pointer-driven tips and AI Elements' [Inline Citation](https://ui.shadcn.com/docs/ai-elements)
  open on hover, and AI Elements' Reasoning opens and closes itself with animation. The `designing-ux`
  rules forbid hover and limit motion.
- Number of colors: Datawrapper allows up to seven per chart; the user allows three meanings in the
  chat and core. Ditto's 16-color viz palette identifies members, which the 2026-12-10 decision in
  [DESIGN.md](DESIGN.md) scopes to viz. Principle 9 suggests gray by default even there.
- One screen: Few says a dashboard fits one screen without scrolling ([pitfall 1](https://www.perceptualedge.com/articles/Whitepapers/Common_Pitfalls.pdf)).
  A results panel scrolls. The `designing-ux` rule "hide controls and extra views, never the main data"
  reconciles them if the verdict and the answering chart fit above the fold and the other views count
  as extra views.
