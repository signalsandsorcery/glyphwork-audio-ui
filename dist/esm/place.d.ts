/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
/** The place as bar, beat and, when it is not on a beat, how much of one. All count from 1. */
export declare function placeName(tick: number, { beat, beats }: {
    beat: number;
    beats: number;
}): string;
