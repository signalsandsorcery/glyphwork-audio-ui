import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
