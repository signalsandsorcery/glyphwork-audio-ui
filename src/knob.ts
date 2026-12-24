/**
 * A knob: the same range input as the slider's, drawn round and turned by dragging up and down.
 * Keys, the double press, the text beside it and what a screen reader says are the slider's.
 */
import { bindSlider } from "./slider.js";
import type { Slider, SliderOptions } from "./slider.js";

/** So many pixels of dragging are the whole way from one end to the other; ten times as many with Shift. */
const WAY = 200;
const FINE = 0.1;

const KNOB = 'input[data-glyphwork="knob"][data-glyphwork]';
const STYLE = `
${KNOB} {
  appearance: none; -webkit-appearance: none; box-sizing: border-box; margin: 0; padding: 0; border: 0; border-radius: 50%;
  width: var(--knob-size, 56px); height: var(--knob-size, 56px); touch-action: none; cursor: ns-resize;
  background:
    conic-gradient(from 221.4deg, transparent calc(var(--fill) * 0.75), var(--knob-mark, #f4f6f8) 0 calc(var(--fill) * 0.75 + 2%), transparent 0),
    radial-gradient(closest-side, var(--knob-body, #333a43) 76%, transparent 78%),
    conic-gradient(from 225deg, var(--knob-fill, #78b9c4) calc(var(--fill) * 0.75), var(--knob-track, #55606c) 0 75%, transparent 0);
}
${KNOB}::-webkit-slider-runnable-track { appearance: none; -webkit-appearance: none; background: none; border: 0; }
${KNOB}::-webkit-slider-thumb { appearance: none; -webkit-appearance: none; width: 0; height: 0; opacity: 0; }
${KNOB}::-moz-range-track, ${KNOB}::-moz-range-progress { background: none; border: 0; }
${KNOB}::-moz-range-thumb { width: 0; height: 0; opacity: 0; }
`;

/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a knob. The call is the slider's, so that one can take
 * the other's place. Its look is in the style properties `--knob-size` (56px), `--knob-fill`, `--knob-track`, `--knob-body` and `--knob-mark`.
 */
export function bindKnob(input: HTMLInputElement, output: HTMLElement, options: SliderOptions): Slider {
  const page = input.ownerDocument;
  if (!page.querySelector("style[data-glyphwork=knob]")) {
    const style = page.createElement("style");
    style.dataset.glyphwork = "knob";
    style.textContent = STYLE;
    page.head.append(style);
  }
  input.dataset.glyphwork = "knob";
  const slider = bindSlider(input, output, options);

  /** The finger that turns, where it was last, and where it has turned the knob to, between the steps too. */
  let hand: { id: number; y: number; at: number; turned: boolean } | null = null;
  const say = (what: string): void => { input.dispatchEvent(new Event(what, { bubbles: true })); };
  input.addEventListener("pointerdown", (event) => {
    if (event.button || hand) return;
    input.focus({ preventScroll: true });
    input.setPointerCapture(event.pointerId);
    hand = { id: event.pointerId, y: event.clientY, at: Number(input.value), turned: false };
  });
  input.addEventListener("pointermove", (event) => {
    if (hand?.id !== event.pointerId) return;
    const [min, max, was] = [Number(input.min || 0), Number(input.max || 100), input.value];
    const way = ((hand.y - event.clientY) / WAY) * (event.shiftKey ? FINE : 1);
    hand.y = event.clientY;
    hand.at = Math.min(max, Math.max(min, hand.at + way * (max - min)));
    input.value = String(hand.at);
    if (input.value === was) return;
    hand.turned = true;
    say("input");
  });
  const release = (event: PointerEvent): void => {
    if (hand?.id !== event.pointerId) return;
    const { turned } = hand;
    hand = null;
    if (turned) say("change");
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) input.addEventListener(type, release);
  // Otherwise the browser moves the input itself, to where it was pressed.
  for (const type of ["mousedown", "touchstart"]) input.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  return slider;
}
