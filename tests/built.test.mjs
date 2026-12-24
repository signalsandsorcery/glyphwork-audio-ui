import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as modules from "../build/index.js";
import { join, sources } from "../scripts/build.mjs";

const text = readFileSync(new URL("../dist/glyphwork.js", import.meta.url), "utf8");

test("the built file is as new as the sources", () => {
  assert.equal(/sources ([0-9a-f]{64}) /.exec(text)?.[1], sources(), "run node scripts/build.mjs and commit dist/glyphwork.js");
});

test("the built file is a plain script with everything on one object", () => {
  const page = {};
  runInNewContext(text, page);
  assert.deepEqual(Object.keys(page), ["Glyphwork"]);
  assert.deepEqual(Object.keys(page.Glyphwork).sort(), Object.keys(modules).sort());
  assert.equal(page.Glyphwork.meterFillRatio(1), 1);
});

test("joined modules keep their names apart, and what cannot be joined is refused", () => {
  const code = { index: 'export * from "./two-words.js";\nconst size = 1;\nexport const one = size;', "two-words": 'import { base as from } from "./base.js";\nconst size = 2;\nexport function two() { return size + from; }', base: "export const base = 40;" };
  const page = {};
  runInNewContext(join(["base", "index", "two-words"], (name) => code[name]), page);
  assert.equal(page.Glyphwork.two() + page.Glyphwork.one, 43);
  assert.throws(() => join(["index"], () => 'import other from "somewhere";'), /cannot be joined/);
});

const folder = new URL("../dist/parts/", import.meta.url);
const files = () => (existsSync(folder) ? readdirSync(folder) : []).sort();
const part = (file) => readFileSync(new URL(file, folder), "utf8");
const binders = (glyphwork) => Object.keys(glyphwork).filter((name) => name.startsWith("bind")).sort();

test("every widget is also had alone, in a file as new as the sources", () => {
  const found = new Set();
  for (const file of files()) {
    assert.equal(/sources ([0-9a-f]{64}) /.exec(part(file))?.[1], sources(), `${file}: run node scripts/build.mjs and commit dist/`);
    const page = {};
    runInNewContext(part(file), page);
    assert.deepEqual(Object.keys(page), ["Glyphwork"], file);
    for (const name of Object.keys(page.Glyphwork)) assert.ok(name in modules, `${file}: ${name} is not in the whole`);
    for (const name of binders(page.Glyphwork)) found.add(name);
  }
  assert.deepEqual([...found].sort(), binders(modules));
});

test("several parts on one page add up, in any order", () => {
  for (const order of [["knob.js", "meter.js", "waveform.js"], ["waveform.js", "knob.js", "meter.js"]]) {
    const page = {};
    runInNewContext(order.map((file) => (files().includes(file) ? part(file) : "")).join("\n"), page);
    assert.deepEqual(binders(page.Glyphwork ?? {}), ["bindKnob", "bindMeter", "bindSlider", "bindWaveform"]);
  }
});

test("a part brings what its widget needs and no other widget", () => {
  const brings = (file) => { const page = {}; runInNewContext(files().includes(file) ? part(file) : "var Glyphwork = {};", page); return binders(page.Glyphwork); };
  assert.deepEqual(brings("curve.js"), ["bindCurve"]);
  assert.deepEqual(brings("fader.js"), ["bindFader", "bindSlider"]);
});
