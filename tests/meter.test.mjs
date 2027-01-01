import test from "node:test";
import assert from "node:assert/strict";
import { bindMeter } from "../build/index.js";

/** What the meter uses of a page. 21 x 100 pixels, from -60 to 0 dB with 20 free at each end: one pixel is one decibel. */
function meter(options) {
  const [frames, drawn] = [[], []];
  const clock = { now: 0, sizes: 0 };
  const pen = { clearRect() { drawn.length = 0; }, fillRect(x, y, wide, high) { drawn.push({ paint: this.fillStyle, x, y: Math.round(y), wide, high: Math.round(high) }); } };
  const window = {
    devicePixelRatio: 1,
    getComputedStyle: () => ({ getPropertyValue: (name) => name.replace("--meter-", " ") }),
    requestAnimationFrame: (draw) => frames.push(draw),
    performance: { now: () => clock.now },
    ResizeObserver: class { observe() { clock.sizes += 1; } disconnect() { clock.sizes -= 1; } },
  };
  const canvas = Object.assign(new EventTarget(), { ownerDocument: { defaultView: window }, getContext: () => pen, clientWidth: 21, clientHeight: 100, width: 300, height: 150 });
  const made = bindMeter(canvas, { low: -60, high: 0, inset: 20, ...options });
  const picture = (at = clock.now) => { clock.now = at; for (const draw of frames.splice(0)) draw(); return [...drawn]; };
  return { canvas, made, frames, clock, picture };
}
const high = (drawn, paint, x = 0) => drawn.filter((one) => one.paint === paint && one.x === x && one.high > 1).map((one) => one.high);
const line = (drawn) => drawn.filter((one) => one.high === 1).map(({ paint, y }) => [paint, y]);

test("each channel has its average over its peak, in decibels", () => {
  const { made, picture } = meter();
  made.show([{ peak: 0.1, rms: 0.01 }, { peak: 0.001, rms: 0 }]);
  const drawn = picture();
  assert.deepEqual([high(drawn, "peak"), high(drawn, "average")], [[40], [20]]);
  assert.deepEqual([high(drawn, "peak", 11), high(drawn, "ground", 11)], [[], [60]]);
});

test("the highest peak stays for a moment and then falls, also when no new levels come", () => {
  const { made, frames, picture } = meter();
  made.show([{ peak: 0.1, rms: 0 }]);
  picture(0);
  made.show([{ peak: 0.01, rms: 0 }]);
  assert.deepEqual(line(picture(1400)), [["average", 40]]);
  assert.deepEqual(line(picture(1600)), [["average", 60]]);
  picture(1700);
  assert.equal(frames.length, 0, "a meter that stands draws no more");
});

test("the lamp stays lit after an overload until it is pressed", () => {
  const { canvas, made, picture } = meter();
  const lamp = () => picture().at(-1).paint;
  made.show([{ peak: 0.99, rms: 0 }]);
  assert.equal(lamp(), "ground");
  made.show([{ peak: 1, rms: 0 }]); made.show([{ peak: 0, rms: 0 }]);
  assert.equal(lamp(), "over");
  canvas.dispatchEvent(new Event("pointerdown"));
  assert.equal(lamp(), "ground");
});

test("many levels in one picture of the screen are drawn once, and a removed meter draws no more", () => {
  const { made, frames, clock, picture } = meter();
  picture();
  for (let n = 0; n < 5; n += 1) made.show([{ peak: 0.5, rms: 0.1 }]);
  assert.equal(frames.length, 1);
  made.remove();
  assert.deepEqual([high(picture(), "peak"), clock.sizes], [[], 0]);
});

test("with a label the meter has a name, which goes when the meter does", () => {
  const attributes = {};
  const window = { devicePixelRatio: 1, requestAnimationFrame() {}, performance: { now: () => 0 }, ResizeObserver: class { observe() {} disconnect() {} } };
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: { defaultView: window }, getContext: () => ({}),
    setAttribute: (name, value) => { attributes[name] = value; }, removeAttribute: (name) => { delete attributes[name]; },
  });
  const named = bindMeter(canvas, { label: "Level of the drums" });
  assert.deepEqual([attributes.role, attributes["aria-label"]], ["meter", "Level of the drums"]);
  named.remove();
  assert.deepEqual(attributes, {});
  attributes["aria-label"] = "The page's own";
  bindMeter(canvas).remove();
  assert.deepEqual(attributes, { "aria-label": "The page's own" });
});
