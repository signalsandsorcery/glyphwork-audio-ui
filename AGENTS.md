# Notes for agents and contributors

Audio UI helpers in TypeScript: meter scaling, transport text, waveform peaks, stem and trigger-pad state. The widgets of today are named in the README; the others are planned.

Read [README.md](README.md) first: it says what exists today and what is planned. Do not use or document a planned API.

## Rules

- **Data in, plain values out.** A helper touches no DOM, no engine and no clock. Only a widget, in a file of its own, touches
  the elements it is given, and it tells what the person did and does nothing else.
- **No runtime dependencies.**
- **A change comes with the test that fails without it.**

## Before you push

```sh
npm run build   # node scripts/build.mjs
npm test        # node --test tests/*.test.mjs
```

[The CI workflow](.github/workflows/ci.yml) runs the same two commands, and fails when `dist/` is not what the build writes.

`build.mjs` compiles to `build/`, which the tests read, and writes `dist/`: `glyphwork.js`, each widget alone in `parts/`,
and the modules with their types in `esm/`, which is what `import` from the package gets.
Commit that folder with your change: a test fails when a file in it is older than the sources. It calls `tsc`, TypeScript's compiler;
this repository does not install one, and `TSC=<path>` names another. The commands were run with TypeScript 5.9 and Node 22. The package is not on npm.
