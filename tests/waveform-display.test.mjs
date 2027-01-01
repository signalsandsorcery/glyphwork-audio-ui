import test from "node:test";
import assert from "node:assert/strict";
import { bindWaveformDisplay } from "../build/index.js";

/** What the picture uses of a page. 100 x 50 pixels. */
function picture(options, attributes = {}) {
  const made = { drawn: [], frames: [], watched: 0, asked: [], listens: [] };
  const pen = { clearRect() { made.drawn.length = 0; }, fillRect(...box) { made.drawn.push([this.fillStyle, ...box]); } };
  const window = {
    devicePixelRatio: 2, getComputedStyle: () => ({ getPropertyValue: (name) => (name === "--wave-line" ? " teal" : "") }),
    requestAnimationFrame: (draw) => made.frames.push(draw), cancelAnimationFrame() { made.frames.length = 0; },
    ResizeObserver: class { observe() { made.watched += 1; } disconnect() { made.watched -= 1; } },
  };
  const canvas = {
    ownerDocument: { defaultView: window }, clientWidth: 100, clientHeight: 50, getContext: () => pen,
    setAttribute: (name, value) => { attributes[name] = value; }, getAttribute: (name) => attributes[name] ?? null, removeAttribute: (name) => { delete attributes[name]; },
    addEventListener: (name) => made.listens.push(name),
  };
  const display = bindWaveformDisplay(canvas, options);
  const wave = { frames: 1000, step: 1, peaks: (from, to, columns) => { made.asked.push([from, to, columns]); return Array.from({ length: 2 * columns }, (_, n) => (n % 2 ? 1 : -1)); } };
  const draw = () => { for (const one of made.frames.splice(0)) one(); return made.drawn; };
  return { ...made, made, canvas, attributes, display, wave, draw };
}

test("the whole wave is drawn in the page's colour, one column for each dot of the screen", () => {
  const { display, wave, draw, asked, canvas } = picture();
  display.show(wave);
  assert.equal(draw().length, 200);
  assert.deepEqual([canvas.width, canvas.height, draw()[0]], [200, 100, ["teal", 0, 2, 1, 96]]);
  display.look(100, 600);
  draw();
  assert.deepEqual(asked, [[0, 1000, 200], [100, 600, 200]]);
});

test("the same wave keeps its view, another one is shown whole, and none is an empty picture", () => {
  const { display, wave, draw, asked } = picture({ bar: 2 });
  display.show(wave);
  display.look(0, 500);
  display.show(wave);
  draw();
  display.show({ ...wave, frames: 900 });
  draw();
  assert.deepEqual(asked.map(([from, to]) => [from, to]), [[0, 500], [0, 900]]);
  display.show(null);
  assert.deepEqual(draw(), []);
});

test("with a label it is a picture with that name, and without one a screen reader passes it by", () => {
  const named = picture({ label: "Take 3" });
  assert.deepEqual(named.attributes, { role: "img", "aria-label": "Take 3" });
  named.display.remove();
  assert.deepEqual(named.attributes, {});
  assert.deepEqual(picture().attributes, { "aria-hidden": "true" });
  assert.deepEqual(picture({}, { "aria-label": "The page's own" }).attributes, { "aria-label": "The page's own" });
});

test("no hand and no key does anything, and once it is removed it draws no more", () => {
  const { display, wave, made, canvas } = picture();
  display.show(wave);
  assert.deepEqual([made.listens, canvas.tabIndex], [[], undefined]);
  display.remove();
  assert.deepEqual([made.frames.length, made.watched], [0, 0]);
});

test("each column is on a dot of its own, wherever the wave begins", () => {
  const { display, wave, draw } = picture();
  display.show(wave);
  display.look(-123, 877);
  const lefts = draw().map(([, left]) => left);
  assert.deepEqual(lefts, Array.from({ length: 175 }, (_, n) => 25 + n));
});
