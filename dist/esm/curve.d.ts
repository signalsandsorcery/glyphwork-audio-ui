/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
import type { Scale } from "./scale.js";
export interface CurvePoint {
    id: number;
    /** Where it is, in ticks. No two points of a curve are at the same place. */
    at: number;
    value: number;
}
export interface Curve {
    /** From left to right. */
    points: readonly CurvePoint[];
    /** The curve's values at even places from the beginning to the end: what is drawn. The lane has no idea how a point leads to the next. */
    trace: ArrayLike<number>;
    /** In ticks. */
    length: number;
    beat: number;
    /** In a bar. */
    beats: number;
}
/** What a hand asks for. The lane changes nothing itself: your application does, and calls `show`. */
export interface CurveHandlers {
    /** A new point, and the hand holds it: `move` may follow, and `drop` will. The answer is its id, or null if there is no room for it. */
    add(at: number, value: number): number | null;
    /** The hand takes a point. False: it cannot be changed. */
    grab(id: number): boolean;
    /** Where the point is now, always between its neighbours. */
    move(id: number, at: number, value: number): void;
    /** The hand lets go: all since `grab` or `add` is one change. */
    drop(): void;
    /** All since `grab` or `add` is to be taken back. */
    cancel(): void;
    remove(id: number): void;
    select(id: number | null): void;
}
export interface CurveOptions {
    label: string;
    /** Where a value is, from 0 at the lower edge to 1 at the upper one. */
    scale: Scale;
    format?: (value: number) => string;
    /** The value that the filled part begins at, with a thin line, such as the middle of a pan. Without it, the lower edge. */
    zero?: number;
}
export interface CurveLane {
    show(curve: Curve): void;
    choose(id: number | null): void;
    /** Points are put on multiples of so many ticks; 0 is everywhere. */
    setGrid(ticks: number): void;
    /** Where it plays and the value that is heard there, or null. */
    playhead(at: number | null, value?: number): void;
    remove(): void;
}
/** The point that is nearest to a place in pixels, not further than `reach`. */
export declare function pointAt(places: readonly {
    id: number;
    x: number;
    y: number;
}[], x: number, y: number, reach: number): number | null;
/**
 * The place for a point that a hand wants at `at`: on the grid if it can be, between its neighbours, and at least a tick from each. Null
 * if there is no room.
 */
export declare function roomFor(points: readonly CurvePoint[], at: number, grid: number, length: number, own?: number): number | null;
/** Makes `host` a lane. Its colours are style properties of the host: --curve-line, --curve-chosen and so on. */
export declare function bindCurve(host: HTMLElement, on: CurveHandlers, options: CurveOptions): CurveLane;
