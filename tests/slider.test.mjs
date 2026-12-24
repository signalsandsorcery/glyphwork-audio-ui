import test from "node:test";
import assert from "node:assert/strict";
import { bindSlider } from "../build/index.js";

// What the slider uses of a page, and no more.
class Input extends EventTarget {
  min = "30"; max = "300"; #value = 112;
  attributes = {}; properties = {};
  style = { setProperty: (name, value) => { this.properties[name] = value; } };
  ownerDocument = { createElement: () => ({ textContent: "" }) };
  get value() { return String(this.#value); }
  set value(text) { this.#value = Math.min(+this.max, Math.max(+this.min, +text)); }
  setAttribute(name, value) { this.attributes[name] = value; }
}
class Output {
  text = "";
  replaceChildren(...parts) { this.text = parts.map((part) => part.textContent ?? part).join(""); }
}
function slider(options = {}) {
  const [input, output, heard, ended] = [new Input(), new Output(), [], []];
  const made = bindSlider(input, output, { unit: "bpm", onInput: (value) => heard.push(value), onEnd: (value) => ended.push(value), ...options });
  const event = (type, at, x = 50) => {
    const sent = new Event(type);
    Object.defineProperties(sent, { timeStamp: { value: at }, clientX: { value: x } });
    input.dispatchEvent(sent);
  };
  const press = (at, x, to = x) => { event("pointerdown", at, x); event("pointerup", at + 20, to); };
  return { input, output, heard, ended, made, event, press };
}

test("a slider writes its value beside it, for the eye and for a screen reader", () => {
  const { input, output, heard, made } = slider();
  assert.equal(output.text, "112 bpm");
  assert.equal(input.attributes["aria-valuetext"], "112 bpm");
  made.show(300);
  assert.equal(output.text, "300 bpm");
  assert.equal(input.properties["--fill"], "100%");
  made.show(999);
  assert.equal(output.text, "300 bpm", "a value outside is shown as the input keeps it");
  assert.deepEqual(heard, [], "what the application shows is not a choice of the person");
});

test("a slider tells what the person chose, and can write it another way", () => {
  const { input, output, heard, event } = slider({ unit: "dB", format: (value) => value.toFixed(1) });
  input.value = 90;
  event("input", 0);
  assert.deepEqual(heard, [90]);
  assert.equal(output.text, "90.0 dB");
});

test("two presses in one place go back to the first value, and nothing else does", () => {
  const { heard, press } = slider({ home: 120 });
  press(0, 50); press(200, 50);
  assert.deepEqual(heard, [120]);
  press(1000, 50); press(2000, 50); // too slow
  press(3000, 50); press(3200, 120); // two places
  press(4000, 50, 90); press(4200, 90); // the first one dragged
  assert.deepEqual(heard, [120]);
  press(5000, 50); press(5200, 50); press(5400, 50); // a third press is a new first one
  assert.deepEqual(heard, [120, 120]);
  const without = slider();
  without.press(0, 50); without.press(200, 50);
  assert.deepEqual(without.heard, []);
});

test("a drag is one step: the hand lets go once, however far it went", () => {
  const { input, heard, ended, made, event, press } = slider({ home: 120 });
  for (const value of [90, 95, 100]) { input.value = value; event("input", 0); }
  assert.deepEqual([heard, ended], [[90, 95, 100], []]);
  event("change", 0);
  event("change", 0); // nothing new was chosen
  assert.deepEqual(ended, [100]);
  made.show(60);
  event("change", 0);
  assert.deepEqual(ended, [100], "what the application shows has no end");
  press(1000, 50); press(1200, 50);
  event("change", 0); // the browser's own, for the same double press
  assert.deepEqual(ended, [100, 120]);
  input.value = 200; event("input", 0); event("pointercancel", 0);
  assert.deepEqual(ended, [100, 120, 200], "the page scrolled away under the finger");
});
