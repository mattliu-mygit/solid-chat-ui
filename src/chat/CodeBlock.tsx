import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { CopyButton } from "../CopyButton";

export interface CodeBlockProps extends Omit<JSX.HTMLAttributes<HTMLElement>, "children"> {
  /** The code as text, which Copy copies. */
  code: string;
  /** Its language, shown in the header, such as "go". */
  language?: string;
  /** The code as the app's highlighter drew it. Default: the plain code. */
  children?: JSX.Element;
  /** Default "Copy code". */
  copyLabel?: string;
}

/** A code block's frame: the language, Copy, and the app's highlighted code. The library highlights nothing. */
export function CodeBlock(props: CodeBlockProps) {
  const rest = omit(props, "code", "language", "children", "copyLabel", "class");
  return (
    <figure {...rest} class={["sc-code", props.class]}>
      <figcaption class="sc-code-header">
        <span>{props.language || "Code"}</span>
        <CopyButton content={props.code} label={props.copyLabel ?? "Copy code"} />
      </figcaption>
      <pre class="sc-code-body" tabindex={0}>
        <code class={props.language ? `language-${props.language}` : undefined}>
          <Show when={props.children} fallback={props.code}>
            {(highlighted) => <>{highlighted()}</>}
          </Show>
        </code>
      </pre>
    </figure>
  );
}
