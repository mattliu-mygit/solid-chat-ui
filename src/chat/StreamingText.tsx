import { createEffect, omit, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface StreamingTextProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children"> {
  /** The text so far, drawn as plain text with its newlines kept. Leave it out when children draw the text. */
  text?: string;
  /** The text as the app's renderer draws it, such as <Markdown content={partial} />. */
  children?: JSX.Element;
  /** Whether more is coming. Default true. */
  streaming?: boolean;
  /** Show the cursor after the last text while streaming. Default true. */
  cursor?: boolean;
}

/** Elements the cursor doesn't go inside: code keeps its exact text, a table its cells, a button its label. */
const CLOSED = new Set(["PRE", "TABLE", "BUTTON"]);

/** The last child that draws something: an element, or text that isn't only spaces. */
function lastDrawn(element: Element): ChildNode | null {
  let node = element.lastChild;
  while (node && (node.nodeType === Node.COMMENT_NODE || (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()))) node = node.previousSibling;
  return node;
}

/**
 * The element that ends with the last text, where the cursor goes: it stops where text, not an element,
 * comes last. An image or an svg that comes last keeps the cursor on its parent, after it: an image
 * draws no ::after, and an svg isn't an HTMLElement.
 */
function lastTextElement(root: HTMLElement): HTMLElement {
  let at = root;
  for (let next = lastDrawn(at); next instanceof HTMLElement && next.tagName !== "IMG" && !CLOSED.has(at.tagName); next = lastDrawn(at)) at = next;
  return at;
}

/**
 * Text an agent is still writing. It is aria-busy while streaming, so screen readers wait for it to
 * settle, and a still cursor follows the last text, wherever the app's renderer put it.
 */
export function StreamingText(props: StreamingTextProps) {
  const rest = omit(props, "text", "children", "streaming", "cursor", "class");
  let body: HTMLDivElement | undefined;
  let marked: HTMLElement | null = null;
  let on = false;
  const showCursor = () => (props.streaming ?? true) && (props.cursor ?? true);
  const mark = () => {
    const next = on && body ? lastTextElement(body) : null;
    if (next === marked) return;
    marked?.removeAttribute("data-sc-cursor");
    marked = next;
    marked?.setAttribute("data-sc-cursor", "");
  };
  createEffect(showCursor, (now) => {
    on = now;
    mark();
  });
  // The renderer may redraw any part of the text, at any time (a highlighter finishing late), so
  // the cursor moves after every change to what's drawn.
  onSettled(() => {
    if (!body) return;
    const observer = new MutationObserver(mark);
    observer.observe(body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  });
  return (
    <div {...rest} class={["sc-streaming", props.class]} aria-busy={props.streaming ?? true ? "true" : "false"}>
      <div class="sc-streaming-body" ref={(element: HTMLDivElement) => (body = element)}>
        <Show when={props.children} fallback={<p class="sc-plain">{props.text}</p>}>
          {(content) => <>{content()}</>}
        </Show>
      </div>
    </div>
  );
}
