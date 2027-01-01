/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** What a knob, a fader and a pan control share: a range input that is drawn by its own background and pulled. Not for applications. */
/** Puts a widget's own style into the page, once. */
export declare function oneStyle(page: Document, name: string, text: string): void;
/** Rules that hide what the browser draws of a range input. */
export declare const bareRange: (one: string) => string;
/**
 * Up is more, or `sideways` right is, and `way()` pixels are the whole way from one end to the other. Nothing jumps to where it is
 * pressed. `settle` may hold a value at a place that is easy to hit; with Shift it is not asked. The input says "input" and "change" as
 * if the browser had moved it.
 */
export declare function pullAlong(input: HTMLInputElement, way: () => number, signal: AbortSignal, { sideways, settle }?: {
    sideways?: boolean;
    settle?: (at: number) => number;
}): void;
