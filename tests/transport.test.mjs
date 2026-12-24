import test from "node:test";
import assert from "node:assert/strict";
import { bindTransport, clockText } from "../build/index.js";

// What the display uses of a page, and no more. It counts how often the page is touched.
function display(options) {
  let touched = 0;
  class Element {
    dataset = {}; attributes = {}; children = []; #text = "";
    get textContent() { return this.#text; }
    set textContent(text) { this.#text = text; touched++; }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    replaceChildren(...children) { this.children = children; }
  }
  const host = new Element();
  host.ownerDocument = { createElement: () => new Element(), querySelector: () => null, head: { append() {} } };
  const made = bindTransport(host, options);
  touched = 0;
  return { host, made, texts: () => host.children.map(({ textContent }) => textContent), touched: () => touched };
}

test("a clock counts whole seconds, over an hour too", () => {
  assert.deepEqual([0, 7.99, 60, 750, 3723, -0.5, -2].map(clockText), ["0:00", "0:07", "1:00", "12:30", "1:02:03", "0:00", "-0:02"]);
});

test("bar, beat and time are seen, and read as words", () => {
  const { host, made, texts } = display();
  made.show({ bar: 9, beat: 1, seconds: 16.2 });
  assert.deepEqual(texts(), ["9.1", "0:16", "bar 9, beat 1, 0:16"]);
  assert.deepEqual(host.children.map(({ attributes }) => attributes["aria-hidden"]), ["true", "true", undefined]);
  assert.deepEqual(host.attributes, { role: "timer", "aria-live": "off", "aria-label": "Position" });
});

test("without seconds there is no time, and the words can be others", () => {
  const { made, texts } = display({ format: ({ bar, beat }) => `Takt ${bar}, Schlag ${beat}` });
  made.show({ bar: 2, beat: 3 });
  assert.deepEqual(texts(), ["2.3", "", "Takt 2, Schlag 3"]);
});

test("the page is touched only where something changed", () => {
  const { made, touched } = display();
  made.show({ bar: 1, beat: 1, seconds: 0 });
  assert.equal(touched(), 3);
  for (let i = 1; i < 25; i++) made.show({ bar: 1, beat: 1, seconds: i / 60 });
  assert.equal(touched(), 3, "24 pictures of the screen within one beat");
  made.show({ bar: 1, beat: 2, seconds: 0.5 });
  assert.equal(touched(), 5, "the beat and the words, and not the time");
});

test("removed, the element is empty and plain", () => {
  const { host, made } = display();
  made.show({ bar: 1, beat: 1 });
  made.remove();
  assert.deepEqual([host.children, host.attributes, host.dataset], [[], {}, {}]);
});
