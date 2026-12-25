/** Rows of steps for a pattern: tapped, or drawn over with one stroke. */

export interface StepsOptions {
  /** A name for each row: "Kick". One name makes one row. */
  rows: string[];
  /** How many steps a row has. */
  steps: number;
  /** The steps on which a beat begins, counted from 0: they get the class `beat`. */
  beats?: number[];
  /** What a step can be, from off to loudest, in the words a screen reader says. Two make a plain row of on and off. */
  levels?: string[];
  /** A hand gave a step this level. In a stroke it comes once for each step that changes. */
  onChange: (row: number, step: number, level: number, event: Event) => void;
  /** Before the first change of a tap, a stroke or a key, and after the last: what lies between is one Undo. */
  onStroke?: (phase: "start" | "end") => void;
}

export interface Steps {
  /** Gives a step a level from your application: `onChange` does not hear of it. */
  set(row: number, step: number, level: number): void;
  /** Lights the step that plays in every row; `null` puts the light out. A screen reader hears nothing of it. */
  light(step: number | null): void;
  /** Another number of steps, or other beats. Steps that are taken away keep their levels until they come back. */
  shape(shape: { steps?: number; beats?: number[] }): void;
  /** Moves the keyboard to a step. */
  focus(row: number, step: number): void;
  /** Takes the steps off their element. */
  remove(): void;
}

const STYLE = `
:where([data-glyphwork="steps"]) { display: grid; gap: 10px; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
:where([data-glyphwork="steps"] [role="row"]) { display: grid; gap: 4px; }
:where([data-glyphwork="steps"] .cells) { display: grid; touch-action: pan-y; cursor: pointer; }
:where([data-glyphwork="steps"] .cells b) { height: var(--steps-height, 36px); margin: 1px; border-radius: 4px; background: linear-gradient(to top, var(--steps-on, #ffb765) var(--level), var(--steps-off, #8884) 0); }
:where([data-glyphwork="steps"] .cells b.beat) { box-shadow: inset 0 2px var(--steps-beat, #929ba6); }
:where([data-glyphwork="steps"] .cells b.lit) { outline: 2px solid var(--steps-light, #78b9c4); }
:where([data-glyphwork="steps"] .cells b:focus-visible) { outline: 3px solid; }
`;
/** How far a finger goes sideways before it draws. Until then it may be on its way to scroll the page. */
const SIDEWAYS = 6;

/**
 * Fills `element` with a row of steps for each name. No step is narrower than `--steps-min`, 24px: if they do not fit, each row breaks
 * into halves, quarters and so on. The steps are `b` elements with the classes `beat` and `lit` and their level in `data-level`; any
 * rule of the page's own style comes before the ones here.
 */
export function bindSteps(element: HTMLElement, options: StepsOptions): Steps {
  const { rows, levels = ["off", "on"], onChange, onStroke } = options;
  let { steps, beats = [] } = options;
  const page = element.ownerDocument;
  const window = page.defaultView!;
  const make = (tag: string, into: HTMLElement): HTMLElement => {
    const made = page.createElement(tag);
    into.append(made);
    return made;
  };
  element.dataset.glyphwork = "steps";
  element.setAttribute("role", "grid");
  if (!element.hasAttribute("aria-label")) element.setAttribute("aria-label", "Steps");
  const style = make("style", element);
  style.textContent = STYLE;
  const lines = rows.map((name) => {
    const line = make("div", element);
    line.setAttribute("role", "row");
    const title = make("span", line);
    title.setAttribute("role", "rowheader");
    title.textContent = name;
    const box = make("div", line);
    box.className = "cells";
    box.setAttribute("role", "presentation");
    return { name, line, box, cells: [] as HTMLElement[], levels: [] as number[] };
  });

  // ───────────── what is drawn ─────────────

  /** The one step that Tab goes to, how many steps lie side by side, and the step that plays. */
  let at = { row: 0, step: 0 };
  let across = steps;
  let lit: number | null = null;
  const draw = (row: number, step: number): void => {
    const { name, cells, levels: has } = lines[row];
    const cell = cells[step];
    if (!cell) return;
    const level = has[step] ?? 0;
    cell.dataset.level = `${level}`;
    cell.style.setProperty("--level", `${(100 * level) / (levels.length - 1)}%`);
    cell.setAttribute("aria-label", `${name}, step ${step + 1}, ${levels[level]}`);
  };
  const light = (step: number | null): void => {
    for (const { cells } of lines) {
      if (lit !== null) cells[lit]?.classList.remove("lit");
      if (step !== null) cells[step]?.classList.add("lit");
    }
    lit = step;
  };
  const focus = (row: number, step: number, take = true, preventScroll = false): void => {
    const last = lines[at.row].cells[at.step];
    if (last) last.tabIndex = -1;
    at = { row, step };
    const cell = lines[row].cells[step];
    cell.tabIndex = 0;
    if (take) cell.focus({ preventScroll });
  };
  const measure = (): void => {
    const { box } = lines[0];
    const least = parseFloat(window.getComputedStyle(element).getPropertyValue("--steps-min")) || 24;
    across = steps;
    while (box.clientWidth / across < least && across % 2 === 0) across /= 2;
    for (const line of lines) line.box.style.gridTemplateColumns = `repeat(${across}, minmax(0, 1fr))`;
  };
  const build = (): void => {
    const held = lines[at.row].cells[at.step] === page.activeElement && page.activeElement !== null;
    lines.forEach(({ box, cells }, row) => {
      for (const cell of cells.splice(steps)) cell.remove();
      while (cells.length < steps) {
        const cell = make("b", box);
        cell.setAttribute("role", "gridcell");
        cell.tabIndex = -1;
        cells.push(cell);
        draw(row, cells.length - 1);
      }
      cells.forEach((cell, step) => cell.classList.toggle("beat", beats.includes(step)));
    });
    focus(at.row, Math.min(at.step, steps - 1), held && at.step >= steps);
    light(lit);
    measure();
  };

  // ───────────── hands ─────────────

  /** The stroke under way: its row, the level it gives, where it is, and what the steps were before it. */
  let stroke: { row: number; level: number; step: number; was: Map<number, number> } | null = null;
  const change = (row: number, step: number, level: number, event: Event): void => {
    const { levels: has } = lines[row];
    if ((has[step] ?? 0) === level) return;
    if (stroke && !stroke.was.size) onStroke?.("start");
    if (stroke && !stroke.was.has(step)) stroke.was.set(step, has[step] ?? 0);
    has[step] = level;
    draw(row, step);
    onChange(row, step, level, event);
  };
  const next = (row: number, step: number): number => ((lines[row].levels[step] ?? 0) + 1) % levels.length;
  const begin = (row: number, step: number, level: number, event: Event): void => {
    stroke = { row, level, step, was: new Map() };
    change(row, step, level, event);
  };
  /** Draws up to this step. A fast hand is seen only here and there: the steps between belong to it too. */
  const paint = (step: number, event: Event): void => {
    while (stroke && stroke.step !== step) {
      stroke.step += Math.sign(step - stroke.step);
      change(stroke.row, stroke.step, stroke.level, event);
    }
  };
  const end = (): void => {
    const drew = stroke?.was.size;
    stroke = null;
    if (drew) onStroke?.("end");
  };
  /** The step of a row under a pointer, or the nearest one. A stroke stays in the line where it began, and so asks for that `line`. */
  const under = (row: number, event: PointerEvent, line?: number): number => {
    const box = lines[row].box.getBoundingClientRect();
    const deep = Math.ceil(steps / across);
    const place = (part: number, of: number): number => Math.min(of - 1, Math.max(0, Math.floor(part * of)));
    const down = line ?? place((event.clientY - box.top) / box.height, deep);
    return Math.min(steps - 1, down * across + place((event.clientX - box.left) / box.width, across));
  };
  /** The pointer that is down. A finger draws nothing until it goes sideways or up again. */
  let hand: { id: number; row: number; event: PointerEvent } | null = null;
  const down = (event: PointerEvent): void => {
    const row = lines.findIndex(({ box }) => box.contains(event.target as Node));
    if (row < 0 || event.button || hand) return;
    hand = { id: event.pointerId, row, event };
    const step = under(row, event);
    // The browser would take the focus to what was pressed only if that were a button.
    event.preventDefault();
    focus(row, step, true, true);
    lines[row].box.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse") begin(row, step, next(row, step), event);
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== hand?.id) return;
    if (!stroke && Math.abs(event.clientX - hand.event.clientX) >= SIDEWAYS) {
      const step = under(hand.row, hand.event);
      begin(hand.row, step, next(hand.row, step), event);
    }
    if (stroke) paint(under(hand.row, event, Math.floor(stroke.step / across)), event);
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId !== hand?.id) return;
    const { row, event: first } = hand;
    if (event.type === "pointerup" && !stroke) begin(row, under(row, first), next(row, under(row, first)), event);
    hand = null;
    end();
  };

  // ───────────── the keyboard ─────────────

  const keydown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { row, step } = at;
    if (event.key === "Escape" && stroke) {
      for (const [one, level] of stroke.was) change(row, one, level, event);
      end();
      // The hand is still down, and draws no more.
      hand = null;
    } else if (stroke) {
      return;
    } else if (event.key === " " || event.key === "Enter") {
      if (!event.repeat) begin(row, step, next(row, step), event);
      end();
    } else if (/^\d$/.test(event.key) && Number(event.key) < levels.length) {
      begin(row, step, Number(event.key), event);
      end();
    } else {
      const to = { ArrowLeft: [row, step - 1], ArrowRight: [row, step + 1], ArrowUp: [row - 1, step], ArrowDown: [row + 1, step], Home: [row, 0], End: [row, steps - 1] }[event.key];
      if (!to) return;
      if (lines[to[0]]?.cells[to[1]]) {
        if (event.shiftKey) begin(to[0], to[1], lines[row].levels[step] ?? 0, event);
        end();
        focus(to[0], to[1]);
      }
    }
    event.preventDefault();
  };

  const listeners: [string, (event: never) => void][] = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["lostpointercapture", up], ["keydown", keydown]];
  for (const [name, listener] of listeners) element.addEventListener(name, listener as EventListener);
  const watch = new window.ResizeObserver(measure);
  watch.observe(element);
  build();

  return {
    set(row, step, level) {
      if (!lines[row]) return;
      lines[row].levels[step] = Math.min(levels.length - 1, Math.max(0, level));
      draw(row, step);
    },
    light,
    shape(shape) {
      ({ steps = steps, beats = beats } = shape);
      build();
    },
    focus(row, step) { if (lines[row]?.cells[step]) focus(row, step); },
    remove() {
      end();
      watch.disconnect();
      for (const [name, listener] of listeners) element.removeEventListener(name, listener as EventListener);
      for (const { line } of lines) line.remove();
      style.remove();
    },
  };
}
