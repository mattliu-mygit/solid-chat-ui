import { createMemo, createSignal, For, Show } from "solid-js";
import { axisFor, formatNumber, toneWord } from "./common";
import { Frame, MoreRows, ToneWord, type TableModel, type ViewContext } from "./Frame";
import type { HeatCell, HeatmapView, Tone } from "./spec";

/** How strongly the heat color shows at its darkest, in percent; the cell text keeps 4.5:1 up to it. */
const DARKEST = 45;

const cellOf = (cell: HeatCell): { value: number | null; tone?: Tone; words?: string; n?: number; extra?: Record<string, number | string | null> } => (cell !== null && typeof cell === "object" ? cell : { value: cell });

/**
 * heatmap: rows × columns, each cell's number written in it on a color that is stronger for higher
 * values (for better ones when metric.better is set). The first rows show, with "Show all" for the
 * rest. Every row name and cell is a button; the arrow keys, Home, and End move between them, and a
 * click or Enter writes the row's or the cell's values under the table. In matrix mode (a symmetric
 * matrix, such as agreement between judges) only the lower triangle draws, the diagonal is blank,
 * and the colors run from metric.min to metric.max, so a narrow spread doesn't look wide; a cell's
 * details add its n and extra values, such as exact agreement beside kappa.
 */
export function Heatmap(props: { view: HeatmapView; ctx: ViewContext }) {
  const [picked, setPicked] = createSignal<{ row: number; column: number | null } | null>(null);
  const [all, setAll] = createSignal(false);
  // The one button the Tab key reaches: column 0 is the row's name, then the cells.
  const [active, setActive] = createSignal({ row: 0, column: 0 });
  let table: HTMLTableElement | undefined;
  const data = () => props.view.data;
  const matrix = () => data().mode === "matrix" || data().symmetric === true;
  /** In a matrix, a row's cells stop before the diagonal. */
  const drawn = (row: number, column: number) => !matrix() || column < row;
  /** A matrix's last column has no cell below the diagonal, so it isn't drawn. */
  const shownColumns = () => (matrix() ? data().columns.slice(0, -1) : data().columns);
  const total = () => data().rows.length;
  const shown = () => (all() ? data().rows : data().rows.slice(0, props.ctx.rowLimit));
  const range = createMemo(() => axisFor(data().cells.flat().map((cell) => cellOf(cell).value ?? Number.NaN), props.view.metric ?? {}));
  const shade = (value: number | null) => {
    if (value === null) return 0;
    const share = (value - range().min) / (range().max - range().min || 1);
    return Math.round(DARKEST * Math.min(1, Math.max(0, props.view.metric?.better === "lower" ? 1 - share : share)));
  };
  const valueText = (value: number | null) => formatNumber(value, props.view.metric?.decimals);
  const cellWords = (row: number, column: number, more = false) => {
    const cell = cellOf(data().cells[row][column]);
    const tone = toneWord(cell.tone, cell.words);
    const label = matrix() && props.view.metric ? ` ${props.view.metric.label}` : "";
    const extras = more ? [...Object.entries(cell.extra ?? {}).map(([key, value]) => `${key} ${typeof value === "string" ? value : formatNumber(value)}`), ...(cell.n !== undefined ? [`n ${cell.n}`] : [])] : [];
    const name = matrix() ? `${data().rows[row]} × ${data().columns[column]}` : `${data().rows[row]}, ${data().columns[column]}`;
    return `${name}: ${cell.value === null ? "not measured" : valueText(cell.value) + label}${tone ? `, ${tone}` : ""}${extras.length ? `; ${extras.join(", ")}` : ""}`;
  };
  const rowWords = (row: number) =>
    `${data().rows[row]}: ${data()
      .columns.flatMap((column, index) => (matrix() && index === row ? [] : [`${column} ${valueText(cellOf(data().cells[row][index]).value)}`]))
      .join(", ")}`;
  const move = (event: KeyboardEvent) => {
    // From the focused button, not the signal: keys can arrive before the signal's write applies.
    const at = (event.target as HTMLElement).dataset.cell?.split(":").map(Number);
    if (!at) return;
    const [row, column] = at;
    const last = { row: shown().length - 1, column: shownColumns().length };
    // The last button in a row: in a matrix, the cell before the diagonal.
    const end = (r: number) => (matrix() ? Math.min(last.column, r) : last.column);
    const target = {
      ArrowRight: { row, column: Math.min(end(row), column + 1) },
      ArrowLeft: { row, column: Math.max(0, column - 1) },
      ArrowDown: { row: Math.min(last.row, row + 1), column },
      ArrowUp: { row: Math.max(0, row - 1), column },
      Home: { row: event.ctrlKey ? 0 : row, column: 0 },
      End: { row: event.ctrlKey ? last.row : row, column: end(event.ctrlKey ? last.row : row) },
    }[event.key];
    if (!target) return;
    const next = { row: target.row, column: Math.min(target.column, end(target.row)) };
    event.preventDefault();
    setActive(next);
    table?.querySelector<HTMLElement>(`[data-cell="${next.row}:${next.column}"]`)?.focus();
  };
  const pick = (row: number, column: number | null) => {
    setActive({ row, column: column === null ? 0 : column + 1 });
    const now = picked();
    setPicked(now && now.row === row && now.column === column ? null : { row, column });
  };
  const isActive = (row: number, column: number) => {
    const at = active();
    // A row hidden by Show the first ones can't hold the Tab stop.
    return (at.row < shown().length ? at.row : 0) === row && at.column === column;
  };
  const tableModel = (): TableModel => ({
    columns: [{ label: data().row_label ?? "Row" }, ...data().columns.map((label) => ({ label, numeric: true }))],
    rows: data().rows.map((label, row) => [
      { text: label },
      ...data().columns.map((_, column) => {
        const cell = cellOf(data().cells[row][column]);
        return matrix() && row === column ? { text: "", numeric: true } : { text: valueText(cell.value), tone: cell.tone, words: cell.words, numeric: true };
      }),
    ]),
  });
  return (
    <Frame
      view={props.view}
      ctx={props.ctx}
      table={tableModel}
      hint={
        matrix()
          ? "Each pair shows once, below the blank diagonal. Click a cell or a row, or move with the arrow keys and press Enter, for its values. — is not measured."
          : "Click a row or a cell, or move with the arrow keys and press Enter, for its values. — is not measured."
      }
      picked={picked() !== null}
      details={
        <Show when={picked()}>
          {(at) => <p>{at().column === null ? rowWords(at().row) : cellWords(at().row, at().column!, true)}.</p>}
        </Show>
      }
    >
      <table ref={(element: HTMLTableElement) => (table = element)} class="dt-heat" aria-label={props.view.title} onKeyDown={move}>
        <Show when={data().column_label}>
          {(label) => <caption class="dt-heat-caption">Columns: {label()}</caption>}
        </Show>
        <thead>
          <tr>
            <th scope="col">{data().row_label ?? ""}</th>
            <For each={shownColumns()}>{(column) => <th scope="col">{column}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={shown()}>
            {(label, row) => (
              <tr data-picked={picked()?.row === row() && picked()?.column === null ? "" : undefined}>
                <th scope="row">
                  <button
                    type="button"
                    class="dt-heat-row"
                    data-cell={`${row()}:0`}
                    tabindex={isActive(row(), 0) ? 0 : -1}
                    aria-label={`${label}: all values`}
                    aria-pressed={picked()?.row === row() && picked()?.column === null ? "true" : "false"}
                    onClick={() => pick(row(), null)}
                  >
                    {label}
                  </button>
                </th>
                <For each={shownColumns()}>
                  {(_, column) => {
                    const cell = () => cellOf(data().cells[row()][column()]);
                    return (
                      <Show when={drawn(row(), column())} fallback={<td class="dt-heat-blank" />}>
                        <td style={{ "background-color": `color-mix(in srgb, var(--dt-heat) ${shade(cell().value)}%, transparent)` }}>
                          <button
                            type="button"
                            class="dt-heat-cell"
                            data-cell={`${row()}:${column() + 1}`}
                            tabindex={isActive(row(), column() + 1) ? 0 : -1}
                            aria-label={cellWords(row(), column())}
                            aria-pressed={picked()?.row === row() && picked()?.column === column() ? "true" : "false"}
                            onClick={() => pick(row(), column())}
                          >
                            {valueText(cell().value)}
                            <Show when={toneWord(cell().tone, cell().words)}>
                              <span class="dt-heat-word">
                                <ToneWord tone={cell().tone} words={cell().words} />
                              </span>
                            </Show>
                          </button>
                        </td>
                      </Show>
                    );
                  }}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <MoreRows total={total()} limit={props.ctx.rowLimit} all={all()} onToggle={() => setAll(!all())} />
    </Frame>
  );
}
