/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** The place as bar, beat and, when it is not on a beat, how much of one. All count from 1. */
export function placeName(tick, { beat, beats }) {
    const whole = Math.floor(tick / beat);
    const rest = (tick - whole * beat) / beat;
    return `bar ${Math.floor(whole / beats) + 1}, beat ${(whole % beats) + 1}${rest ? ` and ${Number(rest.toFixed(2))}` : ""}`;
}
