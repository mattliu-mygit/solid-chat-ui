import { screen } from "@testing-library/dom";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatusLine } from "./StatusLine";
import { axeViolations, render } from "./test/render";

afterEach(() => vi.useRealTimers());

describe("StatusLine", () => {
  it("says still working once slowAfter passed since it started, and keeps controls out of the status", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T12:00:05Z"));
    render(() => (
      <StatusLine label="Asking…" since="2026-12-07T12:00:00Z" slowAfter={10_000}>
        <button type="button">Stop</button>
      </StatusLine>
    ));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/^Asking…$/);
    expect(status).toHaveAttribute("aria-busy", "true");
    vi.advanceTimersByTime(5_000);
    flush();
    expect(status).toHaveTextContent("Asking… still working");
    expect(status).not.toContainElement(screen.getByRole("button", { name: "Stop" }));
    vi.useRealTimers();
    expect(await axeViolations()).toEqual([]);
  });

  it("is slow at once for work that started long ago, as one the user came back to", () => {
    render(() => <StatusLine label="Asking…" since={Date.now() - 60_000} slowAfter={10_000} slowText="still at it" />);
    expect(screen.getByRole("status")).toHaveTextContent("Asking… still at it");
  });

  it("ticks the elapsed seconds outside what screen readers hear", () => {
    vi.useFakeTimers();
    render(() => <StatusLine label="Thinking…" elapsed />);
    vi.advanceTimersByTime(3_000);
    flush();
    const elapsed = screen.getByText(/· 3 s/);
    expect(elapsed).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/^Thinking…$/);
  });
});
