# Notes for agents and contributors

Audio UI helpers in TypeScript: meter scaling, transport text, waveform peaks, stem and trigger-pad state. The first widgets are a slider, a knob, piano keys, a line view and a piano roll; the others are planned.

Read [README.md](README.md) first: it says what exists today and what is planned. Do not use or document a planned API.

## Rules

- **Data in, plain values out.** A helper touches no DOM, no engine and no clock. Only a widget, in a file of its own, touches
  the elements it is given, and it tells what the person did and does nothing else.
- **No runtime dependencies.**
- **A change comes with the test that fails without it.**

## Before you push

```sh
node scripts/build.mjs
node --test tests/*.test.mjs
```

This repository has no CI yet, so run them yourself before you push.

`build.mjs` compiles to `build/`, which the tests read, and writes `dist/glyphwork.js`. Commit that file with your change: a test
fails when it is older than the sources. It calls `tsc`, TypeScript's compiler; this repository does not install one, and `TSC=<path>`
names another. The commands were run with TypeScript 5.9 and Node 22. The package is not on npm.
