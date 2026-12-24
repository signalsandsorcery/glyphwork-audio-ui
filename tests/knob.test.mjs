import test from "node:test";
import assert from "node:assert/strict";
import { bindKnob, ratioScale } from "../build/index.js";

// What the knob uses of a page, and no more.
class Input extends EventTarget {
  min = "0"; max = "100"; step = "1"; #value = 50;
  dataset = {}; style = { setProperty() {} };
  constructor(page) { super(); this.ownerDocument = page; }
  get value() { return String(this.#value); }
  set value(text) {
    const near = Math.round((Number(text) - Number(this.min)) / Number(this.step)) * Number(this.step) + Number(this.min);
    this.#value = Math.min(Number(this.max), Math.max(Number(this.min), Number(near.toPrecision(12))));
  }
  setAttribute() {}
  focus() { this.focused = true; }
  setPointerCapture() {}
}
function knob(options = {}, range = {}) {
  const styles = [];
  const page = { createElement: () => ({ dataset: {}, textContent: "" }), querySelector: () => styles[0] ?? null, head: { append: (style) => styles.push(style) } };
  const input = Object.assign(new Input(page), range);
  const [heard, ended] = [[], []];
  const bind = (to) => bindKnob(to, { replaceChildren() {} }, { unit: "%", onInput: (value) => heard.push(value), onEnd: (value) => ended.push(value), ...options });
  const made = bind(input);
  const hand = (type, clientY, more = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries({ pointerId: 1, clientX: 5, clientY, button: 0, shiftKey: false, timeStamp: 0, ...more })) Object.defineProperty(event, name, { value });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { input, page, styles, bind, made, heard, ended, hand };
}

test("up is more: 200 pixels are the whole way, and the drag has one end", () => {
  const { input, heard, ended, hand } = knob();
  hand("pointerdown", 300);
  assert.equal(input.focused, true);
  hand("pointermove", 280); hand("pointermove", 260); hand("pointermove", 900); hand("pointermove", 880);
  assert.deepEqual([heard, ended], [[60, 70, 0, 10], []]);
  hand("pointerup", 880); hand("lostpointercapture", 880);
  hand("pointermove", 100); // a mouse that is not pressed
  assert.deepEqual([heard.length, ended], [4, [10]]);
});

test("slow and fine: what is less than a step adds up, and Shift is ten times finer", () => {
  const { heard, hand } = knob();
  hand("pointerdown", 300);
  hand("pointermove", 299); hand("pointermove", 298);
  assert.deepEqual(heard, [51]);
  hand("pointermove", 278, { shiftKey: true });
  assert.deepEqual(heard, [51, 52]);
});

test("a press that turns nothing says nothing, and a second finger does not turn", () => {
  const { input, heard, ended, hand } = knob();
  input.addEventListener("change", () => ended.push("change"));
  hand("pointerdown", 300); hand("pointerdown", 300, { pointerId: 2 });
  hand("pointermove", 100, { pointerId: 2 }); hand("pointerup", 100, { pointerId: 2 });
  hand("pointerup", 300);
  hand("pointerdown", 300, { button: 2 }); hand("pointermove", 100);
  assert.deepEqual([heard, ended], [[], []]);
});

test("a frequency turns by ratio, and stays within steps of its own", () => {
  const { heard, made, hand } = knob({ scale: ratioScale(20, 20000) }, { min: "20", max: "20000", step: "1" });
  made.show(200);
  hand("pointerdown", 300);
  hand("pointermove", 300 - 200 / 3); // a third of the way is ten times as much
  assert.equal(Math.round(heard[0] / 10), 200);
  hand("pointermove", -500);
  assert.equal(heard[1], 20000);
});

test("the browser does not move the input itself, and many knobs share one style", () => {
  const { page, styles, bind, hand } = knob();
  assert.deepEqual([hand("mousedown", 0), hand("touchstart", 0)], [true, true]);
  let asked = 0;
  hand("touchstart", 0, { cancelable: false, preventDefault: () => asked++ });
  assert.equal(asked, 0, "a touch while the page scrolls cannot be stopped");
  bind(new Input(page));
  assert.equal(styles.length, 1);
});
