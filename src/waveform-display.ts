/** A picture of a recording: its wave and nothing else, for a list, a card or a track. A hand cannot do anything with it. */
import { drawWave } from "./wave-picture.js";
import type { Wave } from "./wave-picture.js";

export interface WaveformDisplayOptions {
  /** What the picture shows, in words. Without it a screen reader passes the picture by, unless the page has given the canvas a name. */
  label?: string;
  /** Draws bars that are so many pixels wide, with half of it between them. Without it there is one for each dot of the screen. */
  bar?: number;
}

export interface WaveformDisplay {
  /** Shows this wave, whole. Null: an empty picture. With the same object again its samples are read anew, and what is in view stays. */
  show(wave: Wave | null): void;
  /** Shows the frames between these two, as large as the picture. */
  look(from: number, to: number): void;
  /** Draws again, after the page has changed its colours. */
  refresh(): void;
  remove(): void;
}

/** Makes `canvas` a picture of a wave. Its size comes from the page's style, its colour is the style property `--wave-line`. It takes no focus and no key. */
export function bindWaveformDisplay(canvas: HTMLCanvasElement, options: WaveformDisplayOptions = {}): WaveformDisplay {
  const { label, bar = 0 } = options;
  const window = canvas.ownerDocument.defaultView!;
  const given: string[] = [];
  const say = (name: string, value: string): void => { canvas.setAttribute(name, value); given.push(name); };
  if (label) {
    say("role", "img");
    say("aria-label", label);
  } else if (!canvas.getAttribute("aria-label") && !canvas.getAttribute("aria-labelledby")) say("aria-hidden", "true");

  let wave: Wave | null = null;
  let view: readonly [from: number, to: number] = [0, 1];
  let due = 0;
  const draw = (): void => {
    due = 0;
    const dense = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
    if (!width || !height) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const pen = canvas.getContext("2d")!;
    pen.clearRect(0, 0, width, height);
    if (!wave?.frames) return;
    const colour = window.getComputedStyle(canvas).getPropertyValue("--wave-line").trim() || "#aab7c6";
    drawWave(wave, pen, { view, colour, width, height, dense, bar });
  };
  const paint = (): void => { due ||= window.requestAnimationFrame(draw); };
  const watch = new window.ResizeObserver(paint);
  watch.observe(canvas);
  return {
    show(next) {
      if (next !== wave) view = [0, next?.frames || 1];
      wave = next;
      paint();
    },
    look(from, to) { if (to > from) view = [from, to]; paint(); },
    refresh: paint,
    remove() {
      watch.disconnect();
      window.cancelAnimationFrame(due);
      for (const name of given) canvas.removeAttribute(name);
    },
  };
}
