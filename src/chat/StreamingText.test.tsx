import { screen } from "@testing-library/dom";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { StreamingText } from "./StreamingText";
import { render } from "../test/render";

describe("StreamingText", () => {
  it("draws plain text with its newlines, busy while streaming, with the cursor on the last text", () => {
    const [streaming, setStreaming] = createSignal(true);
    const container = render(() => <StreamingText text={"line one\nline two"} streaming={streaming()} />);
    const root = container.querySelector(".sc-streaming")!;
    expect(root).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector(".sc-plain")!.textContent).toBe("line one\nline two");
    expect(container.querySelector("[data-sc-cursor]")).toBe(container.querySelector(".sc-plain"));
    setStreaming(false);
    flush();
    expect(root).toHaveAttribute("aria-busy", "false");
    expect(container.querySelector("[data-sc-cursor]")).toBeNull();
  });

  it("uses the app's renderer and moves the cursor to the element that ends the text, but not inside code", async () => {
    const [text, setText] = createSignal("first");
    const render2 = (t: string) => (
      <div class="md">
        {t.split("\n\n").map((block) => (block.startsWith("```") ? <pre><code>{block}</code></pre> : <p>{block}</p>))}
      </div>
    );
    const container = render(() => <StreamingText>{render2(text())}</StreamingText>);
    expect(container.querySelector("[data-sc-cursor]")!.textContent).toBe("first");
    setText("first\n\nsecond");
    flush();
    await Promise.resolve();
    expect(container.querySelectorAll("[data-sc-cursor]")).toHaveLength(1);
    expect(container.querySelector("[data-sc-cursor]")!.textContent).toBe("second");
    setText("first\n\n```go");
    flush();
    await Promise.resolve();
    expect(container.querySelector("[data-sc-cursor]")!.tagName).toBe("PRE");
    expect(screen.getByText("first")).toBeInTheDocument();
  });

  it("puts the cursor after text that follows inline code, not inside the code", () => {
    const container = render(() => (
      <StreamingText>
        <p>
          Three places read <code>cache.New</code> takes
        </p>
      </StreamingText>
    ));
    expect(container.querySelector("[data-sc-cursor]")!.tagName).toBe("P");
  });

  it("puts the cursor after an image or an svg that comes last, on the element that holds it", async () => {
    const container = render(() => (
      <StreamingText>
        <p>The diagram:</p>
        <p class="image">
          <img alt="Flow" src="data:," />
        </p>
        <p class="icon">
          Done <svg viewBox="0 0 1 1" aria-hidden="true" />
        </p>
      </StreamingText>
    ));
    expect(container.querySelector("[data-sc-cursor]")).toBe(container.querySelector(".icon"));
    container.querySelector(".icon")!.remove();
    await Promise.resolve();
    expect(container.querySelector("[data-sc-cursor]")).toBe(container.querySelector(".image"));
  });

  it("has no cursor when the app turns it off", () => {
    const container = render(() => <StreamingText text="x" cursor={false} />);
    expect(container.querySelector("[data-sc-cursor]")).toBeNull();
  });
});
