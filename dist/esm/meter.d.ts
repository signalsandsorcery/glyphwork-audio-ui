/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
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
}
export interface Meter {
    /** The levels now, one for each channel: 1 is full level. Call it as often as they change. */
    show(channels: readonly MeterReading[]): void;
    /** Draws no more, and listens no more. */
    remove(): void;
}
/**
 * Makes `canvas` a meter. Its size comes from the page's style, and it is sharp on dense screens. Its colours are the style properties
 * `--meter-average`, `--meter-peak`, `--meter-over` and `--meter-ground`. A press on it puts the lamp out. It is for the eye only.
 */
export declare function bindMeter(canvas: HTMLCanvasElement, options?: MeterOptions): Meter;
