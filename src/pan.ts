/**
 * A pan control: a range input drawn as a short bar that fills from its middle to the side. It is pulled sideways and catches in the
 * middle; keys, the double press and the text beside it are the slider's.
 */
import { bareRange, oneStyle, pullAlong } from "./pull.js";
import { bindSlider } from "./slider.js";
import type { Slider, SliderOptions } from "./slider.js";

/** `scale` is missing: the middle has to be in the middle. */
export interface PanOptions extends Omit<SliderOptions, "unit" | "scale"> {
  /** Shown and spoken after the text. Without it nothing is: the text says it all. */
  unit?: string;
}

/** So many pixels of dragging are the way from one side to the other; ten times as many with Shift. */
const WAY = 200;
/** This part of the whole way, on each side of the middle, still is the middle. */
const CATCH = 0.03;

const PAN = 'input[data-glyphwork="pan"][data-glyphwork]';
const STYLE = `${bareRange(PAN)}
${PAN} {
  cursor: ew-resize; direction: ltr; width: var(--pan-width, 72px); height: var(--pan-height, 24px); border-radius: 4px;
  background:
    linear-gradient(var(--pan-mark, #f4f6f8), var(--pan-mark, #f4f6f8)) var(--fill) center / 3px min(100%, 24px) no-repeat,
    linear-gradient(var(--pan-middle, #8a96a3), var(--pan-middle, #8a96a3)) center / 1px min(100%, 24px) no-repeat,
    linear-gradient(90deg, transparent min(50%, var(--fill)), var(--pan-fill, #78b9c4) 0 max(50%, var(--fill)), transparent 0) center / 100% 8px no-repeat,
    linear-gradient(var(--pan-track, #55606c), var(--pan-track, #55606c)) center / 100% 8px no-repeat;
}
@media (pointer: coarse) { ${PAN} { height: var(--pan-height, 44px); } }
`;

/** A place between the sides, from -1 to 1, in words: "left 30", "centre", "right 100". */
export function panText(place: number): string {
  const much = Math.round(100 * Math.min(1, Math.abs(place)));
  return much ? `${place < 0 ? "left" : "right"} ${much}` : "centre";
}

/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a pan control: `min` is left, `max` is right, and the
 * middle between them is the centre, where a double press goes unless there is a `home`. It says where the sound is to stand; how loud
 * each side gets for that is your mixer's rule. Its look is in the style properties `--pan-width` (72px), `--pan-height` (24px, for a
 * finger 44px),
 * `--pan-fill`, `--pan-track`, `--pan-middle` and `--pan-mark`.
 */
export function bindPan(input: HTMLInputElement, output: HTMLElement, options: PanOptions): Slider {
  const [low, high] = [Number(input.min || 0), Number(input.max || 100)];
  const [middle, half] = [(low + high) / 2, (high - low) / 2];
  oneStyle(input.ownerDocument, "pan", STYLE);
  input.dataset.glyphwork = "pan";
  const slider = bindSlider(input, output, {
    unit: "",
    home: middle,
    format: (value) => panText((value - middle) / half),
    ...options,
  });
  const stop = new AbortController();
  pullAlong(input, () => WAY, stop.signal, {
    sideways: true,
    settle: (at) => (Math.abs(at - middle) <= 2 * half * CATCH ? middle : at),
  });
  return {
    show: slider.show,
    remove() {
      stop.abort();
      delete input.dataset.glyphwork;
      slider.remove();
    },
  };
}
