/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** Times are in ticks, whole numbers, from the start of the clip. Keys are MIDI's: 60 is middle C. */
export interface RollNote {
    id: number;
    start: number;
    length: number;
    key: number;
    velocity: number;
}
export interface RollClip {
    notes: readonly RollNote[];
    length: number;
    /** Ticks in a beat, and beats in a bar. */
    beat: number;
    beats: number;
}
export interface RollHandlers {
    /** These notes are chosen from now on. What follows is meant for them. Answer with `choose`. */
    select(ids: number[]): void;
    add(note: {
        start: number;
        length: number;
        key: number;
    }): void;
    remove(): void;
    /** A change under the hand begins; false if it cannot. The numbers that follow count from here, not from the last call. */
    grab(): boolean;
    drag(byTicks: number, byKeys: number): void;
    stretch(byTicks: number): void;
    bend(byVelocity: number): void;
    drop(): void;
    /** The change under the hand is taken back. */
    cancel(): void;
    /** Let this key be heard, until the next call. `null`: silence. */
    tap(key: number | null): void;
    /** Go to this place. */
    seek(tick: number): void;
}
export interface PianoRoll {
    show(clip: RollClip): void;
    choose(ids: Iterable<number>): void;
    /** The grid in ticks that notes keep to. 0: none. */
    setGrid(ticks: number): void;
    /** What a press on an empty place does: draw a note, or begin to choose notes. */
    setTool(tool: "draw" | "select"): void;
    /** Where it plays. `null`: it stands. */
    playhead(tick: number | null): void;
    /** Where Play will begin: a mark in the ruler. */
    mark(tick: number): void;
    /** Closer by `factor`, or wider if it is below 1. */
    zoom(factor: number): void;
    /** All of the clip, and the keys that are used. */
    fit(): void;
    /** Takes it off the page. */
    remove(): void;
}
/** The name of a MIDI key, with its octave: 60 is C4. */
export declare function keyName(key: number): string;
/** How far something at `at` has to move so that, `by` further, it is on the grid. Without a grid just `by`. */
export declare function snapMove(at: number, by: number, grid: number): number;
/** What of the clip is seen: the tick at the left and ticks for a pixel, the key at the top, with its part, and a key's height. */
export interface RollView {
    left: number;
    ticks: number;
    top: number;
    row: number;
}
/** The view kept inside the clip and the 128 keys, in a grid of this many pixels. */
export declare function keepView(view: RollView, length: number, width: number, height: number): RollView;
/** Which note is at this place, and whether it is held by its right end. The one drawn last wins, and `ends` pixels are an end. */
export declare function noteAt(notes: readonly RollNote[], view: RollView, x: number, y: number, ends: number): {
    note: RollNote;
    end: boolean;
} | null;
/** Makes `host` a piano roll. Its colours are style properties of the host: --roll-note, --roll-chosen and so on. */
export declare function bindPianoRoll(host: HTMLElement, on: RollHandlers, label?: string): PianoRoll;
