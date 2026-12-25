import test from "node:test";
import assert from "node:assert/strict";
import { bindKeyboard, keyLayout } from "../build/index.js";

// What the keyboard uses of a page, and no more. The element is 560 wide, and the keys are 100 high.
const WIDE = 560;
class Element extends EventTarget {
  children = []; dataset = {}; attributes = {}; classes = new Set(); captured = new Set(); textContent = ""; scrollLeft = 0; hidden = false;
  style = {};
  constructor(page) { super(); this.ownerDocument = page; }
  set className(names) { this.classes = new Set(names.split(" ")); }
  get classList() {
    const { classes } = this;
    return { contains: (name) => classes.has(name), add: (name) => classes.add(name), remove: (name) => classes.delete(name), toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) };
  }
  append(child) { child.parent = this; this.children.push(child); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  setAttribute(name, value) { this.attributes[name] = value; }
  hasAttribute(name) { return name in this.attributes; }
  matches() { return this.field ?? false; }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  size(value) { return value.endsWith("%") ? (this.parent.offsetWidth * parseFloat(value)) / 100 : parseFloat(value); }
  get clientWidth() { return WIDE; }
  get offsetWidth() { return Math.round(this.style.width ? this.size(this.style.width) : WIDE); }
  get offsetLeft() { return Math.round(this.size(this.style.left)); }
  get offsetHeight() { return this.classes.has("black") ? 62 : 100; }
  getBoundingClientRect() { return { left: -(this.parent?.scrollLeft ?? 0), top: 0, width: this.offsetWidth, height: 100 }; }
}

function keyboard(options = {}) {
  const page = new EventTarget();
  const window = Object.assign(new EventTarget(), {
    HTMLElement: Element,
    ResizeObserver: class { observe() {} disconnect() {} },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
  });
  Object.assign(page, { defaultView: window, hidden: false, createElement: () => new Element(page) });
  const element = new Element(page);
  const heard = [];
  const made = bindKeyboard(element, { low: 60, high: 84, onDown: (key, velocity) => heard.push([key, velocity]), onUp: (key) => heard.push([-key]), ...options });
  const [, strip, view] = element.children;
  const keys = view.children[0];
  const send = (target, type, what = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(what)) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
  };
  const finger = (type, pointerId, clientX, clientY) => send(keys, `pointer${type}`, { pointerId, clientX: clientX - view.scrollLeft, clientY });
  const letter = (type, code, more) => send(page, `key${type}`, { code, ...more });
  const take = () => heard.splice(0);
  const with_ = (name) => keys.children.filter((key) => key.classes.has(name)).length;
  return { page, window, element, made, strip, view, keys, send, finger, letter, take, with_ };
}

test("black keys lie between their white ones, and an end is never black", () => {
  const keys = keyLayout(61, 66);
  assert.deepEqual(keys.map(({ key }) => key), [60, 61, 62, 63, 64, 65, 66, 67]);
  assert.deepEqual(keys.filter(({ black }) => black).map(({ key, left }) => [key, left]), [[61, 0.7], [63, 1.7], [66, 3.7]]);
  assert.equal(keyLayout(48, 84).filter(({ black }) => !black).length, 22);
});

test("fifteen white keys do not fit at 40 pixels each: they get a strip to move along", () => {
  const { keys, strip, view, send } = keyboard();
  assert.equal(keys.offsetWidth, 600);
  assert.equal(strip.hidden, false);
  send(strip, "pointerdown", { pointerId: 1, clientX: 560 });
  assert.equal(view.scrollLeft, 320); // a browser stops at the end
  assert.equal(keyboard({ high: 72 }).strip.hidden, true);
});

test("fingers play each their own key, slide from key to key, and are louder near the edge", () => {
  const { finger, take, with_ } = keyboard();
  finger("down", 1, 20, 100);
  finger("down", 2, 100, 0);
  assert.deepEqual(take(), [[60, 127], [64, 50]]);
  finger("move", 2, 110, 10); // still the same key
  assert.deepEqual(take(), []);
  finger("move", 2, 40, 61); // near the edge of the black key
  assert.deepEqual(take(), [[-64], [61, 126]]);
  assert.equal(with_("down"), 2);
  finger("move", 1, 20, 200); // off the keys
  assert.deepEqual(take(), [[-60]]);
  finger("up", 2, 40, 61);
  finger("move", 3, 20, 50); // a mouse that is not pressed
  assert.deepEqual(take(), [[-61]]);
});

test("black keys can be wider, and are hit where they are drawn", () => {
  const drawn = keyboard({ blackWidth: 0.75 });
  assert.equal(drawn.keys.children[1].offsetWidth, 30);
  assert.equal(drawn.keys.children[1].offsetLeft, 25);
  for (const [{ finger, take }, key] of [[drawn, 61], [keyboard(), 60]]) {
    finger("down", 1, 26, 20);
    assert.equal(take()[0][0], key);
  }
});

test("a key that two hands hold goes down once, and up with the last", () => {
  const { finger, letter, take } = keyboard();
  finger("down", 1, 20, 100);
  letter("down", "KeyA");
  finger("up", 1, 20, 100);
  assert.deepEqual(take(), [[60, 127]]);
  letter("up", "KeyA");
  assert.deepEqual(take(), [[-60]]);
});

test("letters play, a held one goes up as the key it went down as, and fields and shortcuts are left alone", () => {
  const { page, letter, take } = keyboard();
  letter("down", "KeyA");
  letter("down", "KeyA", { repeat: true });
  letter("down", "KeyX");
  letter("down", "KeyA", { repeat: true });
  letter("up", "KeyA");
  letter("down", "KeyW");
  assert.deepEqual(take(), [[60, 100], [-60], [73, 100]]);
  letter("up", "KeyW");
  letter("down", "KeyA", { metaKey: true });
  letter("down", "KeyA", { target: Object.assign(new Element(page), { field: true }) });
  assert.deepEqual(take(), [[-73]]);
  const without = keyboard({ letters: false });
  without.letter("down", "KeyA");
  assert.deepEqual(without.take(), []);
});

test("no key hangs when the window loses the focus, the page is hidden or the keyboard goes", () => {
  const { page, window, element, made, send, letter, finger, take, with_ } = keyboard();
  const hold = () => { finger("down", 1, 20, 100); letter("down", "KeyS"); take(); };
  hold();
  send(window, "blur");
  assert.deepEqual(take(), [[-60], [-62]]);
  hold();
  page.hidden = true;
  send(page, "visibilitychange");
  assert.deepEqual(take(), [[-60], [-62]]);
  hold();
  made.remove();
  assert.deepEqual(take(), [[-60], [-62]]);
  assert.equal(with_("down") + element.children.length, 0);
  letter("down", "KeyA");
  assert.deepEqual(take(), []);
});

test("arrows choose a key and say its name, Enter plays it", () => {
  const { element, send, take } = keyboard();
  const press = (type, key) => send(element, `key${type}`, { key });
  press("down", "ArrowRight");
  assert.equal(element.children.at(-1).textContent, "C sharp 4");
  press("down", "Enter");
  press("down", "ArrowUp");
  assert.deepEqual(take(), [[61, 100], [-61], [73, 100]]);
  send(element, "blur");
  assert.deepEqual(take(), [[-73]]);
});

test("a key says the name that is written on it, with its octave, and whether it is marked", () => {
  const { element, made, keys, send } = keyboard({ low: 48, high: 84, markedAs: "in the scale" });
  const say = (key) => { send(element, "keydown", { key }); return element.children.at(-1).textContent; };
  made.label(61, "D♭");
  made.mark(61, true);
  assert.equal(keys.children[13].textContent, "D♭");
  assert.equal(say("ArrowRight"), "D flat 4, in the scale");
  // Another scale: the name is new at the next arrow, and what is lit has no part in it.
  made.label(61, "C♯");
  made.mark(61, false);
  made.show(61, true);
  made.show(61, false);
  assert.equal(say("ArrowLeft"), "C 4");
  assert.equal(say("ArrowRight"), "C sharp 4");
  // The octave goes with the letter.
  made.label(59, "C♭");
  made.label(60, "B♯");
  assert.equal(say("ArrowLeft"), "B sharp 3");
  assert.equal(say("ArrowLeft"), "C flat 4");
  // Nothing written: it still has a name to say.
  made.label(59, "");
  assert.equal(keys.children[11].textContent, "");
  say("ArrowRight");
  assert.equal(say("ArrowLeft"), "B 3");
  // Keys that are not there.
  made.label(20, "x"); made.mark(20, true); made.reveal(20); made.reveal(60, 200);
});

test("a mark stays through lighting and playing, and is not spoken without words for it", () => {
  const { element, made, send, finger, with_ } = keyboard();
  made.mark(61, true);
  made.show(61, true);
  finger("down", 1, 40, 20);
  finger("up", 1, 40, 20);
  made.show(61, false);
  assert.equal(with_("marked"), 1);
  send(element, "keydown", { key: "ArrowRight" });
  assert.equal(element.children.at(-1).textContent, "C sharp 4");
});

test("keys are brought into view together, and what is in view stays where it is", () => {
  const { made, view } = keyboard({ low: 36, high: 84 }); // 29 white keys of 40, of which 14 are in view
  view.scrollLeft = 0;
  made.reveal(36, 59); // exactly the first 14
  assert.equal(view.scrollLeft, 0);
  made.reveal(60, 67); // white keys 14 to 18
  assert.equal(view.scrollLeft, 380);
  made.reveal(67); // in view, though not in the middle
  assert.equal(view.scrollLeft, 380);
  made.reveal(36);
  assert.equal(view.scrollLeft, -260); // a browser stops at the start
});

test("the application lights keys, and hears nothing of it", () => {
  const { made, take, with_ } = keyboard();
  made.show(60, true); made.show(61, true); made.show(20, true);
  assert.equal(with_("lit"), 2);
  made.show(60, false);
  assert.equal(with_("lit"), 1);
  assert.deepEqual(take(), []);
});

test("the press that did it comes along, so that a page can ask when it was", () => {
  const heard = [];
  const { finger, letter, made } = keyboard({ onDown: (key, velocity, event) => heard.push([key, event.type]), onUp: (key, event) => heard.push([-key, event?.type]) });
  finger("down", 1, 20, 100);
  finger("move", 1, 60, 100);
  finger("up", 1, 60, 100);
  letter("down", "KeyA");
  letter("up", "KeyA");
  letter("down", "KeyA");
  made.remove();
  assert.deepEqual(heard, [[60, "pointerdown"], [-60, "pointermove"], [62, "pointermove"], [-62, "pointerup"], [60, "keydown"], [-60, "keyup"], [60, "keydown"], [-60, undefined]]);
});
