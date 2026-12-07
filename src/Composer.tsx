import { createEffect, createUniqueId, onSettled, Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Kbd } from "./Kbd";
import { isApple } from "./time";

export type SendKey = "enter" | "mod-enter";

export interface ComposerProps {
  /** The text in the box; the app keeps it. */
  value: string;
  /** Called with the box's text on each change. */
  onInput(value: string): void;
  /** Called when the user sends: the send button, or the send key. */
  onSubmit(): void;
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
  /** The send button's label, such as "Send", "Queue", or "Steer Codex". Default "Send". */
  submitLabel?: JSX.Element;
  /** Whether sending is off. Default: when the box holds only spaces. */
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

/**
 * The message box under a conversation. The box grows with the text up to --sc-composer-max-height,
 * then scrolls. Stop and Send sit side by side, so a message can be queued while an answer runs.
 */
export function Composer(props: ComposerProps) {
  const reasonId = createUniqueId();
  let field: HTMLTextAreaElement | undefined;
  const sendKey = () => props.sendKey ?? "enter";
  const canSubmit = () => !(props.submitDisabled ?? !props.value.trim());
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

  const submit = () => {
    if (canSubmit() && !props.disabled) props.onSubmit();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    props.onKeyDown?.(event);
    // Shift+Enter, with or without ⌘, always types a newline, as native editing expects.
    if (event.defaultPrevented || event.key !== "Enter" || event.altKey || event.shiftKey) return;
    // An IME confirms its text with Enter; that Enter isn't a send.
    if (event.isComposing || event.keyCode === 229) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod || sendKey() === "enter") {
      event.preventDefault();
      // A held key repeats; one press sends once.
      if (!event.repeat) submit();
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
          submit();
        }}
      >
        <Show when={props.top}>
          <div class="sc-composer-top">{props.top}</div>
        </Show>
        <textarea
          ref={(element: HTMLTextAreaElement) => {
            field = element;
            untrack(() => props.textareaRef)?.(element);
          }}
          class="sc-composer-field"
          hidden={props.fieldHidden}
          aria-label={props.fieldLabel ?? "Message"}
          aria-describedby={props.disabledReason ? reasonId : undefined}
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
        <Show when={props.disabledReason}>
          <p id={reasonId} class="sc-composer-reason">
            {props.disabledReason}
          </p>
        </Show>
        <Show when={props.notice}>
          <div class="sc-composer-notice">{props.notice}</div>
        </Show>
        <div class="sc-composer-actions">
          <Show when={props.toolbar}>
            <div class="sc-composer-toolbar">{props.toolbar}</div>
          </Show>
          <div class="sc-composer-send">
            <Show when={props.onStop}>
              <button type="button" class="sc-button" disabled={props.stopDisabled} onClick={() => props.onStop?.()}>
                {props.stopLabel ?? "Stop"}
              </button>
            </Show>
            <button type="submit" class="sc-button" data-variant="primary" disabled={!canSubmit() || props.disabled}>
              {props.submitLabel ?? "Send"}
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
        <Show when={props.footer}>
          <div class="sc-composer-footer">{props.footer}</div>
        </Show>
      </form>
    </section>
  );
}
