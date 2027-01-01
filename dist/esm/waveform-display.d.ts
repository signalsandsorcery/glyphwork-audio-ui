/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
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
export declare function bindWaveformDisplay(canvas: HTMLCanvasElement, options?: WaveformDisplayOptions): WaveformDisplay;
