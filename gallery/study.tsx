import { createSignal, For, onSettled, Show, untrack } from "solid-js";
import { ViewFigure } from "../src/viz";
import { VARIANTS } from "./study-fixtures";

// The viz-variants prototype: Golem's judge study drawn today ("now") and in variants, picked with a
// dev switcher whose choice lives in the URL: ?agreement=B&scatter=A&rest=ladder. ?focus=agreement
// draws only that chart, at the top of each theme, so a 1440x900 window shows it above the fold;
// picking another chart's variant moves the focus to it. ?focus=all draws the three charts alone.

type Chart = keyof typeof VARIANTS;
const CHARTS = Object.keys(VARIANTS) as Chart[];

const params = new URLSearchParams(location.search);
const initial = Object.fromEntries(CHARTS.map((chart) => [chart, params.get(chart) ?? VARIANTS[chart].variants[0][0]])) as Record<Chart, string>;
const [choice, setChoice] = createSignal(initial);
const [focus, setFocus] = createSignal(params.get("focus"));

/** Whether the page draws only the study (with ?focus). */
export const studyOnly = params.get("focus") !== null;

function pick(chart: Chart, letter: string) {
  setChoice({ ...choice(), [chart]: letter });
  const next = new URLSearchParams(location.search);
  next.set(chart, letter);
  // With one chart in focus, picking another chart's variant shows that chart instead.
  if (focus() !== null && focus() !== "all") {
    setFocus(chart);
    next.set("focus", chart);
  }
  history.replaceState(null, "", `?${next}`);
}

/** The study's charts in the variants the URL picks, inside one theme. */
export function Study() {
  const charts = () => {
    const only = focus();
    return only && only !== "all" && CHARTS.includes(only as Chart) ? [only as Chart] : CHARTS;
  };
  return (
    <For each={charts()}>
      {(chart) => {
        const found = () => VARIANTS[chart].variants.find(([letter]) => letter === choice()[chart]) ?? VARIANTS[chart].variants[0];
        return (
          <section class="g-section" data-study={chart}>
            <h2>
              {VARIANTS[chart].name} · {found()[0]}: {found()[1]}
            </h2>
            {/* Keyed by the letter, so a switch draws the variant fresh, with its own highlight. */}
            <For each={[found()]} keyed={(variant) => variant[0]}>
              {(variant) => <ViewFigure view={untrack(variant)[2]} mode="full" />}
            </For>
          </section>
        );
      }}
    </For>
  );
}

/** The dev switcher: a small tab that opens on click; Esc, a click outside, or the tab close it. */
export function Switcher() {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  onSettled(() => {
    const close = (event: Event) => {
      if (!open()) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  });
  return (
    <div class="g-switcher" ref={(element: HTMLDivElement) => (root = element)}>
      <button type="button" class="g-switcher-tab" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>
        Variants
      </button>
      <Show when={open()}>
        <div class="g-switcher-panel" role="group" aria-label="Variants">
          <For each={CHARTS}>
            {(chart) => (
              <fieldset>
                <legend>{VARIANTS[chart].name}</legend>
                <For each={VARIANTS[chart].variants}>
                  {([letter, words]) => (
                    <label>
                      <input type="radio" name={`variant-${chart}`} checked={choice()[chart] === letter} onChange={() => pick(chart, letter)} /> {letter}: {words}
                    </label>
                  )}
                </For>
              </fieldset>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
