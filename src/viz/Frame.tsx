import { createSignal, createUniqueId, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { betterWords, toneWord } from "./common";
import type { Tone, View } from "./spec";

/** What a view's parts need from the page around it. */
export interface ViewContext {
  /** Shows the view larger: the app's own place for it, or the dialog. Unset inside the larger view. */
  openLarger?: () => void;
  /** Called with a picked mark's ref; without it, refs are ignored. */
  onPick?: (ref: string) => void;
  /** The words on the button that calls onPick. */
  pickLabel: string;
  /** How many rows tables and heatmaps show before "Show all". */
  rowLimit: number;
  mode: "compact" | "full";
}

/** One table cell: its text and, optionally, a tone word beside it. */
export interface CellModel {
  text: string;
  tone?: Tone;
  words?: string;
  numeric?: boolean;
}

/** A view's table form. The first cell of each row names the row. */
export interface TableModel {
  columns: { label: string; numeric?: boolean }[];
  rows: CellModel[][];
}

const MIN_HEIGHT = 96;
const MAX_HEIGHT = 2_000;
const KEY_STEP = 32;

/** A tone's word in its color, after a mark or a value. Renders nothing without a word. */
export function ToneWord(props: { tone?: Tone; words?: string }) {
  return (
    <Show when={toneWord(props.tone, props.words)}>
      {(word) => (
        <span class="dt-tone" data-tone={props.tone ?? "neutral"}>
          {word()}
        </span>
      )}
    </Show>
  );
}

/** A cell's text, and its tone word after it. */
function CellText(props: { cell: CellModel }) {
  return (
    <>
      {props.cell.text}
      <Show when={toneWord(props.cell.tone, props.cell.words)}>
        {" "}
        <ToneWord tone={props.cell.tone} words={props.cell.words} />
      </Show>
    </>
  );
}

/**
 * A table that shows its first `limit` rows and says how many there are, with a button that shows
 * every row and one that goes back. Nothing is cut without saying so.
 */
export function DataTable(props: { model: TableModel; limit: number; label: string }) {
  const [all, setAll] = createSignal(false);
  const shown = () => (all() ? props.model.rows : props.model.rows.slice(0, props.limit));
  const total = () => props.model.rows.length;
  return (
    <>
      <table class="dt-table" aria-label={props.label}>
        <thead>
          <tr>
            <For each={props.model.columns}>
              {(column) => (
                <th scope="col" class={{ "dt-num": column.numeric }}>
                  {column.label}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={shown()}>
            {(row) => (
              <tr>
                <th scope="row">
                  <CellText cell={row[0]} />
                </th>
                <For each={row.slice(1)}>
                  {(cell) => (
                    <td class={{ "dt-num": cell.numeric }}>
                      <CellText cell={cell} />
                    </td>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <MoreRows total={total()} limit={props.limit} all={all()} onToggle={() => setAll(!all())} />
    </>
  );
}

/** Under a table cut to its first rows: how many show, and a button for all of them or the first again. */
export function MoreRows(props: { total: number; limit: number; all: boolean; onToggle: () => void }) {
  return (
    <Show when={props.total > props.limit}>
      <p class="dt-more">
        <span>{props.all ? `All ${props.total} rows.` : `The first ${props.limit} of ${props.total} rows.`}</span>{" "}
        <button type="button" class="sc-link" onClick={() => props.onToggle()}>
          {props.all ? `Show the first ${props.limit}` : `Show all ${props.total} rows`}
        </button>
      </p>
    </Show>
  );
}

/** The app's button for a picked mark's ref, when the mark has one and the app takes picks. */
export function PickButton(props: { target?: string; ctx: ViewContext }) {
  return (
    <Show when={props.target && props.ctx.onPick}>
      {" "}
      <button type="button" class="sc-link" onClick={() => props.target && props.ctx.onPick?.(props.target)}>
        {props.ctx.pickLabel}
      </button>
    </Show>
  );
}

export interface FrameProps {
  view: View;
  ctx: ViewContext;
  /** The table form; without it there is no "Show as table" (the view is a table already). */
  table?: () => TableModel;
  /** Whether a mark is picked: details show, else the hint. */
  picked?: boolean;
  /** The picked mark's values. */
  details?: JSX.Element;
  /** What to do for details, while nothing is picked. */
  hint?: string;
  /** Above the chart, inside the figure, such as a ladder's known order. */
  top?: JSX.Element;
  /** The chart. */
  children: JSX.Element;
}

/**
 * Every chart view's frame: the title and the one-sentence summary above, the chart in a box that
 * scrolls and that a drag or the arrow keys make taller, the picked mark's details under it, then
 * "Show as table" and "Open larger", and the note.
 */
export function Frame(props: FrameProps) {
  const id = createUniqueId();
  const [asTable, setAsTable] = createSignal(false);
  // The height the reader chose; null keeps the default, which caps the box and scrolls the rest.
  const [height, setHeight] = createSignal<number | null>(null);
  const [measured, setMeasured] = createSignal(0);
  let box: HTMLDivElement | undefined;
  onSettled(() => {
    if (!box) return;
    const target = box;
    setMeasured(target.offsetHeight);
    const observer = new ResizeObserver(() => setMeasured(target.offsetHeight));
    observer.observe(target);
    return () => observer.disconnect();
  });
  const resizeTo = (next: number) => setHeight(Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next))));
  const current = () => height() ?? measured();
  const start = () => height() ?? box?.offsetHeight ?? 0;
  const onResizeKey = (event: KeyboardEvent) => {
    const change = { ArrowDown: KEY_STEP, ArrowUp: -KEY_STEP, PageDown: KEY_STEP * 4, PageUp: -KEY_STEP * 4 }[event.key];
    if (event.key === "Home") setHeight(null);
    else if (change !== undefined) resizeTo(start() + change);
    else return;
    event.preventDefault();
  };
  const onResizePointer = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture?.(event.pointerId);
    const [startY, startHeight] = [event.clientY, start()];
    const move = (next: PointerEvent) => resizeTo(startHeight + next.clientY - startY);
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  };
  const metricWords = () => {
    const metric = props.view.metric;
    if (!metric) return "";
    return [metric.label + (metric.unit ? ` (${metric.unit})` : ""), betterWords(metric)].filter(Boolean).join(", ");
  };
  return (
    <figure class="dt-view" data-kind={props.view.kind} data-mode={props.ctx.mode} aria-labelledby={`${id}-title`} aria-describedby={`${id}-summary`}>
      <figcaption class="dt-caption">
        <span class="dt-title" id={`${id}-title`}>
          {props.view.title}
        </span>
        <span class="dt-summary" id={`${id}-summary`}>
          {props.view.summary}
        </span>
        <Show when={metricWords()}>{(words) => <span class="dt-metric">{words()}</span>}</Show>
      </figcaption>
      {props.top}
      <div
        ref={(element: HTMLDivElement) => (box = element)}
        class="dt-box"
        data-sized={height() === null ? undefined : ""}
        style={{ "block-size": height() === null ? undefined : `${height()}px` }}
        tabindex={0}
        role="group"
        aria-label={`${props.view.title}: ${asTable() ? "table" : "chart"}`}
      >
        <Show when={asTable() && props.table} fallback={props.children}>
          {(table) => <DataTable model={table()()} limit={props.ctx.rowLimit} label={`${props.view.title}, as a table`} />}
        </Show>
      </div>
      <div
        class="dt-resize"
        role="separator"
        aria-orientation="horizontal"
        aria-label={`Resize ${props.view.title}`}
        aria-valuenow={Math.round(current())}
        aria-valuemin={MIN_HEIGHT}
        aria-valuemax={MAX_HEIGHT}
        aria-valuetext={`${Math.round(current())} pixels tall`}
        tabindex={0}
        onKeyDown={onResizeKey}
        onPointerDown={onResizePointer}
      />
      <Show when={!asTable() && props.hint}>
        <div class="dt-details" aria-live="polite">
          <Show when={props.picked} fallback={<span class="dt-hint">{props.hint}</span>}>
            {props.details}
          </Show>
        </div>
      </Show>
      <div class="dt-actions">
        <Show when={props.table}>
          <button type="button" class="sc-button" onClick={() => setAsTable(!asTable())}>
            {asTable() ? "Show as chart" : "Show as table"}
          </button>
        </Show>
        <Show when={props.ctx.openLarger}>
          <button type="button" class="sc-button" onClick={() => props.ctx.openLarger?.()}>
            Open larger
          </button>
        </Show>
      </div>
      <Show when={props.view.note}>{(note) => <p class="dt-note">{note()}</p>}</Show>
    </figure>
  );
}
