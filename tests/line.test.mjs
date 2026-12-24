import test from "node:test";
import assert from "node:assert/strict";
import { bindLine } from "../build/index.js";

/** What the view uses of a page, and no more. A 100 x 50 canvas on a screen with two dots a pixel. */
function line(options) {
  const [frames, drawn, sizes] = [[], [], []];
  const say = (name) => (...at) => drawn.push([name, ...at]);
  const pen = { clearRect: say("clear"), fillRect: say("fill"), beginPath: say("begin"), moveTo: say("move"), lineTo: say("line"), stroke: say("stroke") };
  const window = {
    devicePixelRatio: 2,
    getComputedStyle: () => ({ getPropertyValue: (name) => (name === "--line" ? " red" : "") }),
    requestAnimationFrame: (draw) => frames.push(draw),
    ResizeObserver: class { constructor(call) { sizes.push(call); } observe() {} },
  };
  const canvas = { ownerDocument: { defaultView: window }, getContext: () => pen, clientWidth: 100, clientHeight: 50, width: 300, height: 150 };
  const made = bindLine(canvas, options);
  const picture = () => { drawn.length = 0; for (const draw of frames.splice(0)) draw(); return [...drawn]; };
  return { canvas, pen, made, frames, sizes, picture };
}
const path = (drawn) => drawn.filter(([name]) => name === "move" || name === "line");

test("a line goes from edge to edge, as sharp as the screen, and keeps its own width free above and below", () => {
  const { canvas, pen, made, picture } = line({ low: -1, high: 1 });
  made.show([-1, 0, 1]);
  assert.deepEqual(path(picture()), [["move", 0, 98], ["line", 100, 50], ["line", 200, 2]]);
  assert.deepEqual([canvas.width, canvas.height, pen.lineWidth, pen.strokeStyle], [200, 100, 4, "red"]);
});

test("the base line and the marks stand behind it", () => {
  const { picture } = line({ low: -1, high: 1, zero: 0, marks: [0, 1] });
  const fills = picture().filter(([name]) => name === "fill");
  assert.deepEqual(fills, [["fill", 0, 0, 2, 100], ["fill", 198, 0, 2, 100], ["fill", 0, 49, 200, 2]]);
});

test("silence lies at the lower edge, what is too high at the upper one, and what is no number leaves a hole", () => {
  const { made, picture } = line({ low: -48, high: 24 });
  made.show([-Infinity, 99, NaN, 24, 24]);
  assert.deepEqual(path(picture()), [["move", 0, 98], ["line", 50, 2], ["move", 150, 2], ["line", 200, 2]]);
});

test("many values between two pictures are drawn once, the last ones, and a new size draws again", () => {
  const { made, frames, sizes, canvas, picture } = line({ low: 0, high: 1 });
  const values = new Float32Array([1, 1]);
  made.show([0, 0]); made.show(values);
  values.fill(0); // the application goes on with its own
  assert.equal(frames.length, 1);
  assert.deepEqual(path(picture()), [["move", 0, 2], ["line", 200, 2]]);
  canvas.clientWidth = 60;
  sizes[0]();
  assert.deepEqual(path(picture()), [["move", 0, 2], ["line", 120, 2]]);
  canvas.clientWidth = 0; // not shown
  sizes[0]();
  assert.deepEqual(picture(), []);
});
