import { createSignal, Show } from "solid-js";
import { CopyIcon } from "./icons";

export interface CopyButtonProps {
  /** The exact text to copy. */
  content: string;
  /** The button's text, such as "Copy code", or its name and tooltip when `iconOnly`. Default "Copy". */
  label?: string;
  /** Show only the copy icon. */
  iconOnly?: boolean;
  /** A class for the element around the button and its status. */
  class?: string;
}

/**
 * Copies text to the clipboard and says whether that worked, in a status next to the button. A
 * result only shows for the text that was copied, so a copy started before the text changed, as in
 * a streaming reply, never reports success for the new text. The status is drawn empty from the
 * start: a screen reader may skip a status region that arrives together with its words.
 */
export function CopyButton(props: CopyButtonProps) {
  const [result, setResult] = createSignal<{ content: string; copied: boolean } | null>(null);
  let attempts = 0;
  async function copy() {
    const attempt = ++attempts;
    const content = props.content;
    let copied = true;
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      copied = false;
    }
    if (attempt === attempts) setResult({ content, copied });
  }
  const message = () => {
    const current = result();
    if (!current || current.content !== props.content) return "";
    return current.copied ? "Copied" : "Could not copy. Try again.";
  };
  const label = () => props.label ?? "Copy";
  return (
    <span class={["pt-copy", props.class]}>
      <button
        type="button"
        class={props.iconOnly ? "pt-icon-button" : "pt-button"}
        aria-label={props.iconOnly ? label() : undefined}
        title={props.iconOnly ? label() : undefined}
        onClick={() => void copy()}
      >
        <Show when={props.iconOnly} fallback={label()}>
          <CopyIcon />
        </Show>
      </button>
      <span role="status">{message()}</span>
    </span>
  );
}
