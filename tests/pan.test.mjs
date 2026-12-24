import test from "node:test";
import assert from "node:assert/strict";
import { bindPan, panText } from "../build/index.js";

// What the pan control uses of a page, and no more.
class Input extends EventTarget {
  min = "-100"; max = "100"; step = "1"; #value = 0;
  dataset = {}; attributes = {}; properties = {};
  style = { setProperty: (name, value) => { this.properties[name] = value; } };
  ownerDocument = { createElement: (kind) => ({ kind, dataset: {}, textContent: "" }), querySelector: () => null, head: { append() {} } };
  get value() { return String(this.#value); }
  set value(text) {
    const near = Math.round((Number(text) - Number(this.min)) / Number(this.step)) * Number(this.step) + Number(this.min);
    this.#value = Math.min(Number(this.max), Math.max(Number(this.min), Number(near.toPrecision(12))));
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus() {}
  setPointerCapture() {}
}
function pan(options = {}, range = {}) {
  const input = Object.assign(new Input(), range);
  const [heard, ended, output] = [[], [], { replaceChildren(...parts) { this.text = parts.map((part) => part.textContent ?? part).join(""); } }];
  const made = bindPan(input, output, { onInput: (value) => heard.push(value), onEnd: (value) => ended.push(value), ...options });
  const hand = (type, clientX, more = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries({ pointerId: 1, clientX, clientY: 5, button: 0, shiftKey: false, timeStamp: 0, ...more })) Object.defineProperty(event, name, { value });
    input.dispatchEvent(event);
  };
  return { input, output, made, heard, ended, hand };
}

test("a pan says its side and how far, for the eye and for a screen reader", () => {
  const { input, output, made, heard } = pan();
  assert.deepEqual([output.text, input.attributes["aria-valuetext"], input.properties["--fill"]], ["centre", "centre", "50%"]);
  made.show(-30);
  assert.deepEqual([output.text, input.attributes["aria-valuetext"], input.properties["--fill"]], ["left 30", "left 30", "35%"]);
  made.show(100);
  assert.equal(output.text, "right 100");
  assert.deepEqual(heard, [], "what the application shows is not a choice of the person");
});

test("the words are the same whatever the range is, and an application can have its own", () => {
  const { output, made } = pan({}, { min: "-1", max: "1", step: "0.01" });
  made.show(0.3);
  assert.equal(output.text, "right 30");
  assert.deepEqual([-1, -0.004, 0, 0.005, 2].map(panText), ["left 100", "centre", "centre", "right 1", "right 100"]);
  const own = pan({ format: (value) => (value ? `${Math.abs(value)}${value < 0 ? "L" : "R"}` : "C") });
  own.made.show(-12);
  assert.equal(own.output.text, "12L");
});

test("it is pulled sideways, right is right, and nothing jumps to the press", () => {
  const { heard, ended, hand } = pan();
  hand("pointerdown", 500);
  assert.deepEqual(heard, []);
  hand("pointermove", 530); hand("pointermove", 530, { clientY: 90 }); hand("pointermove", 470);
  assert.deepEqual([heard, ended], [[30, -30], []]);
  hand("pointerup", 470);
  assert.deepEqual(ended, [-30]);
});

test("the middle catches the hand and lets it go again, and is told once", () => {
  const { heard, ended, hand } = pan({}, { value: "20" });
  hand("pointerdown", 500);
  for (const x of [490, 484, 482, 478, 475, 470]) hand("pointermove", x); // 10, 4, 2, -2, -5, -10
  assert.deepEqual(heard, [10, 0, -10]);
  hand("pointerup", 470);
  assert.deepEqual(ended, [-10]);
});

test("with Shift every step beside the middle can be had", () => {
  const { heard, hand } = pan();
  hand("pointerdown", 500);
  hand("pointermove", 510, { shiftKey: true }); hand("pointermove", 520, { shiftKey: true });
  assert.deepEqual(heard, [1, 2]);
});

test("a double press goes to the middle, or to the home that the application gives", () => {
  for (const [options, to] of [[{}, 0], [{ home: -20 }, -20]]) {
    const { made, heard, ended, hand } = pan(options);
    made.show(70);
    for (const at of [0, 200]) { hand("pointerdown", 500, { timeStamp: at }); hand("pointerup", 500, { timeStamp: at + 20 }); }
    assert.deepEqual([heard, ended], [[to], [to]]);
  }
});

test("removed, it is a plain input again", () => {
  const { input, made, heard, hand } = pan();
  made.remove();
  hand("pointerdown", 500); hand("pointermove", 560);
  assert.deepEqual([heard, input.dataset.glyphwork], [[], undefined]);
});
