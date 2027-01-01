/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
/** Where the music is: bar and beat, and the time, in digits that stand still while they count. */
import { oneStyle } from "./pull.js";
const STYLE = `
[data-glyphwork="transport"] { display: inline-flex; gap: 1em; contain: layout; font-variant-numeric: tabular-nums; white-space: nowrap; }
[data-glyphwork="transport"] [data-part="place"] { min-width: 6ch; }
[data-glyphwork="transport"] [data-part="time"] { min-width: 5ch; }
[data-glyphwork="transport"] [data-part="time"]:empty { display: none; }
[data-glyphwork="transport"] [data-part="words"] { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`;
/** Seconds as a clock shows them: "0:07", "12:30", "1:02:03". What has begun but is not over does not count. */
export function clockText(seconds) {
    const whole = Math.floor(Math.abs(seconds));
    const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
    const two = (value) => String(value).padStart(2, "0");
    return `${seconds <= -1 ? "-" : ""}${hours ? `${hours}:${two(minutes)}` : minutes}:${two(rest)}`;
}
/**
 * Makes `host`, an empty element, a display of the place in the music. Font, size and colour are the page's; its parts are
 * `[data-part="place"]` and `[data-part="time"]`. A screen reader reads it when asked, and does not count along.
 */
export function bindTransport(host, options = {}) {
    const { label = "Position", format = ({ bar, beat }, time) => `bar ${bar}, beat ${beat}${time && `, ${time}`}` } = options;
    const page = host.ownerDocument;
    oneStyle(page, "transport", STYLE);
    host.dataset.glyphwork = "transport";
    const attributes = { role: "timer", "aria-live": "off", "aria-label": label };
    for (const [name, value] of Object.entries(attributes))
        host.setAttribute(name, value);
    const parts = ["place", "time", "words"].map((name) => {
        const part = page.createElement("span");
        part.dataset.part = name;
        if (name !== "words")
            part.setAttribute("aria-hidden", "true");
        return part;
    });
    host.replaceChildren(...parts);
    const shown = ["", "", ""];
    return {
        show(place) {
            const time = place.seconds === undefined ? "" : clockText(place.seconds);
            const digits = `${place.bar}.${place.beat}`;
            if (digits === shown[0] && time === shown[1])
                return;
            [digits, time, format(place, time)].forEach((text, i) => {
                if (text !== shown[i])
                    parts[i].textContent = shown[i] = text;
            });
        },
        remove() {
            host.replaceChildren();
            delete host.dataset.glyphwork;
            for (const name of Object.keys(attributes))
                host.removeAttribute(name);
        },
    };
}
