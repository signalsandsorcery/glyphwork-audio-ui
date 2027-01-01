import test from "node:test";
import assert from "node:assert/strict";
import { bindWaveformHandles } from "../build/index.js";

/** What the handles use of a page. The host is 200 pixels wide. Events go to the layer with their target, as if they had bubbled. */
class Element extends EventTarget {
  style = {}; attributes = {}; children = []; clientWidth = 200;
  constructor(page) { super(); this.ownerDocument = page; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...parts) { for (const part of parts) { part.parent = this; this.children.push(part); } }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  getBoundingClientRect() { return { left: 10 }; }
  setPointerCapture() {}
}
const LOOP = [
  { id: "start", name: "Start", at: 100 },
  { id: "end", name: "End", at: 900, side: "before" },
  { id: "loop", name: "Loop start", at: 110, grip: "bottom", colour: "green" },
];
function handles(list = LOOP, { position = "static" } = {}) {
  const page = { defaultView: { getComputedStyle: () => ({ position }) }, createElement: () => new Element(page) };
  const host = new Element(page);
  const heard = [];
  let now = list;
  let before = list;
  const say = (name) => (...what) => { heard.push([name, ...what]); };
  const made = bindWaveformHandles(host, {
    grab: (id) => { say("grab")(id); before = now; },
    move: (id, at) => { say("move")(id, at); now = now.map((one) => (one.id === id ? { ...one, at } : one)); made.show(now, 1000); },
    drop: say("drop"), cancel: (id) => { say("cancel")(id); now = before; made.show(now, 1000); }, reveal: say("reveal"),
  }, { format: (frame) => `${frame / 1000} s`, step: 50 });
  made.show(list, 1000);
  const layer = host.children[0];
  const grip = (name) => layer.children.map((line) => line.children[0]).find((one) => one.attributes["aria-label"] === name);
  const send = (type, target, what = {}) => {
    const event = new Event(type, { cancelable: true });
    let stopped = false;
    for (const [name, value] of Object.entries({ target, ...what })) Object.defineProperty(event, name, { value });
    event.stopPropagation = () => { stopped = true; };
    layer.dispatchEvent(event);
    return stopped;
  };
  const hand = (type, x, target, more = {}) => send(`pointer${type}`, target, { pointerId: 1, button: 0, clientX: 10 + x, ...more });
  return { host, layer, made, grip, hand, send, key: (name, key, more) => send("keydown", grip(name), { key, ...more }), take: () => heard.splice(0) };
}

test("every handle is a slider with its name and its place in words, in the order that was given", () => {
  const { layer, grip } = handles();
  assert.deepEqual(layer.children.map(({ children: [one] }) => [one.attributes.role, one.attributes["aria-label"], one.attributes["aria-valuetext"], one.tabIndex]),
    [["slider", "Start", "0.1 s", 0], ["slider", "End", "0.9 s", 0], ["slider", "Loop start", "0.11 s", 0]]);
  assert.deepEqual([grip("End").attributes["aria-valuenow"], grip("End").attributes["aria-valuemax"], layer.children[1].style.left], ["900", "1000", "90%"]);
  assert.deepEqual([layer.children[2].style.background, grip("Loop start").style.bottom, grip("End").style.right], ["green", "0", "0"]);
});

test("a hand grabs once, moves without a jump, and drops", () => {
  const { grip, hand, take } = handles();
  const start = grip("Start");
  assert.equal(hand("down", 27, start), true, "the wave below does not hear of it");
  hand("move", 28, start);
  assert.deepEqual(take(), [], "a hand that is nearly still moves nothing");
  hand("move", 47, start);
  hand("move", 67, start);
  hand("up", 67, start);
  hand("lostpointercapture", 67, start);
  assert.deepEqual(take(), [["grab", "start"], ["move", "start", 200], ["move", "start", 300], ["drop", "start"]]);
});

test("a press alone changes nothing, a second finger is not heard, and a taken finger puts it back", () => {
  const { grip, hand, take, layer } = handles();
  hand("down", 27, grip("Start"));
  hand("up", 27, grip("Start"));
  assert.deepEqual(take(), []);
  hand("down", 27, grip("Start"));
  hand("down", 173, grip("End"), { pointerId: 2 });
  hand("move", 100, grip("End"), { pointerId: 2 });
  hand("move", 47, grip("Start"));
  hand("cancel", 47, grip("Start"));
  assert.deepEqual(take(), [["grab", "start"], ["move", "start", 200], ["cancel", "start"]]);
  assert.equal(layer.children[0].style.left, "10%");
});

test("where two grips lie on each other the nearer one is taken", () => {
  const { grip, hand, take } = handles([{ id: "a", name: "A", at: 500 }, { id: "b", name: "B", at: 550 }, { id: "c", name: "C", at: 510, grip: "bottom" }]);
  hand("down", 103, grip("B")); // the last one made lies on top, but this is A's grip
  hand("move", 83, grip("B"));
  hand("up", 83, grip("B"));
  assert.deepEqual(take().map(([what, id]) => [what, id]), [["grab", "a"], ["move", "a"], ["drop", "a"]]);
});

test("the keys move a handle by a step, a tenth or ten of them, to the ends and no farther", () => {
  const { key, take } = handles();
  const to = (...press) => { assert.equal(key("End", ...press), true); return take().find(([what]) => what === "move")?.[2]; };
  assert.deepEqual([to("ArrowLeft"), to("ArrowUp"), to("ArrowRight", { shiftKey: true }), to("PageDown"), to("PageUp"), to("PageUp"), to("Home"), to("End")],
    [850, 900, 905, 405, 905, 1000, 0, 1000]);
  assert.equal(to("End"), undefined, "it is there already");
  key("End", "ArrowLeft");
  assert.deepEqual(take(), [["grab", "end"], ["move", "end", 950], ["drop", "end"]]);
  assert.deepEqual([key("End", "ArrowLeft", { altKey: true }), key("End", "a"), key("End", "Escape")], [false, false, false], "these are the page's");
});

test("Escape puts back what the hand has moved", () => {
  const { grip, hand, key, take } = handles();
  hand("down", 27, grip("Start"));
  hand("move", 47, grip("Start"));
  key("Start", "Escape");
  hand("up", 47, grip("Start"));
  assert.deepEqual(take(), [["grab", "start"], ["move", "start", 200], ["cancel", "start"]]);
});

test("a handle out of view is not seen and not taken, and the keyboard asks for it", () => {
  const { made, layer, grip, send, hand, take } = handles();
  made.look(0, 500);
  assert.deepEqual([layer.children[0].style.left, layer.children[1].style.opacity, grip("End").style.pointerEvents, grip("Start").style.pointerEvents], ["20%", "0", "none", "auto"]);
  send("focusin", grip("Start"));
  send("focusin", grip("End"));
  assert.deepEqual(take(), [["reveal", "end", 900]]);
  hand("down", 47, grip("Start"));
  hand("move", 87, grip("Start"));
  assert.deepEqual(take().at(-1), ["move", "start", 200], "half as many frames under each pixel");
});

test("the same handle keeps its element, one that is gone takes its own with it", () => {
  const { made, layer, grip, host } = handles();
  const start = grip("Start");
  made.show([{ ...LOOP[0], at: 300 }], 2000);
  assert.deepEqual([layer.children.length, grip("Start") === start, layer.children[0].style.left], [1, true, "15%"]);
  assert.equal(host.style.position, "relative");
  made.remove();
  assert.deepEqual([host.children.length, host.style.position], [0, ""]);
  assert.equal(handles(LOOP, { position: "absolute" }).host.style.position, undefined);
});
