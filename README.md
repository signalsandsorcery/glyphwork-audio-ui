![Glyphwork](docs/images/audio-ui.png)

# Glyphwork

**Generic audio UI helpers in TypeScript, and the first widgets: a slider, a knob, a fader, a pan control, a level meter, piano keys, a line view, a piano roll, a curve lane, a waveform view, a transport display and rows of steps.**

Glyphwork is the component for the familiar controls and displays of an audio application. It is part of
[Signals & Sorcery](https://signalsandsorcery.com/), a platform for creating and playing interactive music, and one of the open-source audio
components its apps are built from. It works on its own in your application.

**Status: [Ready to use](https://signalsandsorcery.com/components/#what-the-status-means).** Twelve widgets, ten of them at work in our [example apps](https://signalsandsorcery.com/examples/), which run in Chrome and in WebKit, Safari's engine. It is not on npm yet: [install it from this repository](#how-it-is-used), or take [one file](dist). [The source entry](src/index.ts) includes meter, transport, waveform
and stem-control helpers and types, [a slider](src/slider.ts), [a knob](src/knob.ts), [a fader](src/fader.ts), [a pan control](src/pan.ts), [a level meter](src/meter.ts),
[piano keys](src/keyboard.ts), [a line view](src/line.ts), [a piano roll](src/piano-roll.ts), [a curve lane](src/curve.ts), [a waveform view](src/waveform.ts), [a transport display](src/transport.ts) and [rows of steps](src/steps.ts). The sections below describe the widget design.

**Documentation:** [signalsandsorcery.com/components/glyphwork-audio-ui](https://signalsandsorcery.com/components/glyphwork-audio-ui/) · [all components](https://signalsandsorcery.com/components/) · [for agents](https://signalsandsorcery.com/#for-agents) · [llms.txt](https://signalsandsorcery.com/llms.txt)

[Grimoire](https://github.com/signalsandsorcery/grimoire-daw-engine) is the GitHub entry point for the
ecosystem. [Lab](https://github.com/signalsandsorcery/studio) is the desktop DAW.

## What it does

Every audio application redraws the same controls: a level meter that doesn't flicker, a knob that drags the right
way, a fader with a sensible taper, a waveform that zooms smoothly. Glyphwork is meant to be a set of these, done once
and done carefully.

**Today** it is TypeScript types and small functions with no dependencies: meter scaling, transport text, waveform peaks,
and the state of stems and trigger pads. The first widget is a **slider**: the browser's own range input with its value and
unit beside it, spoken by screen readers, which goes back to a first value on a double-click or a double-tap. A **knob** is
the same input drawn round: it turns by dragging up and down, finely with Shift. A **fader** is it
standing upright, and the **level meter** beside it shows average and peak, holds the highest peak for a moment and lights a lamp on
overload (`connectMeterStream` feeds it at display rate from push, pull, or `MessagePort` streams, coalescing bursty audio-thread updates). A **pan control** is a short bar that fills from its middle to the side, and catches there. And there are **piano keys** for a mouse,
several fingers and the computer's keyboard, which light up when something else plays, a **line view** for a wave or a filter's curve, and a
**piano roll**: notes on a grid, drawn, moved and shaped with a mouse, fingers or the keyboard. A **curve lane** does the same for the points of
a curve over time, for automation. And there is a **waveform view**: a recording at any zoom, with a stretch that a hand marks and a play head. A **transport display** shows
bar, beat and time in digits that stand still while they count. Over a wave there can be **named handles**, for a sample's ends and its loop, and a **picture of a wave** is for a list or a card. And **rows of steps** make a pattern, tapped or drawn with one stroke.

The first target is web technology (TypeScript, for browser and Electron user interfaces). A Rust-native widget set may
follow if Rust user interfaces ask for it.

## How it is used

```sh
npm install github:signalsandsorcery/glyphwork-audio-ui#<commit>
```

Put a commit there and not `main`, so that it changes when you want it to. It is built already, brings its types and installs nothing else. In a
page without a bundler, take [the script](#in-a-page-without-a-bundler).

The examples are as short as we could make them. With TypeScript's `strict`, put a `!` after each `querySelector(…)`: it can't know that your page has the element.

```ts
import {
  downsamplePeaks,
  formatTransport,
  isStemAudiblyActive,
  linearToDbfs,
  meterFillRatio,
} from "@signalsandsorcery/glyphwork";

// A meter for a peak of 0.5: about -6 dBFS, so the bar is 90 % full.
console.log(linearToDbfs(0.5).toFixed(1), meterFillRatio(0.5).toFixed(2)); // -6.0 0.90

// The transport as text.
console.log(formatTransport({ playing: true, bar: 9, beat: 1, bpm: 120 })); // 9.1 @ 120.0 BPM

// One second of a 440 Hz tone as 200 columns of a waveform.
const tone = Float32Array.from({ length: 48_000 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / 48_000));
console.log(downsamplePeaks(tone, 200).length); // 200

// With one stem soloed, the others are silent.
const drums = { muted: false, soloed: true };
const bass = { muted: false, soloed: false };
console.log(isStemAudiblyActive(bass, [drums, bass])); // false
```

A slider, for `<label for="tempo">Tempo</label> <output id="tempoText" for="tempo"></output> <input id="tempo" type="range" min="30" max="300">`:

```ts
import { bindSlider } from "@signalsandsorcery/glyphwork";

const tempo = bindSlider(document.querySelector("#tempo"), document.querySelector("#tempoText"), {
  unit: "bpm",
  home: 120, // where a double-click goes back to
  onInput: (value) => console.log("the person chose", value),
});
tempo.show(98); // from your application: onInput does not hear of it
```

The look is yours: `--fill` on the input says how far it is filled, from 0% to 100%. For Undo there is `onEnd`: it comes once, when
the hand lets go.

`bindKnob` takes the same three things and gives the same back. Its look is in the style properties `--knob-size` (56px), `--knob-fill`,
`--knob-track`, `--knob-body` and `--knob-mark`. For frequencies, both take a scale, on which every octave is as wide as the others:

```ts
import { bindKnob, ratioScale } from "@signalsandsorcery/glyphwork";

// <input id="cutoff" type="range" min="20" max="20000" value="1000">
bindKnob(document.querySelector("#cutoff"), document.querySelector("#cutoffText"), {
  unit: "Hz",
  home: 1000,
  scale: ratioScale(20, 20000),
  onInput: (value) => console.log("the filter opens to", value),
});
```

With a scale the input itself goes from 0 to 1, so read the value from `onInput`. A scale of your own is `{ place(value), value(place) }`.
All three give back `remove()`, which stops listening and gives the input its own range again.

A fader with a level meter, for `<input id="level" type="range" min="-100" max="6" step="0.1" value="0">` and
`<canvas id="meter" style="width: 14px; height: 180px"></canvas>` side by side:

```ts
import { bindFader, bindMeter, FADER_CAP, levelScale } from "@signalsandsorcery/glyphwork";

const scale = levelScale(-100, 6); // fine near the top, coarse below
bindFader(document.querySelector("#level"), document.querySelector("#levelText"), {
  unit: "",
  format: (level) => (level <= -100 ? "off" : `${level.toFixed(1)} dB`),
  home: 0,
  scale,
  onInput: (level) => console.log("the track goes to", level),
});
// With the fader's scale and half of its cap free, 0 dB is at the same height on both.
const meter = bindMeter(document.querySelector("#meter"), { low: -100, high: 6, scale, inset: FADER_CAP / 2, label: "Level of the track" });
meter.show([{ peak: 0.5, rms: 0.2 }, { peak: 0.4, rms: 0.2 }]); // left and right; 1 is full level
```

The fader's look is in `--fader-width` (44px), `--fader-height` (180px), `--fader-cap`, `--fader-mark` and `--fader-track`, the meter's
in `--meter-average`, `--meter-peak`, `--meter-over` and `--meter-ground`. A press on the meter puts its lamp out.
A screen reader says the meter's `label` and its highest peak in decibels.

A pan control, for `<input id="pan" type="range" min="-100" max="100" value="0" aria-label="Pan">` and an `<output id="panText">`:

```ts
import { bindPan } from "@signalsandsorcery/glyphwork";

const pan = bindPan(document.querySelector("#pan"), document.querySelector("#panText"), {
  onInput: (place) => console.log(place), // -100 is left, 100 is right
});
pan.show(-30); // writes and speaks "left 30"
```

It is pulled sideways, finely with Shift, and holds on to the middle for a moment, so that the middle is easy to hit. A double press goes
there. It says a place and not a level: how loud each side gets for it is your mixer's rule. For other words give it a `format`. Its look is
in `--pan-width` (72px), `--pan-height` (24px, for a finger 44px), `--pan-fill`, `--pan-track`, `--pan-middle` and `--pan-mark`.

A transport display, in an empty `<div id="place"></div>`:

```ts
import { bindTransport } from "@signalsandsorcery/glyphwork";

const place = bindTransport(document.querySelector("#place"));
place.show({ bar: 9, beat: 1, seconds: 16.2 }); // 9.1  0:16
```

Call `show` for each picture of the screen: the page is touched only when a digit changes. Without `seconds` there is no time. A screen
reader reads "bar 9, beat 1, 0:16" when asked and does not count along; for other words give it a `format`. Font, size and colour are your
page's, and its two parts are `[data-part="place"]` and `[data-part="time"]`.

Rows of steps, for a drum machine or a sequencer, in an empty `<div id="steps"></div>`:

![Eight rows of sixteen steps with two buttons before each, and a light on the step that plays](docs/images/steps.png)

These are our [drum machine](https://signalsandsorcery.com/examples/drum-machine/)'s, in its own colours. The lamps over them are the page's.

```ts
import { bindSteps } from "@signalsandsorcery/glyphwork";

const steps = bindSteps(document.querySelector("#steps"), {
  rows: ["Kick", "Snare", "Hat"],
  steps: 16,
  beats: [0, 4, 8, 12],
  levels: ["off", "soft", "loud"], // without them a step is on or off
  onChange: (row, step, level) => console.log(row, step, level),
  onStroke: (phase) => console.log(phase), // "start" and "end": what lies between is one Undo
});
steps.set(0, 0, 2); // from your application: onChange does not hear of it
steps.light(4); // the step that plays; null puts the light out
```

A tap takes a step to its next level. A stroke gives every step it passes the level of its first one, and stays in its row; Escape puts
back what it changed. A finger that goes sideways draws, and one that goes up or down scrolls the page, so a finger's step changes when it
is lifted or moves sideways. The arrows, Home and End go from step to step, Space and Enter take the next level, a digit sets one, and Shift
with an arrow draws. A key that the steps use is not passed on to your page. If Space is Play there, `spaceAndDigits: false` leaves it and
the digits to you. The steps draw a change at once, and `set` corrects it if your application decides otherwise. `shape` changes the number
of steps and the beats.

A row can have buttons of your own before its steps, one that shuffles it or plays its sound: give `{ name: "Kick", head: [shuffle, play] }`
in place of the name. The left arrow leads to them from the first step, and what they do is yours.

No step is narrower than `--steps-min` (24px). A row that does not fit breaks into lines of one length, each beginning on a beat: 8 and 8 for
sixteen steps in 4/4, 4, 4 and 4 for twelve in 3/4. The look is in `--steps-height` (36px),
`--steps-on`, `--steps-off`, `--steps-beat` and `--steps-light`. What plays a pattern in time is your engine's work, and not this widget's.

Piano keys, in an empty `<div id="keys"></div>`:

```ts
import { bindKeyboard } from "@signalsandsorcery/glyphwork";

const keys = bindKeyboard(document.querySelector("#keys"), {
  low: 48, // MIDI numbers: 60 is middle C
  high: 84,
  onDown: (key, velocity) => console.log("down", key, velocity),
  onUp: (key) => console.log("up", key),
});
keys.show(64, true); // your application plays this one: it lights up
```

They are 110 pixels high and as wide as the element. Where the white keys would be narrower than `--key-min`, 40 pixels, a strip above
them moves along. The letters A to K play the white keys, W to U the black ones, and Z and X change the octave; `letters: false`
turns that off. A black key is 0.6 of a white one wide; `blackWidth: 0.75` makes it easier for a finger. Every key goes up when the window
loses the focus. Your own style for `b.black`, `b.down` and `b.lit` comes before theirs.

For a scale, write its names on the keys and mark them:

```ts
keys.label(61, "D♭"); // the same key is C♯ in another scale
keys.mark(61, true); // the class "marked"
keys.reveal(60, 67); // on a narrow screen: moves until these keys are in view
```

How a marked key looks is your page's. Give it a shape and not only a colour, so that it is seen by who sees no colours, too:

```css
#keys b.marked { flex-direction: column; justify-content: flex-end; align-items: center; }
#keys b.marked::before { content: "●"; font-size: 8px; }
```

With the option `markedAs: "in the scale"` a screen reader says "D flat 4, in the scale" when the arrow keys come to it.

A line view, in `<canvas id="curve" aria-label="The filter's curve" role="img" style="width: 320px; height: 120px"></canvas>`:

```ts
import { bindLine, ratioScale } from "@signalsandsorcery/glyphwork";

const place = ratioScale(20, 20000).place;
const curve = bindLine(document.querySelector("#curve"), {
  low: -48,
  high: 24,
  zero: 0, // a base line
  marks: [100, 1000, 10000].map(place), // thin upright lines
});
curve.show(new Float32Array(300)); // as often as you like: it draws once for each picture of the screen
```

Its colours are the style properties `--line` and `--line-grid`.

A piano roll, in an empty `<div id="roll" style="height: 400px"></div>`. It changes no note itself: it says what the person does, your
application makes the edit, and `show` draws the result.

```ts
import { bindPianoRoll } from "@signalsandsorcery/glyphwork";

let notes = [{ id: 1, start: 0, length: 480, key: 60, velocity: 100 }];
const show = () => roll.show({ notes, length: 7680, beat: 480, beats: 4 }); // times in ticks, here 480 to a beat
const roll = bindPianoRoll(document.querySelector("#roll"), {
  add: (note) => { notes = [...notes, { ...note, id: Math.max(0, ...notes.map(({ id }) => id)) + 1, velocity: 100 }]; show(); },
  select: (ids) => roll.choose(ids),
  tap: (key) => console.log(key === null ? "silence" : `let key ${key} be heard`),
  seek: (tick) => roll.mark(tick),
  // A change under the hand: grab once, then drag, stretch or bend with how far it is from there, then drop or cancel.
  grab: () => true,
  drag: (ticks, keys) => console.log("the chosen notes, moved by", ticks, keys),
  stretch: (ticks) => console.log("longer by", ticks),
  bend: (velocity) => console.log("louder by", velocity),
  drop: () => console.log("one step for Undo"),
  cancel: () => console.log("back to where it was"),
  remove: () => console.log("the chosen notes go"),
});
roll.setGrid(120);
show();
```

Its colours are style properties of the element: `--roll-note`, `--roll-chosen`, `--roll-ground` and more, named in the source. Two fingers
move and zoom, the wheel scrolls, with Ctrl it zooms the time and with Alt the keys. Arrows, Enter, Escape and Delete do all of it without a mouse.

A lane for a curve over time, such as a filter that opens over two bars, in an empty `<div id="lane" style="height: 120px"></div>`. Like the
piano roll it changes nothing itself:

```ts
import { bindCurve, ratioScale } from "@signalsandsorcery/glyphwork";

let points = [{ id: 1, at: 0, value: 200 }, { id: 2, at: 3840, value: 8000 }]; // from left to right
const show = () => lane.show({ points, trace: points.map(({ value }) => value), length: 7680, beat: 480, beats: 4 });
const lane = bindCurve(document.querySelector("#lane"), {
  add: (at, value) => { const id = Date.now(); points = [...points, { id, at, value }].sort((a, b) => a.at - b.at); show(); return id; },
  grab: () => true,
  move: (id, at, value) => { points = points.map((point) => (point.id === id ? { id, at, value } : point)); show(); },
  drop: () => console.log("one step for Undo"),
  cancel: () => console.log("back to where it was"),
  remove: (id) => { points = points.filter((point) => point.id !== id); show(); },
  select: (id) => lane.choose(id),
}, { label: "Cutoff", scale: ratioScale(20, 20000), format: (value) => `${Math.round(value)} Hz` });
lane.setGrid(240);
show();
```

`trace` is what is drawn: the curve's values at even places from the beginning to the end, as many as you like. How one point leads to the
next is your engine's own rule, so let it say them. A press puts a point in, two presses on it take it out, and `playhead(at, value)` shows
what is heard. Its colours are `--curve-line`, `--curve-point`, `--curve-chosen`, `--curve-head`, `--curve-ground` and more.

A recording, in an empty `<div id="wave" style="height: 160px"></div>`:

```ts
import { bindWaveform, downsamplePeaks, type Wave } from "@signalsandsorcery/glyphwork";

const samples = Float32Array.from({ length: 480000 }, (_, n) => Math.sin(n / 40) * Math.exp(-(n % 48000) / 9000)); // ten seconds at 48,000 Hz
const wave = bindWaveform(document.querySelector("#wave"), {
  seek: (frame) => wave.playhead(frame),
  stretch: (marked) => wave.mark(marked), // two frames, or null
  drop: () => console.log("the hand let go: repeat this stretch"),
}, { label: "Place in the recording", format: (frame) => `${Math.floor(frame / 48000)} s` });
const recording: Wave = {
  frames: samples.length,
  step: 48000, // what an arrow key moves
  peaks: (from, to, columns) => downsamplePeaks(samples.subarray(from, to), columns).flatMap(({ min, max }) => [min, max]),
};
wave.show(recording);
```

A press goes to a place, a drag marks a stretch, and its edges can be moved. With Shift a press moves one end, and the hand goes on from there. The arrows go along, with Shift they mark, and Escape takes
the stretch away. Your application holds the zoom: `look(from, to)` shows those frames. It is asked for `peaks` when the picture has to
change and not while it plays, so take them from a file of peaks if the recording is long. With `channels: 2` it shows two waves, the
first one on top, and asks `peaks(from, to, columns, channel)` for each. Its colours are `--wave-line`, `--wave-head`,
`--wave-stretch`, `--wave-pointer`, and `--wave-played` if what has been heard has a colour of its own.

It can also be divided into parts, such as the takes that a recording was put together from. Each may have a colour, a name and a wave of
its own, and the cuts between them can be pulled:

```ts
const parts = [{ from: 0, colour: "#74aaf4", name: "A" }, { from: 192000, colour: "#ecc65c", name: "B" }];
const best = bindWaveform(document.querySelector("#best"), {
  seek: (frame) => best.playhead(frame),
  cut: (n, frame) => { parts[n].from = frame; best.divide(parts); }, // `drop` when the hand lets go, `cancel` to put it back
}, { label: "The best of both", format: (frame) => `${Math.floor(frame / 48000)} s` });
best.show(recording); // as above; a part with a `wave` shows that one instead
best.divide(parts);
```

Alt and an arrow move the cut nearest to the play head by a tenth of `step`, and a screen reader hears where it is.
Your application says what a cut may do: one that must stay between its neighbours is held there by `cut`.

Where the wave is only looked at, in a list or on a card, take the picture, for `<canvas id="small" style="width: 160px; height: 32px"></canvas>`:

```ts
import { bindWaveformDisplay } from "@signalsandsorcery/glyphwork";

const small = bindWaveformDisplay(document.querySelector("#small"), { label: "Take 3", bar: 2 });
small.show(recording); // the same as above, or null
```

It takes no press, no key and no focus. Without a `label` a screen reader passes it by, which is right where the name stands beside it.
Its colour is `--wave-line`; after you change it, call `refresh`.

Handles with names lie over a wave: a sample's start and end, its loop, a fade. The wave is in an element of its own inside of theirs, for
`<div id="sample" style="height: 160px"><canvas id="sound" style="width: 100%; height: 100%"></canvas></div>`:

```ts
import { bindWaveformHandles } from "@signalsandsorcery/glyphwork";

let places = { start: 0, end: 480000, loop: 96000 };
let before = places;
const show = () => handles.show([
  { id: "start", name: "Start", at: places.start },
  { id: "end", name: "End", at: places.end, side: "before" }, // its grip lies on this side of its line
  { id: "loop", name: "Loop start", at: places.loop, grip: "bottom", colour: "#7fd1a2" },
], 480000);
const handles = bindWaveformHandles(document.querySelector("#sample"), {
  grab: () => { before = places; },
  move: (id, frame) => { places = { ...before, [id]: frame }; show(); }, // what one may do, and which it pushes, is yours to say
  drop: (id) => console.log("one step for Undo", id),
  cancel: () => { places = before; show(); },
}, { format: (frame) => `${(frame / 48000).toFixed(3)} s`, step: 480 });
show();
```

The Tab key goes from handle to handle, and a screen reader says the name and the place. An arrow moves a handle by `step`, with Shift by a
tenth of it, Page Up and Page Down by ten, and Home and End go to the ends. Escape puts back what the hand has moved. Between the handles a
press goes to the wave, so `bindWaveform` works there too. If you zoom, give `look(from, to)` to both. A handle out of view can still be reached
with Tab: `reveal(id, frame)` tells you, so that you can show it. The colour is each handle's `colour`, or `--wave-handle`.

### In a page without a bundler

[`dist/glyphwork.js`](dist/glyphwork.js) is all of it as one plain script, with everything on the object `Glyphwork`:

```html
<script src="glyphwork.js"></script>
<script>
  const tempo = Glyphwork.bindSlider(document.querySelector("#tempo"), document.querySelector("#tempoText"), {
    unit: "bpm",
    onInput: (value) => console.log(value),
  });
</script>
```

If a page needs one or two widgets, take them from [`dist/parts`](dist/parts) instead: a file for each widget, with everything that
widget needs. The files add up on the same object, in any order:

```html
<script src="parts/knob.js"></script>
<script src="parts/meter.js"></script>
```

Take all parts of a page from the same commit, and don't edit them: `scripts/build.mjs` writes them from `src/`.

Helpers and widgets take display data in and give editing intentions out. The piano roll doesn't change notes itself: it says "move
these notes by one beat", and your application (or an adapter over
[Grimoire](https://github.com/signalsandsorcery/grimoire-daw-engine)'s protocol) turns that into an edit.

## Design principles

- **Data in, intentions out.** Widgets hold no engine state, so they work with Grimoire, with another engine, or with
  no engine at all.
- **Smooth at display rate.** Meters and waveforms read prepared data and draw without blocking, so a busy engine
  doesn't make the interface stutter.
- **Accessible.** Keyboard control, focus and screen reader labels are part of each widget, not an afterthought.
- **Themeable.** Colours, sizes and fonts are tokens you set.
- **No global state.** Each widget is configured by its props.
- **Headless-friendly.** Every action a widget offers maps to a protocol call, so nothing is only possible with a
  mouse.
- **Platforms.** The TypeScript primitives target browser-based interfaces, including Electron and Tauri hosts.

## How it fits

Glyphwork is in the "extend and display" row of Signals & Sorcery, beside
[Familiar](https://github.com/signalsandsorcery/familiar-plugin-sdk). It needs no other component to run. With the rest of
Signals & Sorcery, its meters show the levels that the application gives them, its waveforms draw [Scriptorium](https://github.com/signalsandsorcery/scriptorium-audio-media)'s peaks, and its edits go
through Grimoire's protocol. Familiar panels use it for their controls.

What Glyphwork deliberately doesn't do:

- **No audio.** It never processes or plays sound.
- **No application framework.** It is widgets, not a layout system or a state manager.
- **No engine logic.** It doesn't decide what an edit means; it only reports what the user did.

## The Signals & Sorcery components

Signals & Sorcery is a platform for creating and playing interactive music
([signalsandsorcery.com](https://signalsandsorcery.com)). An artist writes a song in Lab, the desktop app, or in
[Web Lab](https://signalsandsorceryapi.com/lab/), its edition for the browser. Web Lab exports it as one `.sasplay` file or
publishes it, and a listener chooses a path through it in the Minstrel player. Lab's current installers export linear audio;
their interactive export is in the source and comes with a later release.

The apps are built from the open-source components below. Each one is useful on its own, and together they make a
complete engine for audio applications and DAWs. Components meet at small published interfaces (traits, plain data
types, a wire protocol and documented file formats), never at each other's internals, so any one of them can be
replaced by another crate or by your own code.

| Component | Repository | Role |
|---|---|---|
| [Runecraft](https://signalsandsorcery.com/components/runecraft-audio-core/) | [runecraft-audio-core](https://github.com/signalsandsorcery/runecraft-audio-core) | Shared contracts, realtime safety, process isolation and realtime-safe logging: the floor every other component stands on |
| [Orrery](https://signalsandsorcery.com/components/orrery-musical-time/) | [orrery-musical-time](https://github.com/signalsandsorcery/orrery-musical-time) | Tempo and meter, transports, bar, beat and sample maths, timed MIDI |
| [Summoner](https://signalsandsorcery.com/components/summoner-plugin-host/) | [summoner-plugin-host](https://github.com/signalsandsorcery/summoner-plugin-host) | Out-of-process VST3 and Audio Unit plugin hosting with crash isolation |
| [Aethergate](https://signalsandsorcery.com/components/aethergate-audio-platform/) | [aethergate-audio-platform](https://github.com/signalsandsorcery/aethergate-audio-platform) | Audio devices: CoreAudio, cpal, WASAPI and simulated devices |
| [Leyline](https://signalsandsorcery.com/components/leyline-audio-graph/) | [leyline-audio-graph](https://github.com/signalsandsorcery/leyline-audio-graph) | A realtime audio graph with delay compensation and frame-timed events |
| [Cantrips](https://signalsandsorcery.com/components/cantrips-audio-dsp/) | [cantrips-audio-dsp](https://github.com/signalsandsorcery/cantrips-audio-dsp) | Effects, a sampler, time-stretch, meters and a synth kit, on plain audio buffers |
| [Scriptorium](https://signalsandsorcery.com/components/scriptorium-audio-media/) | [scriptorium-audio-media](https://github.com/signalsandsorcery/scriptorium-audio-media) | WAV, AIFF, FLAC and MIDI files, crash-safe recording, streaming from disk and a sample store |
| [Tapestry](https://signalsandsorcery.com/components/tapestry-session-model/) | [tapestry-session-model](https://github.com/signalsandsorcery/tapestry-session-model) | A crash-safe project store (tracks, clips, scenes and undo planned) |
| [Procession](https://signalsandsorcery.com/components/procession-timeline-engine/) | [procession-timeline-engine](https://github.com/signalsandsorcery/procession-timeline-engine) | What plays in each block: regions, notes, automation, launches |
| [Grimoire](https://signalsandsorcery.com/components/grimoire-daw-engine/) | [grimoire-daw-engine](https://github.com/signalsandsorcery/grimoire-daw-engine) | The assembled engine and its headless JSON-RPC protocol |
| [Familiar](https://signalsandsorcery.com/components/familiar-plugin-sdk/) | [familiar-plugin-sdk](https://github.com/signalsandsorcery/familiar-plugin-sdk) | Extension SDK: processors, instruments and panel permission checks (next: a panel API) |
| [Glyphwork](https://signalsandsorcery.com/components/glyphwork-audio-ui/) | [glyphwork-audio-ui](https://github.com/signalsandsorcery/glyphwork-audio-ui) | Audio widgets for web pages: knobs, faders, meters, piano keys, a piano roll, waveforms |

The interactive side has its own repositories.
[Wayfinder](https://github.com/signalsandsorcery/wayfinder-interactive-music) chooses and times the change from one
part of a song to the next, [Minstrel](https://github.com/signalsandsorcery/minstrel-audio-player) is the player,
a developer preview, and the [`.sasplay` contract](https://github.com/signalsandsorcery/runepact-contract) defines the file
between them.

Dependencies point down, never up. A component may depend on components in the rows below it, never on one above
it, and most need far less than everything below them.

```text
Extend and display   Familiar, Glyphwork
The engine           Grimoire
Musical structure    Tapestry, Procession
Signal flow          Leyline
Sound and devices    Cantrips, Scriptorium, Aethergate, Summoner
The floor            Runecraft, Orrery
```

## Questions, bugs and changes

Ask in [Discussions](https://github.com/orgs/signalsandsorcery/discussions). Report a bug in [this repository's issues](https://github.com/signalsandsorcery/glyphwork-audio-ui/issues).
Before you send a change, read [how to contribute](https://github.com/signalsandsorcery/.github/blob/main/CONTRIBUTING.md). A security problem goes by
[this way](https://github.com/signalsandsorcery/.github/blob/main/SECURITY.md), not into an issue.

## Licence

MIT. See [LICENSE](LICENSE).
