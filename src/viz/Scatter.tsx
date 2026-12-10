import { createMemo, createSignal, For, Show } from "solid-js";
import { axisFor, formatNumber, pressKeys, scale } from "./common";
import { Frame, PickButton, type TableModel, type ViewContext } from "./Frame";
import { Legend, Mark, YAxis } from "./parts";
import type { ScatterPoint, ScatterView } from "./spec";

const WIDTH = 520;
const HEIGHT = 380;
const LEFT = 52;
const RIGHT = 24;
const TOP = 16;
const BOTTOM = 44;
/** Up to this many marks, each is a button the Tab key reaches; past it, Show as table is the keyboard's way to the values. */
const FOCUSABLE_MARKS = 200;

/** Points at the same place in the same group, drawn as one mark sized by their count. */
interface Merged {
  key: string;
  x: number;
  y: number;
  group: number;
  count: number;
  points: ScatterPoint[];
}

/**
 * scatter: one mark per point at x across and y up, in its group's color and shape. Identical
 * points share one mark, sized by and labeled with their count. With diagonal, a dashed line is
 * where x equals y: on it the two agree. A click or Enter on a mark writes its points under the
 * chart; the legend picks a group.
 */
export function Scatter(props: { view: ScatterView; ctx: ViewContext }) {
  const [picked, setPicked] = createSignal<string | null>(null);
  const [group, setGroup] = createSignal<string | null>(null);
  const data = () => props.view.data;
  const groups = createMemo(() => [...new Set(data().points.map((p) => p.group ?? ""))]);
  const merged = createMemo(() => {
    const byKey = new Map<string, Merged>();
    for (const point of data().points) {
      const key = `${point.group ?? ""}|${point.x}|${point.y}`;
      const mark = byKey.get(key) ?? { key, x: point.x, y: point.y, group: groups().indexOf(point.group ?? ""), count: 0, points: [] };
      mark.count += point.count ?? 1;
      mark.points.push(point);
      byKey.set(key, mark);
    }
    return [...byKey.values()];
  });
  const most = () => Math.max(1, ...merged().map((mark) => mark.count));
  const xAxis = createMemo(() => axisFor(data().points.map((p) => p.x), data().x));
  const yAxis = createMemo(() => axisFor(data().points.map((p) => p.y), data().y));
  const x = (value: number) => scale(xAxis().min, xAxis().max, LEFT, WIDTH - RIGHT)(value);
  const y = (value: number) => scale(yAxis().min, yAxis().max, HEIGHT - BOTTOM, TOP)(value);
  const radius = (mark: Merged) => (most() === 1 ? 5 : 4 + 10 * Math.sqrt(mark.count / most()));
  const diagonal = () => {
    const low = Math.max(xAxis().min, yAxis().min);
    const high = Math.min(xAxis().max, yAxis().max);
    return low < high ? { low, high } : null;
  };
  const focusable = () => merged().length <= FOCUSABLE_MARKS;
  const groupName = (mark: Merged) => groups()[mark.group];
  const markWords = (mark: Merged) => {
    const names = mark.points.map((p) => p.label ?? p.id).join(", ");
    return `${data().x.label} ${formatNumber(mark.x)}, ${data().y.label} ${formatNumber(mark.y)}${groupName(mark) ? `, ${groupName(mark)}` : ""}: ${mark.count === 1 ? names : `${mark.count} points (${names})`}`;
  };
  const pickedMark = () => merged().find((mark) => mark.key === picked()) ?? null;
  const table = (): TableModel => {
    const grouped = groups().some(Boolean);
    const counted = data().points.some((p) => p.count !== undefined);
    return {
      columns: [{ label: "Point" }, ...(grouped ? [{ label: "Group" }] : []), { label: data().x.label, numeric: true }, { label: data().y.label, numeric: true }, ...(counted ? [{ label: "Count", numeric: true }] : [])],
      rows: data().points.map((p) => [
        { text: p.label ?? p.id },
        ...(grouped ? [{ text: p.group ?? "" }] : []),
        { text: formatNumber(p.x), numeric: true },
        { text: formatNumber(p.y), numeric: true },
        ...(counted ? [{ text: formatNumber(p.count ?? 1), numeric: true }] : []),
      ]),
    };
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
      <svg class="dt-svg dt-svg-square" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ "min-inline-size": `${Math.round(WIDTH * 0.7)}px` }} role="group" aria-label={`${props.view.title}: chart`}>
        <YAxis ticks={yAxis().ticks} y={y} left={LEFT} right={WIDTH - RIGHT} />
        <g aria-hidden="true">
          <For each={xAxis().ticks}>
            {(tick) => (
              <text class="dt-axis-text" x={x(tick)} y={HEIGHT - BOTTOM + 16} text-anchor="middle">
                {formatNumber(tick)}
              </text>
            )}
          </For>
          <text class="dt-axis-text" x={(LEFT + WIDTH - RIGHT) / 2} y={HEIGHT - 6} text-anchor="middle">
            {data().x.label}
          </text>
          <text class="dt-axis-text" x={12} y={(TOP + HEIGHT - BOTTOM) / 2} text-anchor="middle" transform={`rotate(-90 12 ${(TOP + HEIGHT - BOTTOM) / 2})`}>
            {data().y.label}
          </text>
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
        </g>
        <For each={merged()}>
          {(mark) => {
            const on = () => picked() === mark.key;
            const toggle = () => setPicked(on() ? null : mark.key);
            return (
              <g
                class={{ "dt-point": true, "dt-picked": on(), "dt-dim": group() !== null && groupName(mark) !== group() }}
                role={focusable() ? "button" : undefined}
                tabindex={focusable() ? 0 : undefined}
                aria-pressed={focusable() ? (on() ? "true" : "false") : undefined}
                aria-label={focusable() ? markWords(mark) : undefined}
                aria-hidden={focusable() ? undefined : "true"}
                onClick={toggle}
                onKeyDown={pressKeys(toggle)}
              >
                <Mark class="dt-scatter-mark" index={mark.group} x={x(mark.x)} y={y(mark.y)} r={radius(mark) + (on() ? 2 : 0)} />
                <Show when={mark.count > 1}>
                  <text class="dt-point-label" x={x(mark.x) + radius(mark) + 3} y={y(mark.y) + 4}>
                    {mark.count}
                  </text>
                </Show>
              </g>
            );
          }}
        </For>
      </svg>
      <Show when={groups().length > 1}>
        <Legend
          label="Groups"
          picked={group()}
          onPick={setGroup}
          items={groups().map((name, index) => ({ id: name, index, label: name || "no group", aria: `${index + 1}. ${name || "no group"}: ${data().points.filter((p) => (p.group ?? "") === name).length} points` }))}
        />
      </Show>
    </Frame>
  );
}
