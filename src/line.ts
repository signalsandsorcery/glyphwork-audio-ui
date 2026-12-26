/** Draws values as one line from left to right: a wave, or a filter's curve. */

export interface LineOptions {
  /** The values at the lower and the upper edge. */
  low: number;
  high: number;
  /** The value of the base line. Without it there is none. */
  zero?: number;
  /** Where thin upright lines stand, from 0 at the left to 1. */
  marks?: readonly number[];
}

export interface Line {
  /** Draws these values, the first at the left edge and the last at the right one. They are not kept or changed. */
  show(values: ArrayLike<number>): void;
  /** Draws no more and disconnects the resize observer. */
  remove(): void;
}

/**
 * Makes `canvas` a view of one line. Its size comes from the page's style, and it is sharp on dense screens. The colours are the
 * style properties `--line` and `--line-grid`. What it shows is for the eye only: give the canvas a label that says it in words.
 */
export function bindLine(canvas: HTMLCanvasElement, options: LineOptions): Line {
  const { low, high, zero, marks = [] } = options;
  const window = canvas.ownerDocument.defaultView!;
  const pen = canvas.getContext("2d")!;
  let last: Float32Array | null = null;
  let waits = false;
  let gone = false;

  const draw = (): void => {
    waits = false;
    if (gone) return;
    const dense = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
    if (!width || !height) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const style = window.getComputedStyle(canvas);
    const colour = (name: string, other: string): string => style.getPropertyValue(name).trim() || other;
    const thick = 2 * dense;
    /** Half a line's width stays free, so that the highest value is not cut. */
    const y = (value: number): number => {
      const place = (Math.min(high, Math.max(low, value)) - low) / (high - low);
      return height - thick / 2 - place * (height - thick);
    };
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = colour("--line-grid", "#55606c");
    const thin = Math.max(1, Math.round(dense));
    for (const mark of marks) pen.fillRect(Math.round(mark * (width - thin)), 0, thin, height);
    if (zero !== undefined) pen.fillRect(0, Math.round(y(zero) - thin / 2), width, thin);
    if (!last?.length) return;
    pen.strokeStyle = colour("--line", "#78b9c4");
    pen.lineWidth = thick;
    pen.lineJoin = "round";
    pen.beginPath();
    let joined = false;
    last.forEach((value, i) => {
      // Silence in decibels is -Infinity and lies at the lower edge. What is no number leaves a hole.
      if (Number.isNaN(value)) { joined = false; return; }
      const x = last!.length > 1 ? (i * width) / (last!.length - 1) : 0;
      if (joined) pen.lineTo(x, y(value));
      else pen.moveTo(x, y(value));
      joined = true;
    });
    pen.stroke();
  };
  /** However often it is asked, it draws once for each picture of the screen. */
  const ask = (): void => {
    if (waits) return;
    waits = true;
    window.requestAnimationFrame(draw);
  };
  const sizes = new window.ResizeObserver(ask);
  sizes.observe(canvas);
  ask();
  return {
    show(values) {
      if (gone) return;
      if (last?.length !== values.length) last = new Float32Array(values.length);
      last.set(values);
      ask();
    },
    remove() {
      gone = true;
      sizes.disconnect();
    },
  };
}
