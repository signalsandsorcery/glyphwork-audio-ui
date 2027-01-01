/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/**
 * A slider: the browser's own range input, with its value as text beside it.
 * The input keeps what the browser gives it: arrow, Page, Home and End keys, touch, and its role for screen readers.
 */
import type { Scale } from "./scale.js";
export interface SliderOptions {
    /** Shown and spoken after the value: "bpm", "%", "dB". Empty when `format` writes it. */
    unit: string;
    /** The value a double-click or a double-tap goes back to. Without it they do nothing. */
    home?: number;
    /** The value as text. Without it the number as it is. */
    format?: (value: number) => string;
    /** For values that do not lie evenly, such as frequencies. The input itself then goes from 0 to 1: read the value from `onInput`. */
    scale?: Scale;
    /** The person chose this value. While they drag it comes again and again. */
    onInput: (value: number) => void;
    /** The hand has let go, and this is the value it left: one step for Undo. Each press of a key is one too. */
    onEnd?: (value: number) => void;
}
export interface Slider {
    /** Shows a value that comes from the application. `onInput` does not hear of it. */
    show(value: number): void;
    /** Listens no more, and gives the input back its range. It can be bound again. */
    remove(): void;
}
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a slider that writes its value to `output`.
 * How far it is filled is the style property `--fill`, from 0% to 100%, for the track's background, and `--at`, from 0 to 1.
 */
export declare function bindSlider(input: HTMLInputElement, output: HTMLElement, options: SliderOptions): Slider;
