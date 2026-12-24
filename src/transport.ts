/** Where the music is: bar and beat, and the time, in digits that stand still while they count. */
import { oneStyle } from "./pull.js";

export interface Place {
  /** Both count from 1. A count-in may have bar 0 or less. */
  bar: number;
  beat: number;
  /** Seconds from the beginning. Without it no time is shown. */
  seconds?: number;
}

export interface TransportOptions {
  /** What a screen reader calls it: "Position" if nothing is given. */
  label?: string;
  /** What a screen reader reads, for other words than "bar 9, beat 1, 0:16". */
  format?: (place: Place, time: string) => string;
}

export interface Transport {
  /** Call it as often as you like, for example for each picture of the screen: the page is touched only when a digit changes. */
  show(place: Place): void;
  /** Empties the element. It can be bound again. */
  remove(): void;
}

const STYLE = `
[data-glyphwork="transport"] { display: inline-flex; gap: 1em; contain: layout; font-variant-numeric: tabular-nums; white-space: nowrap; }
[data-glyphwork="transport"] [data-part="place"] { min-width: 6ch; }
[data-glyphwork="transport"] [data-part="time"] { min-width: 5ch; }
[data-glyphwork="transport"] [data-part="time"]:empty { display: none; }
[data-glyphwork="transport"] [data-part="words"] { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`;

/** Seconds as a clock shows them: "0:07", "12:30", "1:02:03". What has begun but is not over does not count. */
export function clockText(seconds: number): string {
  const whole = Math.floor(Math.abs(seconds));
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  const two = (value: number): string => String(value).padStart(2, "0");
  return `${seconds <= -1 ? "-" : ""}${hours ? `${hours}:${two(minutes)}` : minutes}:${two(rest)}`;
}

/**
 * Makes `host`, an empty element, a display of the place in the music. Font, size and colour are the page's; its parts are
 * `[data-part="place"]` and `[data-part="time"]`. A screen reader reads it when asked, and does not count along.
 */
export function bindTransport(host: HTMLElement, options: TransportOptions = {}): Transport {
  const { label = "Position", format = ({ bar, beat }, time) => `bar ${bar}, beat ${beat}${time && `, ${time}`}` } = options;
  const page = host.ownerDocument;
  oneStyle(page, "transport", STYLE);
  host.dataset.glyphwork = "transport";
  const attributes = { role: "timer", "aria-live": "off", "aria-label": label };
  for (const [name, value] of Object.entries(attributes)) host.setAttribute(name, value);
  const parts = ["place", "time", "words"].map((name) => {
    const part = page.createElement("span");
    part.dataset.part = name;
    if (name !== "words") part.setAttribute("aria-hidden", "true");
    return part;
  });
  host.replaceChildren(...parts);
  const shown = ["", "", ""];
  return {
    show(place) {
      const time = place.seconds === undefined ? "" : clockText(place.seconds);
      const digits = `${place.bar}.${place.beat}`;
      if (digits === shown[0] && time === shown[1]) return;
      [digits, time, format(place, time)].forEach((text, i) => {
        if (text !== shown[i]) parts[i].textContent = shown[i] = text;
      });
    },
    remove() {
      host.replaceChildren();
      delete host.dataset.glyphwork;
      for (const name of Object.keys(attributes)) host.removeAttribute(name);
    },
  };
}
