/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
import type { Scale } from "./scale.js";
import type { Slider, SliderOptions } from "./slider.js";
/** The cap's height in pixels. Its middle goes from half of that above the lower edge to half of that below the upper one. */
export declare const FADER_CAP = 28;
/**
 * A level in decibels on a fader: fine near the top and coarse below. With `high` at 6, 0 dB is at 79 % of the way, -20 at 37 % and
 * -40 at 17 %. The lower end is `low`, for example -100 for "off".
 */
export declare function levelScale(low: number, high: number): Scale;
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a fader. The call is the slider's. Its look is in the
 * style properties `--fader-width` (44px), `--fader-height` (180px), `--fader-cap`, `--fader-mark` and `--fader-track`.
 */
export declare function bindFader(input: HTMLInputElement, output: HTMLElement, options: SliderOptions): Slider;
