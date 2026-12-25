/** A view of a recording: its wave, a stretch that a hand marks, a play head, and parts with colours and cuts between them. */

export interface Wave {
  /** How long it is. */
  frames: number;
  /** How many frames an arrow key moves: those of a second, or of a beat. */
  step: number;
  /**
   * The lowest and the highest sample in each of `columns` equal parts between two frames: low, high, low, high. It is asked when the
   * wave is shown and when the view or the size changes, not for each picture while it plays. `channel` counts from 0; it is asked
   * for one after the other, and what it gave for the one before is not looked at again.
   */
  peaks(from: number, to: number, columns: number, channel: number): ArrayLike<number>;
  /** How many channels it shows, the first one on top: 1. */
  channels?: number;
  /** The sample value at the upper edge: 1. A quiet recording fills the height with its own loudest sample here. */
  top?: number;
}

/** Two frames, the smaller one first. */
export type Stretch = readonly [from: number, to: number];

/** A part of the view, from `from` to where the next one begins. */
export interface Part {
  from: number;
  /** The colour of its wave and, paler, of its ground. Without one it looks as if it were no part. */
  colour?: string;
  /** What is seen here instead of the wave of `show`: another take, for example, as long as that one. Give the same object again, and it is not read again. */
  wave?: Wave;
  /** A letter or a word in its corner, if there is room. A screen reader hears it with the place. */
  name?: string;
}

/** What a hand asks for. The view changes nothing itself: your application does, and calls `playhead` or `mark`. */
export interface WaveformHandlers {
  /** A press on a place, or an arrow key. */
  seek(frame: number): void;
  /** The stretch that is marked now, while the hand still moves, or null for none, and the end of it that stays. Without this handler nothing can be marked. */
  stretch?(marked: Stretch | null, stays?: number): void;
  /** The cut before part `n` is to be at `frame`, while the hand still moves. `n` is the number from when the hand came, also if your application has fewer parts by now. Without this handler no cut can be moved. */
  cut?(n: number, frame: number): void;
  /** The hand lets go: the stretch, or the cut, is what it is now. */
  drop?(): void;
  /** The stretch, or the cut, from before the hand came is to be put back. */
  cancel?(): void;
}

export interface WaveformOptions {
  label: string;
  /** A place in words, such as "0:12". A screen reader hears it, so it should not change with every frame. */
  format: (frame: number) => string;
  /** The place of a cut that was moved with the keys, in words: `format`, if you do not say. A tenth of an arrow key's step should show. */
  formatCut?: (frame: number) => string;
  /** Draws bars that are so many pixels wide, with half of it between them. Without it there is one for each dot of the screen. */
  bar?: number;
}

export interface Waveform {
  /** Shows this wave, whole, and a hand that marks lets go. Null: an empty view. With the same object again its samples are read anew, and what is in view stays. */
  show(wave: Wave | null): void;
  /** Shows the frames between these two, as large as the view. Your application holds the zoom. */
  look(from: number, to: number): void;
  /** Shows this stretch. With Shift a press moves one end of it, and the hand goes on from there. `stays` is the end, or without a stretch the place, that stays then. If you do not say, it is the end farther from the hand, or the play head. */
  mark(stretch: Stretch | null, stays?: number): void;
  /** Shows these parts, the first one first. What lies before them is the wave as it is. */
  divide(parts: readonly Part[]): void;
  playhead(frame: number | null): void;
  remove(): void;
}

const STILL_PX = 6;
const [MOUSE, FINGER] = [8, 24];
const COLOURS = { line: "#aab7c6", played: "", stretch: "#8db4ee", head: "#ffb765", cut: "#f2f4f6", pointer: "#ffffff66" };

/**
 * Makes `host` a view of a wave. Its colours are style properties of the host: `--wave-line`, `--wave-stretch`, `--wave-head`,
 * `--wave-cut`, `--wave-pointer`, and `--wave-played` if what lies before the head has one of its own. The ground is the host's own background.
 */
export function bindWaveform(host: HTMLElement, on: WaveformHandlers, options: WaveformOptions): Waveform {
  const { label, format, formatCut = format, bar = 0 } = options;
  const page = host.ownerDocument;
  const window = page.defaultView!;
  const canvas = page.createElement("canvas");
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" });
  canvas.setAttribute("aria-hidden", "true");
  // A finger that goes up or down scrolls the page. The browser then takes the finger away, and nothing has happened.
  host.style.touchAction = "pan-y";
  host.style.userSelect = host.style.webkitUserSelect = "none";
  host.tabIndex = 0;
  host.setAttribute("role", "slider");
  host.setAttribute("aria-label", label);
  if (on.cut) host.setAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight");
  host.append(canvas);

  let wave: Wave | null = null;
  let view: Stretch = [0, 1];
  let marked: Stretch | null = null;
  let stays: number | undefined;
  let parts: readonly Part[] = [];
  /** Where the cut is that the keys move, until Alt is let go. */
  let nudged: number | null = null;
  let head: number | null = null;
  let pointer: number | null = null; // where the mouse is, in pixels

  const xOf = (frame: number, width: number): number => ((frame - view[0]) / (view[1] - view[0])) * width;
  const inside = (frame: number): number => Math.min(wave!.frames, Math.max(0, Math.round(frame)));

  // ───────────── drawing ─────────────

  /** The wave does not change while it plays, so it is drawn once in each colour, on a canvas of its own. */
  let drawn = { key: "", pictures: new WeakMap<Wave, Map<string, HTMLCanvasElement>>() };
  const picture = (of: Wave, colour: string, width: number, height: number, dense: number): HTMLCanvasElement => {
    const key = [...view, width, height].join();
    if (drawn.key !== key) drawn = { key, pictures: new WeakMap() };
    if (!drawn.pictures.has(of)) drawn.pictures.set(of, new Map());
    const pictures = drawn.pictures.get(of)!;
    const already = pictures.get(colour);
    if (already) return already;
    const made = page.createElement("canvas");
    [made.width, made.height] = [width, height];
    drawWave(of, made.getContext("2d")!, colour, width, height, dense);
    pictures.set(colour, made);
    return made;
  };
  function drawWave(of: Wave, pen: CanvasRenderingContext2D, colour: string, width: number, height: number, dense: number): void {
    const { frames, peaks, top = 1, channels = 1 } = of;
    pen.fillStyle = pen.strokeStyle = colour;
    const [from, to] = [Math.max(0, Math.floor(view[0])), Math.min(frames, Math.ceil(view[1]))];
    const [left, right] = [xOf(from, width), xOf(to, width)];
    const wide = bar ? Math.max(1, Math.round(bar * dense)) : 1;
    const each = bar ? wide + Math.max(1, Math.round(wide / 2)) : 1;
    const columns = Math.floor((right - left) / each);
    if (to <= from || columns < 1) return;
    const lane = height / channels;
    for (let channel = 0; channel < channels; channel += 1) {
      const y = (sample: number): number => lane * (channel + 0.5) - (Math.min(top, Math.max(-top, sample)) / top) * (lane / 2 - dense);
      if (to - from < columns) {
        // So close that each sample has more than a column: a line through them.
        const samples = peaks.call(of, from, to, to - from, channel);
        pen.lineWidth = 1.5 * dense;
        pen.lineJoin = "round";
        pen.beginPath();
        for (let n = 0; n < to - from; n += 1) pen.lineTo(xOf(from + n + 0.5, width), y(samples[2 * n]));
        pen.stroke();
        // And a dot for each when there is room.
        const apart = (right - left) / (to - from);
        if (apart > 5 * dense) for (let n = 0; n < to - from; n += 1) {
          pen.beginPath();
          pen.arc(xOf(from + n + 0.5, width), y(samples[2 * n]), Math.min(apart / 5, 3 * dense), 0, 2 * Math.PI);
          pen.fill();
        }
        continue;
      }
      const values = peaks.call(of, from, to, columns, channel);
      for (let n = 0; n < columns; n += 1) {
        const [low, high] = [y(values[2 * n]), y(values[2 * n + 1])];
        const tall = Math.max(wide, dense, low - high);
        pen.fillRect(left + n * each, (low + high - tall) / 2, wide, tall);
      }
    }
  }

  let due = 0;
  const paint = (): void => {
    due ||= window.requestAnimationFrame(() => {
      due = 0;
      draw();
    });
  };
  function draw(): void {
    const dense = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(host.clientWidth * dense), Math.round(host.clientHeight * dense)];
    if (!width || !height) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const pen = canvas.getContext("2d")!;
    pen.clearRect(0, 0, width, height);
    if (!wave?.frames) return;
    // Each time, so that the page can change them while it plays.
    const style = window.getComputedStyle(host);
    const colour = (name: keyof typeof COLOURS): string => style.getPropertyValue(`--wave-${name}`).trim() || COLOURS[name];
    const thin = Math.max(1, Math.round(dense));
    const x = (frame: number): number => Math.round(Math.min(width, Math.max(0, xOf(frame, width))));
    const spans = [{ from: -Infinity }, ...parts].map((part: Part, n) => ({ ...part, left: n ? x(part.from) : 0, right: n < parts.length ? x(parts[n].from) : width }));
    pen.globalAlpha = 0.14;
    for (const { colour, left, right } of spans) {
      if (!colour || right <= left) continue;
      pen.fillStyle = colour;
      pen.fillRect(left, 0, right - left, height);
    }
    pen.globalAlpha = 1;
    if (marked) {
      const [from, to] = [xOf(marked[0], width), xOf(marked[1], width)];
      pen.fillStyle = colour("stretch");
      pen.globalAlpha = 0.2;
      pen.fillRect(from, 0, to - from, height);
      pen.globalAlpha = 1;
      for (const edge of [from, to - 2 * thin]) pen.fillRect(edge, 0, 2 * thin, height);
    }
    const at = head === null ? 0 : Math.round(Math.min(width, Math.max(0, xOf(head, width))));
    const played = colour("played") ? at : 0;
    const strip = (of: Wave, its: string, left: number, right: number): void => {
      if (right > left) pen.drawImage(picture(of, its, width, height, dense), left, 0, right - left, height, left, 0, right - left, height);
    };
    for (const { wave: of = wave, colour: its, left, right } of spans) {
      if (its) strip(of, its, left, right);
      else {
        strip(of, colour("played"), left, Math.min(right, played));
        strip(of, colour("line"), Math.max(left, played), right);
      }
    }
    pen.font = `600 ${13 * dense}px ${style.fontFamily}`;
    for (const { name, colour: its, left, right } of spans) {
      if (!name || pen.measureText(name).width + 14 * dense > right - left) continue;
      pen.fillStyle = its || colour("line");
      pen.fillText(name, left + 7 * dense, 16 * dense);
    }
    pen.fillStyle = colour("cut");
    if (on.cut) for (const { from } of parts) {
      if (from <= Math.max(0, view[0]) || from >= view[1]) continue;
      pen.fillRect(x(from), 0, thin, height);
      // Something that a thumb can find.
      pen.beginPath();
      pen.roundRect(x(from) - 4 * thin, height / 2 - 13 * dense, 9 * thin, 26 * dense, 4 * dense);
      pen.fill();
    }
    // The ends of the stretch have a grip, inside of it, if there is room for both.
    const [grip, tall] = [8 * dense, Math.min(height, 36 * dense)];
    const ends = marked && on.stretch ? marked.map((frame) => xOf(frame, width)) : [0, 0];
    pen.fillStyle = colour("stretch");
    if (ends[1] - ends[0] > 4 * grip) for (const left of [ends[0], ends[1] - grip]) {
      pen.beginPath();
      pen.roundRect(left, (height - tall) / 2, grip, tall, 3 * dense);
      pen.fill();
    }
    if (pointer !== null) {
      pen.fillStyle = colour("pointer");
      pen.fillRect(Math.round(pointer * dense), 0, thin, height);
    }
    if (head !== null && head >= view[0] && head <= view[1]) {
      pen.fillStyle = colour("head");
      pen.fillRect(Math.min(width - 2 * thin, Math.max(0, at - thin)), 0, 2 * thin, height);
    }
  }
  const watch = new window.ResizeObserver(paint);
  watch.observe(host);

  // ───────────── what is said ─────────────

  const say = (name: string, value: string): void => { if (host.getAttribute(name) !== value) host.setAttribute(name, value); };
  const tell = (): void => {
    const name = parts.filter(({ from }) => from <= (head ?? 0)).at(-1)?.name;
    const text = wave ? format(head ?? 0) + (name ? `, ${name}` : "") + (marked ? `, marked from ${format(marked[0])} to ${format(marked[1])}` : "") + (nudged === null ? "" : `, cut at ${formatCut(nudged)}`) : "empty";
    if (host.getAttribute("aria-valuetext") === text) return;
    say("aria-valuetext", text);
    say("aria-valuemin", "0");
    say("aria-valuemax", String(wave?.frames ?? 0));
    say("aria-valuenow", String(Math.round(head ?? 0)));
  };
  tell();

  // ───────────── hands ─────────────

  interface Hold {
    finger: number;
    x: number;
    /** The end that stays while the hand moves the other one. */
    from: number;
    /** From the edge that was taken to the hand, in frames. */
    off: number;
    edge: boolean;
    /** The part whose beginning was taken, or -1. */
    cut: number;
    moved: boolean;
  }
  let hold: Hold | null = null;

  const pixel = (event: { clientX: number }): number => event.clientX - host.getBoundingClientRect().left;
  const frameAt = (x: number): number => view[0] + (x / Math.max(1, host.clientWidth)) * (view[1] - view[0]);
  /** The edge of the stretch that is under the hand: 0, 1, or -1 for none. */
  const edgeAt = (x: number, reach: number): number => {
    if (!marked || !on.stretch) return -1;
    const far = marked.map((frame) => Math.abs(xOf(frame, host.clientWidth) - x));
    const near = far[1] <= far[0] ? 1 : 0;
    return far[near] <= reach ? near : -1;
  };
  /** The cut that is under the hand: the number of the part after it, or -1. */
  const cutAt = (x: number, reach: number): number => {
    let [near, least] = [-1, reach];
    if (on.cut) parts.forEach(({ from }, n) => {
      const far = Math.abs(xOf(from, host.clientWidth) - x);
      if (from > 0 && far <= least) [near, least] = [n, far];
    });
    return near;
  };
  const taken = (x: number, reach: number): boolean => edgeAt(x, reach) >= 0 || cutAt(x, reach) >= 0;
  const reachOf = (event: PointerEvent): number => (event.pointerType === "mouse" ? MOUSE : FINGER);
  const between = (a: number, b: number): Stretch => (a < b ? [a, b] : [b, a]);

  const down = (event: PointerEvent): void => {
    if (event.button || hold || !wave?.frames) return;
    const x = pixel(event);
    const edge = edgeAt(x, reachOf(event));
    const cut = edge < 0 ? cutAt(x, reachOf(event)) : -1;
    host.setPointerCapture(event.pointerId);
    const at = frameAt(x);
    const far = marked ? marked[at - marked[0] < marked[1] - at ? 1 : 0] : head ?? 0;
    const more = event.shiftKey && cut < 0 && Boolean(on.stretch); // the hand has moved already: from the end that stays to here
    const from = edge >= 0 ? marked![1 - edge] : inside(more ? stays ?? far : at);
    const off = edge >= 0 ? marked![edge] - frameAt(x) : cut >= 0 ? parts[cut].from - frameAt(x) : 0;
    hold = { finger: event.pointerId, x, from, off, edge: edge >= 0, cut, moved: more };
    if (more) on.stretch!(between(from, inside(at + off)), from);
  };
  const move = (event: PointerEvent): void => {
    const x = pixel(event);
    if (event.pointerType === "mouse") {
      pointer = x;
      host.style.cursor = hold?.edge || (hold?.cut ?? -1) >= 0 || taken(x, MOUSE) ? "ew-resize" : "";
      paint();
    }
    if (hold?.finger !== event.pointerId || (hold.cut < 0 && !on.stretch) || !wave) return;
    if (!hold.moved && Math.abs(x - hold.x) < STILL_PX) return;
    hold.moved = true;
    const to = inside(frameAt(x) + hold.off);
    if (hold.cut >= 0) on.cut!(hold.cut, to);
    else on.stretch!(between(hold.from, to), hold.from);
  };
  const up = (event: PointerEvent): void => {
    if (hold?.finger !== event.pointerId) return;
    const { moved } = hold;
    hold = null;
    if (event.type !== "pointerup") { if (moved) on.cancel?.(); }
    else if (moved) on.drop?.();
    else if (wave) on.seek(inside(frameAt(pixel(event))));
  };
  const leave = (): void => { pointer = null; paint(); };
  /** The browser asks before the first move whether the page may scroll: not with an edge under the finger. */
  const touch = (event: TouchEvent): void => {
    if (event.cancelable && event.touches.length === 1 && taken(pixel(event.touches[0]), FINGER)) event.preventDefault();
  };

  // ───────────── keys ─────────────

  /** The end that stays while Shift and the arrows move the other one, and the stretch that they have made. */
  let anchor: { from: number; to: number } | null = null;
  /** The cut that is nearest to a frame, or undefined. */
  const cutBy = (frame: number): Part | undefined => {
    const far = (part: Part): number => Math.abs(part.from - frame);
    return parts.filter(({ from }) => from > 0).sort((a, b) => far(a) - far(b))[0];
  };
  /** Alt and an arrow: the cut nearest to the play head goes a tenth of a step. The same one stays taken until Alt is let go. */
  const nudge = (event: KeyboardEvent): void => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const cut = cutBy(nudged ?? head ?? 0);
    if (!way || !on.cut || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Also without a cut: a browser goes back a page with these keys.
    event.preventDefault();
    event.stopPropagation();
    if (!cut || hold) return; // a hand has one already
    const to = inside(cut.from + way * Math.max(1, Math.round(wave!.step / 10)));
    on.cut(parts.indexOf(cut), to);
    on.drop?.();
    nudged = cutBy(to)?.from ?? null; // where your application let it go
    tell();
  };
  const keydown = (event: KeyboardEvent): void => {
    if (event.altKey && wave?.frames) return nudge(event);
    if (event.ctrlKey || event.metaKey || event.altKey || !wave?.frames) return;
    const { step } = wave;
    const by = { ArrowLeft: -step, ArrowRight: step, PageDown: -10 * step, PageUp: 10 * step }[event.key];
    const end = { Home: 0, End: wave.frames }[event.key];
    if (event.key === "Escape") {
      if (hold) {
        const { moved } = hold;
        hold = null;
        if (moved) on.cancel?.();
      } else if (marked && on.stretch) {
        anchor = null;
        on.stretch(null);
        on.drop?.();
      } else return;
    } else if (by === undefined && end === undefined) return;
    else if (event.shiftKey && on.stretch) {
      anchor ??= { from: inside(head ?? 0), to: inside(head ?? 0) };
      anchor.to = inside(end ?? anchor.to + by!);
      on.stretch(anchor.from === anchor.to ? null : between(anchor.from, anchor.to), anchor.from);
      on.drop?.();
    } else {
      anchor = null;
      on.seek(inside(end ?? (head ?? 0) + by!));
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const keyup = (event: KeyboardEvent): void => {
    if (event.key === "Shift") anchor = null;
    if (event.key === "Alt") release();
  };
  const release = (): void => { nudged = null; tell(); };
  const blur = (): void => { anchor = null; release(); };

  const listeners: [string, (event: never) => void][] = [
    ["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["lostpointercapture", up], ["pointerleave", leave],
    ["touchstart", touch], ["keydown", keydown], ["keyup", keyup], ["blur", blur],
  ];
  for (const [name, listener] of listeners) host.addEventListener(name, listener as EventListener, { passive: false });

  return {
    show(next) {
      if (next !== wave) {
        view = [0, next?.frames || 1];
        hold = anchor = nudged = null; // the hand was on the one before
        stays = undefined;
      }
      wave = next;
      drawn.key = "";
      tell();
      paint();
    },
    look(from, to) { if (to > from) view = [from, to]; paint(); },
    mark(stretch, end) { marked = stretch; stays = end; tell(); paint(); },
    divide(next) { parts = next; tell(); paint(); },
    playhead(frame) { head = frame; tell(); paint(); },
    remove() {
      watch.disconnect();
      window.cancelAnimationFrame(due);
      for (const [name, listener] of listeners) host.removeEventListener(name, listener as EventListener);
      canvas.remove();
    },
  };
}
