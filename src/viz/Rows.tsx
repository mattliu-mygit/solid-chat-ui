import { createMemo, createSignal, For, Show } from "solid-js";
import { axisFor, formatNumber, ranks, scale, seriesColor, shapeOf, shapePath, toneWord, withUnit } from "./common";
import { Frame, PickButton, ToneWord, type TableModel, type ViewContext } from "./Frame";
import type { IntervalsView, RankingView, ValueRow } from "./spec";

const percent = (value: number) => `${Math.min(100, Math.max(0, value)).toFixed(2)}%`;

/** A small marker drawn at a percentage across a row's track. */
function Marker(props: { at: string; index: number; size?: number }) {
  return (
    <svg x={props.at} y="50%" overflow="visible" class="dt-marker">
      <path d={shapePath(shapeOf(props.index), 0, 0, props.size ?? 5)} fill={seriesColor(props.index)} />
    </svg>
  );
}

/**
 * ranking and intervals: one row per thing, each a button with its rank (ranking) or place, its
 * label, its value as a mark on a shared axis with its range, the value in words, and its tone word.
 * ranking sorts best first by metric.better (higher unless it says lower); intervals keeps the
 * given order and draws the reference as a dashed line. A click or Enter picks a row and writes its
 * values under the chart.
 */
export function Rows(props: { view: RankingView | IntervalsView; ctx: ViewContext }) {
  const [picked, setPicked] = createSignal<string | null>(null);
  const reference = () => (props.view.kind === "intervals" ? props.view.data.reference : undefined);
  const rows = createMemo(() => {
    const list = [...props.view.data.rows];
    if (props.view.kind === "ranking") list.sort((a, b) => (props.view.metric?.better === "lower" ? a.value - b.value : b.value - a.value));
    return list;
  });
  const places = createMemo(() => (props.view.kind === "ranking" ? ranks(rows().map((row) => row.value)) : rows().map((_, index) => index + 1)));
  const groups = createMemo(() => [...new Set(props.view.data.rows.flatMap((row) => (row.group ? [row.group] : [])))]);
  const groupIndex = (row: ValueRow) => (row.group ? groups().indexOf(row.group) : 0);
  const axis = createMemo(() => {
    const values = props.view.data.rows.flatMap((row) => [row.value, row.lo ?? row.value, row.hi ?? row.value]);
    return axisFor([...values, ...(reference() ? [reference()!.value] : [])], props.view.metric ?? {});
  });
  const x = (value: number) => percent(scale(axis().min, axis().max, 0, 100)(value));
  const metric = () => props.view.metric;
  const placeWord = (index: number) => (props.view.kind === "ranking" ? `Rank ${places()[index]}` : `${places()[index]}`);
  const words = (row: ValueRow) => {
    const parts = [`${withUnit(row.value, metric())}${metric() ? ` ${metric()!.label}` : ""}`];
    if (row.lo !== undefined && row.hi !== undefined) parts.push(`range ${formatNumber(row.lo, metric()?.decimals)} to ${formatNumber(row.hi, metric()?.decimals)}`);
    if (row.n !== undefined) parts.push(`n ${row.n}`);
    if (row.group) parts.push(`group ${row.group}`);
    const tone = toneWord(row.tone, row.words);
    if (tone) parts.push(tone);
    return parts.join(", ");
  };
  const pickedRow = () => {
    const index = rows().findIndex((row) => row.id === picked());
    return index < 0 ? null : { row: rows()[index], index };
  };
  const table = (): TableModel => {
    const list = rows();
    const has = (key: keyof ValueRow) => list.some((row) => row[key] !== undefined);
    const extras = [...new Set(list.flatMap((row) => Object.keys(row.extra ?? {})))];
    const decimals = metric()?.decimals;
    return {
      columns: [
        { label: "Name" },
        ...(props.view.kind === "ranking" ? [{ label: "Rank", numeric: true }] : []),
        { label: metric() ? metric()!.label + (metric()!.unit ? ` (${metric()!.unit})` : "") : "Value", numeric: true },
        ...(has("lo") ? [{ label: "Low", numeric: true }, { label: "High", numeric: true }] : []),
        ...(has("n") ? [{ label: "n", numeric: true }] : []),
        ...(has("group") ? [{ label: "Group" }] : []),
        ...extras.map((label) => ({ label, numeric: true })),
      ],
      rows: list.map((row, index) => [
        { text: row.label },
        ...(props.view.kind === "ranking" ? [{ text: String(places()[index]), numeric: true }] : []),
        { text: formatNumber(row.value, decimals), tone: row.tone, words: row.words, numeric: true },
        ...(has("lo") ? [{ text: formatNumber(row.lo, decimals), numeric: true }, { text: formatNumber(row.hi, decimals), numeric: true }] : []),
        ...(has("n") ? [{ text: formatNumber(row.n), numeric: true }] : []),
        ...(has("group") ? [{ text: row.group ?? "" }] : []),
        ...extras.map((key) => {
          const value = row.extra?.[key];
          return { text: typeof value === "string" ? value : formatNumber(value), numeric: true };
        }),
      ]),
    };
  };
  return (
    <Frame
      view={props.view}
      ctx={props.ctx}
      table={table}
      hint="Click a row, or focus it and press Enter, for its values."
      top={
        <Show when={groups().length > 1}>
          <ul class="dt-key" aria-label="Groups">
            <For each={groups()}>
              {(group, index) => (
                <li>
                  <svg class="dt-swatch" viewBox="-7 -7 14 14" aria-hidden="true">
                    <path d={shapePath(shapeOf(index()), 0, 0, 5)} fill={seriesColor(index())} />
                  </svg>
                  {group}
                </li>
              )}
            </For>
          </ul>
        </Show>
      }
      picked={pickedRow() !== null}
      details={
        <Show when={pickedRow()}>
          {(found) => (
            <p>
              <strong>
                {placeWord(found().index)}. {found().row.label}
              </strong>
              : {words(found().row)}
              <For each={Object.entries(found().row.extra ?? {})}>{([key, value]) => <>, {key} {typeof value === "string" ? value : formatNumber(value)}</>}</For>
              .<PickButton target={found().row.ref} ctx={props.ctx} />
            </p>
          )}
        </Show>
      }
    >
      <div class="dt-rows">
        <div class="dt-rowgrid dt-rows-axis" aria-hidden="true">
          <span />
          <span />
          <svg class="dt-track" overflow="visible">
            <For each={axis().ticks}>
              {(tick, index) => (
                <text x={x(tick)} y="70%" text-anchor={index() === 0 ? "start" : index() === axis().ticks.length - 1 ? "end" : "middle"}>
                  {formatNumber(tick)}
                </text>
              )}
            </For>
          </svg>
          <span />
        </div>
        <ol class="dt-rows-list">
          <For each={rows()}>
            {(row, index) => (
              <li>
                <button
                  type="button"
                  class="dt-rowgrid dt-row"
                  aria-pressed={picked() === row.id ? "true" : "false"}
                  aria-label={`${placeWord(index())}. ${row.label}: ${words(row)}`}
                  onClick={() => setPicked(picked() === row.id ? null : row.id)}
                >
                  <span class="dt-rank">{places()[index()]}</span>
                  <span class="dt-label">{row.label}</span>
                  <svg class="dt-track" overflow="visible" aria-hidden="true">
                    <For each={axis().ticks}>{(tick) => <line class="dt-grid" x1={x(tick)} x2={x(tick)} y1="0" y2="100%" />}</For>
                    <Show when={reference()}>{(ref) => <line class="dt-reference" x1={x(ref().value)} x2={x(ref().value)} y1="0" y2="100%" />}</Show>
                    <Show when={row.lo !== undefined && row.hi !== undefined}>
                      <line class="dt-range" x1={x(row.lo!)} x2={x(row.hi!)} y1="50%" y2="50%" stroke={seriesColor(groupIndex(row))} />
                    </Show>
                    <Marker at={x(row.value)} index={groupIndex(row)} size={picked() === row.id ? 7 : 5} />
                  </svg>
                  <span class="dt-value">
                    {formatNumber(row.value, metric()?.decimals)} <ToneWord tone={row.tone} words={row.words} />
                  </span>
                </button>
              </li>
            )}
          </For>
        </ol>
        <Show when={reference()}>
          {(ref) => (
            <p class="dt-axis-note">
              Dashed line: {ref().label} ({formatNumber(ref().value, metric()?.decimals)}).
            </p>
          )}
        </Show>
      </div>
    </Frame>
  );
}
