import { children, createSignal, createUniqueId, omit, Show, untrack } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { createElapsed, formatElapsed, toMillis, type TimeInput } from "../time";

export interface StepsProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "onToggle"> {
  /** The list's accessible name, such as "What the agent did so far". */
  label: string;
  /** With a summary, the list folds behind a button that shows it, such as "3 completed operations". Without, it is always open. */
  summary?: JSX.Element;
  /** Quieter words after the summary, such as who did the work. */
  note?: JSX.Element;
  /** Whether the fold is open, when the app keeps it. */
  open?: boolean;
  /** Whether the fold starts open, when the list keeps it. Default false. */
  defaultOpen?: boolean;
  /** Called with the fold's next state when its button is pressed. */
  onToggle?(open: boolean): void;
  /** The fold button's accessible name, when the summary alone doesn't say enough. */
  toggleLabel?: string;
  /** Shown above the list while the fold is open. */
  intro?: JSX.Element;
  /** The steps: <Step>s, or <li>s of the app's own. */
  children?: JSX.Element;
}

/** A list of the steps an agent took. Always open, or folded behind a summary that says what's inside and how many. */
export function Steps(props: StepsProps) {
  const rest = omit(props, "label", "summary", "note", "open", "defaultOpen", "onToggle", "toggleLabel", "intro", "children", "class");
  const id = createUniqueId();
  const [localOpen, setLocalOpen] = createSignal(untrack(() => props.defaultOpen ?? false));
  const open = () => props.open ?? localOpen();
  const list = () => (
    <ol id={id} class="sc-steps" aria-label={props.label}>
      {props.children}
    </ol>
  );
  return (
    <Show when={props.summary} fallback={<div {...rest} class={["sc-steps-root", props.class]}>{list()}</div>}>
      {(summary) => (
        <div {...rest} class={["sc-steps-group", props.class]}>
          <button
            type="button"
            class="sc-steps-toggle"
            aria-expanded={open() ? "true" : "false"}
            aria-controls={id}
            aria-label={props.toggleLabel}
            onClick={() => {
              const next = !open();
              setLocalOpen(next);
              props.onToggle?.(next);
            }}
          >
            <span class="sc-steps-arrow" aria-hidden="true">
              {open() ? "▾" : "▸"}
            </span>
            <span>{summary()}</span>
            <Show when={props.note}>{(note) => <small class="sc-steps-note">{note()}</small>}</Show>
          </button>
          <Show when={open()}>
            <div class="sc-steps-open">
              <Show when={props.intro}>{(intro) => <p class="sc-steps-intro">{intro()}</p>}</Show>
              {list()}
            </div>
          </Show>
        </div>
      )}
    </Show>
  );
}

export type StepTone = "running" | "done" | "failed" | "neutral";

export interface StepProps extends Omit<JSX.HTMLAttributes<HTMLLIElement>, "title" | "children" | "onToggle" | "ref"> {
  /** The element: an <li> inside <Steps> (default), or a <div> or <article> where the app supplies the list item. */
  as?: "li" | "div" | "article";
  /** What the step did, such as "Reading diff.patch" or a command. */
  title: JSX.Element;
  /** The title in a code font, for commands and paths. */
  mono?: boolean;
  /** The title's full text, for a title cut to one line. */
  fullTitle?: string;
  /** Its status word, such as "Running" or "Failed". The tone styles it; the word says it. */
  status?: JSX.Element;
  /** running brightens the step and, with startedAt, counts seconds; failed uses the danger color. */
  tone?: StepTone;
  /** When a running step started, for its live seconds. */
  startedAt?: TimeInput;
  /** Small facts after the status, such as "4.2 s" or "Exit 1"; give several as separate elements and they sit apart. */
  meta?: JSX.Element;
  /** Lines under the summary, such as "Preview truncated." */
  note?: JSX.Element;
  /** Whether the details show. With onToggle, the step has a Show details / Hide details button. */
  open?: boolean;
  onToggle?(): void;
  /** What the toggle shows, for its words. Default "details": "Show details". */
  detailLabel?: string;
  /** Instead of the toggle, as "Details weren't captured". */
  noDetail?: JSX.Element;
  /** The details, shown while open. */
  children?: JSX.Element;
}

/** One step: what it did, its status, its facts, and its details on request. */
export function Step(props: StepProps) {
  const rest = omit(props, "as", "title", "mono", "fullTitle", "status", "tone", "startedAt", "meta", "note", "open", "onToggle", "detailLabel", "noDetail", "children", "class");
  const id = createUniqueId();
  const elapsed = createElapsed(
    () => toMillis(props.startedAt),
    () => props.tone === "running",
  );
  const detailWord = () => props.detailLabel ?? "details";
  // The details while open, read once and kept: the toggle's aria-controls reads them too, and each
  // read of a JSX prop builds it anew.
  const detail = children(() => (props.open ? props.children : undefined));
  return (
    <Dynamic component={(props.as ?? "li") as "li"} {...rest} class={["sc-step", props.class]} data-tone={props.tone ?? "neutral"}>
      <div class="sc-step-summary">
        <span class="sc-step-title" data-mono={props.mono ? "" : undefined} title={props.fullTitle}>
          {props.title}
        </span>
        <Show when={props.status}>{(status) => <span class="sc-step-status">{status()}</span>}</Show>
        <Show when={elapsed()}>{(ms) => <span class="sc-step-meta">{formatElapsed(ms())}</span>}</Show>
        <Show when={props.meta}>{(meta) => <span class="sc-step-meta">{meta()}</span>}</Show>
        <Show when={props.onToggle} fallback={<Show when={props.noDetail}>{(noDetail) => <span class="sc-step-meta">{noDetail()}</span>}</Show>}>
          <button
            type="button"
            class="sc-link sc-step-toggle"
            aria-expanded={props.open ? "true" : "false"}
            aria-controls={detail() ? id : undefined}
            onClick={() => props.onToggle?.()}
          >
            {props.open ? `Hide ${detailWord()}` : `Show ${detailWord()}`}
          </button>
        </Show>
      </div>
      <Show when={props.note}>{(note) => <div class="sc-step-note">{note()}</div>}</Show>
      <Show when={detail()}>
        <div id={id} class="sc-step-detail">
          {detail()}
        </div>
      </Show>
    </Dynamic>
  );
}
