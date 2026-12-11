import { createSignal, For, onSettled, Show } from "solid-js";
import { ViewFigure } from "../src/viz";
import { STUDY } from "./study-fixtures";

// Golem's judge study at the top of the viz gallery, drawn full or compact as a dev switcher picks;
// the choice lives in the URL (?mode=compact). Full figures narrower than 560px draw compact on
// their own, so a narrow window shows what a side panel shows. ?study draws only the study, and
// ?theme=light or ?theme=dark only that theme, so a screenshot at a given width shows one column.

type Mode = "compact" | "full";
const params = new URLSearchParams(location.search);
const [mode, setMode] = createSignal<Mode>(params.get("mode") === "compact" ? "compact" : "full");

/** Whether the page draws only the study (with ?study). */
export const studyOnly = params.has("study");
/** The themes the page draws: both, or the one ?theme names. */
export const themes = (["light", "dark"] as const).filter((theme) => !params.has("theme") || params.get("theme") === theme);

function pick(next: Mode) {
  setMode(next);
  const url = new URLSearchParams(location.search);
  url.set("mode", next);
  history.replaceState(null, "", `?${url}`);
}

/** The study's charts in the mode the switcher picks, inside one theme. */
export function Study() {
  return (
    <For each={STUDY}>
      {([name, view]) => (
        <section class="g-section" data-study={name}>
          <h2>Study · {name}</h2>
          {/* Keyed by the mode, so a switch draws the figure fresh. */}
          <For each={[mode()]} keyed>
            {(current) => <ViewFigure view={view} mode={current} />}
          </For>
        </section>
      )}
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
        Study: {mode()}
      </button>
      <Show when={open()}>
        <div class="g-switcher-panel" role="group" aria-label="Study mode">
          <fieldset>
            <legend>Study mode</legend>
            <For each={["full", "compact"] as Mode[]}>
              {(value) => (
                <label>
                  <input type="radio" name="study-mode" checked={mode() === value} onChange={() => pick(value)} /> {value === "full" ? "Full (compact below 560px)" : "Compact, as in a side panel"}
                </label>
              )}
            </For>
          </fieldset>
        </div>
      </Show>
    </div>
  );
}
