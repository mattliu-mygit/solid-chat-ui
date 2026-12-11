import { createMemo, createSignal, For, Show } from "solid-js";
import { formatNumber, place, pressKeys, rankText, scaleAxis, seriesColor, sortByMetric, spreadApart, type ScaleAxis } from "./common";
import { Frame, PickButton, tickCount, type TableModel, type ViewContext } from "./Frame";
import { Legend, Mark, YAxis } from "./parts";
import type { Axis, ScatterPoint, ScatterView } from "./spec";

const WIDTH = 520;
const HEIGHT = 380;
const COMPACT_WIDTH = 360;
const COMPACT_HEIGHT = 280;
const LEFT = 52;
const RIGHT = 24;
const TOP = 16;
const BOTTOM = 44;
const LABEL_GAP = 12;
/** Up to this many marks, each is a button the Tab key reaches; past it, Show as table is the keyboard's way to the values. */
const FOCUSABLE_MARKS = 200;
/** With labels "auto" and no frontier, every point is named up to this many. */
const AUTO_LABELS = 12;

/** Points at the same place in the same group, drawn as one mark sized by their count. */
interface Merged {
  key: string;
  x: number;
  y: number;
  group: number;
  count: number;
  points: ScatterPoint[];
  /** No other mark in its panel beats it on both axes (only with the frontier on). */
  frontier: boolean;
}

/** Whether a is at least as good as b on an axis, by its direction. */
const atLeast = (a: number, b: number, better: Axis["better"]) => (better === "lower" ? a <= b : a >= b);

/** Marks no other mark beats on both axes: a mark is dominated when another is at least as good on both and differs on one. */
function frontierOf(marks: Merged[], x: Axis, y: Axis): Set<string> {
  const keep = new Set<string>();
  for (const mark of marks) {
    const beaten = marks.some((other) => other !== mark && atLeast(other.x, mark.x, x.better) && atLeast(other.y, mark.y, y.better) && (other.x !== mark.x || other.y !== mark.y));
    if (!beaten) keep.add(mark.key);
  }
  return keep;
}

const axisName = (axis: Axis, scale: ScaleAxis) => `${axis.label}${axis.unit ? ` (${axis.unit})` : ""}${scale.log ? ", log scale" : ""}`;

/** Where "better" points, in words and as an arrow, when both axes have a direction. */
function betterCorner(x: Axis, y: Axis): { arrow: string; words: string; right: boolean; top: boolean } | null {
  if (!x.better || !y.better) return null;
  const right = x.better === "higher";
  const top = y.better === "higher";
  return {
    arrow: top ? (right ? "↗" : "↖") : right ? "↘" : "↙",
    words: `toward the ${top ? "top" : "bottom"} ${right ? "right" : "left"}: ${x.better} ${x.label}, ${y.better} ${y.label}`,
    right,
    top,
  };
}

/**
 * scatter: one mark per point at x across and y up, in its group's color and shape. Identical
 * points share one mark, sized by and labeled with their count. With diagonal, a dashed line is
 * where x equals y: on it the two agree. With frontier, a step line joins the points no other point
 * beats on both axes, and the points it leaves out are lighter. connect "group" joins a group's
 * points in their given order, such as one model's thinking levels ("selected": only the picked
 * point's group; points with no group are never joined). intervals "selected" draws only the
 * picked point's ranges. Axes may be log. Points with a facet draw in one panel per facet on shared
 * axes. A click or Enter on a mark highlights its points (in every view the figure draws) and
 * writes them under the chart; the legend picks a group. Compact, ranges and group lines draw only
 * for the picked point, with fewer ticks. Its table ranks the points by y (best first, with y's
 * direction), with x beside.
 */
export function Scatter(props: { view: ScatterView; ctx: ViewContext }) {
  const [group, setGroup] = createSignal<string | null>(null);
  const data = () => props.view.data;
  const groups = createMemo(() => [...new Set(data().points.map((p) => p.group ?? ""))]);
  const panels = createMemo(() => {
    const names = [...new Set(data().points.map((p) => p.facet))];
    return names.map((name) => {
      const byKey = new Map<string, Merged>();
      for (const point of data().points.filter((p) => p.facet === name)) {
        const key = `${point.facet ?? ""}|${point.group ?? ""}|${point.x}|${point.y}`;
        const mark = byKey.get(key) ?? { key, x: point.x, y: point.y, group: groups().indexOf(point.group ?? ""), count: 0, points: [], frontier: false };
        mark.count += point.count ?? 1;
        mark.points.push(point);
        byKey.set(key, mark);
      }
      const marks = [...byKey.values()];
      if (data().frontier) {
        const keep = frontierOf(marks, data().x, data().y);
        for (const mark of marks) mark.frontier = keep.has(mark.key);
      }
      return { name: name === undefined && names.length === 1 ? undefined : (name ?? "Other"), marks };
    });
  });
  const marks = () => panels().flatMap((panel) => panel.marks);
  const most = () => Math.max(1, ...marks().map((mark) => mark.count));
  const compact = () => props.ctx.mode === "compact";
  // Compact, a smaller drawing, so its 11px text stays near 11px in a side panel.
  const W = () => (compact() ? COMPACT_WIDTH : WIDTH);
  const H = () => (compact() ? COMPACT_HEIGHT : HEIGHT);
  /** Compact, only the picked point's ranges and group line draw, whatever the view asks. */
  const intervals = () => (compact() ? "selected" : (data().intervals ?? "all"));
  const connect = () => (compact() && data().connect ? "selected" : data().connect);
  // The axes take in every range, drawn or not, so they don't move when the pick changes.
  const xAxis = createMemo(() => scaleAxis(data().points.flatMap((p) => [p.x, p.x_lo ?? p.x, p.x_hi ?? p.x]), data().x, tickCount(props.ctx)));
  const yAxis = createMemo(() => scaleAxis(data().points.flatMap((p) => [p.y, p.y_lo ?? p.y, p.y_hi ?? p.y]), data().y, tickCount(props.ctx)));
  const x = (value: number) => place(xAxis(), LEFT, W() - RIGHT)(value);
  const y = (value: number) => place(yAxis(), H() - BOTTOM, TOP)(value);
  const radius = (mark: Merged) => (most() === 1 ? 5 : 4 + 10 * Math.sqrt(mark.count / most()));
  const diagonal = () => {
    const low = Math.max(xAxis().min, yAxis().min);
    const high = Math.min(xAxis().max, yAxis().max);
    return low < high ? { low, high } : null;
  };
  const corner = () => betterCorner(data().x, data().y);
  const focusable = () => marks().length <= FOCUSABLE_MARKS;
  const groupName = (mark: Merged) => groups()[mark.group];
  const on = (mark: Merged) => mark.points.some((p) => props.ctx.choice.highlight().includes(p.id));
  const anyOn = () => marks().some(on);
  const toggle = (mark: Merged) => props.ctx.choice.setHighlight(on(mark) ? [] : mark.points.map((p) => p.id));
  const names = (mark: Merged) => mark.points.map((p) => p.label ?? p.id).join(", ");
  const rangeWords = (p: ScatterPoint) =>
    [p.x_lo !== undefined && p.x_hi !== undefined ? `${data().x.label} range ${formatNumber(p.x_lo)} to ${formatNumber(p.x_hi)}` : "", p.y_lo !== undefined && p.y_hi !== undefined ? `${data().y.label} range ${formatNumber(p.y_lo)} to ${formatNumber(p.y_hi)}` : ""]
      .filter(Boolean)
      .join(", ");
  const markWords = (mark: Merged) => {
    const facts = [
      `${data().x.label} ${formatNumber(mark.x)}, ${data().y.label} ${formatNumber(mark.y)}`,
      ...(groupName(mark) ? [groupName(mark)] : []),
      ...(mark.points[0].facet !== undefined ? [`${data().facet_label ?? "facet"} ${mark.points[0].facet}`] : []),
      ...(data().frontier ? [mark.frontier ? "on the frontier" : "beaten on both axes"] : []),
      ...(mark.count === 1 && rangeWords(mark.points[0]) ? [rangeWords(mark.points[0])] : []),
    ];
    return `${facts.join(", ")}: ${mark.count === 1 ? names(mark) : `${mark.count} points (${names(mark)})`}`;
  };
  const labelled = (mark: Merged, panelMarks: Merged[]) => {
    if (on(mark)) return true;
    const labels = data().labels ?? "auto";
    if (labels === "all") return true;
    if (labels === "frontier") return mark.frontier;
    if (labels === "auto") return data().frontier ? mark.frontier : panelMarks.length <= AUTO_LABELS;
    return false;
  };
  const pickedMark = () => marks().find(on) ?? null;
  const table = (): TableModel => {
    const grouped = groups().some(Boolean);
    const counted = data().points.some((p) => p.count !== undefined);
    const faceted = data().points.some((p) => p.facet !== undefined);
    const xRanged = data().points.some((p) => p.x_lo !== undefined);
    const yRanged = data().points.some((p) => p.y_lo !== undefined);
    const frontierKeys = new Set(marks().flatMap((mark) => (mark.frontier ? mark.points.map((p) => p) : [])));
    // Ranked by y, the quality in a cost-against-quality chart, when y says which way is better.
    const ranked = data().y.better !== undefined;
    const listed = ranked ? sortByMetric(data().points, (p) => p.y, data().y, "best_first") : data().points.map((item) => ({ item, rank: null }));
    return {
      columns: [
        ...(ranked ? [{ label: "Rank", numeric: true }] : []),
        { label: "Point" },
        { label: axisName(data().y, yAxis()), numeric: true },
        ...(yRanged ? [{ label: `${data().y.label} low`, numeric: true, range: true }, { label: `${data().y.label} high`, numeric: true, range: true }] : []),
        { label: axisName(data().x, xAxis()), numeric: true },
        ...(xRanged ? [{ label: `${data().x.label} low`, numeric: true, range: true }, { label: `${data().x.label} high`, numeric: true, range: true }] : []),
        ...(data().frontier ? [{ label: "Frontier" }] : []),
        ...(grouped ? [{ label: "Group" }] : []),
        ...(faceted ? [{ label: data().facet_label ?? "Facet" }] : []),
        ...(counted ? [{ label: "Count", numeric: true }] : []),
      ],
      rows: listed.map(({ item: p, rank }) => [
        ...(ranked ? [{ text: rankText(rank), numeric: true }] : []),
        { text: p.label ?? p.id },
        { text: formatNumber(p.y), numeric: true },
        ...(yRanged ? [{ text: formatNumber(p.y_lo), numeric: true }, { text: formatNumber(p.y_hi), numeric: true }] : []),
        { text: formatNumber(p.x), numeric: true },
        ...(xRanged ? [{ text: formatNumber(p.x_lo), numeric: true }, { text: formatNumber(p.x_hi), numeric: true }] : []),
        ...(data().frontier ? [frontierKeys.has(p) ? { text: "", tone: "good" as const, words: "on the frontier" } : { text: "beaten" }] : []),
        ...(grouped ? [{ text: p.group ?? "" }] : []),
        ...(faceted ? [{ text: p.facet ?? "" }] : []),
        ...(counted ? [{ text: formatNumber(p.count ?? 1), numeric: true }] : []),
      ]),
    };
  };
  /** One chart: the points of one facet, on the shared axes. */
  const Plot = (panel: { name?: string; marks: Merged[] }) => {
    const frontierPath = () => {
      const keep = panel.marks.filter((mark) => mark.frontier).sort((a, b) => a.x - b.x || a.y - b.y);
      return keep.map((mark, i) => (i ? `H${x(mark.x).toFixed(1)}V${y(mark.y).toFixed(1)}` : `M${x(mark.x).toFixed(1)},${y(mark.y).toFixed(1)}`)).join("");
    };
    // Lines through each named group's points in their given order: every group's, or with
    // "selected" only the picked point's. Points with no group are never joined.
    const joined = (name: string) => name !== "" && (connect() === "group" || (connect() === "selected" && data().points.some((p) => (p.group ?? "") === name && props.ctx.choice.highlight().includes(p.id))));
    const connections = () =>
      connect()
        ? groups().map((name, index) => {
            const points = data().points.filter((p) => (p.group ?? "") === name && (panel.name === undefined || (p.facet ?? "Other") === panel.name));
            return { index, d: points.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(""), name, count: points.length };
          }).filter((line) => line.count > 1 && joined(line.name))
        : [];
    const labels = createMemo(() => {
      const shown = panel.marks.filter((mark) => labelled(mark, panel.marks));
      const spread = spreadApart(
        shown.map((mark) => y(mark.y) + 4),
        LABEL_GAP,
        TOP,
        H() - BOTTOM,
      );
      return shown.map((mark, i) => ({ mark, y: spread[i] }));
    });
    const whiskers = () => panel.marks.filter((mark) => intervals() === "all" || on(mark)).flatMap((mark) => mark.points.map((p) => ({ p, mark })));
    return (
      <svg
        class={{ "dt-svg": true, "dt-svg-square": true, "dt-panel": panel.name !== undefined }}
        viewBox={`0 0 ${W()} ${H()}`}
        style={{ "min-inline-size": compact() ? undefined : `${Math.round(W() * (panel.name === undefined ? 0.7 : 0.55))}px` }}
        role="group"
        aria-label={`${props.view.title}${panel.name !== undefined ? `, ${panel.name}` : ""}: chart`}
      >
        <YAxis ticks={yAxis().ticks} y={y} left={LEFT} right={W() - RIGHT} />
        <g aria-hidden="true">
          <For each={xAxis().ticks}>
            {(tick) => (
              <>
                <line class="dt-grid" x1={x(tick)} x2={x(tick)} y1={TOP} y2={H() - BOTTOM} />
                <text class="dt-axis-text" x={x(tick)} y={H() - BOTTOM + 16} text-anchor="middle">
                  {formatNumber(tick)}
                </text>
              </>
            )}
          </For>
          <text class="dt-axis-text" x={(LEFT + W() - RIGHT) / 2} y={H() - 6} text-anchor="middle">
            {axisName(data().x, xAxis())}
          </text>
          <text class="dt-axis-text" x={12} y={(TOP + H() - BOTTOM) / 2} text-anchor="middle" transform={`rotate(-90 12 ${(TOP + H() - BOTTOM) / 2})`}>
            {axisName(data().y, yAxis())}
          </text>
          <Show when={panel.name}>
            {(name) => (
              <text class="dt-panel-title" x={LEFT + 4} y={TOP + 12}>
                {name()}
              </text>
            )}
          </Show>
          <Show when={corner()}>
            {(c) => (
              <text class="dt-axis-text dt-corner" x={c().right ? W() - RIGHT - 4 : LEFT + 4} y={c().top ? TOP + (panel.name ? 28 : 12) : H() - BOTTOM - 6} text-anchor={c().right ? "end" : "start"}>
                {c().arrow} better
              </text>
            )}
          </Show>
          <Show when={data().diagonal && diagonal()}>
            {(d) => (
              <>
                <line class="dt-reference" x1={x(d().low)} y1={y(d().low)} x2={x(d().high)} y2={y(d().high)} />
                <text class="dt-axis-text" x={x(d().low + 0.7 * (d().high - d().low)) + 8} y={y(d().low + 0.7 * (d().high - d().low)) + 12}>
                  agree
                </text>
              </>
            )}
          </Show>
          <For each={connections()}>{(line) => <path class={{ "dt-connect": true, "dt-dim": group() !== null && line.name !== group() }} d={line.d} stroke={seriesColor(line.index)} />}</For>
          <Show when={data().frontier}>
            <path class="dt-frontier" d={frontierPath()} />
          </Show>
          <For each={whiskers()}>
            {({ p, mark }) => (
              <>
                <Show when={p.x_lo !== undefined && p.x_hi !== undefined}>
                  <line class="dt-range" x1={x(p.x_lo!)} x2={x(p.x_hi!)} y1={y(p.y)} y2={y(p.y)} stroke={seriesColor(mark.group)} />
                </Show>
                <Show when={p.y_lo !== undefined && p.y_hi !== undefined}>
                  <line class="dt-range" x1={x(p.x)} x2={x(p.x)} y1={y(p.y_lo!)} y2={y(p.y_hi!)} stroke={seriesColor(mark.group)} />
                </Show>
              </>
            )}
          </For>
        </g>
        <For each={panel.marks}>
          {(mark) => (
            <g
              class={{ "dt-point": true, "dt-picked": on(mark), "dt-dim": (group() !== null && groupName(mark) !== group()) || (anyOn() && !on(mark)), "dt-beaten": data().frontier === true && !mark.frontier }}
              role={focusable() ? "button" : undefined}
              tabindex={focusable() ? 0 : undefined}
              aria-pressed={focusable() ? (on(mark) ? "true" : "false") : undefined}
              aria-label={focusable() ? markWords(mark) : undefined}
              aria-hidden={focusable() ? undefined : "true"}
              onClick={() => toggle(mark)}
              onKeyDown={pressKeys(() => toggle(mark))}
            >
              <Mark class="dt-scatter-mark" index={mark.group} x={x(mark.x)} y={y(mark.y)} r={radius(mark) + (on(mark) ? 2 : 0)} />
              <Show when={mark.count > 1}>
                <text class="dt-point-label" x={x(mark.x) + radius(mark) + 3} y={y(mark.y) + 4}>
                  {mark.count}
                </text>
              </Show>
            </g>
          )}
        </For>
        <g aria-hidden="true">
          <For each={labels()}>
            {(label) => (
              <text class="dt-point-label" x={x(label.mark.x) + radius(label.mark) + (label.mark.count > 1 ? 16 : 4)} y={label.y}>
                {label.mark.points[0].label ?? label.mark.points[0].id}
                {label.mark.points.length > 1 ? ` +${label.mark.points.length - 1}` : ""}
              </text>
            )}
          </For>
        </g>
      </svg>
    );
  };
  return (
    <Frame
      view={props.view}
      ctx={props.ctx}
      table={table}
      hint={focusable() ? "Click a mark, or focus it and press Enter, for its points." : "Click a mark for its points; Show as table lists every point."}
      picked={pickedMark() !== null}
      details={
        <Show when={pickedMark()}>
          {(mark) => (
            <p>
              {markWords(mark())}.<PickButton target={mark().points.length === 1 ? mark().points[0].ref : undefined} ctx={props.ctx} />
            </p>
          )}
        </Show>
      }
    >
      <div class={{ "dt-panels": panels().length > 1 }}>
        <For each={panels()}>{(panel) => Plot(panel)}</For>
      </div>
      <Show when={groups().length > 1}>
        <Legend
          label="Groups"
          picked={group()}
          onPick={setGroup}
          items={groups().map((name, index) => ({ id: name, index, label: name || "no group", aria: `${index + 1}. ${name || "no group"}: ${data().points.filter((p) => (p.group ?? "") === name).length} points` }))}
        />
      </Show>
      <Show when={!compact() && (data().frontier || corner() || data().connect)}>
        <p class="dt-axis-note">
          {[
            corner() ? `Better is ${corner()!.words}.` : "",
            data().frontier ? `Solid step line: the frontier, ${marks().filter((mark) => mark.frontier).length} points no other point beats on both axes; lighter points are beaten.` : "",
            connect() === "group" ? "Thin lines join each group's points in the given order." : connect() === "selected" && groups().some(Boolean) ? "Pick a point to join its group's points in order." : "",
            intervals() === "selected" && data().points.some((p) => p.x_lo !== undefined || p.y_lo !== undefined) ? "Pick a point for its range." : "",
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      </Show>
    </Frame>
  );
}
