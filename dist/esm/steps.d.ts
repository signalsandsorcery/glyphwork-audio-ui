/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
/** Rows of steps for a pattern: tapped, or drawn over with one stroke. */
export interface StepRow {
    name: string;
    /** Buttons of your own that stand between the name and the steps. The arrows lead to them from the first step; what they do is yours. */
    head?: HTMLElement[];
}
export interface StepsOptions {
    /** A name for each row: "Kick". One name makes one row. */
    rows: (string | StepRow)[];
    /** How many steps a row has. */
    steps: number;
    /** The steps on which a beat begins, counted from 0: they get the class `beat`, and a row that is too long breaks before one. */
    beats?: number[];
    /** What a step can be, from off to loudest, in the words a screen reader says. Two make a plain row of on and off. */
    levels?: string[];
    /** Whether Space takes the next level and a digit sets one: they do by themselves. `false` leaves these keys to your page. */
    spaceAndDigits?: boolean;
    /** A hand gave a step this level. In a stroke it comes once for each step that changes. */
    onChange: (row: number, step: number, level: number, event: Event) => void;
    /** Before the first change of a tap, a stroke or a key, and after the last: what lies between is one Undo. */
    onStroke?: (phase: "start" | "end") => void;
}
export interface Steps {
    /** Gives a step a level from your application: `onChange` does not hear of it. */
    set(row: number, step: number, level: number): void;
    /** Lights the step that plays in every row; `null` puts the light out. A screen reader hears nothing of it. */
    light(step: number | null): void;
    /** Another number of steps, or other beats. Steps that are taken away keep their levels until they come back. */
    shape(shape: {
        steps?: number;
        beats?: number[];
    }): void;
    /** Moves the keyboard to a step. */
    focus(row: number, step: number): void;
    /** Takes the steps off their element. */
    remove(): void;
}
/**
 * Fills `element` with a row of steps for each name. No step is narrower than `--steps-min`, 24px: if they do not fit, each row breaks
 * into lines of one length that begin on a beat. The steps are `b` elements with the classes `beat` and `lit` and their level in `data-level`; any
 * rule of the page's own style comes before the ones here.
 */
export declare function bindSteps(element: HTMLElement, options: StepsOptions): Steps;
