import test from "node:test";
import assert from "node:assert/strict";
import { bindFader, bindKnob, bindSlider, FADER_CAP, levelScale } from "../build/index.js";

// What a fader uses of a page, and no more. It is 128 pixels high, so that the cap has 100 to go.
class Input extends EventTarget {
  min = "-100"; max = "6"; step = "0.1"; #value = 0;
  dataset = {}; attributes = {}; properties = {}; clientHeight = 100 + FADER_CAP;
  style = { setProperty: (name, value) => { this.properties[name] = value; } };
  ownerDocument = { createElement: () => ({ dataset: {}, textContent: "" }), querySelector: () => null, head: { append() {} } };
  get value() { return String(this.#value); }
  set value(text) {
    const near = Math.round((Number(text) - Number(this.min)) / Number(this.step)) * Number(this.step) + Number(this.min);
    this.#value = Math.min(Number(this.max), Math.max(Number(this.min), Number(near.toPrecision(12))));
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() {}
  setPointerCapture() {}
}
function fader(bind = bindFader, options = {}) {
  const [input, heard, texts] = [new Input(), [], []];
  const output = { replaceChildren: (...parts) => { texts.push(parts.map((part) => part.textContent ?? part).join("")); } };
  const made = bind(input, output, { unit: "", onInput: (value) => heard.push(value), ...options });
  const hand = (type, clientY) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries({ pointerId: 1, clientX: 5, clientY, button: 0, shiftKey: false, timeStamp: 0 })) Object.defineProperty(event, name, { value });
    input.dispatchEvent(event);
  };
  return { input, heard, texts, made, hand };
}

test("the cap stays under the hand: as far as it is pulled, so far it goes", () => {
  const scale = levelScale(-100, 6);
  const { input, hand } = fader(bindFader, { scale });
  const from = Number(input.properties["--at"]);
  hand("pointerdown", 500); hand("pointermove", 540);
  assert.ok(Math.abs(from - Number(input.properties["--at"]) - 0.4) < 0.002);
  assert.equal(input.attributes["aria-orientation"], "vertical");
});

test("levels are fine near the top and coarse below, and the lower end is off", () => {
  const { place, value } = levelScale(-100, 6);
  assert.deepEqual([6, 0, -20, -40, -100, -200].map((level) => Math.round(100 * place(level))), [100, 79, 37, 17, 0, 0]);
  assert.deepEqual([value(1), value(0), value(0.001)], [6, -100, -100]);
  assert.ok(Math.abs(value(place(-12.3)) + 12.3) < 1e-9);
});

test("without a unit the text is what the format says, with no space after it", () => {
  const { input, texts, made } = fader(bindFader, { format: (level) => (level <= -100 ? "off" : `${level} dB`) });
  made.show(-100);
  assert.deepEqual([texts, input.attributes["aria-valuetext"]], [["0 dB", "off"], "off"]);
});

for (const [name, bind] of Object.entries({ bindSlider, bindKnob, bindFader })) {
  test(`${name}: what is removed hears nothing, has its own range and value again, and can be bound once more`, () => {
    const { input, heard, made, hand } = fader(bind, { home: 0, scale: levelScale(-100, 6) });
    made.show(-12.5);
    made.remove();
    assert.deepEqual([input.min, input.max, input.step, input.value], ["-100", "6", "0.1", "-12.5"]);
    assert.deepEqual([input.dataset, Object.keys(input.attributes)], [{}, ["aria-valuetext"]]);
    for (const at of [500, 500]) { hand("pointerdown", at); hand("pointermove", 460); hand("pointermove", at); hand("pointerup", at); }
    for (const type of ["input", "change"]) input.dispatchEvent(new Event(type));
    const key = new Event("keydown", { cancelable: true });
    Object.defineProperty(key, "key", { value: "ArrowUp" });
    input.dispatchEvent(key);
    assert.deepEqual([heard, input.value, key.defaultPrevented], [[], "-12.5", false]);
    const again = [];
    bind(input, { replaceChildren() {} }, { unit: "", onInput: (value) => again.push(value) });
    input.value = "-3";
    input.dispatchEvent(new Event("input"));
    assert.deepEqual(again, [-3]);
  });
}
