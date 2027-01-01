/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** A fader: the slider's range input standing upright, as on a mixing desk. All but its look and its drag is the slider's. */
import { bareRange, oneStyle, pullAlong } from "./pull.js";
import { bindSlider } from "./slider.js";
/** The cap's height in pixels. Its middle goes from half of that above the lower edge to half of that below the upper one. */
export const FADER_CAP = 28;
const FADER = 'input[data-glyphwork="fader"][data-glyphwork]';
const STYLE = `${bareRange(FADER)}
${FADER} {
  width: var(--fader-width, 44px); height: var(--fader-height, 180px); border-radius: 6px;
  background:
    linear-gradient(var(--fader-mark, #22272e), var(--fader-mark, #22272e)) center calc((100% - ${FADER_CAP - 2}px) * (1 - var(--at)) + ${FADER_CAP / 2 - 1}px) / 70% 2px no-repeat,
    linear-gradient(var(--fader-cap, #cfd6dd), var(--fader-cap, #cfd6dd)) center calc(100% * (1 - var(--at))) / 70% ${FADER_CAP}px no-repeat,
    linear-gradient(var(--fader-track, #0c0e11), var(--fader-track, #0c0e11)) center / 4px calc(100% - ${FADER_CAP}px) no-repeat;
}
`;
/**
 * A level in decibels on a fader: fine near the top and coarse below. With `high` at 6, 0 dB is at 79 % of the way, -20 at 37 % and
 * -40 at 17 %. The lower end is `low`, for example -100 for "off".
 */
export function levelScale(low, high) {
    return {
        place: (value) => (value <= low ? 0 : 10 ** ((value - high) / 60)),
        value: (place) => (place > 0 ? Math.max(low, high + 60 * Math.log10(place)) : low),
    };
}
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a fader. The call is the slider's. Its look is in the
 * style properties `--fader-width` (44px), `--fader-height` (180px), `--fader-cap`, `--fader-mark` and `--fader-track`.
 */
export function bindFader(input, output, options) {
    oneStyle(input.ownerDocument, "fader", STYLE);
    input.dataset.glyphwork = "fader";
    input.setAttribute("aria-orientation", "vertical");
    const slider = bindSlider(input, output, options);
    const stop = new AbortController();
    // The cap stays under the hand.
    pullAlong(input, () => input.clientHeight - FADER_CAP, stop.signal);
    return {
        show: slider.show,
        remove() {
            stop.abort();
            delete input.dataset.glyphwork;
            input.removeAttribute("aria-orientation");
            slider.remove();
        },
    };
}
