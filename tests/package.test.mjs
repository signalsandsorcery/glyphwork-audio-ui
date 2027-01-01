// The package as somebody gets it who installs it: what is in it, and what `import` finds there.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, cpSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as modules from "../build/index.js";
import { sources } from "../scripts/build.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const packed = () => JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], shell: process.platform === "win32" }))[0].files.map(({ path }) => path).sort();
const files = packed();

test("the package has the built files, the licence and the README, and nothing else", () => {
  const others = files.filter((file) => !file.startsWith("dist/"));
  assert.deepEqual(others, ["LICENSE", "README.md", "package.json"]);
  for (const file of ["dist/glyphwork.js", "dist/esm/index.js", "dist/esm/index.d.ts", "dist/parts/knob.js"]) assert.ok(files.includes(file), file);
});

test("a project that installed it imports everything by the package's name", () => {
  const project = mkdtempSync(join(tmpdir(), "glyphwork-"));
  try {
    const home = join(project, "node_modules", "@signalsandsorcery", "glyphwork");
    for (const file of files) {
      mkdirSync(dirname(join(home, file)), { recursive: true });
      cpSync(join(root, file), join(home, file));
    }
    writeFileSync(join(project, "app.mjs"), 'import * as glyphwork from "@signalsandsorcery/glyphwork";\nconsole.log(JSON.stringify([Object.keys(glyphwork).sort(), glyphwork.linearToDbfs(0.5).toFixed(1)]));\n');
    const [names, level] = JSON.parse(execFileSync(process.execPath, ["app.mjs"], { cwd: project, encoding: "utf8" }));
    assert.deepEqual(names, Object.keys(modules).sort());
    assert.equal(level, "-6.0");
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("every module has its types, both as new as the sources", () => {
  const all = readdirSync(new URL("../dist/esm/", import.meta.url)).sort();
  const expected = readdirSync(new URL("../src/", import.meta.url)).flatMap((name) => [name.replace(/\.ts$/, ".d.ts"), name.replace(/\.ts$/, ".js")]).sort();
  assert.deepEqual(all, expected);
  for (const file of all) {
    const text = readFileSync(new URL(`../dist/esm/${file}`, import.meta.url), "utf8");
    assert.equal(/sources ([0-9a-f]{64}) /.exec(text)?.[1], sources(), `${file}: run npm run build and commit dist/`);
  }
});
