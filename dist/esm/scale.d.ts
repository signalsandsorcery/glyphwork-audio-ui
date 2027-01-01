/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** Where a value lies between the two ends of a control. Without one, equal ways are equal differences. */
export interface Scale {
    /** From 0, the low end, to 1. */
    place(value: number): number;
    /** The value at a place: the other way round. */
    value(place: number): number;
}
/** Equal ways are equal ratios, as the ear hears frequency: from 20 to 20000 the middle is 632. Both ends are above 0. */
export declare function ratioScale(low: number, high: number): Scale;
