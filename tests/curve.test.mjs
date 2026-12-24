import test from "node:test";
import assert from "node:assert/strict";
import { bindCurve, pointAt, roomFor } from "../build/index.js";

const three = [{ id: 1, at: 0, value: 0 }, { id: 2, at: 100, value: 50 }, { id: 3, at: 110, value: 100 }];

test("the nearest point within reach is the one that is meant", () => {
  const places = [{ id: 1, x: 10, y: 10 }, { id: 2, x: 20, y: 10 }];
  assert.deepEqual([[11, 10, 12], [16, 10, 12], [40, 10, 12]].map((place) => pointAt(places, ...place)), [1, 2, null]);
});

test("a point stands on the grid, between its neighbours, and never on another one", () => {
  assert.equal(roomFor(three, 57, 50, 400), 50);
  assert.equal(roomFor(three, 57, 0, 400), 57);
  assert.equal(roomFor(three, 390, 50, 400), 390, "the last line of the grid is the end itself");
  assert.equal(roomFor(three, 104, 50, 400), 104, "no line of the grid is free there");
  assert.equal(roomFor(three, 100, 50, 400), null);
  assert.equal(roomFor([{ id: 1, at: 5, value: 0 }, { id: 2, at: 6, value: 0 }], 5.4, 0, 400), null, "no room between two that touch");
  assert.deepEqual([-30, 60, 300].map((at) => roomFor(three, at, 0, 400, 2)), [1, 60, 109], "one that is moved stops at its neighbours");
  assert.deepEqual([-30, 300].map((at) => roomFor(three, at, 50, 400, 2)), [50, 100].map((at, n) => (n ? 109 : 1)));
});

// ───────────── hands ─────────────
// What the lane uses of a page, and no more. It has 418 x 118 pixels, 9 of them free on each side: a pixel is one
// tick, and 100 of them are the values from 0 to 100.

const pen = new Proxy({}, { get: (at, name) => at[name] ?? (() => undefined), set: (at, name, value) => { at[name] = value; return true; } });
class Element extends EventTarget {
  style = {}; attributes = {}; children = []; clientWidth = 418; clientHeight = 118; textContent = "";
  constructor(page) { super(); this.ownerDocument = page; }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...parts) { for (const part of parts) { part.parent = this; this.children.push(part); } }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  getContext() { return pen; }
  getBoundingClientRect() { return { left: 0, top: 0 }; }
  setPointerCapture() {}
}
function lane({ grab = true, room = true } = {}) {
  const sizes = [];
  const window = {
    devicePixelRatio: 1, getComputedStyle: () => ({ position: "static", getPropertyValue: () => "" }), requestAnimationFrame: (draw) => { window.draw = draw; return 1; }, cancelAnimationFrame() {},
    ResizeObserver: class { constructor(call) { sizes.push(call); } observe() {} disconnect() {} },
  };
  const page = { defaultView: window, createElement: () => new Element(page) };
  const host = new Element(page);
  const heard = [];
  let points = three.map((point) => ({ ...point, at: point.id === 3 ? 300 : point.at }));
  const show = () => made.show({ points, trace: [0, 50, 100], length: 400, beat: 100, beats: 4 });
  const made = bindCurve(host, {
    add(at, value) { heard.push(["add", at, value]); if (!room) return null; points = [...points, { id: 9, at, value }].sort((a, b) => a.at - b.at); show(); return 9; },
    grab(id) { heard.push(["grab", id]); return grab; },
    move(id, at, value) { heard.push(["move", id, at, Math.round(value)]); points = points.map((point) => (point.id === id ? { id, at, value } : point)); show(); },
    drop() { heard.push(["drop"]); }, cancel() { heard.push(["cancel"]); },
    remove(id) { heard.push(["remove", id]); points = points.filter((point) => point.id !== id); show(); },
    select(id) { heard.push(["select", id]); made.choose(id); },
  }, { label: "Cutoff", scale: { place: (value) => value / 100, value: (place) => 100 * place }, format: (value) => `${Math.round(value)} %` });
  show();
  sizes[0]();
  const send = (type, what) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(what)) Object.defineProperty(event, name, { value });
    host.dispatchEvent(event);
    return event.defaultPrevented;
  };
  // At a tick and a value.
  const hand = (type, at, value, more = {}) => send(`pointer${type}`, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 9 + at, clientY: 109 - value, timeStamp: 0, ...more });
  const down = (key, more = {}) => send("keydown", { key, ...more });
  const key = (name, more = {}) => { down(name, more); send("keyup", { key: name, ...more }); };
  return { host, window, made, send, hand, down, key, take: () => heard.splice(0), spoken: () => host.children[1].textContent };
}

test("a press on an empty place puts a point in, and the same hand moves it on: one change", () => {
  const { hand, take, spoken } = lane();
  hand("down", 200, 80); hand("move", 210, 60); hand("up", 210, 60);
  assert.deepEqual(take(), [["add", 200, 80], ["select", 9], ["move", 9, 210, 60], ["drop"]]);
  assert.equal(spoken(), "bar 1, beat 3 and 0.1, 60 %");
});

test("a point is taken where the hand is, and does not jump to it", () => {
  const { hand, take } = lane();
  hand("down", 104, 53); hand("move", 106, 53); hand("move", 124, 73); hand("up", 124, 73);
  assert.deepEqual(take(), [["select", 2], ["grab", 2], ["move", 2, 120, 70], ["drop"]]);
});

test("it stops at its neighbours and at the edges", () => {
  const { hand, take } = lane();
  hand("down", 100, 50); hand("move", 390, 300); hand("up", 390, 300);
  assert.deepEqual(take().slice(2), [["move", 2, 299, 100], ["drop"]]);
});

test("two presses on a point take it out, and one does not", () => {
  const { hand, take } = lane();
  hand("down", 100, 50, { timeStamp: 0 }); hand("up", 100, 50, { timeStamp: 50 });
  assert.deepEqual(take(), [["select", 2]]);
  hand("down", 100, 50, { timeStamp: 200 }); hand("up", 100, 50, { timeStamp: 250 });
  assert.deepEqual(take(), [["remove", 2], ["select", 3]]);
  // The press that puts a point in is not the first of two.
  hand("down", 200, 80, { timeStamp: 1000 }); hand("up", 200, 80, { timeStamp: 1050 });
  hand("down", 200, 80, { timeStamp: 1100 }); hand("up", 200, 80, { timeStamp: 1150 });
  assert.ok(!take().some(([what]) => what === "remove"));
});

test("a finger on an empty place may scroll the page: only when it is lifted there, a point is put in", () => {
  const { hand, send, take } = lane();
  const finger = { pointerType: "touch" };
  hand("down", 200, 80, finger); hand("move", 200, 40, finger); hand("cancel", 200, 40, finger);
  assert.deepEqual(take(), []);
  hand("down", 200, 80, finger); hand("up", 200, 80, finger);
  assert.deepEqual(take(), [["add", 200, 80], ["select", 9], ["drop"]]);
  const touches = (at, value) => send("touchstart", { touches: [{ clientX: 9 + at, clientY: 109 - value }] });
  assert.deepEqual([touches(50, 90), touches(110, 60)], [false, true], "a point under it holds the page still");
  let asked = 0;
  send("touchstart", { cancelable: false, preventDefault: () => asked++, touches: [{ clientX: 119, clientY: 49 }] });
  assert.equal(asked, 0, "but not while the page scrolls already");
});

test("Escape puts a held point back, and what cannot be grabbed is not moved", () => {
  const { hand, down, take } = lane();
  hand("down", 100, 50); hand("move", 130, 60); down("Escape"); hand("move", 140, 70); hand("up", 140, 70);
  assert.deepEqual(take(), [["select", 2], ["grab", 2], ["move", 2, 130, 60], ["cancel"]]);
  const stuck = lane({ grab: false });
  stuck.hand("down", 100, 50); stuck.hand("move", 130, 60); stuck.hand("up", 130, 60);
  assert.deepEqual(stuck.take(), [["select", 2], ["grab", 2]]);
  const full = lane({ room: false });
  full.hand("down", 200, 50); full.hand("move", 230, 60); full.hand("up", 230, 60);
  assert.deepEqual(full.take(), [["add", 200, 50]]);
});

test("everything by keyboard: from point to point, up, along, in and out", () => {
  const { made, down, send, key, take, spoken } = lane();
  key("ArrowRight"); key("ArrowRight");
  assert.deepEqual(take(), [["select", 1], ["select", 2]]);
  assert.equal(spoken(), "bar 1, beat 2, 50 %");
  down("ArrowUp"); down("ArrowUp"); send("keyup", { key: "ArrowUp" });
  assert.deepEqual(take(), [["grab", 2], ["move", 2, 100, 51], ["move", 2, 100, 52], ["drop"]], "a held key is one change");
  made.setGrid(50);
  key("ArrowRight", { shiftKey: true });
  assert.deepEqual(take(), [["grab", 2], ["move", 2, 150, 52], ["drop"]]);
  key("Enter");
  assert.deepEqual(take(), [["add", 250, 50], ["drop"], ["select", 9]], "half way to the next one, on the grid and on the line");
  key("Delete");
  assert.deepEqual(take(), [["remove", 9], ["select", 3]]);
  key("Escape");
  assert.deepEqual(take(), [["select", null]]);
  assert.equal(down("z", { ctrlKey: true }), false, "the page's own keys stay its own");
});

test("it draws, and is gone when it is removed", () => {
  const { host, window, made, hand, take } = lane();
  made.playhead(100, 50);
  window.draw();
  made.remove();
  hand("down", 200, 80);
  assert.deepEqual([take(), host.children.length], [[], 0]);
});
