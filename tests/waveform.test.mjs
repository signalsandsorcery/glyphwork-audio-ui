import test from "node:test";
import assert from "node:assert/strict";
import { bindWaveform } from "../build/index.js";

// What the view uses of a page, and no more. It has 200 x 100 pixels.
class Element extends EventTarget {
  style = {}; attributes = {}; children = []; clientWidth = 200; clientHeight = 100;
  constructor(page) { super(); this.ownerDocument = page; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...parts) { for (const part of parts) { part.parent = this; this.children.push(part); } }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  /** Each canvas keeps what was drawn on it, with the colour it had then. */
  getContext() {
    const canvas = this;
    canvas.drawn ??= [];
    canvas.pen ??= new Proxy({ measureText: (text) => ({ width: 8 * text.length }) }, {
      get: (at, name) => at[name] ?? ((...what) => canvas.drawn.push([name, at.fillStyle, ...what])),
      set: (at, name, value) => { at[name] = value; return true; },
    });
    return canvas.pen;
  }
  getBoundingClientRect() { return { left: 10, top: 0 }; }
  setPointerCapture() {}
}
function view({ frames = 1000, peaks, top, dense = 1, colours = {}, mark = true, cuts = false, ...options } = {}) {
  const made = { sizes: [], heard: [], asked: [], canvases: [] };
  const window = {
    devicePixelRatio: dense, getComputedStyle: () => ({ getPropertyValue: (name) => colours[name] ?? "" }), cancelAnimationFrame() {},
    requestAnimationFrame: (draw) => { window.draw = draw; return 1; },
    ResizeObserver: class { constructor(call) { made.sizes.push(call); } observe() {} disconnect() {} },
  };
  const page = { defaultView: window, createElement: () => { const one = new Element(page); made.canvases.push(one); return one; } };
  const host = new Element(page);
  let [stretch, before] = [null, null];
  const { heard, asked } = made;
  const on = { seek(frame) { heard.push(["seek", frame]); wave.playhead(frame); } };
  if (mark) {
    Object.assign(on, {
      stretch(next) { heard.push(next ? ["stretch", ...next] : ["none"]); stretch = next; wave.mark(next); },
      drop() { heard.push(["drop"]); before = stretch; }, cancel() { heard.push(["cancel"]); wave.mark(stretch = before); },
    });
  }
  if (cuts) Object.assign(on, { cut(n, frame) { heard.push(["cut", n, frame]); cuts.call?.(null, n, frame); }, drop() { heard.push(["drop"]); }, cancel() { heard.push(["cancel"]); } });
  const wave = bindWaveform(host, on, { label: "Place", format: (frame) => `${Math.floor(frame / 100)} s`, ...options });
  const sound = { frames, step: 100, top, peaks(from, to, columns) { asked.push([from, to, columns]); return peaks?.(from, to, columns) ?? Array.from({ length: 2 * columns }, (_, n) => (n % 2 ? 0.5 : -0.5)); } };
  if (frames) wave.show(sound);
  const send = (type, what) => {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(what)) Object.defineProperty(event, name, { value });
    host.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const hand = (type, x, more = {}) => send(`pointer${type}`, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10 + x, ...more });
  const key = (name, more = {}) => send("keydown", { key: name, ...more });
  const picture = () => { host.children[0].drawn = []; window.draw(); return host.children[0].drawn.map(([name, ...rest]) => (name === "drawImage" ? [name, ...rest.slice(2)] : [name, ...rest])); };
  return { ...made, host, window, wave, sound, send, hand, key, picture, take: () => heard.splice(0) };
}
/** The wave itself is on a canvas of its own. */
const bars = ({ canvases }) => canvases.at(-1).drawn.filter(([name]) => name === "fillRect").map(([, , ...box]) => box);

test("a column for each dot of the screen, from the lowest to the highest sample", () => {
  const made = view({ dense: 2, peaks: (from, to, columns) => Array.from({ length: columns }, () => [-0.25, 1]).flat() });
  made.picture();
  assert.deepEqual(made.asked, [[0, 1000, 400]]);
  assert.equal(bars(made).length, 400);
  assert.deepEqual(bars(made)[399], [399, 2, 1, 122.5]); // of 200 dots, and two of them free at each edge
});

test("single samples are dots on the line, once they are far enough apart", () => {
  const made = view({ peaks: (from, to, columns) => Array.from({ length: 2 * columns }, () => 0) });
  const dots = (from, to) => { made.wave.look(from, to); made.picture(); return made.canvases.at(-1).drawn.filter(([name]) => name === "arc").map(([, , ...at]) => at.slice(0, 3)); };
  assert.deepEqual(dots(0, 40), [], "five dots of the screen for each");
  assert.deepEqual(dots(10, 30).slice(0, 2), [[5, 50, 2], [15, 50, 2]]);
  assert.equal(dots(10, 14)[0][2], 3, "and no larger than this");
});

test("two channels lie one below the other, each asked for by its number and with room of its own", () => {
  const made = view({ dense: 2, frames: 400 });
  const asked = [];
  const shared = new Float32Array(800); // an application may give the same memory each time
  const sound = { frames: 400, step: 1, channels: 2, peaks(from, to, columns, channel) {
    asked.push([from, to, columns, channel]);
    for (let n = 0; n < columns; n += 1) shared.set(channel ? [-1, 0] : [0, 1], 2 * n);
    return shared.subarray(0, 2 * columns);
  } };
  made.wave.show(sound);
  made.picture();
  assert.deepEqual(asked, [[0, 400, 400, 0], [0, 400, 400, 1]]);
  const all = bars(made); // on 200 dots of height
  assert.deepEqual([all.length, all[0], all[400]], [800, [0, 2, 1, 48], [0, 150, 1, 48]]);
  asked.length = 0;
  made.wave.look(100, 200); // close: a line through the samples of each
  made.picture();
  assert.deepEqual(asked, [[100, 200, 100, 0], [100, 200, 100, 1]]);
  const { drawn } = made.canvases.at(-1);
  assert.equal(drawn.filter(([name]) => name === "stroke").length, 2);
  assert.deepEqual(drawn.filter(([name]) => name === "lineTo").filter((_, n) => n % 100 === 0).map(([, , ...at]) => at), [[2, 50], [2, 198]]);
  const one = view();
  one.picture();
  assert.equal(bars(one).length, 200, "without a word there is one");
});

test("a quiet recording fills the height, and silence is still a line", () => {
  const made = view({ top: 0.1, peaks: (from, to, columns) => Array.from({ length: columns }, (_, n) => (n ? [0, 0] : [-0.1, 0.1])).flat() });
  made.picture();
  assert.deepEqual(bars(made).slice(0, 2), [[0, 1, 1, 98], [1, 49.5, 1, 1]]);
});

test("bars have room between them", () => {
  const made = view({ bar: 2 });
  made.picture();
  assert.deepEqual(made.asked, [[0, 1000, 66]]);
  assert.deepEqual(bars(made).slice(0, 2).map(([x, , wide]) => [x, wide]), [[0, 2], [3, 2]]);
});

test("close up it asks for each sample, and draws a line through the middle of each", () => {
  const made = view({ peaks: (from, to) => Array.from({ length: to - from }, (_, n) => [n / 10, n / 10]).flat() });
  made.wave.look(100, 104);
  made.picture();
  assert.deepEqual(made.asked, [[100, 104, 4]]);
  assert.deepEqual(made.canvases.at(-1).drawn.filter(([name]) => name === "lineTo").map(([, , x]) => x), [25, 75, 125, 175]);
});

test("while it plays the wave is not asked for again, but it is when the size, the view or the samples change", () => {
  const { asked, wave, sound, host, sizes, picture } = view();
  picture();
  for (const at of [10, 20, 30]) { wave.playhead(at); picture(); }
  assert.equal(asked.length, 1);
  host.clientWidth = 100; sizes[0](); picture();
  wave.look(500, 1000); picture();
  wave.show(sound); picture();
  assert.deepEqual(asked.slice(1), [[0, 1000, 100], [500, 1000, 100], [500, 1000, 100]]);
  wave.show({ ...sound }); picture();
  assert.deepEqual(asked.at(-1), [0, 1000, 100], "another recording is shown whole");
});

test("the head stands at its frame of what is in view, and what is played can have a colour of its own", () => {
  const { wave, picture } = view({ colours: { "--wave-played": " orange", "--wave-head": "white" } });
  wave.look(400, 600);
  wave.playhead(450);
  const drawn = picture();
  assert.deepEqual(drawn.filter(([name]) => name === "drawImage").map(([, ...box]) => box), [[0, 0, 50, 100, 0, 0, 50, 100], [50, 0, 150, 100, 50, 0, 150, 100]]);
  assert.deepEqual(drawn.at(-1), ["fillRect", "white", 49, 0, 2, 100]);
  wave.playhead(700);
  assert.ok(!picture().some(([name, colour]) => name === "fillRect" && colour === "white"), "none when it is out of view");
});

test("a press goes to its place, and a hand that trembles has not dragged", () => {
  const { hand, take } = view();
  hand("down", 100); hand("move", 104); hand("up", 104);
  assert.deepEqual(take(), [["seek", 520]]);
  hand("down", 100, { button: 2 }); hand("up", 100, { button: 2 });
  assert.deepEqual(take(), []);
});

test("a drag marks a stretch, in both directions and not beyond the ends", () => {
  const { hand, take } = view();
  hand("down", 100); hand("move", 40); hand("move", -30); hand("move", 260); hand("up", 260);
  assert.deepEqual(take(), [["stretch", 200, 500], ["stretch", 0, 500], ["stretch", 500, 1000], ["drop"]]);
});

test("an edge is moved from where the hand took it, and may cross the other one", () => {
  const { wave, hand, take, host } = view();
  wave.mark([200, 500]);
  hand("move", 103);
  assert.equal(host.style.cursor, "ew-resize");
  hand("down", 103); hand("move", 123); hand("move", 23); hand("up", 23);
  assert.deepEqual(take(), [["stretch", 200, 600], ["stretch", 100, 200], ["drop"]]);
});

test("with Shift a press moves an end of the stretch, and the hand goes on from there", () => {
  const made = view();
  const shift = { shiftKey: true };
  made.wave.mark([200, 700]);
  made.hand("down", 60, shift); // 300, nearer to 200
  assert.deepEqual(made.take(), [["stretch", 300, 700]], "before it moves");
  made.hand("move", 62); made.hand("move", 180); made.hand("up", 180);
  assert.deepEqual(made.take(), [["stretch", 310, 700], ["stretch", 700, 900], ["drop"]], "each pixel counts, and it may cross");
  made.wave.mark([200, 700], 200); // the application says which end stays
  made.hand("down", 60, shift); made.hand("up", 60);
  assert.deepEqual(made.take(), [["stretch", 200, 300], ["drop"]], "and it is no press on a place");
  made.wave.mark(null); made.wave.playhead(400);
  made.hand("down", 120, shift); made.hand("cancel", 120);
  assert.deepEqual(made.take(), [["stretch", 400, 600], ["cancel"]], "from the head");
  made.wave.mark(null, 100);
  made.hand("down", 120, shift); made.hand("up", 120);
  assert.deepEqual(made.take()[0], ["stretch", 100, 600], "or from the place it was told");
  const plain = view({ mark: false });
  plain.hand("down", 60, shift); plain.hand("up", 60);
  assert.deepEqual(plain.take(), [["seek", 300]], "nothing can be marked here");
  const cut = view({ cuts: true });
  cut.wave.divide(parts());
  cut.take();
  cut.hand("down", 80, shift);
  assert.deepEqual(cut.take(), [], "a cut under the hand is a cut");
});

test("the end that stays is not the one of the recording before", () => {
  const made = view();
  const press = () => { made.hand("down", 120, { shiftKey: true }); made.hand("up", 120); return made.take()[0]; };
  made.wave.playhead(400);
  made.wave.mark(null, 100);
  made.wave.show(made.sound);
  assert.deepEqual(press(), ["stretch", 100, 600], "the same recording read again keeps it");
  const next = view();
  next.wave.playhead(400); next.wave.mark(null, 100); next.wave.show({ ...next.sound });
  next.hand("down", 120, { shiftKey: true });
  assert.deepEqual(next.take()[0], ["stretch", 400, 600], "another one begins at its head");
});

test("the end that stays is said with the stretch", () => {
  const heard = [];
  const host = view();
  const made = bindWaveform(host.host, { seek() {}, stretch: (marked, stays) => heard.push(stays) }, { label: "Place", format: String });
  made.show(host.sound);
  made.playhead(300);
  host.hand("down", 100); host.hand("move", 50); host.hand("up", 50);
  host.key("ArrowRight", { shiftKey: true });
  host.hand("down", 100, { shiftKey: true });
  assert.deepEqual(heard, [500, 300, 300]);
});

test("a finger that scrolls the page has marked nothing, and an edge under it holds the page still", () => {
  const { wave, hand, send, take } = view();
  const finger = { pointerType: "touch" };
  hand("down", 100, finger); hand("cancel", 100, finger);
  assert.deepEqual(take(), []);
  hand("down", 100, finger); hand("move", 140, finger); hand("cancel", 140, finger);
  assert.deepEqual(take(), [["stretch", 500, 700], ["cancel"]]);
  wave.mark([200, 500]);
  const touch = (x, more = {}) => send("touchstart", { touches: [{ clientX: 10 + x }], ...more });
  assert.deepEqual([touch(150), touch(115)], [false, true]);
  let asked = 0;
  touch(100, { cancelable: false, preventDefault: () => asked++ });
  assert.equal(asked, 0, "but not while the page scrolls already");
});

test("another recording under the hand ends its drag, and the same one does not", () => {
  const { hand, take, wave, sound } = view();
  hand("down", 100); hand("move", 140); wave.show(sound); hand("move", 160); wave.show({ ...sound }); hand("move", 180); hand("up", 180);
  assert.deepEqual(take(), [["stretch", 500, 700], ["stretch", 500, 800]]);
});

test("a second finger does not take over", () => {
  const { hand, take } = view();
  hand("down", 100); hand("down", 20, { pointerId: 2 }); hand("up", 20, { pointerId: 2 }); hand("up", 100);
  assert.deepEqual(take(), [["seek", 500]]);
});

test("the arrows go along, with Shift they mark, and Escape takes the stretch away", () => {
  const { key, take, wave } = view();
  wave.playhead(300);
  for (const name of ["ArrowRight", "ArrowLeft", "PageDown", "End", "Home"]) assert.equal(key(name), true);
  assert.deepEqual(take(), [["seek", 400], ["seek", 300], ["seek", 0], ["seek", 1000], ["seek", 0]]);
  wave.playhead(300);
  const shift = { shiftKey: true };
  key("ArrowRight", shift); key("ArrowRight", shift); key("ArrowLeft", shift); key("ArrowLeft", shift); key("ArrowLeft", shift);
  assert.deepEqual(take().filter(([what]) => what !== "drop"), [["stretch", 300, 400], ["stretch", 300, 500], ["stretch", 300, 400], ["none"], ["stretch", 200, 300]]);
  key("Escape");
  assert.deepEqual(take(), [["none"], ["drop"]]);
  assert.deepEqual([key("Escape"), key("a"), key("ArrowRight", { ctrlKey: true })], [false, false, false], "what it does not use is the page's");
});

test("Escape under a hand puts the stretch back", () => {
  const { hand, key, take } = view();
  hand("down", 100); hand("move", 140); key("Escape"); hand("move", 160); hand("up", 160);
  assert.deepEqual(take(), [["stretch", 500, 700], ["cancel"]]);
});

test("a screen reader hears the place and the stretch in words, and not every frame", () => {
  const { host, wave } = view();
  const said = [];
  const set = host.setAttribute.bind(host);
  host.setAttribute = (name, value) => { said.push(name); set(name, value); };
  assert.deepEqual([host.attributes.role, host.attributes["aria-label"], host.attributes["aria-valuetext"], host.attributes["aria-valuemax"], host.tabIndex], ["slider", "Place", "0 s", "1000", 0]);
  for (let at = 0; at < 200; at += 10) wave.playhead(at);
  assert.deepEqual(said, ["aria-valuetext", "aria-valuenow"]);
  wave.mark([100, 300]);
  assert.equal(host.attributes["aria-valuetext"], "1 s, marked from 1 s to 3 s");
});

/** Three parts of 1000 frames on 200 pixels: from 0, 400 and 700, the last one with no colour. */
const parts = (wave) => [{ from: 0, colour: "blue", name: "A" }, { from: 400, colour: "red", name: "B", wave }, { from: 700 }];
/** From where to where a picture was copied, and which colour that picture has. */
const strips = (made) => {
  made.picture();
  return made.host.children[0].drawn.filter(([name]) => name === "drawImage").map(([, , from, left, , width]) => [from.drawn[0][1], left, width]);
};

test("each part has its own colour, and one without a colour is the wave as it is", () => {
  const made = view({ colours: { "--wave-line": "grey", "--wave-played": "orange" } });
  made.wave.divide(parts());
  made.wave.playhead(800);
  assert.deepEqual(strips(made), [["blue", 0, 80], ["red", 80, 60], ["orange", 140, 20], ["grey", 160, 40]]);
  const grounds = made.host.children[0].drawn.filter(([name, , , , , height]) => name === "fillRect" && height === 100).slice(0, 2);
  assert.deepEqual(grounds, [["fillRect", "blue", 0, 0, 80, 100], ["fillRect", "red", 80, 0, 60, 100]]);
  made.wave.divide([{ from: 500, colour: "red" }]);
  made.wave.playhead(null);
  assert.deepEqual(strips(made), [["grey", 0, 100], ["red", 100, 100]], "before the first part is the wave as it is");
  made.wave.look(400, 600);
  assert.deepEqual(strips(made), [["grey", 0, 100], ["red", 100, 100]], "and they go with the view");
  made.window.draw = null;
  made.wave.divide([]);
  assert.ok(made.window.draw, "seen at once");
  assert.deepEqual(strips(made), [["grey", 0, 200]]);
});

test("a part can show another wave, which is read once", () => {
  const asked = [];
  const made = view();
  const other = { frames: 1000, step: 100, peaks(from, to, columns) { asked.push([from, to, columns]); return new Array(2 * columns).fill(0); } };
  for (const from of [400, 300]) {
    const next = parts(other);
    next[1].from = from;
    made.wave.divide(next);
    made.picture();
  }
  assert.deepEqual(asked, [[0, 1000, 200]]);
  made.wave.look(0, 500); made.picture();
  assert.deepEqual(asked.at(-1), [0, 500, 200]);
});

test("a part's name stands in its corner, if there is room, and is said with the place", () => {
  const made = view({ dense: 1 });
  made.wave.divide(parts());
  const names = () => made.picture().filter(([name]) => name === "fillText").map(([, , ...what]) => what);
  assert.deepEqual(names(), [["A", 7, 16], ["B", 87, 16]]);
  made.wave.divide([{ from: 0, name: "A" }, { from: 900, name: "long" }]);
  assert.deepEqual(names(), [["A", 7, 16]]);
  made.wave.playhead(950);
  assert.equal(made.host.attributes["aria-valuetext"], "9 s, long");
});

test("a cut is pulled from where the hand took it, with its number from then, and the beginning is no cut", () => {
  const { wave, hand, take, host, send, key } = view({ mark: false, cuts: true });
  wave.divide(parts());
  hand("move", 83);
  assert.equal(host.style.cursor, "ew-resize");
  hand("down", 83); hand("move", 103);
  assert.equal(host.style.cursor, "ew-resize", "also when the application holds the cut where it is");
  wave.divide(parts().slice(2)); hand("move", 260); hand("up", 260);
  assert.deepEqual(take(), [["cut", 1, 500], ["cut", 1, 1000], ["drop"]]);
  wave.divide(parts());
  hand("down", 2); hand("move", 60); hand("up", 60);
  assert.deepEqual(take(), [["seek", 300]], "what is no cut cannot be pulled");
  hand("down", 81); hand("up", 81);
  assert.deepEqual(take(), [["seek", 405]], "a press is still a press");
  hand("down", 140); hand("move", 120); key("Escape"); hand("up", 120);
  assert.deepEqual(take(), [["cut", 2, 600], ["cancel"]]);
  const touch = (x) => send("touchstart", { touches: [{ clientX: 10 + x }] });
  assert.deepEqual([touch(110), touch(95), touch(5)], [false, true, false], "a cut under a finger holds the page still");
});

test("Alt and an arrow move the cut nearest to the head, a tenth of a step, and the same one until Alt is let go", () => {
  let now = parts();
  // An application that lets no cut come nearer to the end than 750, and shows it at once.
  const { wave, key, take, host, send, hand } = view({ mark: false, formatCut: (frame) => `${frame} frames`,
    cuts: (n, frame) => { now = now.map((part, m) => (m === n ? { ...part, from: Math.min(frame, 750) } : part)); wave.divide(now); } });
  const alt = { altKey: true };
  wave.divide(now);
  wave.playhead(500);
  assert.equal(key("ArrowRight", alt), true);
  assert.deepEqual(take(), [["cut", 1, 410], ["drop"]]);
  assert.equal(host.attributes["aria-valuetext"], "5 s, B, cut at 410 frames");
  wave.playhead(900); // it plays on, and the cut stays taken
  key("ArrowLeft", alt);
  assert.deepEqual(take(), [["cut", 1, 400], ["drop"]]);
  send("keyup", { key: "Alt" });
  assert.equal(host.attributes["aria-valuetext"], "9 s", "it is said only while it is moved");
  key("ArrowLeft", alt);
  assert.deepEqual(take(), [["cut", 2, 690], ["drop"]]);
  for (let n = 0; n < 8; n += 1) key("ArrowRight", alt);
  assert.deepEqual(take().at(-2), ["cut", 2, 760], "it goes on from where the application has it");
  assert.equal(host.attributes["aria-valuetext"], "9 s, cut at 750 frames");
  send("blur", {});
  assert.equal(host.attributes["aria-valuetext"], "9 s", "Alt can be let go in another window");
  assert.equal(host.attributes["aria-keyshortcuts"], "Alt+ArrowLeft Alt+ArrowRight");
  hand("down", 80); hand("move", 90); take();
  assert.equal(key("ArrowLeft", alt), true);
  assert.deepEqual(take(), [], "not while a hand has one");
  hand("up", 90); take();
  assert.deepEqual([key("ArrowUp", alt), key("ArrowLeft", { ...alt, ctrlKey: true })], [false, false], "the others are the page's");
  wave.divide([{ from: 0, name: "A" }]);
  assert.deepEqual([key("ArrowLeft", alt), take()], [true, []], "with no cut to move, the browser does not leave the page");
  const without = view({ mark: false });
  without.wave.divide(parts());
  assert.deepEqual([without.key("ArrowLeft", alt), without.host.attributes["aria-keyshortcuts"]], [false, undefined]);
});

test("the ends of a stretch have grips, where a hand can pull them and there is room", () => {
  const grips = (made) => made.picture().filter(([name]) => name === "roundRect").map(([, colour, ...box]) => [colour, ...box]);
  const made = view({ dense: 2, colours: { "--wave-stretch": "blue" } });
  assert.deepEqual(grips(made), []);
  made.wave.mark([200, 700]);
  assert.deepEqual(grips(made), [["blue", 80, 64, 16, 72, 6], ["blue", 264, 64, 16, 72, 6]]);
  made.wave.mark([200, 360]);
  assert.deepEqual(grips(made), [], "they would lie on each other");
  const still = view({ mark: false });
  still.wave.mark([200, 700]);
  assert.deepEqual(grips(still), []);
});

test("with no handler for it there is no cut to see or to pull", () => {
  const seen = (made) => made.picture().filter(([name]) => name === "roundRect").length;
  const [without, having] = [view({ mark: false }), view({ mark: false, cuts: true })];
  for (const { wave } of [without, having]) wave.divide(parts());
  assert.deepEqual([seen(without), seen(having)], [0, 2]);
  without.hand("down", 80); without.hand("move", 100); without.hand("up", 100);
  assert.deepEqual(without.take(), [["seek", 500]]);
  having.wave.look(500, 1000);
  assert.equal(seen(having), 1, "only what is in view");
});

test("without a handler for it nothing can be marked", () => {
  const { hand, key, take, wave } = view({ mark: false });
  hand("down", 100); hand("move", 140); hand("up", 140);
  assert.deepEqual(take(), [["seek", 700]]);
  key("ArrowRight", { shiftKey: true });
  assert.deepEqual(take(), [["seek", 800]]);
  wave.mark([600, 700]);
  assert.equal(key("Escape"), false);
});

test("an empty view takes no hand, and one that is removed leaves nothing behind", () => {
  const { host, hand, key, take, wave, sound, sizes, picture } = view({ frames: 0 });
  sizes[0]();
  assert.equal(host.attributes["aria-valuetext"], "empty");
  hand("down", 100); hand("up", 100); key("End");
  assert.deepEqual(picture().map(([name]) => name), ["clearRect"]);
  wave.show({ ...sound, frames: 1000 });
  wave.remove();
  hand("down", 100); hand("up", 100);
  assert.deepEqual([take(), host.children.length], [[], 0]);
});
