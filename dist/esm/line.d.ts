/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** Draws values as one line from left to right: a wave, or a filter's curve. */
export interface LineOptions {
    /** The values at the lower and the upper edge. */
    low: number;
    high: number;
    /** The value of the base line. Without it there is none. */
    zero?: number;
    /** Where thin upright lines stand, from 0 at the left to 1. */
    marks?: readonly number[];
}
export interface Line {
    /** Draws these values, the first at the left edge and the last at the right one. They are not kept or changed. */
    show(values: ArrayLike<number>): void;
    /** Draws no more and disconnects the resize observer. */
    remove(): void;
}
/**
 * Makes `canvas` a view of one line. Its size comes from the page's style, and it is sharp on dense screens. The colours are the
 * style properties `--line` and `--line-grid`. What it shows is for the eye only: give the canvas a label that says it in words.
 */
export declare function bindLine(canvas: HTMLCanvasElement, options: LineOptions): Line;
