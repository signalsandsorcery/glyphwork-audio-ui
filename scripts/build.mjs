// Compiles src/ to build/ for the tests, and joins it to dist/glyphwork.js: one plain script that puts everything on the object
// `Glyphwork`, for pages without a bundler. dist/parts/ has each widget alone, with what it needs.
// dist/esm/ has the same as modules with their types: it is what `import` from the package gets.
// `node scripts/build.mjs` needs TypeScript's `tsc`; TSC names another one.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const names = readdirSync(new URL("src/", root)).filter((name) => name.endsWith(".ts")).sort();
const read = (path) => readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n");

/** What the built file is made of. It carries this sum, so that a test sees when the sources are newer. */
export const sources = () => createHash("sha256").update([...names.map((name) => `src/${name}`), "scripts/build.mjs"].map((path) => `${path}\n${read(path)}`).join("\n")).digest("hex");

/** The compiled modules as one script. Each keeps its own names to itself. `code` gives a module's text by its name.
 * With `give` the script is a part: it adds what those modules export to the `Glyphwork` that may be there already. */
export function join(modules, code, give) {
  const done = [];
  const parts = [];
  const add = (name) => {
    if (done.includes(name)) return;
    const own = [];
    const all = [];
    const body = code(name)
      .replace(/^export \* from "\.\/(.+)\.js";$/gm, (_, other) => { add(other); all.push(`...${other.replaceAll("-", "_")}`); return ""; })
      .replace(/^import \{([^}]+)\} from "\.\/(.+)\.js";$/gm, (_, what, other) => { add(other); return `const {${what.replaceAll(" as ", ": ")}} = ${other.replaceAll("-", "_")};`; })
      .replace(/^export (?=(?:async )?(?:function|const|let|class) (\w+))/gm, (_, word) => { own.push(word); return ""; });
    const left = /^(?:import|export)\b.*$/m.exec(body);
    if (left) throw new Error(`${name}: this cannot be joined: ${left[0]}`);
    done.push(name);
    parts.push(`const ${name.replaceAll("-", "_")} = (() => {\n${body.trim()}\nreturn { ${[...all, ...own].join(", ")} };\n})();`);
  };
  for (const name of modules) add(name);
  const [start, end] = give ? ["Object.assign(Glyphwork || {}, ", ")"] : ["", ""];
  const all = give ? `{ ${done.filter((name) => give.includes(name)).map((name) => `...${name.replaceAll("-", "_")}`).join(", ")} }` : "index";
  return `var Glyphwork = ${start}(() => {\n"use strict";\n${parts.join("\n")}\nreturn ${all};\n})()${end};\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  rmSync(new URL("build/", root), { recursive: true, force: true });
  const tsc = process.env.TSC ?? "tsc";
  const options = ["-p", fileURLToPath(root), "--noEmit", "false", "--outDir", fileURLToPath(new URL("build/", root)), "--target", "ES2020", "--lib", "ES2022,DOM,DOM.Iterable"];
  // On Windows `tsc` is a script of the shell's.
  if (tsc.endsWith(".js")) execFileSync(process.execPath, [tsc, ...options], { stdio: "inherit" });
  else execFileSync(tsc, options, { stdio: "inherit", shell: process.platform === "win32" });
  const code = (name) => read(`build/${name}.js`);
  const { version } = JSON.parse(read("package.json"));
  const write = (file, text) => writeFileSync(new URL(`dist/${file}`, root), `/* Glyphwork ${version}, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources ${sources()} */\n${text}`);
  rmSync(new URL("dist/esm/", root), { recursive: true, force: true });
  mkdirSync(new URL("dist/esm/", root), { recursive: true });
  for (const name of names.map((name) => name.slice(0, -3))) for (const end of ["js", "d.ts"]) write(`esm/${name}.${end}`, read(`build/${name}.${end}`));
  rmSync(new URL("dist/parts/", root), { recursive: true, force: true });
  mkdirSync(new URL("dist/parts/", root), { recursive: true });
  write("glyphwork.js", join(names.map((name) => name.slice(0, -3)), code));
  // A widget is a module of the index that binds something. The scales come with each: an application makes one and hands it over.
  const open = [...code("index").matchAll(/^export \* from "\.\/(.+)\.js";$/gm)].map(([, name]) => name);
  for (const name of open) if (/^export function bind/m.test(code(name))) write(`parts/${name}.js`, join(["scale", name], code, open));
}
