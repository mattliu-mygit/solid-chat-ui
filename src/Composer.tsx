import { children, createEffect, createUniqueId, onSettled, Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Kbd } from "./Kbd";
import { isApple } from "./time";

export type SendKey = "enter" | "mod-enter";

export interface ComposerProps {
  /** The text in the box; the app keeps it. */
  value: string;
  /** Called with the box's text on each change. */
  onInput(value: string): void;
  /** Called when the user sends: the send button, or the send key. While `running` with onSteer or onQueue, those take the send key instead. */
  onSubmit(): void;
  /** The agent is working. With onSteer or onQueue, the send key and button steer or queue instead of sending. */
  running?: boolean;
  /** While running, the send key and the send button call this: send the text now, into the current turn. */
  onSteer?(): void;
  /** While running, queue the text to send after the turn. With onSteer too, Tab queues and a Queue button sits beside Steer; alone, the send key and button queue. */
  onQueue?(): void;
  /** The send button's label while it steers. Default "Steer". */
  steerLabel?: JSX.Element;
  /** The Queue button's label. Default "Queue". */
  queueLabel?: JSX.Element;
  /** Under the box while running with text; it describes the box. Default "Enter steers · Tab queues", or the part that applies. "" hides it. */
  runningHint?: JSX.Element;
  /** The composer's accessible name. Default "Message composer". */
  label?: string;
  /** The text box's accessible name. Default "Message". */
  fieldLabel?: string;
  placeholder?: string;
  /** The box's height in lines before it grows. Default 2. */
  rows?: number;
  /** enter: Enter sends, ⌘/Ctrl+Enter also sends. mod-enter: only ⌘/Ctrl+Enter sends. Shift+Enter is always a newline. Default "enter". */
  sendKey?: SendKey;
  /** Show the send key inside the send button. Default: on for mod-enter. */
  keyHint?: boolean;
  /** The send button's label, such as "Send" or "Ask". Default "Send". While it steers or queues, steerLabel or queueLabel replaces it. */
  submitLabel?: JSX.Element;
  /** Whether sending and steering are off. Default: when the box holds only spaces. Queueing needs only text. */
  submitDisabled?: boolean;
  /** With onStop, a Stop button sits beside the send button; neither turns the other off. */
  onStop?(): void;
  /** Default "Stop". */
  stopLabel?: JSX.Element;
  stopDisabled?: boolean;
  /** Turns the text box off, as while a send is in flight. */
  disabled?: boolean;
  /** Marks the composer busy for assistive technology. */
  busy?: boolean;
  /** Why the user can't send now, under the box; the box is described by it. */
  disabledReason?: JSX.Element;
  /** Above the box: a quote, chips, or a preview. */
  top?: JSX.Element;
  /** Under the box: errors and explanations. */
  notice?: JSX.Element;
  /** Controls before Stop and Send, such as selects. */
  toolbar?: JSX.Element;
  /** Under everything, such as help text. */
  footer?: JSX.Element;
  /** Hide the text box, as while a preview shows in `top`. */
  fieldHidden?: boolean;
  /** Runs first on each key in the box; calling preventDefault() stops the composer's own handling. */
  onKeyDown?(event: KeyboardEvent): void;
  textareaRef?(element: HTMLTextAreaElement): void;
  /** Makes the whole composer inert, as while a dialog it opened is up. */
  inert?: boolean;
  class?: string;
  id?: string;
}

/** What the send key and the send button do. */
type SendAction = "submit" | "steer" | "queue";

/**
 * The message box under a conversation. The box grows with the text up to --sc-composer-max-height,
 * then scrolls. Stop and Send sit side by side, so a message can be queued while an answer runs.
 * While `running`, onSteer and onQueue turn on steering and queueing: with both, Enter steers and
 * Tab queues, as in Codex.
 */
export function Composer(props: ComposerProps) {
  const reasonId = createUniqueId();
  const hintId = createUniqueId();
  let field: HTMLTextAreaElement | undefined;
  const sendKey = () => props.sendKey ?? "enter";
  const hasText = () => !!props.value.trim();
  const steers = () => !!props.running && !!props.onSteer;
  const queues = () => !!props.running && !!props.onQueue;
  const primary = (): SendAction => (steers() ? "steer" : queues() ? "queue" : "submit");
  const allowed = (action: SendAction) => !props.disabled && (action === "queue" ? hasText() : !(props.submitDisabled ?? !hasText()));
  const keyWord = () => (sendKey() === "enter" ? "Enter" : isApple() ? "⌘↵" : "Ctrl+Enter");
  // Read once each and kept: they are read in a condition or an attribute too, and each read of a JSX
  // prop builds it anew.
  const reason = children(() => props.disabledReason);
  const customHint = children(() => props.runningHint);
  const runningHint = () =>
    customHint() ?? (steers() && queues() ? `${keyWord()} steers · Tab queues` : steers() ? `${keyWord()} steers` : `${keyWord()} queues`);
  const showsHint = () => (steers() || queues()) && hasText() && !!runningHint();
  const hint = () => (props.keyHint ?? sendKey() === "mod-enter") ? (sendKey() === "enter" ? "↵" : isApple() ? "⌘↵" : "Ctrl ↵") : null;

  // The height that fits the text: the content height plus the borders. Shrinking needs "auto"
  // first, or scrollHeight stays at the old height.
  function fit() {
    if (!field) return;
    field.style.height = "auto";
    const style = window.getComputedStyle(field);
    const borders = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    field.style.height = `${field.scrollHeight + borders}px`;
  }
  createEffect(
    () => props.value,
    () => fit(),
  );
  // A narrower box wraps more lines. Fit in the next frame, not in the observer's callback, so the
  // height change can't report to the observer again in the same frame.
  onSettled(() => {
    if (!field || typeof ResizeObserver === "undefined") return;
    let width = field.clientWidth;
    let frame: number | null = null;
    const observer = new ResizeObserver(() => {
      if (!field || field.clientWidth === width) return;
      width = field.clientWidth;
      if (frame === null)
        frame = requestAnimationFrame(() => {
          frame = null;
          fit();
        });
    });
    observer.observe(field);
    return () => {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  });

  const send = (action: SendAction) => {
    if (!allowed(action)) return;
    if (action === "steer") props.onSteer?.();
    else if (action === "queue") props.onQueue?.();
    else props.onSubmit();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    props.onKeyDown?.(event);
    // Shift+Enter, with or without ⌘, always types a newline, as native editing expects; Shift+Tab moves the focus back.
    if (event.defaultPrevented || event.altKey || event.shiftKey) return;
    // An IME confirms its text with Enter; that key isn't a send.
    if (event.isComposing || event.keyCode === 229) return;
    const mod = event.metaKey || event.ctrlKey;
    // Tab queues only while Enter steers and there is text; otherwise it moves the focus as usual.
    if (event.key === "Tab") {
      if (mod || !steers() || !queues() || !hasText()) return;
      event.preventDefault();
      if (!event.repeat) send("queue");
      return;
    }
    if (event.key === "Enter" && (mod || sendKey() === "enter")) {
      event.preventDefault();
      // A held key repeats; one press sends once.
      if (!event.repeat) send(primary());
    }
  };

  return (
    <section
      id={props.id}
      class={["sc-composer", props.class]}
      aria-label={props.label ?? "Message composer"}
      aria-busy={props.busy ? "true" : "false"}
      inert={props.inert}
    >
      <form
        class="sc-composer-form"
        onSubmit={(event) => {
          event.preventDefault();
          send(primary());
        }}
      >
        <Show when={props.top}>{(top) => <div class="sc-composer-top">{top()}</div>}</Show>
        <textarea
          ref={(element: HTMLTextAreaElement) => {
            field = element;
            untrack(() => props.textareaRef)?.(element);
          }}
          class="sc-composer-field"
          hidden={props.fieldHidden}
          aria-label={props.fieldLabel ?? "Message"}
          aria-describedby={[reason() && reasonId, showsHint() && hintId].filter(Boolean).join(" ") || undefined}
          rows={props.rows ?? 2}
          placeholder={props.placeholder}
          value={props.value}
          disabled={props.disabled}
          onInput={(event) => {
            fit();
            props.onInput(event.currentTarget.value);
          }}
          onKeyDown={onKeyDown}
        />
        <Show when={showsHint()}>
          <p id={hintId} class="sc-composer-hint">
            {runningHint()}
          </p>
        </Show>
        <Show when={reason()}>
          <p id={reasonId} class="sc-composer-reason">
            {reason()}
          </p>
        </Show>
        <Show when={props.notice}>{(notice) => <div class="sc-composer-notice">{notice()}</div>}</Show>
        <div class="sc-composer-actions">
          <Show when={props.toolbar}>{(toolbar) => <div class="sc-composer-toolbar">{toolbar()}</div>}</Show>
          <div class="sc-composer-send">
            <Show when={props.onStop}>
              <button type="button" class="sc-button" disabled={props.stopDisabled} onClick={() => props.onStop?.()}>
                {props.stopLabel ?? "Stop"}
              </button>
            </Show>
            <Show when={steers() && queues()}>
              <button type="button" class="sc-button" disabled={!allowed("queue")} onClick={() => send("queue")}>
                {props.queueLabel ?? "Queue"}
              </button>
            </Show>
            <button type="submit" class="sc-button" data-variant="primary" disabled={!allowed(primary())}>
              {primary() === "steer" ? (props.steerLabel ?? "Steer") : primary() === "queue" ? (props.queueLabel ?? "Queue") : (props.submitLabel ?? "Send")}
              <Show when={hint()}>
                {(key) => (
                  <>
                    {" "}
                    <Kbd>{key()}</Kbd>
                  </>
                )}
              </Show>
            </button>
          </div>
        </div>
        <Show when={props.footer}>{(footer) => <div class="sc-composer-footer">{footer()}</div>}</Show>
      </form>
    </section>
  );
}
