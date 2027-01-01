/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** Where a value lies between the two ends of a control. Without one, equal ways are equal differences. */
export interface Scale {
    /** From 0, the low end, to 1. */
    place(value: number): number;
    /** The value at a place: the other way round. */
    value(place: number): number;
}
/** Equal ways are equal ratios, as the ear hears frequency: from 20 to 20000 the middle is 632. Both ends are above 0. */
export declare function ratioScale(low: number, high: number): Scale;
