import type { JSX } from "@solidjs/web";

/** A key or shortcut drawn as a key, such as ⌘↵ inside a button. */
export function Kbd(props: { children: JSX.Element }) {
  return <kbd class="sc-kbd">{props.children}</kbd>;
}
