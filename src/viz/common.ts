// What the view components share: scales, ticks, number words, tones, marker shapes, and the
// series palette. Ported from Golem's hill-climb charts (page/src/hillclimb/charts/common.ts).
import type { Metric, Tone } from "./spec";

/** Maps [d0, d1] onto [r0, r1]. */
export const scale = (d0: number, d1: number, r0: number, r1: number) => (value: number) => r0 + ((value - d0) / (d1 - d0 || 1)) * (r1 - r0);

/** A step of 1, 2, or 5 × 10ⁿ that splits span into about count parts. */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count) || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

/** An axis for these values: the metric's min and max when set, else the values' extent widened to nice steps; and its ticks. */
export function axisFor(values: readonly number[], fixed: { min?: number; max?: number } = {}, count = 5): { min: number; max: number; ticks: number[] } {
  const finite = values.filter(Number.isFinite);
  let min = fixed.min ?? Math.min(...finite);
  let max = fixed.max ?? Math.max(...finite);
  if (!Number.isFinite(min) || !Number.isFinite(max)) [min, max] = [0, 1];
  if (min === max) [min, max] = [min - 1, max + 1];
  const step = niceStep(max - min, count);
  if (fixed.min === undefined) min = Math.floor(min / step) * step;
  if (fixed.max === undefined) max = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let tick = Math.ceil(min / step) * step; tick <= max + step / 1e6; tick += step) ticks.push(Number(tick.toFixed(10)));
  return { min, max, ticks };
}

/** A number as text: `decimals` digits, or up to 2 without trailing zeros; "—" for none. */
export function formatNumber(value: number | null | undefined, decimals?: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (decimals !== undefined) return value.toFixed(decimals);
  return String(Number(value.toFixed(Math.abs(value) >= 100 ? 0 : 2)));
}

/** "0.91 points", with the metric's unit and decimals. */
export const withUnit = (value: number | null | undefined, metric?: Metric) => {
  const text = formatNumber(value, metric?.decimals);
  return metric?.unit && text !== "—" ? `${text} ${metric.unit}` : text;
};

/** "higher is better", or "" when the metric doesn't say. */
export const betterWords = (metric?: Metric) => (metric?.better ? `${metric.better} is better` : "");

const TONE_WORDS: Record<Tone, string> = { good: "better", bad: "worse", warn: "check", neutral: "" };

/** The word written beside a mark: its own words, else its tone's default. */
export const toneWord = (tone?: Tone, words?: string) => words ?? (tone ? TONE_WORDS[tone] : "");

/** How many colors the series palette has: --dt-series-1 … --dt-series-16. */
export const SERIES_COLORS = 16;

/** The color of the item at index (from 0); the palette repeats after 16 with other shapes. */
export const seriesColor = (index: number) => `var(--dt-series-${(index % SERIES_COLORS) + 1})`;

/** Marker shapes, so color is never the only key: the item at index draws SHAPES[index % 6]. */
export const SHAPES = ["circle", "square", "triangle", "diamond", "triangle-down", "cross"] as const;
export type Shape = (typeof SHAPES)[number];
export const shapeOf = (index: number): Shape => SHAPES[index % SHAPES.length];

/** The SVG path of a marker centred on (x, y) with radius r. */
export function shapePath(shape: Shape, x: number, y: number, r: number): string {
  const p = (dx: number, dy: number) => `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`;
  switch (shape) {
    case "circle":
      return `M${p(-r, 0)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
    case "square":
      return `M${p(-r * 0.85, -r * 0.85)}H${(x + r * 0.85).toFixed(1)}V${(y + r * 0.85).toFixed(1)}H${(x - r * 0.85).toFixed(1)}Z`;
    case "triangle":
      return `M${p(0, -r * 1.1)}L${p(r, r * 0.8)}L${p(-r, r * 0.8)}Z`;
    case "triangle-down":
      return `M${p(0, r * 1.1)}L${p(r, -r * 0.8)}L${p(-r, -r * 0.8)}Z`;
    case "diamond":
      return `M${p(0, -r * 1.2)}L${p(r, 0)}L${p(0, r * 1.2)}L${p(-r, 0)}Z`;
    case "cross": {
      const t = r * 0.4;
      return `M${p(-t, -r)}H${(x + t).toFixed(1)}V${(y - t).toFixed(1)}H${(x + r).toFixed(1)}V${(y + t).toFixed(1)}H${(x + t).toFixed(1)}V${(y + r).toFixed(1)}H${(x - t).toFixed(1)}V${(y + t).toFixed(1)}H${(x - r).toFixed(1)}V${(y - t).toFixed(1)}H${(x - t).toFixed(1)}Z`;
    }
  }
}

/** Competition ranks for values sorted best first: equal values share a rank (1, 2, 2, 4). */
export function ranks(sorted: readonly number[]): number[] {
  return sorted.map((value) => sorted.indexOf(value) + 1);
}

/** The best value so far at each point, by which way is better. */
export function bestSoFar(values: readonly number[], better: Metric["better"] = "higher"): number[] {
  let best = Number.NaN;
  return values.map((value) => (best = Number.isNaN(best) || (better === "lower" ? value < best : value > best) ? value : best));
}

/**
 * Moves label positions apart so no two are closer than gap, keeping their order, each as near its
 * mark as it can and inside [min, max] when the stack fits. Two sweeps, enough for the few dozen end
 * labels a chart has.
 */
export function spreadApart(positions: readonly number[], gap: number, min = -Infinity, max = Infinity): number[] {
  const order = positions.map((at, index) => ({ at: Math.min(max, Math.max(min, at)), index })).sort((a, b) => a.at - b.at);
  for (let i = 1; i < order.length; i++) order[i].at = Math.max(order[i].at, order[i - 1].at + gap);
  if (order.length && order[order.length - 1].at > max) {
    order[order.length - 1].at = max;
    for (let i = order.length - 2; i >= 0; i--) order[i].at = Math.min(order[i].at, order[i + 1].at - gap);
  }
  const result: number[] = [];
  for (const item of order) result[item.index] = item.at;
  return result;
}

/** Enter or Space on a focused SVG mark acts as its click, as on a button. */
export const pressKeys = (act: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  act();
};
