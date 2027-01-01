/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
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
/**
 * Makes `canvas` a meter. Its size comes from the page's style, and it is sharp on dense screens. Its colours are the style properties
 * `--meter-average`, `--meter-peak`, `--meter-over` and `--meter-ground`. A press on it puts the lamp out.
 * A screen reader finds the highest peak of now, in decibels.
 */
export declare function bindMeter(canvas: HTMLCanvasElement, options?: MeterOptions): Meter;
