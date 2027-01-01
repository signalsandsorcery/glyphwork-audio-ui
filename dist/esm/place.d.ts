/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/** The place as bar, beat and, when it is not on a beat, how much of one. All count from 1. */
export declare function placeName(tick: number, { beat, beats }: {
    beat: number;
    beats: number;
}): string;
