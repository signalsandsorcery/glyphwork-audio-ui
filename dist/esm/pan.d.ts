/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
import type { Slider, SliderOptions } from "./slider.js";
/** `scale` is missing: the middle has to be in the middle. */
export interface PanOptions extends Omit<SliderOptions, "unit" | "scale"> {
    /** Shown and spoken after the text. Without it nothing is: the text says it all. */
    unit?: string;
}
/** A place between the sides, from -1 to 1, in words: "left 30", "centre", "right 100". */
export declare function panText(place: number): string;
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a pan control: `min` is left, `max` is right, and the
 * middle between them is the centre, where a double press goes unless there is a `home`. It says where the sound is to stand; how loud
 * each side gets for that is your mixer's rule. Its look is in the style properties `--pan-width` (72px), `--pan-height` (24px, for a
 * finger 44px),
 * `--pan-fill`, `--pan-track`, `--pan-middle` and `--pan-mark`.
 */
export declare function bindPan(input: HTMLInputElement, output: HTMLElement, options: PanOptions): Slider;
