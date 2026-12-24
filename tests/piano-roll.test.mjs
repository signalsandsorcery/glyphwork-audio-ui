import test from "node:test";
import assert from "node:assert/strict";
import { bindPianoRoll, keepView, keyName, noteAt, placeName, snapMove } from "../build/index.js";

test("keys and places have names", () => {
  assert.deepEqual([60, 61, 0, 127].map(keyName), ["C4", "C♯4", "C-1", "G9"]);
  const clip = { beat: 480, beats: 4 };
  assert.equal(placeName(0, clip), "bar 1, beat 1");
  assert.equal(placeName(480 * 5 + 240, clip), "bar 2, beat 2 and 0.5");
});

test("a move ends on the grid, wherever it began", () => {
  assert.equal(snapMove(130, 100, 120), 110);
  assert.equal(snapMove(130, 100.4, 0), 100);
});

test("the view stays inside the clip and the keys", () => {
  const view = keepView({ left: 9e9, ticks: 9e9, top: 500, row: 0 }, 1000, 100, 240);
  assert.deepEqual(view, { left: 0, ticks: 10, top: 128, row: 6 });
  assert.equal(keepView({ left: -5, ticks: 1, top: 0, row: 10 }, 1000, 100, 240).top, 24);
});

test("a note is held by its end or its middle, and a short one keeps its middle", () => {
  const view = { left: 0, ticks: 1, top: 61, row: 10 };
  const long = { id: 1, start: 0, length: 100, key: 60, velocity: 1 };
  assert.deepEqual([5, 91, 99, 103, 110].map((x) => noteAt([long], view, x, 5, 8)?.end), [false, false, true, true, undefined]);
  const short = { ...long, length: 10 };
  assert.deepEqual([3, 8, 9.9, 12].map((x) => noteAt([short], view, x, 5, 16).end), [false, false, false, true], "too narrow for two grips: it moves, and its end is behind it");
  assert.deepEqual([6, 13].map((x) => noteAt([{ ...long, length: 14 }], view, x, 5, 8).end), [false, true], "wide enough for a mouse");
  assert.equal(noteAt([long], view, 5, 15, 8), null, "another key");
});

// ───────────── hands ─────────────
// What the piano roll uses of a page, and no more. The notes have 400 x 216 pixels, a pixel is 2 ticks, and
// below them are 64 for the velocities.

const pen = new Proxy({}, { get: (at, name) => at[name] ?? (() => undefined), set: (at, name, value) => { at[name] = value; return true; } });
class Element extends EventTarget {
  style = {}; attributes = {}; children = []; clientWidth = 446; clientHeight = 304; textContent = "";
  constructor(page) { super(); this.ownerDocument = page; }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...parts) { for (const part of parts) { part.parent = this; this.children.push(part); } }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  getContext() { return pen; }
  getBoundingClientRect() { return { left: 0, top: 0 }; }
  setPointerCapture() {}
  matches() { return false; }
}
function roll({ grab = true } = {}) {
  const frames = [];
  const sizes = [];
  const window = {
    devicePixelRatio: 1, matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ position: "static", fontFamily: "", getPropertyValue: () => "" }),
    requestAnimationFrame: (draw) => frames.push(draw), cancelAnimationFrame() {}, setTimeout: (call) => { window.late = call; return 1; }, clearTimeout: () => { window.late = null; },
    ResizeObserver: class { constructor(call) { sizes.push(call); } observe() {} disconnect() {} },
  };
  const page = { defaultView: window, createElement: () => new Element(page) };
  const host = new Element(page);
  const heard = [];
  const say = (name, answer) => (...what) => { heard.push([name, ...what]); return answer; };
  const names = ["add", "remove", "drag", "stretch", "bend", "drop", "cancel", "seek"];
  const on = Object.fromEntries(names.map((name) => [name, say(name)]));
  const made = bindPianoRoll(host, { ...on, grab: say("grab", grab), select: (ids) => { heard.push(["select", ids]); made.choose(ids); }, tap() {} });
  const notes = [{ id: 1, start: 0, length: 200, key: 60, velocity: 64 }, { id: 2, start: 400, length: 100, key: 70, velocity: 64 }];
  made.setGrid(50);
  made.show({ notes, length: 800, beat: 100, beats: 4 });
  sizes[0]();
  const send = (type, what) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(what)) Object.defineProperty(event, name, { value });
    host.dispatchEvent(event);
  };
  // From key 60 to 70 and a little more: 15 rows, with 65.5 in the middle.
  const row = 216 / 15;
  const top = 65.5 + 7.5;
  const hand = (type, tick, key, more = {}) => send(`pointer${type}`, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 46 + tick / 2, clientY: 24 + (top - key - 0.5) * row, ...more });
  const key = (name, more = {}) => { send("keydown", { key: name, ...more }); send("keyup", { key: name, ...more }); };
  const take = () => heard.splice(0);
  return { host, window, made, send, hand, key, take, notes, spoken: () => host.children[2].textContent };
}

test("a press on an empty place draws a note, and a drag draws a longer one", () => {
  const { hand, take } = roll();
  hand("down", 260, 65); hand("up", 260, 65);
  assert.deepEqual(take(), [["add", { start: 250, key: 65, length: 50 }]]);
  hand("down", 260, 65); hand("move", 380, 65); hand("up", 380, 65);
  assert.deepEqual(take(), [["add", { start: 250, key: 65, length: 150 }]]);
});

test("a dragged note is chosen, grabbed once, moved from where it was, and dropped", () => {
  const { hand, take } = roll();
  hand("down", 40, 60); hand("move", 90, 62); hand("move", 140, 63); hand("up", 140, 63);
  assert.deepEqual(take(), [["select", [1]], ["grab"], ["drag", 50, 2], ["drag", 100, 3], ["drop"]]);
});

test("its right end makes it longer, never shorter than the grid", () => {
  const { hand, take } = roll();
  hand("down", 198, 60); hand("move", 298, 60); hand("move", 0, 60); hand("up", 0, 60);
  assert.deepEqual(take(), [["select", [1]], ["grab"], ["stretch", 100], ["stretch", -150], ["drop"]]);
});

test("a stem below the notes is pulled up and down for the velocity", () => {
  const { send, take } = roll();
  const at = (type, y) => send(`pointer${type}`, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 48, clientY: y });
  at("down", 280); at("move", 270); at("up", 270);
  assert.deepEqual(take(), [["select", [1]], ["grab"], ["bend", 23], ["drop"]]);
});

test("what cannot be grabbed is not changed, and Escape puts a held note back", () => {
  const refused = roll({ grab: false });
  refused.hand("down", 40, 60); refused.hand("move", 90, 62); refused.hand("up", 90, 62);
  assert.deepEqual(refused.take(), [["select", [1]], ["grab"]]);
  const { hand, key, take } = roll();
  hand("down", 40, 60); hand("move", 90, 62);
  key("Escape");
  hand("move", 200, 62); hand("up", 200, 62);
  assert.deepEqual(take().map(([name]) => name), ["select", "grab", "drag", "cancel"]);
});

test("a second finger draws nothing: two of them move the view", () => {
  const { hand, take, window } = roll();
  hand("down", 260, 65, { pointerType: "touch" });
  assert.ok(window.late, "a finger may still become one of two");
  hand("down", 500, 65, { pointerType: "touch", pointerId: 2 });
  hand("move", 560, 65, { pointerType: "touch", pointerId: 2 });
  hand("up", 560, 65, { pointerType: "touch", pointerId: 2 }); hand("up", 260, 65, { pointerType: "touch" });
  assert.deepEqual(take(), []);
  hand("down", 260, 65, { pointerType: "touch" }); hand("up", 260, 65, { pointerType: "touch" });
  assert.equal(take()[0][0], "add", "and the next one draws again");
});

test("with Shift a box chooses", () => {
  const { hand, take } = roll();
  hand("down", 260, 72, { shiftKey: true }); hand("move", 700, 68); hand("up", 700, 68);
  assert.deepEqual(take(), [["select", [2]]]);
});

test("the keyboard draws, chooses, moves and lets go, and says where it is", () => {
  const { key, take, spoken } = roll();
  key("ArrowRight"); key("ArrowUp");
  assert.equal(spoken(), "C♯4, bar 1, beat 1 and 0.5, empty");
  key("Enter");
  assert.deepEqual(take(), [["add", { start: 50, length: 50, key: 61 }]]);
  key("ArrowDown"); key("Enter");
  assert.deepEqual(take(), [["select", [1]]]);
  key("ArrowRight"); key("ArrowUp", { shiftKey: true }); key("ArrowLeft", { shiftKey: true });
  assert.deepEqual(take(), [["grab"], ["drag", 50, 0], ["drop"], ["grab"], ["bend", 4], ["drop"], ["grab"], ["stretch", -50], ["drop"]]);
  key("Delete"); key("Escape");
  assert.deepEqual(take(), [["remove"], ["select", []]]);
});

test("the ruler says where to go, and an arrow that is held when the focus goes is dropped", () => {
  const { host, send, hand, key, take } = roll();
  send("pointerdown", { pointerId: 1, pointerType: "mouse", button: 0, clientX: 46 + 100, clientY: 5 });
  send("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 46 + 100, clientY: 5 });
  assert.deepEqual(take(), [["seek", 200]]);
  hand("down", 40, 60); hand("up", 40, 60); take();
  send("keydown", { key: "ArrowUp" }); send("keydown", { key: "ArrowUp", repeat: true });
  host.dispatchEvent(new Event("blur"));
  assert.deepEqual(take(), [["grab"], ["drag", 0, 1], ["drag", 0, 2], ["drop"]]);
});

test("remove takes everything off the page", () => {
  const { host, made, hand, take } = roll();
  made.remove();
  assert.equal(host.children.length, 0);
  hand("down", 260, 65); hand("up", 260, 65);
  assert.deepEqual(take(), []);
});
