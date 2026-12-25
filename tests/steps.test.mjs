import test from "node:test";
import assert from "node:assert/strict";
import { bindSteps } from "../build/index.js";

// What the steps use of a page, and no more. A row is 320 wide unless a test says otherwise, and each line of it 40 high.
class Element extends EventTarget {
  children = []; dataset = {}; attributes = {}; classes = new Set(); captured = new Set(); textContent = ""; tabIndex = 0;
  style = { values: {}, setProperty(name, value) { this.values[name] = value; } };
  constructor(page, tag) { super(); Object.assign(this, { ownerDocument: page, tag }); }
  set className(name) { this.classes = new Set([name]); }
  get classList() {
    const { classes } = this;
    return { add: (name) => classes.add(name), remove: (name) => classes.delete(name), toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) };
  }
  append(child) { child.parent = this; this.children.push(child); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  contains(other) { return other === this || this.children.some((child) => child.contains(other)); }
  setAttribute(name, value) { this.attributes[name] = value; }
  hasAttribute(name) { return name in this.attributes; }
  setPointerCapture(id) { this.captured.add(id); }
  focus() { this.ownerDocument.activeElement = this; }
  get clientWidth() { return this.ownerDocument.wide; }
  get across() { return Number(/repeat\((\d+)/.exec(this.style.gridTemplateColumns)[1]); }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: 40 * Math.ceil(this.children.length / this.across) }; }
}

function steps(options = {}, wide = 320) {
  const page = { wide, activeElement: null, createElement: (tag) => new Element(page, tag) };
  let measure;
  page.defaultView = {
    ResizeObserver: class { constructor(call) { measure = call; } observe() {} disconnect() {} },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
  };
  const element = new Element(page, "div");
  const heard = [];
  const made = bindSteps(element, { rows: ["Kick", "Snare"], steps: 8, onChange: (row, step, level) => heard.push([row, step, level]), onStroke: (phase) => heard.push(phase), ...options });
  const rows = () => element.children.filter((child) => child.attributes.role === "row");
  const box = (row) => rows()[row].children.at(-1);
  const cell = (row, step) => box(row).children[step];
  const send = (type, what, target) => {
    const event = new Event(type, { cancelable: true, bubbles: true });
    event.stopPropagation = () => { event.kept = true; };
    for (const [name, value] of Object.entries({ target, ...what })) Object.defineProperty(event, name, { value });
    element.dispatchEvent(event);
    return event;
  };
  /** A pointer at the middle of a step, or at `x`, `y` within the row. */
  const pointer = (pointerType) => (type, row, step, more = {}) => {
    const { across, clientWidth } = box(row);
    return send(`pointer${type}`, { pointerId: 1, pointerType, clientX: ((step % across) + 0.5) * (clientWidth / across), clientY: 40 * Math.floor(step / across) + 20, ...more }, cell(row, Math.min(step, box(row).children.length - 1)));
  };
  const levels = (row) => box(row).children.map((one) => Number(one.dataset.level)).join("");
  return { page, element, made, heard, rows, box, cell, send, mouse: pointer("mouse"), finger: pointer("touch"), press: (key, more) => send("keydown", { key, ...more }), levels, take: () => heard.splice(0), resize: (to) => { page.wide = to; measure(); } };
}

test("a tap goes to the next level, and from the last to off", () => {
  const { mouse, take, levels } = steps({ levels: ["off", "soft", "loud"] });
  const tap = () => { mouse("down", 0, 2); mouse("up", 0, 2); };
  tap();
  assert.deepEqual(take(), ["start", [0, 2, 1], "end"]);
  assert.equal(levels(0), "00100000");
  tap(); tap();
  assert.deepEqual(take(), ["start", [0, 2, 2], "end", "start", [0, 2, 0], "end"]);
});

test("a stroke gives every step it passes the level of its first one, in its own row, and is one Undo", () => {
  const { mouse, made, take, levels } = steps();
  made.set(0, 3, 1);
  mouse("down", 0, 1);
  mouse("move", 0, 5); // a fast hand: 2, 3 and 4 were not seen
  mouse("move", 1, 6); // over the other row
  mouse("up", 1, 6);
  assert.deepEqual(take(), ["start", [0, 1, 1], [0, 2, 1], [0, 4, 1], [0, 5, 1], [0, 6, 1], "end"]);
  assert.deepEqual([levels(0), levels(1)], ["01111110", "00000000"]);
  mouse("down", 0, 6); // from a step that is on, a stroke takes away, and back over its own way nothing twice
  mouse("move", 0, 4);
  mouse("move", 0, 6);
  mouse("up", 0, 6);
  assert.deepEqual(take(), ["start", [0, 6, 0], [0, 5, 0], [0, 4, 0], "end"]);
});

test("a finger that goes down the page scrolls it and changes nothing", () => {
  const { finger, take, levels } = steps();
  finger("down", 0, 2);
  finger("move", 0, 2, { clientX: 103, clientY: 30 });
  assert.deepEqual(take(), [], "it may be on its way to scroll");
  finger("cancel", 0, 2); // what a browser sends when it takes the finger over
  assert.deepEqual([take(), levels(0)], [[], "00000000"]);
});

test("a finger that goes sideways draws, and one that stays still taps when it goes up", () => {
  const { finger, take } = steps();
  finger("down", 0, 2);
  assert.deepEqual(take(), []);
  finger("move", 0, 3);
  assert.deepEqual(take(), ["start", [0, 2, 1], [0, 3, 1]]);
  finger("up", 0, 3);
  assert.deepEqual(take(), ["end"]);
  finger("down", 1, 5);
  finger("up", 1, 5);
  assert.deepEqual(take(), ["start", [1, 5, 1], "end"]);
});

test("a stroke that the browser takes away ends, and a second finger does not disturb the first", () => {
  const { finger, take } = steps();
  finger("down", 0, 0);
  finger("move", 0, 1);
  finger("down", 1, 6, { pointerId: 2 });
  finger("move", 1, 7, { pointerId: 2 });
  finger("up", 1, 7, { pointerId: 2 });
  finger("cancel", 0, 1);
  finger("move", 0, 4);
  assert.deepEqual(take(), ["start", [0, 0, 1], [0, 1, 1], "end"]);
});

test("Escape puts back what a stroke changed, and the hand draws no more", () => {
  const { mouse, made, press, take, levels } = steps({ levels: ["off", "soft", "loud"] });
  made.set(0, 2, 2);
  mouse("down", 0, 1);
  mouse("move", 0, 3);
  assert.equal(levels(0), "01110000");
  take();
  press("Escape");
  assert.deepEqual(take(), [[0, 1, 0], [0, 2, 2], [0, 3, 0], "end"]);
  mouse("move", 0, 6);
  mouse("up", 0, 6);
  assert.deepEqual([take(), levels(0)], [[], "00200000"]);
});

test("the arrows go from step to step, and Tab finds one step only", () => {
  const { press, page, cell, rows } = steps();
  const tabs = () => rows().flatMap((_, row) => cell(row, 0).parent.children).filter((one) => one.tabIndex === 0);
  assert.deepEqual(tabs(), [cell(0, 0)]);
  press("ArrowRight"); press("ArrowDown");
  assert.equal(page.activeElement, cell(1, 1));
  press("End");
  assert.equal(page.activeElement, cell(1, 7));
  press("ArrowRight"); press("ArrowDown"); // no step there
  assert.equal(page.activeElement, cell(1, 7));
  press("Home");
  assert.deepEqual(tabs(), [cell(1, 0)]);
});

test("Space and digits set a level, Shift with an arrow draws, and other keys are left to the page", () => {
  const { press, take } = steps({ levels: ["off", "soft", "loud"] });
  press(" ");
  assert.deepEqual(take(), ["start", [0, 0, 1], "end"]);
  press(" ", { repeat: true });
  press("1"); // it has this level
  assert.deepEqual(take(), []);
  press("2"); press("ArrowRight", { shiftKey: true });
  assert.deepEqual(take(), ["start", [0, 0, 2], "end", "start", [0, 1, 2], "end"]);
  assert.equal(press("3").defaultPrevented, false, "there are only three levels");
  assert.equal(press("z", { metaKey: true }).defaultPrevented, false);
  assert.equal(press("ArrowLeft").defaultPrevented, true, "the page does not scroll");
});

test("a screen reader hears the row, the step and its level, and nothing of the light", () => {
  const { element, made, cell, take } = steps({ beats: [0, 4], levels: ["off", "soft", "loud"] });
  assert.equal(element.attributes.role, "grid");
  made.set(1, 4, 2);
  assert.equal(cell(1, 4).attributes["aria-label"], "Snare, step 5, loud");
  assert.deepEqual([...cell(1, 4).classes], ["beat"]);
  const said = { ...cell(1, 4).attributes };
  made.light(4);
  assert.ok(cell(0, 4).classes.has("lit") && cell(1, 4).classes.has("lit"));
  assert.deepEqual(cell(1, 4).attributes, said);
  made.light(5);
  assert.ok(!cell(0, 4).classes.has("lit") && cell(0, 5).classes.has("lit"));
  made.light(null);
  assert.ok(!cell(0, 5).classes.has("lit"));
  assert.deepEqual(take(), [], "the application is not told what it did itself");
});

test("a level outside the ones there are is the nearest, and a step that is not there does no harm", () => {
  const { made, levels, take } = steps();
  made.set(0, 0, 9); made.set(0, 1, -1); made.set(5, 0, 1); made.set(0, 99, 1); made.light(99); made.focus(5, 0);
  assert.deepEqual([levels(0), take()], ["10000000", []]);
});

test("sixteen steps on a narrow screen take two lines, and are hit where they are drawn", () => {
  const { box, mouse, take, resize } = steps({ steps: 16 });
  assert.equal(box(0).across, 8); // 40 pixels each; in one line they were 20
  mouse("down", 0, 11); mouse("up", 0, 11);
  assert.deepEqual(take(), ["start", [0, 11, 1], "end"]);
  resize(384);
  assert.equal(box(0).across, 16);
  mouse("down", 0, 11); mouse("up", 0, 11);
  assert.deepEqual(take(), ["start", [0, 11, 0], "end"]);
});

test("a hand that slips from one line of a row into the other goes on in the line where it began", () => {
  const { mouse, take } = steps({ steps: 16 });
  mouse("down", 0, 1);
  mouse("move", 0, 11); // the second line, under step 3
  mouse("up", 0, 11);
  assert.deepEqual(take(), ["start", [0, 1, 1], [0, 2, 1], [0, 3, 1], "end"]);
});

test("a row breaks only where a beat begins, into lines of one length, with the most steps that fit", () => {
  const across = (steps_, beats, wide, options) => steps({ steps: steps_, beats, ...options }, wide).box(0).across;
  assert.equal(across(16, [0, 4, 8, 12], 320), 8);
  assert.equal(across(12, [0, 4, 8], 240), 4, "6 would begin the second line inside a beat, 8 would leave a short one");
  assert.equal(across(12, [0, 6], 240), 6);
  assert.equal(across(12, [0, 4, 8], 288), 12);
  assert.equal(across(10, [0, 4, 8], 200), 8, "no lines of one length: each begins on a beat");
  assert.equal(across(7, [], 120), 5, "a number that cannot be shared");
  const { made, box } = steps({ steps: 16, beats: [0, 4, 8, 12] }, 240);
  assert.equal(box(0).across, 8);
  made.shape({ steps: 12, beats: [0, 4, 8] });
  assert.equal(box(0).across, 4);
});

test("a page's own buttons stand before the steps, and the arrows lead to them; what they do is the page's", () => {
  const page = { createElement: () => assert.fail() };
  const [shuffle, pad] = ["shuffle", "pad"].map((name) => new Element(page, name));
  const { press, page: seen, cell, rows, element, take } = steps({ rows: [{ name: "Kick", head: [shuffle, pad] }, "Snare"] });
  Object.assign(page, seen);
  for (const one of [shuffle, pad]) one.focus = () => { seen.activeElement = one; };
  assert.ok(rows()[0].contains(pad) && !rows()[1].contains(pad));
  assert.deepEqual([shuffle.tabIndex, pad.tabIndex, cell(0, 0).tabIndex], [-1, -1, 0], "Tab finds one place");
  press("ArrowLeft");
  assert.equal(seen.activeElement, pad);
  assert.deepEqual([pad.tabIndex, cell(0, 0).tabIndex], [0, -1]);
  const space = press(" ");
  assert.deepEqual([space.defaultPrevented, space.kept, take()], [false, undefined, []], "the button's own press");
  press("ArrowLeft");
  assert.equal(seen.activeElement, shuffle);
  press("ArrowLeft"); // nothing there
  press("ArrowDown"); // the row below has no buttons
  assert.equal(seen.activeElement, cell(1, 0));
  press("ArrowUp"); press("ArrowLeft"); press("ArrowRight", { shiftKey: true });
  assert.equal(seen.activeElement, cell(0, 0));
  assert.deepEqual(take(), [], "nothing to draw with");
  const event = new Event("focusin"); // a mouse pressed it
  Object.defineProperty(event, "target", { value: shuffle });
  element.dispatchEvent(event);
  press("ArrowRight");
  assert.equal(seen.activeElement, pad);
});

test("a key that the steps use is not heard by the page too; every other one is", () => {
  const { press, mouse, take } = steps({ levels: ["off", "soft", "loud"] });
  // The page listens for itself: Space is Play there.
  const heard = (key, more) => { const event = press(key, more); return !event.kept; };
  assert.deepEqual([" ", "Enter", "1", "ArrowRight", "Home"].filter((key) => heard(key)), []);
  assert.equal(take().filter(Array.isArray).length, 3);
  assert.deepEqual(["3", "p", "Escape"].filter((key) => !heard(key)), []);
  assert.equal(heard(" ", { ctrlKey: true }), true);
  mouse("down", 0, 1);
  assert.equal(heard("Escape"), false, "a stroke is put back, and no window of the page closes");
});

test("Space and the digits can be left to the page", () => {
  const { press, take } = steps({ spaceAndDigits: false });
  for (const key of [" ", "1", "0"]) { const event = press(key); assert.deepEqual([event.defaultPrevented, event.kept], [false, undefined]); }
  assert.deepEqual(take(), []);
  press("Enter"); press("ArrowRight", { shiftKey: true });
  assert.deepEqual(take(), ["start", [0, 0, 1], "end", "start", [0, 1, 1], "end"]);
});

test("fewer steps keep the others until they come back, and the keyboard stays on a step", () => {
  const { made, box, levels, page, cell, take } = steps({ steps: 16, beats: [0] }, 640);
  made.set(0, 12, 1);
  made.focus(0, 12);
  made.light(12);
  made.shape({ steps: 8, beats: [0, 4] });
  assert.equal(box(0).children.length, 8);
  assert.equal(page.activeElement, cell(0, 7));
  assert.ok(cell(0, 4).classes.has("beat"));
  made.shape({ steps: 16 });
  assert.equal(levels(0), "0000000000001000");
  assert.ok(cell(0, 12).classes.has("lit") && cell(0, 4).classes.has("beat"));
  assert.deepEqual(take(), []);
});

test("taken away, it leaves nothing and hears nothing; a stroke under way ends", () => {
  const { element, made, mouse, press, take } = steps();
  mouse("down", 0, 0);
  const target = element.children[1].children.at(-1);
  made.remove();
  assert.deepEqual([take(), element.children.length], [["start", [0, 0, 1], "end"], 0]);
  press(" ");
  assert.equal(target.parent.children.length, 2);
  assert.deepEqual(take(), []);
});
