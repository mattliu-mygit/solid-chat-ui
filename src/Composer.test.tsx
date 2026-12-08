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

  it("while running with onSteer and onQueue: Enter steers, Tab queues, Steer sits beside Queue, and a hint under the box says so", async () => {
    const onSteer = vi.fn();
    const onQueue = vi.fn();
    const { box, type, onSubmit } = setup({ running: true, onSteer, onQueue });
    expect(screen.queryByText("Enter steers · Tab queues")).toBeNull();
    type("Try the other config file");
    expect(screen.getByText("Enter steers · Tab queues")).toBeInTheDocument();
    expect(box).toHaveAccessibleDescription("Enter steers · Tab queues");
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
    expect(onSteer).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(false);
    expect(onQueue).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Queue" }));
    fireEvent.click(screen.getByRole("button", { name: "Steer" }));
    expect(onQueue).toHaveBeenCalledTimes(2);
    expect(onSteer).toHaveBeenCalledTimes(2);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it("while running, Tab moves the focus as usual without text, with Shift, or with ⌘, and neither an IME's key nor a held key steers or queues", () => {
    const onSteer = vi.fn();
    const onQueue = vi.fn();
    const { box, type } = setup({ running: true, onSteer, onQueue });
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(true);
    type("x");
    expect(fireEvent.keyDown(box, { key: "Tab", shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Tab", metaKey: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Tab", isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Enter", isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Enter", keyCode: 229 })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Tab", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(box, { key: "Enter", repeat: true })).toBe(false);
    expect(onSteer).not.toHaveBeenCalled();
    expect(onQueue).not.toHaveBeenCalled();
  });

  it("while running with only onQueue: Enter and the one button queue, and Tab moves the focus", () => {
    const onQueue = vi.fn();
    const { box, type, onSubmit } = setup({ running: true, onQueue });
    type("Does a test read it?");
    expect(screen.getByText("Enter queues")).toBeInTheDocument();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onQueue).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(true);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Queue" }));
    expect(onQueue).toHaveBeenCalledTimes(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("while running with only onSteer: Enter steers under the app's label, and Tab moves the focus", () => {
    const onSteer = vi.fn();
    const { box, type } = setup({ running: true, onSteer, steerLabel: "Steer Codex" });
    type("Stop editing tests");
    expect(screen.getByText("Enter steers")).toBeInTheDocument();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSteer).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(true);
    expect(screen.getByRole("button", { name: "Steer Codex" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull();
  });

  it("queues while steering is off, follows sendKey in the hint, and takes the app's hint", () => {
    const onSteer = vi.fn();
    const onQueue = vi.fn();
    const { box } = setup({ running: true, onSteer, onQueue, submitDisabled: true, sendKey: "mod-enter" }, "Is 18 documented?");
    expect(screen.getByText("⌘↵ steers · Tab queues")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Steer ⌘↵" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Queue" })).toBeEnabled();
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
    fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    expect(onSteer).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Tab" });
    expect(onQueue).toHaveBeenCalledTimes(1);
    const second = setup({ running: true, onSteer, onQueue, runningHint: "Enter steers Codex now", fieldLabel: "Second" }, "x");
    expect(second.box).toHaveAccessibleDescription("Enter steers Codex now");
  });

  it("when not running, steer and queue handlers change nothing: Enter sends, Tab moves the focus, and no hint shows", () => {
    const onSteer = vi.fn();
    const onQueue = vi.fn();
    const { box, type, onSubmit } = setup({ running: false, onSteer, onQueue });
    type("Why 18?");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(true);
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull();
    expect(screen.queryByText(/steers|queues/)).toBeNull();
    expect(onSteer).not.toHaveBeenCalled();
    expect(onQueue).not.toHaveBeenCalled();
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
