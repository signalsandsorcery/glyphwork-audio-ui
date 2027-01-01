/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** A view of a recording: its wave, a stretch that a hand marks, a play head, and parts with colours and cuts between them. */
import type { Wave } from "./wave-picture.js";
export type { Wave } from "./wave-picture.js";
/** Two frames, the smaller one first. */
export type Stretch = readonly [from: number, to: number];
/** A part of the view, from `from` to where the next one begins. */
export interface Part {
    from: number;
    /** The colour of its wave and, paler, of its ground. Without one it looks as if it were no part. */
    colour?: string;
    /** What is seen here instead of the wave of `show`: another take, for example, as long as that one. Give the same object again, and it is not read again. */
    wave?: Wave;
    /** A letter or a word in its corner, if there is room. A screen reader hears it with the place. */
    name?: string;
}
/** What a hand asks for. The view changes nothing itself: your application does, and calls `playhead` or `mark`. */
export interface WaveformHandlers {
    /** A press on a place, or an arrow key. */
    seek(frame: number): void;
    /** The stretch that is marked now, while the hand still moves, or null for none, and the end of it that stays. Without this handler nothing can be marked. */
    stretch?(marked: Stretch | null, stays?: number): void;
    /** The cut before part `n` is to be at `frame`, while the hand still moves. `n` is the number from when the hand came, also if your application has fewer parts by now. Without this handler no cut can be moved. */
    cut?(n: number, frame: number): void;
    /** The hand lets go: the stretch, or the cut, is what it is now. */
    drop?(): void;
    /** The stretch, or the cut, from before the hand came is to be put back. */
    cancel?(): void;
}
export interface WaveformOptions {
    label: string;
    /** A place in words, such as "0:12". A screen reader hears it, so it should not change with every frame. */
    format: (frame: number) => string;
    /** The place of a cut that was moved with the keys, in words: `format`, if you do not say. A tenth of an arrow key's step should show. */
    formatCut?: (frame: number) => string;
    /** Draws bars that are so many pixels wide, with half of it between them. Without it there is one for each dot of the screen. */
    bar?: number;
}
export interface Waveform {
    /** Shows this wave, whole, and a hand that marks lets go. Null: an empty view. With the same object again its samples are read anew, and what is in view stays. */
    show(wave: Wave | null): void;
    /** Shows the frames between these two, as large as the view. Your application holds the zoom. */
    look(from: number, to: number): void;
    /** Shows this stretch. With Shift a press moves one end of it, and the hand goes on from there. `stays` is the end, or without a stretch the place, that stays then. If you do not say, it is the end farther from the hand, or the play head. */
    mark(stretch: Stretch | null, stays?: number): void;
    /** Shows these parts, the first one first. What lies before them is the wave as it is. */
    divide(parts: readonly Part[]): void;
    playhead(frame: number | null): void;
    remove(): void;
}
/**
 * Makes `host` a view of a wave. Its colours are style properties of the host: `--wave-line`, `--wave-stretch`, `--wave-head`,
 * `--wave-cut`, `--wave-pointer`, and `--wave-played` if what lies before the head has one of its own. The ground is the host's own background.
 */
export declare function bindWaveform(host: HTMLElement, on: WaveformHandlers, options: WaveformOptions): Waveform;
