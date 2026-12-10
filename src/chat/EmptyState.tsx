import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface EmptyStateProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** The first line, such as "No activity yet." */
  title?: JSX.Element;
  /** What the user can do, such as how to ask. */
  children?: JSX.Element;
  /** Under the words, such as <Suggestions>. */
  actions?: JSX.Element;
}

/** What an empty conversation says. */
export function EmptyState(props: EmptyStateProps) {
  const rest = omit(props, "title", "children", "actions", "class");
  return (
    <div {...rest} class={["sc-empty", props.class]}>
      <Show when={props.title}>{(title) => <p class="sc-empty-title">{title()}</p>}</Show>
      <Show when={props.children}>{(text) => <p class="sc-empty-text">{text()}</p>}</Show>
      <Show when={props.actions}>{(actions) => <>{actions()}</>}</Show>
    </div>
  );
}
