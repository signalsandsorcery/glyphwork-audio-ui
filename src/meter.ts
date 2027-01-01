/** A level meter: a bar for each channel, a line at the highest peak of the last moments, and a lamp that stays lit after an overload. */
import type { MeterReading } from "./index.js";
import type { Scale } from "./scale.js";

export interface MeterOptions {
  /** Decibels at the lower and the upper edge: -60 and 6. */
  low?: number;
  high?: number;
  /** For decibels that do not lie evenly: a fader's `levelScale`, so that both agree. */
  scale?: Scale;
  /** Pixels that stay free above and below the bars, for example half of a fader's cap. The lamp is in them. */
  inset?: number;
  /** What it measures, such as "Level of the drums": a screen reader says it before the decibels. Without it the canvas needs an `aria-label` of the page's, or `aria-hidden`. */
  label?: string;
}

export interface Meter {
  /** The levels now, one for each channel: 1 is full level. Call it as often as they change. */
  show(channels: readonly MeterReading[]): void;
  /** Draws no more, and listens no more. */
  remove(): void;
}

const HOLD_MS = 1500;
const LAMP = 4;

/**
 * Makes `canvas` a meter. Its size comes from the page's style, and it is sharp on dense screens. Its colours are the style properties
 * `--meter-average`, `--meter-peak`, `--meter-over` and `--meter-ground`. A press on it puts the lamp out.
 * A screen reader finds the highest peak of now, in decibels.
 */
export function bindMeter(canvas: HTMLCanvasElement, options: MeterOptions = {}): Meter {
  const { low = -60, high = 6, scale, inset = LAMP + 2, label } = options;
  const window = canvas.ownerDocument.defaultView!;
  const pen = canvas.getContext("2d")!;
  let now: MeterReading[] = [];
  let held: { peak: number; until: number }[] = [];
  let over = false;
  let waits = false;
  let gone = false;
  canvas.setAttribute?.("role", "meter");
  if (label) canvas.setAttribute?.("aria-label", label);
  canvas.setAttribute?.("aria-valuemin", String(low));
  canvas.setAttribute?.("aria-valuemax", String(high));
  canvas.setAttribute?.("aria-valuenow", String(low));

  const place = (linear: number): number => {
    const level = linear > 0 ? 20 * Math.log10(linear) : -Infinity;
    if (level <= low) return 0;
    return Math.min(1, scale ? scale.place(level) : (level - low) / (high - low));
  };
  const draw = (): void => {
    waits = false;
    if (gone) return;
    const dense = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
    if (!width || !height) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const style = window.getComputedStyle(canvas);
    const colour = (name: string, other: string): string => style.getPropertyValue(`--meter-${name}`).trim() || other;
    const [ground, average, peak, red] = [colour("ground", "#0c0e11"), colour("average", "#78b9c4"), colour("peak", "#4a7079"), colour("over", "#ff6b5e")];
    const free = inset * dense;
    const y = (linear: number): number => height - free - place(linear) * (height - 2 * free);
    const at = window.performance.now();
    pen.clearRect(0, 0, width, height);
    const count = Math.max(1, now.length);
    const gap = Math.round(dense);
    const wide = (width - gap * (count - 1)) / count;
    for (let c = 0; c < count; c += 1) {
      const x = c * (wide + gap);
      pen.fillStyle = ground;
      pen.fillRect(x, free, wide, height - 2 * free);
      const { peak: top, rms } = now[c] ?? { peak: 0, rms: 0 };
      for (const [value, paint] of [[top, peak], [rms, average]] as const) {
        const from = y(value);
        pen.fillStyle = paint;
        pen.fillRect(x, from, wide, height - free - from);
      }
      if (held[c] && held[c].until <= at) held[c] = { peak: top, until: at + HOLD_MS };
      if (held[c] && place(held[c].peak) > 0) {
        pen.fillStyle = held[c].peak >= 1 ? red : average;
        pen.fillRect(x, y(held[c].peak), wide, Math.max(1, Math.round(dense)));
      }
    }
    pen.fillStyle = over ? red : ground;
    pen.fillRect(0, 0, width, LAMP * dense);
    // The held lines fall also when no new levels come.
    if (held.some(({ peak: was }, c) => was > (now[c]?.peak ?? 0))) ask();
  };
  const ask = (): void => {
    if (waits) return;
    waits = true;
    window.requestAnimationFrame(draw);
  };
  const out = (): void => { over = false; ask(); };
  canvas.addEventListener("pointerdown", out);
  const sizes = new window.ResizeObserver(ask);
  sizes.observe(canvas);
  ask();
  return {
    show(channels) {
      const at = window.performance.now();
      now = channels.map(({ peak, rms }) => ({ peak, rms }));
      held = now.map(({ peak }, c) => (held[c] && held[c].peak > peak ? held[c] : { peak, until: at + HOLD_MS }));
      over ||= now.some(({ peak }) => peak >= 1);
      const maxPeak = now.reduce((m, c) => Math.max(m, c.peak), 0);
      const peakDb = maxPeak > 0 ? Math.max(low, Math.min(high, 20 * Math.log10(maxPeak))) : low;
      canvas.setAttribute?.("aria-valuenow", peakDb.toFixed(1));
      ask();
    },
    remove() {
      gone = true;
      sizes.disconnect();
      canvas.removeEventListener("pointerdown", out);
      canvas.removeAttribute?.("role");
      if (label) canvas.removeAttribute?.("aria-label");
      canvas.removeAttribute?.("aria-valuemin");
      canvas.removeAttribute?.("aria-valuemax");
      canvas.removeAttribute?.("aria-valuenow");
    },
  };
}
