import { fireEvent, screen } from "@testing-library/dom";
import { createSignal, flush, For } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Step, Steps } from "./Steps";
import { axeViolations, render } from "../test/render";

afterEach(() => vi.useRealTimers());

describe("Steps", () => {
  it("is an always-open labeled list without a summary, and new steps show as they come", async () => {
    const [steps, setSteps] = createSignal(["Reading diff.patch"]);
    render(() => (
      <Steps label="What the agent did so far">
        <For each={steps()}>{(step) => <Step title={step} />}</For>
      </Steps>
    ));
    const list = screen.getByRole("list", { name: "What the agent did so far" });
    expect(list.tagName).toBe("OL");
    setSteps(["Reading diff.patch", "Searching for ttl"]);
    flush();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Reading diff.patch", "Searching for ttl"]);
    expect(screen.queryByRole("button")).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it("folds behind a summary button that says what's inside, opening on click and closing again", async () => {
    render(() => (
      <Steps label="Completed operations" summary="3 completed operations" note="Codex · Auth" toggleLabel="Show 3 completed operations · Codex" intro="Activity in the loaded history.">
        <Step title="pnpm test" />
      </Steps>
    ));
    const button = screen.getByRole("button", { name: "Show 3 completed operations · Codex" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(button);
    flush();
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button.getAttribute("aria-controls")).toBe(screen.getByRole("list", { name: "Completed operations" }).id);
    expect(screen.getByText("Activity in the loaded history.")).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    fireEvent.click(button);
    flush();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("lets the app keep the fold's state", () => {
    const [open, setOpen] = createSignal(true);
    const toggles: boolean[] = [];
    render(() => (
      <Steps label="Steps" summary="2 steps" open={open()} onToggle={(next) => toggles.push(next)}>
        <Step title="a" />
      </Steps>
    ));
    fireEvent.click(screen.getByRole("button", { name: /2 steps/ }));
    flush();
    expect(toggles).toEqual([false]);
    expect(screen.getByRole("list")).toBeInTheDocument();
    setOpen(false);
    flush();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("Step", () => {
  it("shows its status word, facts, and a details toggle with aria-expanded and aria-controls", async () => {
    const [open, setOpen] = createSignal(false);
    render(() => (
      <Steps label="Tools">
        <Step title="pnpm test" mono status="Failed" tone="failed" meta="Exit 1" open={open()} onToggle={() => setOpen(!open())}>
          <pre>FAIL src/a.test.ts</pre>
        </Step>
      </Steps>
    ));
    const item = screen.getByRole("listitem");
    expect(item).toHaveAttribute("data-tone", "failed");
    expect(item).toHaveTextContent("pnpm testFailedExit 1Show details");
    const toggle = screen.getByRole("button", { name: "Show details" });
    fireEvent.click(toggle);
    flush();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("Hide details");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveTextContent("FAIL src/a.test.ts");
    expect(await axeViolations()).toEqual([]);
  });

  it("points aria-controls only at details it draws, as while the app still loads them", async () => {
    const [loaded, setLoaded] = createSignal(false);
    render(() => (
      <Steps label="Tools">
        <Step title="pnpm test" open onToggle={() => {}}>
          {loaded() ? <pre>FAIL src/a.test.ts</pre> : undefined}
        </Step>
      </Steps>
    ));
    const toggle = screen.getByRole("button", { name: "Hide details" });
    expect(toggle).not.toHaveAttribute("aria-controls");
    expect(await axeViolations()).toEqual([]);
    setLoaded(true);
    flush();
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveTextContent("FAIL src/a.test.ts");
  });

  it("counts the seconds of a running step, and stops counting once it isn't running", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T12:00:10Z"));
    const [tone, setTone] = createSignal<"running" | "done">("running");
    render(() => <Step as="div" title="go test ./..." tone={tone()} status={tone() === "running" ? "Running" : "Succeeded"} startedAt="2026-12-07T12:00:00Z" />);
    expect(screen.getByText("10 s")).toBeInTheDocument();
    vi.advanceTimersByTime(55_000);
    flush();
    expect(screen.getByText("1 min 5 s")).toBeInTheDocument();
    setTone("done");
    flush();
    expect(screen.queryByText(/ s$/)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("says why there are no details instead of a toggle", () => {
    render(() => <Step as="div" title="read" noDetail="Details weren't captured" detailLabel="output" />);
    expect(screen.getByText("Details weren't captured")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
