// Finding views in message text: fenced code blocks tagged ditto-view, found the way CommonMark
// finds fences, so a ditto-view inside another fence (an example in a ```markdown block) is not one.
import { validateView, type ValidateResult } from "./spec";

/** The fence language that marks a view in Markdown. */
export const VIEW_FENCE = "ditto-view";

export interface ViewBlockMatch {
  /** The JSON between the fences. */
  source: string;
  /** Where the block starts and ends in the text, fences included, as string offsets. */
  start: number;
  end: number;
  /** False while the closing fence hasn't arrived, as in a streaming message. */
  closed: boolean;
  /** The checked view; null until the block is closed. */
  result: ValidateResult | null;
}

/** Every ditto-view block in Markdown text, in order, each checked with validateView once closed. */
export function parseViewBlocks(markdown: string): ViewBlockMatch[] {
  const found: ViewBlockMatch[] = [];
  const lines = markdown.split("\n");
  let offset = 0;
  let open: { char: string; length: number; indent: number; view: boolean; start: number; body: string[] } | null = null;
  for (const line of lines) {
    const lineEnd = offset + line.length;
    if (open) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*\r?$/.exec(line);
      if (close && close[1][0] === open.char && close[1].length >= open.length) {
        if (open.view) {
          const source = open.body.join("\n");
          found.push({ source, start: open.start, end: lineEnd, closed: true, result: validateView(source) });
        }
        open = null;
      } else open.body.push(line.replace(new RegExp(`^ {0,${open.indent}}`), "").replace(/\r$/, ""));
    } else {
      const fence = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/.exec(line.replace(/\r$/, ""));
      if (fence) open = { char: fence[2][0], length: fence[2].length, indent: fence[1].length, view: fence[3] === VIEW_FENCE, start: offset, body: [] };
    }
    offset = lineEnd + 1;
  }
  if (open?.view) found.push({ source: open.body.join("\n"), start: open.start, end: markdown.length, closed: false, result: null });
  return found;
}
