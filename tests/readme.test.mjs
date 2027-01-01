// The README's examples: each name they import is there, and the first one prints what its comments say.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as glyphwork from "../dist/esm/index.js";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const examples = [...readme.matchAll(/```ts\n(.*?)```/gs)].map(([, code]) => code);
const imports = /import \{([^}]+)\} from "@signalsandsorcery\/glyphwork";/g;

test("the README imports only what the package has", () => {
  const names = examples.flatMap((code) => [...code.matchAll(imports)]).flatMap(([, list]) => list.split(",").map((name) => name.trim()).filter((name) => name && !name.startsWith("type ")));
  assert.ok(names.length > 10);
  assert.deepEqual(names.filter((name) => !(name in glyphwork)), []);
});

test("the first example prints what its comments say", () => {
  const code = examples[0].replace(imports, (_, list) => `const {${list}} = glyphwork;`);
  const printed = [];
  new Function("glyphwork", "console", code)(glyphwork, { log: (...words) => printed.push(words.join(" ")) });
  const promised = [...code.matchAll(/^console\.log\(.*\); \/\/ (.*)$/gm)].map(([, text]) => text);
  assert.equal(promised.length, 4);
  assert.deepEqual(printed, promised);
});
