/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/**
 * A knob: the same range input as the slider's, drawn round and turned by dragging up and down.
 * Keys, the double press, the text beside it and what a screen reader says are the slider's.
 */
import { bareRange, oneStyle, pullAlong } from "./pull.js";
import { bindSlider } from "./slider.js";
/** So many pixels of dragging are the whole way from one end to the other; ten times as many with Shift. */
const WAY = 200;
const KNOB = 'input[data-glyphwork="knob"][data-glyphwork]';
const STYLE = `${bareRange(KNOB)}
${KNOB} {
  border-radius: 50%; width: var(--knob-size, 56px); height: var(--knob-size, 56px);
  background:
    conic-gradient(from 221.4deg, transparent calc(var(--fill) * 0.75), var(--knob-mark, #f4f6f8) 0 calc(var(--fill) * 0.75 + 2%), transparent 0),
    radial-gradient(closest-side, var(--knob-body, #333a43) 76%, transparent 78%),
    conic-gradient(from 225deg, var(--knob-fill, #78b9c4) calc(var(--fill) * 0.75), var(--knob-track, #55606c) 0 75%, transparent 0);
}
`;
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a knob. The call is the slider's, so that one can take
 * the other's place. Its look is in the style properties `--knob-size` (56px), `--knob-fill`, `--knob-track`, `--knob-body` and `--knob-mark`.
 */
export function bindKnob(input, output, options) {
    oneStyle(input.ownerDocument, "knob", STYLE);
    input.dataset.glyphwork = "knob";
    const slider = bindSlider(input, output, options);
    const stop = new AbortController();
    pullAlong(input, () => WAY, stop.signal);
    return {
        show: slider.show,
        remove() {
            stop.abort();
            delete input.dataset.glyphwork;
            slider.remove();
        },
    };
}
