import { createSignal, Show } from "solid-js";

export interface CopyButtonProps {
  /** The exact text to copy. */
  text: string;
  /** The button's words, or its name when iconOnly. Default "Copy". */
  label?: string;
  /** Show only the copy icon; the label names it. */
  iconOnly?: boolean;
  class?: string;
}

/**
 * Copies text and says whether that worked in a status beside the button. The result shows only for
 * the text that was copied, so a copy started before the text changed, as in a streaming reply,
 * never reports success for the new text. The status is drawn empty from the start: a screen reader
 * may skip a status region that arrives together with its words.
 */
export function CopyButton(props: CopyButtonProps) {
  const [result, setResult] = createSignal<{ text: string; copied: boolean } | null>(null);
  let attempts = 0;
  async function copy() {
    const attempt = ++attempts;
    const text = props.text;
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copied = false;
    }
    if (attempt === attempts) setResult({ text, copied });
  }
  const shown = () => {
    const now = result();
    return now && now.text === props.text ? now : null;
  };
  const message = () => {
    const now = shown();
    return now ? (now.copied ? "Copied" : "Couldn't copy. Try again.") : "";
  };
  const label = () => props.label ?? "Copy";
  return (
    <span class={["sc-copy", props.class]}>
      <button
        type="button"
        class={props.iconOnly ? "sc-icon-button" : "sc-button"}
        aria-label={props.iconOnly ? label() : undefined}
        onClick={() => void copy()}
      >
        <Show when={props.iconOnly} fallback={label()}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
            <path d="M10.5 3.5v-.5a1.5 1.5 0 0 0-1.5-1.5H4a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 4 9.5h.5" />
          </svg>
        </Show>
      </button>
      <span class="sc-copy-status" role="status">
        {message()}
      </span>
    </span>
  );
}
