/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** Handles over a wave, each with a name: where a sample starts and ends, where its loop begins. They lie over any picture of it. */
export interface WaveformHandle {
    /** Yours. It is what the handlers get, and it stays the same while the handle moves. */
    id: string;
    /** What a screen reader calls it: "Loop start". */
    name: string;
    /** The frame where its line is. */
    at: number;
    /** Of its line and grip. Without one: the style property `--wave-handle`. */
    colour?: string;
    /** Where its grip is: "top" if you do not say. Put pairs that come close to each other at different ends. */
    grip?: "top" | "bottom";
    /** The side of the line on which the grip lies: "after" if you do not say. An end is best held "before". */
    side?: "before" | "after";
}
/** What a hand asks for. The handles move only when your application calls `show`, so what one may do, and which others it pushes, is yours to say. */
export interface WaveformHandleHandlers {
    /** The handle is to be at `frame`, while the hand still moves. */
    move(id: string, frame: number): void;
    /** Once before the first `move`: keep what there is now, for `cancel` and for Undo. */
    grab?(id: string): void;
    /** The hand lets go: everything is what it is now. A key is a grab, a move and a drop. */
    drop?(id: string): void;
    /** What there was at `grab` is to be put back. */
    cancel?(id: string): void;
    /** The keyboard has come to a handle that is not in view, or moved it out. Show those frames, if you like. */
    reveal?(id: string, frame: number): void;
}
export interface WaveformHandlesOptions {
    /** A place in words, such as "0:12.500". A screen reader hears it with the name. */
    format: (frame: number) => string;
    /** How many frames an arrow key moves. With Shift it is a tenth, with Page Up and Page Down ten times as many. */
    step: number;
}
export interface WaveformHandles {
    /** Shows these handles over a recording of so many frames. The Tab key goes through them in this order. */
    show(handles: readonly WaveformHandle[], frames: number): void;
    /** The frames in view: the same as of the wave below. Until you say, it is all of them. */
    look(from: number, to: number): void;
    remove(): void;
}
/**
 * Lays handles over `host`, which has the wave in it. Put the wave in an element of its own there: a screen reader does not look for
 * controls inside of a picture or a slider. Each grip is a slider with its name. What is between them takes no press, so the wave still does.
 */
export declare function bindWaveformHandles(host: HTMLElement, on: WaveformHandleHandlers, options: WaveformHandlesOptions): WaveformHandles;
