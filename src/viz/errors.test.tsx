import { screen, within } from "@testing-library/dom";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { ranking, series } from "../../gallery/viz-fixtures";
import { render } from "../test/render";
import { ViewBlock } from "./ViewFigure";

// A bug in one renderer, standing in for any drawing code that throws on a view validateView accepted.
vi.mock("./Series", () => ({
  Series: () => {
    throw new Error("renderer bug");
  },
}));

describe("ViewBlock", () => {
  it("shows a view whose renderer throws as the error and its JSON, and the rest of the page keeps updating", () => {
    const [source, setSource] = createSignal(JSON.stringify(series));
    const [count, setCount] = createSignal(0);
    render(() => (
      <>
        <ViewBlock source={source()} />
        <output>{count()}</output>
      </>
    ));
    const group = screen.getByRole("group", { name: "Chart that could not be drawn" });
    expect(group).toHaveTextContent("Couldn't draw this view: Error: renderer bug");
    expect(within(group).getByLabelText("The view's JSON")).toHaveTextContent(series.title);
    setCount(1);
    flush();
    expect(screen.getByRole("status")).toHaveTextContent("1");
    setSource(JSON.stringify(ranking));
    flush();
    expect(screen.getByRole("figure", { name: ranking.title })).toBeInTheDocument();
  });
});
