/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** How a wave is drawn: the same for the view that a hand works in and for the picture. */
export interface Wave {
    /** How long it is. */
    frames: number;
    /** How many frames an arrow key moves: those of a second, or of a beat. */
    step: number;
    /**
     * The lowest and the highest sample in each of `columns` equal parts between two frames: low, high, low, high. It is asked when the
     * wave is shown and when the view or the size changes, not for each picture while it plays. `channel` counts from 0; it is asked
     * for one after the other, and what it gave for the one before is not looked at again.
     */
    peaks(from: number, to: number, columns: number, channel: number): ArrayLike<number>;
    /** How many channels it shows, the first one on top: 1. */
    channels?: number;
    /** The sample value at the upper edge: 1. A quiet recording fills the height with its own loudest sample here. */
    top?: number;
}
/** What is drawn of a wave, and how: a canvas of `width` and `height` dots, `dense` of them to a pixel. */
export interface WaveLook {
    view: readonly [from: number, to: number];
    colour: string;
    width: number;
    height: number;
    dense: number;
    /** Bars that are so many pixels wide, or 0. */
    bar: number;
}
/** Draws the frames in view. It clears nothing. */
export declare function drawWave(of: Wave, pen: CanvasRenderingContext2D, { view, colour, width, height, dense, bar }: WaveLook): void;
