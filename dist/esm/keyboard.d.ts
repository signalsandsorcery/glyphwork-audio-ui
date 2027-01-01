/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** Piano keys for a mouse, several fingers and the computer's keyboard. They say which key goes down and up, and light up from outside. */
export interface KeyboardOptions {
    /** The first and the last key, as MIDI numbers: 60 is middle C. A black one at an end takes the white one beside it along. */
    low: number;
    high: number;
    /**
     * `velocity` is 1 to 127: louder nearer to the front edge of the key. `event` is the press that did it: its `timeStamp` says when the
     * finger came down, which is earlier than now if the page was busy.
     */
    onDown: (key: number, velocity: number, event: Event) => void;
    /** Without `event` nobody let go: the page was left, or the keyboard was taken away. */
    onUp: (key: number, event?: Event) => void;
    /** Whether the computer's keys play. The letters A to K are the white keys from a C on, W to U the black ones, Z and X change the octave. */
    letters?: boolean;
    /** How wide a black key is, as a part of a white one: 0.6 by itself. Wider ones are easier to hit with a finger. */
    blackWidth?: number;
    /** What a screen reader says after the name of a key that is marked, such as "in the scale". */
    markedAs?: string;
}
export interface Keyboard {
    /** Lights a key that something else plays, or puts its light out. */
    show(key: number, on: boolean): void;
    /** Writes a name on a key in place of its own: D♭ or C♯, as the scale has it. Who chooses keys with the arrows hears it with its octave. */
    label(key: number, text: string): void;
    /** Gives a key the class `marked`, or takes it away: for the keys of a scale. */
    mark(key: number, on: boolean): void;
    /** Moves a keyboard that is wider than its place until this key is in view, or all from this one to `last`. If it is already, nothing moves. */
    reveal(key: number, last?: number): void;
    /** Lets go of every key and takes the keyboard off its element. */
    remove(): void;
}
/** Where each key lies: `left` and `width` in white keys from the left. Black keys are drawn over the white ones. */
export declare function keyLayout(low: number, high: number, blackWidth?: number): {
    key: number;
    black: boolean;
    left: number;
    width: number;
}[];
/**
 * Fills `element` with the keys from `low` to `high`. They are as wide as it, but no white key is narrower than `--key-min`, 40px;
 * if they do not all fit then, a strip above them moves along. The keys are `b` elements with the classes `black`, `down`, `lit` and
 * `marked`; any rule of the page's own style comes before the ones here.
 */
export declare function bindKeyboard(element: HTMLElement, options: KeyboardOptions): Keyboard;
