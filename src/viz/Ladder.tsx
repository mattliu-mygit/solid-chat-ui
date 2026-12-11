import { createMemo, For, Show } from "solid-js";
import { axisFor, cellParts, formatNumber, goodness, rankText, scale, seriesColor, sortByMetric, spreadApart, toneWord } from "./common";
import { COMPACT_ROWS, DataTable, Frame, Pickers, PickButton, tickCount, useMetric, type TableModel, type ViewContext } from "./Frame";
import { Legend, Mark, YAxis } from "./parts";
import type { LadderMember, LadderView, Metric, MetricValue } from "./spec";

const MIN_HEIGHT = 300;
const LEFT = 44;
const RIGHT = 56;
const TOP = 16;
const BOTTOM = 40;
const LABEL_GAP = 11;
/** About how wide one character of an end label is, for the room a picked member's name needs. */
const NAME_CHAR = 6.6;

/** A pair of rungs a member scores against the known order: the lower rung above the higher one. */
interface Flip {
  higher: string;
  lower: string;
}

/** Each rung of a known order with its place: tied rungs share one (1 verbatim, 1 paraphrase, 3 partial). */
function rungsOf(order: LadderView["data"]["order"]): { rung: string; place: number; group: number }[] {
  let place = 1;
  return order.flatMap((entry, group) => {
    const tied = Array.isArray(entry) ? entry : [entry];
    const rungs = tied.map((rung) => ({ rung, place, group }));
    place += tied.length;
    return rungs;
  });
}

/** Where a member's values break the known order: every lower rung that scores better than a higher rung, by the metric's direction (ties within a group are fine). */
function flipsOf(values: Record<string, number | null>, rungs: ReturnType<typeof rungsOf>, metric: Metric | undefined): Flip[] {
  const flips: Flip[] = [];
  for (const a of rungs)
    for (const b of rungs) {
      const [va, vb] = [values[a.rung], values[b.rung]];
      if (a.group < b.group && typeof va === "number" && typeof vb === "number" && goodness(vb, metric) < goodness(va, metric)) flips.push({ higher: a.rung, lower: b.rung });
    }
  return flips;
}

const flipWords = (flips: Flip[]) => (flips.length ? `out of order: ${flips.map((flip) => `${flip.lower} above ${flip.higher}`).join(", ")}` : "in order");

/**
 * ladder: a known order of rungs, best first, across, and each member's value per rung up, one
 * line per member in its color and marker shape, numbered at its end. A lower rung scored above a
 * higher one is "out of order", in orange words in the legend and the details. The legend's
 * buttons pick a member (or the view's `highlight` does): its line comes to the front with its
 * values and its name at its end, the other lines turn gray without their numbers, and its per-item values, if
 * it has them, show under the chart. With `metrics`, the legend lists the members sorted by the
 * picked metric, best first or worst first; each keeps its color and number. Picking a member
 * highlights it in every view the figure draws.
 */
export function Ladder(props: { view: LadderView; ctx: ViewContext }) {
  const m = useMetric(
    () => props.view,
    () => props.ctx,
  );
  const multi = () => m.defs().length > 0;
  const picked = () => props.view.data.members.find((member) => props.ctx.choice.highlight().includes(member.id))?.id ?? null;
  const setPicked = (id: string | null) => props.ctx.choice.setHighlight(id === null ? [] : [id]);
  /** A member's score: on the picked metric, or its `value`. */
  const score = (member: LadderMember): MetricValue => (multi() ? cellParts(member.by_metric?.[m.active()!.id]) : { value: member.value ?? null, tone: member.tone, words: member.words });
  const scoreLabel = () => (multi() ? m.active()!.label : (props.view.data.value_label ?? "value"));
  /** The legend's order: by the picked metric with metrics, else as given; index is the member's color and number. */
  const listed = createMemo(() => {
    const indexed = props.view.data.members.map((member, index) => ({ member, index }));
    if (!multi()) return indexed.map((entry) => ({ ...entry, rank: null as number | null }));
    return sortByMetric(indexed, (entry) => score(entry.member).value, m.active(), props.ctx.choice.order()).map(({ item, rank }) => ({ ...item, rank: m.active()?.better ? rank : null }));
  });
  const rungs = createMemo(() => rungsOf(props.view.data.order));
  const members = () => props.view.data.members;
  const flips = createMemo(() => new Map(members().map((member) => [member.id, flipsOf(member.values, rungs(), props.view.metric)])));
  // Tall enough for every member's end label.
  const height = () => Math.max(MIN_HEIGHT, TOP + BOTTOM + members().length * LABEL_GAP + 20);
  /** The right margin: the end numbers', or room for the picked member's name, which its line ends in. */
  const right = () => {
    const name = members().find((member) => member.id === picked())?.label;
    return name ? Math.max(RIGHT, 20 + name.length * NAME_CHAR) : RIGHT;
  };
  const compact = () => props.ctx.mode === "compact";
  // Compact, the rungs sit closer, so the chart fits a side panel without scrolling; their names take two lines.
  const width = () => (compact() ? Math.max(380, LEFT + right() + rungs().length * 72) : Math.max(560, LEFT + right() + rungs().length * 110));
  const axis = createMemo(() => axisFor(members().flatMap((member) => Object.values(member.values).filter((value): value is number => value !== null)), props.view.metric ?? {}, tickCount(props.ctx)));
  const x = (index: number) => (rungs().length === 1 ? width() / 2 : scale(0, rungs().length - 1, LEFT + 30, width() - right() - 30)(index));
  const y = (value: number) => scale(axis().min, axis().max, height() - BOTTOM, TOP)(value);
  const metric = () => props.view.metric;
  const points = (member: LadderMember) => rungs().flatMap((rung, index) => (typeof member.values[rung.rung] === "number" ? [{ x: x(index), y: y(member.values[rung.rung]!), value: member.values[rung.rung]!, rung: rung.rung }] : []));
  // Lines break where a rung isn't measured.
  const path = (member: LadderMember) =>
    rungs()
      .map((rung, index) => ({ value: member.values[rung.rung], index }))
      .reduce((d, { value, index }, i, all) => (typeof value === "number" ? `${d}${i && typeof all[i - 1].value === "number" ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}` : d), "");
  const ends = createMemo(() => {
    const last = members().map((member) => points(member).at(-1));
    const spread = spreadApart(last.map((point) => point?.y ?? height() / 2), LABEL_GAP, TOP, height() - BOTTOM);
    return members().map((member, index) => ({ member, index, point: last[index], labelY: spread[index] }));
  });
  const order = () =>
    props.view.data.order
      .map((entry) => (Array.isArray(entry) ? entry : [entry]).map((rung) => `${rungs().find((r) => r.rung === rung)!.place} ${rung}`).join(" = "))
      .join(" · ");
  const valueText = (member: LadderMember) => {
    const c = score(member);
    return c.value === null ? (multi() ? "—" : undefined) : formatNumber(c.value, multi() ? m.active()!.decimals : undefined);
  };
  // The member's values in words, after its name.
  const facts = (member: LadderMember) => {
    const values = rungs().map((rung) => `${rung.rung} ${formatNumber(member.values[rung.rung])}`).join(", ");
    const c = score(member);
    const value = c.value === null && !multi() ? "" : `${scoreLabel()} ${formatNumber(c.value)}${c.count ? ` (${c.count})` : ""}; `;
    const tone = toneWord(c.tone, c.words);
    return `${value}${values}; ${flipWords(flips().get(member.id) ?? [])}${tone ? `; ${tone}` : ""}`;
  };
  const pickedMember = () => {
    const index = members().findIndex((member) => member.id === picked());
    return index < 0 ? null : { member: members()[index], index };
  };
  const itemsTable = (member: LadderMember): TableModel => ({
    columns: [{ label: "Item" }, ...rungs().map((rung) => ({ label: rung.rung, numeric: true }))],
    rows: Object.entries(member.items ?? {}).map(([item, values]) => [{ text: item }, ...rungs().map((rung) => ({ text: formatNumber(values[rung.rung], metric()?.decimals), numeric: true }))]),
  });
  const table = (): TableModel => ({
    columns: [
      { label: "Member" },
      ...rungs().map((rung) => ({ label: `${rung.place} ${rung.rung}`, numeric: true })),
      ...(multi() ? [{ label: "Rank", numeric: true }] : []),
      ...(multi() || members().some((member) => member.value !== undefined) ? [{ label: multi() ? scoreLabel() : (props.view.data.value_label ?? "Value"), numeric: true }] : []),
      ...m.defs().filter((def) => def.id !== m.active()?.id).map((def) => ({ label: def.label, numeric: true })),
      { label: "Order" },
    ],
    rows: listed().map(({ member, index, rank }) => {
      const memberFlips = flips().get(member.id) ?? [];
      const c = score(member);
      return [
        { text: `${index + 1}. ${member.label}`, tone: c.tone, words: c.words },
        ...rungs().map((rung) => ({ text: formatNumber(member.values[rung.rung], metric()?.decimals), numeric: true })),
        ...(multi() ? [{ text: rankText(rank, c.rank_range), numeric: true }] : []),
        ...(multi() || members().some((other) => other.value !== undefined) ? [{ text: formatNumber(c.value, multi() ? m.active()!.decimals : undefined), numeric: true }] : []),
        ...m.defs().filter((def) => def.id !== m.active()?.id).map((def) => ({ text: formatNumber(cellParts(member.by_metric?.[def.id]).value, def.decimals), numeric: true })),
        memberFlips.length ? { text: "", tone: "warn" as const, words: flipWords(memberFlips) } : { text: "in order" },
      ];
    }),
  });
  return (
    <Frame
      view={props.view}
      ctx={props.ctx}
      table={table}
      hint="Pick a member in the list for its values."
      summary={m.summary()}
      summaryNote={m.summaryNote()}
      controls={props.ctx.parentMetrics ? undefined : <Pickers metrics={m.defs()} active={m.active()} sortable={multi()} ctx={props.ctx} label={props.view.title} />}
      top={<p class="dt-order">Known order: {order()}</p>}
      picked={pickedMember() !== null}
      details={
        <Show when={pickedMember()}>
          {(found) => (
            <div>
              <p>
                <strong>
                  {found().index + 1}. {found().member.label}
                </strong>
                : {facts(found().member)}.
                <PickButton target={found().member.ref} ctx={props.ctx} />
              </p>
              <Show when={found().member.items && Object.keys(found().member.items!).length}>
                <DataTable model={itemsTable(found().member)} limit={compact() ? COMPACT_ROWS : props.ctx.rowLimit} compact={compact()} label={`${found().member.label}: values per item`} />
              </Show>
            </div>
          )}
        </Show>
      }
    >
      <svg class="dt-svg" viewBox={`0 0 ${width()} ${height()}`} style={{ "min-inline-size": compact() ? undefined : `${Math.round(width() * 0.7)}px` }} aria-hidden="true">
        <YAxis ticks={axis().ticks} y={y} left={LEFT} right={width() - right()} />
        <For each={rungs()}>
          {(rung, index) => (
            <text class="dt-axis-text" x={x(index())} y={height() - BOTTOM + (compact() && index() % 2 ? 32 : 18)} text-anchor="middle">
              {rung.place} {rung.rung}
            </text>
          )}
        </For>
        <Show when={metric()}>
          {(m) => (
            <text class="dt-axis-text" x={12} y={(TOP + height() - BOTTOM) / 2} text-anchor="middle" transform={`rotate(-90 12 ${(TOP + height() - BOTTOM) / 2})`}>
              {m().label}
            </text>
          )}
        </Show>
        {/* The picked member draws last, so its line is on top. */}
        <For each={[...ends()].sort((a, b) => Number(a.member.id === picked()) - Number(b.member.id === picked()))}>
          {(end) => (
            <g
              class={{ "dt-line-group": true, "dt-grey": picked() !== null && picked() !== end.member.id, "dt-picked": picked() === end.member.id }}
              onClick={() => setPicked(picked() === end.member.id ? null : end.member.id)}
            >
              <path class="dt-line" d={path(end.member)} stroke={seriesColor(end.index)} />
              <For each={points(end.member)}>{(point) => <Mark index={end.index} x={point.x} y={point.y} />}</For>
              <Show when={picked() === end.member.id}>
                <For each={points(end.member)}>
                  {(point) => (
                    <text class="dt-point-label" x={point.x + 8} y={point.y - 8}>
                      {formatNumber(point.value, metric()?.decimals)}
                    </text>
                  )}
                </For>
              </Show>
              {/* With a member picked, only its line is labeled: its number and name, level with its end. */}
              <Show when={end.point && (picked() === null || picked() === end.member.id)}>
                <text class="dt-end-label" x={end.point!.x + 12} y={(picked() === null ? end.labelY : end.point!.y) + 4} fill={seriesColor(end.index)}>
                  {picked() === null ? end.index + 1 : `${end.index + 1} ${end.member.label}`}
                </text>
              </Show>
            </g>
          )}
        </For>
      </svg>
      <Legend
        ctx={props.ctx}
        label="Members"
        picked={picked()}
        onPick={setPicked}
        items={listed().map(({ member, index, rank }) => {
          const memberFlips = flips().get(member.id) ?? [];
          const c = score(member);
          const rankWords = multi() && (rank !== null || c.rank_range) ? `rank ${rankText(rank, c.rank_range)} by ${scoreLabel()}, ` : "";
          return {
            id: member.id,
            index,
            label: member.label,
            value: valueText(member),
            tone: memberFlips.length ? "warn" : c.tone,
            words: memberFlips.length ? "out of order" : c.words,
            aria: `${index + 1}. ${member.label}: ${rankWords}${facts(member)}`,
          };
        })}
      />
    </Frame>
  );
}
