/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** A picture of a recording: its wave and nothing else, for a list, a card or a track. A hand cannot do anything with it. */
import { drawWave } from "./wave-picture.js";
/** Makes `canvas` a picture of a wave. Its size comes from the page's style, its colour is the style property `--wave-line`. It takes no focus and no key. */
export function bindWaveformDisplay(canvas, options = {}) {
    const { label, bar = 0 } = options;
    const window = canvas.ownerDocument.defaultView;
    const given = [];
    const say = (name, value) => { canvas.setAttribute(name, value); given.push(name); };
    if (label) {
        say("role", "img");
        say("aria-label", label);
    }
    else if (!canvas.getAttribute("aria-label") && !canvas.getAttribute("aria-labelledby"))
        say("aria-hidden", "true");
    let wave = null;
    let view = [0, 1];
    let due = 0;
    const draw = () => {
        due = 0;
        const dense = window.devicePixelRatio || 1;
        const [width, height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
        if (!width || !height)
            return;
        if (canvas.width !== width)
            canvas.width = width;
        if (canvas.height !== height)
            canvas.height = height;
        const pen = canvas.getContext("2d");
        pen.clearRect(0, 0, width, height);
        if (!wave?.frames)
            return;
        const colour = window.getComputedStyle(canvas).getPropertyValue("--wave-line").trim() || "#aab7c6";
        drawWave(wave, pen, { view, colour, width, height, dense, bar });
    };
    const paint = () => { due || (due = window.requestAnimationFrame(draw)); };
    const watch = new window.ResizeObserver(paint);
    watch.observe(canvas);
    return {
        show(next) {
            if (next !== wave)
                view = [0, next?.frames || 1];
            wave = next;
            paint();
        },
        look(from, to) { if (to > from)
            view = [from, to]; paint(); },
        refresh: paint,
        remove() {
            watch.disconnect();
            window.cancelAnimationFrame(due);
            for (const name of given)
                canvas.removeAttribute(name);
        },
    };
}
