/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
import type { Slider, SliderOptions } from "./slider.js";
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a knob. The call is the slider's, so that one can take
 * the other's place. Its look is in the style properties `--knob-size` (56px), `--knob-fill`, `--knob-track`, `--knob-body` and `--knob-mark`.
 */
export declare function bindKnob(input: HTMLInputElement, output: HTMLElement, options: SliderOptions): Slider;
