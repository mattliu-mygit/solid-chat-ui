import { createSignal, For, Show } from "solid-js";
import { formatNumber } from "./common";
import { COMPACT_ROWS, Frame, MoreInLarger, MoreRows, PickButton, ToneWord, type ViewContext } from "./Frame";
import type { FlaggedItem, ItemsView } from "./spec";

/**
 * items: items to read. The flagged items first, grouped by reason, each reason after a swatch of
 * its tone; then a table of items with each column's value, bold where the row's emphasis says,
 * and a line saying what bold means. Short column headings get a key above the table pairing each
 * with its full name. Compact, the first 5 rows show; full, the row limit and "Show all". `more`
 * says how many rows the app left out.
 */
export function Items(props: { view: ItemsView; ctx: ViewContext }) {
  const [all, setAll] = createSignal(false);
  const data = () => props.view.data;
  const compact = () => props.ctx.mode === "compact";
  const limit = () => (compact() ? COMPACT_ROWS : props.ctx.rowLimit);
  const shown = () => (all() && !compact() ? data().rows : data().rows.slice(0, limit()));
  const keyed = () => data().columns.some((column) => column.short !== undefined);
  /** The flagged items by reason, in the order each reason first appears. */
  const reasons = () => {
    const groups = new Map<string, FlaggedItem[]>();
    for (const item of data().flagged ?? []) groups.set(item.reason, [...(groups.get(item.reason) ?? []), item]);
    return [...groups.entries()].map(([reason, items]) => ({ reason, items, tone: items[0].tone ?? "warn" }));
  };
  const valueText = (value: number | null | undefined) => formatNumber(value ?? null);
  return (
    <Frame view={props.view} ctx={props.ctx}>
      <div class="dt-items">
        <For each={reasons()}>
          {(group) => (
            <p class="dt-flagged">
              <i class="dt-outcome-swatch" data-look={group.tone} aria-hidden="true" /> <ToneWord tone={group.tone} words={group.reason} />{" "}
              <For each={group.items}>
                {(item, index) => (
                  <>
                    {index() > 0 ? ", " : ""}
                    <span class="dt-mono">{item.label}</span>
                  </>
                )}
              </For>
            </p>
          )}
        </For>
        <Show when={data().rows.length}>
          <Show when={keyed()}>
            <p class="dt-items-key">
              Columns:{" "}
              <For each={data().columns}>
                {(column, index) => (
                  <>
                    {index() > 0 ? " · " : ""}
                    <span class="dt-items-short">{column.short ?? column.label}</span> {column.short !== undefined ? column.label : ""}
                  </>
                )}
              </For>
            </p>
          </Show>
          <table class="dt-table dt-items-table" aria-label={props.view.title}>
            <thead>
              <tr>
                <th scope="col">{data().row_label ?? "Item"}</th>
                <For each={data().columns}>
                  {(column) => (
                    <th scope="col" class="dt-num" abbr={column.short !== undefined ? column.label : undefined}>
                      <Show when={column.short !== undefined} fallback={column.label}>
                        <span aria-hidden="true">{column.short}</span>
                        <span class="dt-sr-only">{column.label}</span>
                      </Show>
                    </th>
                  )}
                </For>
              </tr>
            </thead>
            <tbody>
              <For each={shown()}>
                {(row) => (
                  <tr>
                    <th scope="row">
                      <span class="dt-mono">{row.label}</span>
                      <Show when={row.detail}>
                        {(detail) => <span class="dt-items-detail"> {detail()}</span>}
                      </Show>
                      <PickButton target={row.ref} ctx={props.ctx} />
                    </th>
                    <For each={data().columns}>
                      {(column) => (
                        <td class="dt-num">
                          <Show when={row.emphasis?.includes(column.id)} fallback={valueText(row.values[column.id])}>
                            <strong class="dt-emphasis">{valueText(row.values[column.id])}</strong>
                            <span class="dt-sr-only"> (bold)</span>
                          </Show>
                        </td>
                      )}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <Show when={compact()} fallback={<MoreRows total={data().rows.length} limit={limit()} all={all()} onToggle={() => setAll(!all())} />}>
            <MoreInLarger total={data().rows.length} shown={shown().length} />
          </Show>
          <Show when={data().more}>
            {(more) => (
              <p class="dt-more">
                And {more()} more {more() === 1 ? "item" : "items"} not listed.
              </p>
            )}
          </Show>
          <Show when={data().emphasis_label && data().rows.some((row) => row.emphasis?.length)}>
            <p class="dt-more">Bold: {data().emphasis_label}.</p>
          </Show>
        </Show>
      </div>
    </Frame>
  );
}
