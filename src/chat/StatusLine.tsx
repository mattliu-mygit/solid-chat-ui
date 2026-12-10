import { createEffect, createMemo, createSignal, omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { createElapsed, formatElapsed, toMillis, type TimeInput } from "../time";

export interface StatusLineProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children"> {
  /** What is happening, such as "Asking…". */
  label: JSX.Element;
  /** When it started. Default: when the line first showed. */
  since?: TimeInput;
  /** After this many milliseconds since `since`, the line adds slowText. */
  slowAfter?: number;
  /** Default "still working". */
  slowText?: string;
  /** Add the seconds since `since`, ticking. Screen readers skip them. */
  elapsed?: boolean;
  /** Controls beside the words, such as Stop. */
  children?: JSX.Element;
}

/**
 * A working line: "Asking…", then "Asking… still working" after slowAfter, with controls beside it.
 * Only the words are a status region, so the controls aren't read with every change.
 */
export function StatusLine(props: StatusLineProps) {
  const rest = omit(props, "label", "since", "slowAfter", "slowText", "elapsed", "children", "class");
  const shownAt = Date.now();
  const start = createMemo(() => toMillis(props.since) ?? shownAt);
  const [slow, setSlow] = createSignal(false);
  createEffect(
    () => (props.slowAfter === undefined ? undefined : start() + props.slowAfter),
    (at) => {
      if (at === undefined) {
        setSlow(false);
        return;
      }
      const left = at - Date.now();
      setSlow(left <= 0);
      if (left <= 0) return;
      const timer = setTimeout(() => setSlow(true), left);
      return () => clearTimeout(timer);
    },
  );
  const elapsed = createElapsed(start, () => !!props.elapsed);
  return (
    <div {...rest} class={["sc-status-line", props.class]}>
      <span class="sc-status-words">
        {/* Not aria-busy: a screen reader may hold a busy region's changes until it stops being busy,
            and this one would stay busy for as long as it shows, so "still working" might never be read. */}
        <span class="sc-status" role="status">
          {props.label}
          <Show when={slow()}> {props.slowText ?? "still working"}</Show>
        </span>
        <Show when={elapsed()}>
          {(ms) => (
            <span class="sc-status-elapsed" aria-hidden="true">
              {" · "}
              {formatElapsed(ms())}
            </span>
          )}
        </Show>
      </span>
      <Show when={props.children}>{(controls) => <span class="sc-status-actions">{controls()}</span>}</Show>
    </div>
  );
}
