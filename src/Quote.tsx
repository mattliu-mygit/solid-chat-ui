import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface QuoteProps extends Omit<JSX.HTMLAttributes<HTMLElement>, "children"> {
  /** Where the text comes from, such as "Selected in src/api.go:42". */
  source?: JSX.Element;
  /** The quoted text, kept as written, newlines included. */
  children: JSX.Element;
}

/** Text a message is about, with where it comes from. Long quotes scroll inside. */
export function Quote(props: QuoteProps) {
  const rest = omit(props, "source", "children", "class");
  return (
    <figure {...rest} class={["sc-quote", props.class]}>
      <Show when={props.source}>
        <figcaption class="sc-quote-source">{props.source}</figcaption>
      </Show>
      <blockquote class="sc-quote-text">{props.children}</blockquote>
    </figure>
  );
}
