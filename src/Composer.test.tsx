import { fireEvent, screen } from "@testing-library/dom";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Composer, type ComposerProps } from "./Composer";
import { axeViolations, render } from "./test/render";

/** A composer whose text lives in a signal, as an app keeps it. */
function setup(props: Partial<ComposerProps> = {}, initial = "") {
  const [text, setText] = createSignal(initial);
  const onSubmit = vi.fn();
  render(() => <Composer value={text()} onInput={setText} onSubmit={onSubmit} {...props} />);
  const box = screen.getByRole("textbox", { name: props.fieldLabel ?? "Message" });
  const type = (value: string) => {
    fireEvent.input(box, { target: { value } });
    flush();
  };
  return { box, type, onSubmit, text };
}

describe("Composer", () => {
  it("is a labeled region whose send button turns on with text", async () => {
    const { type } = setup({ label: "Ask about this PR", fieldLabel: "Question" });
    expect(screen.getByRole("region", { name: "Ask about this PR" })).toBeInTheDocument();
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    type("  ");
    expect(send).toBeDisabled();
    type("Why 18?");
    expect(send).toBeEnabled();
    expect(await axeViolations()).toEqual([]);
  });

  it("with sendKey enter: Enter sends, Shift+Enter doesn't, ⌘↵ does, and neither a held key nor an IME's Enter sends", () => {
    const { box, type, onSubmit } = setup();
    type("hi");
    expect(fireEvent.keyDown(box, { key: "Enter", shiftKey: true })).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    fireEvent.keyDown(box, { key: "Enter", keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(box, { key: "Enter", repeat: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(fireEvent.keyDown(box, { key: "Enter", metaKey: true, shiftKey: true })).toBe(true);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("with sendKey mod-enter: Enter is a newline, ⌘↵ or Ctrl+Enter sends, and the button shows ⌘↵", () => {
    const { box, type, onSubmit } = setup({ sendKey: "mod-enter", submitLabel: "Ask" });
    type("hi");
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Ask ⌘↵" })).toBeInTheDocument();
  });

  it("doesn't send an empty box from the key, nor while disabled", () => {
    const { box, onSubmit } = setup();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    const second = setup({ disabled: true, fieldLabel: "Second" }, "text");
    fireEvent.keyDown(second.box, { key: "Enter" });
    expect(second.onSubmit).not.toHaveBeenCalled();
  });

  it("sends from the button and calls the app's key handler first, which can take the key", () => {
    const keys: string[] = [];
    const { box, type, onSubmit } = setup({
      onKeyDown: (event) => {
        keys.push(event.key);
        if (event.key === "ArrowUp") event.preventDefault();
        if (event.key === "Enter" && event.altKey === false && event.shiftKey === false && event.metaKey) event.preventDefault();
      },
    });
    type("hi");
    fireEvent.keyDown(box, { key: "ArrowUp" });
    fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    expect(keys).toEqual(["ArrowUp", "Enter"]);
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("shows Stop beside the send button, both usable at once, so a message can queue while an answer runs", () => {
    const onStop = vi.fn();
    const { type, onSubmit } = setup({ onStop, stopLabel: "Interrupt Codex", submitLabel: "Queue" });
    type("next question");
    fireEvent.click(screen.getByRole("button", { name: "Interrupt Codex" }));
    fireEvent.click(screen.getByRole("button", { name: "Queue" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("describes the box with the reason it can't send, and hides the box for a preview", () => {
    const [hidden, setHidden] = createSignal(false);
    render(() => (
      <Composer value="x" onInput={() => {}} onSubmit={() => {}} submitDisabled disabledReason="Codex can't be steered now." fieldHidden={hidden()} top={hidden() ? <p>Preview</p> : undefined} />
    ));
    const box = screen.getByRole("textbox", { name: "Message" });
    expect(box).toHaveAccessibleDescription("Codex can't be steered now.");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    setHidden(true);
    flush();
    expect(box).not.toBeVisible();
    expect(screen.getByText("Preview")).toBeInTheDocument();
  });

  it("grows the box with its text", () => {
    const { box, type } = setup();
    box.style.border = "1px solid";
    Object.defineProperty(box, "scrollHeight", { configurable: true, get: () => ((box as HTMLTextAreaElement).value.split("\n").length * 20) });
    type("one\ntwo\nthree");
    expect(box.style.height).toBe("62px");
  });

  it("hands the textarea to the app and marks itself busy and inert when asked", () => {
    let field: HTMLTextAreaElement | undefined;
    render(() => <Composer value="" onInput={() => {}} onSubmit={() => {}} busy inert textareaRef={(el) => (field = el)} />);
    expect(field).toBe(document.querySelector("textarea"));
    const region = document.querySelector(".sc-composer")!;
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region.hasAttribute("inert")).toBe(true);
  });
});
