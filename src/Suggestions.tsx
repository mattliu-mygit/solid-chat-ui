import { createUniqueId, For, omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface SuggestionsProps<T> extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "onSelect"> {
  /** The visible heading, which also names the list, such as "Ask a follow-up". */
  label: string;
  /** Show the heading. Default true; false keeps it for screen readers only. */
  showLabel?: boolean;
  items: readonly T[];
  /** Called with the item the user picked. */
  onPick(item: T): void;
  /** Draws an item. Default: its text. */
  render?: (item: T) => JSX.Element;
  disabled?: boolean;
}

/** Suggested questions, each a button that sends it. */
export function Suggestions<T>(props: SuggestionsProps<T>) {
  const rest = omit(props, "label", "showLabel", "items", "onPick", "render", "disabled", "class");
  const headingId = createUniqueId();
  return (
    <Show when={props.items.length > 0}>
      <div {...rest} class={["sc-suggestions", props.class]}>
        <p id={headingId} class={["sc-suggestions-label", { "sc-visually-hidden": props.showLabel === false }]}>
          {props.label}
        </p>
        <ul class="sc-suggestions-list" aria-labelledby={headingId}>
          <For each={props.items}>
            {(item) => (
              <li>
                <button type="button" class="sc-suggestion" disabled={props.disabled} onClick={() => props.onPick(item)}>
                  {props.render ? props.render(item) : String(item)}
                </button>
              </li>
            )}
          </For>
        </ul>
      </div>
    </Show>
  );
}
