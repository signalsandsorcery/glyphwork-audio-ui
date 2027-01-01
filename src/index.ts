/**
 * Glyphwork: generic audio UI primitives — data in, intentions out.
 * Zero engine state, zero external dependencies; runs in Browser, Electron, and Tauri v2.
 */

export interface MeterReading {
  /** Linear peak amplitude (0.0..). */
  peak: number;
  /** Linear RMS amplitude (0.0..). */
  rms: number;
}

export interface TransportState {
  playing: boolean;
  bar: number;
  beat: number;
  bpm: number;
  activeTheme?: string;
  pendingTheme?: string | null;
}

export type GlyphworkIntent =
  | { kind: "transport.play" }
  | { kind: "transport.pause" }
  | { kind: "gain.setDb"; targetId: string; db: number }
  | { kind: "theme.trigger"; themeId: string }
  | { kind: "stem.mute"; stemId: string; muted: boolean }
  | { kind: "stem.solo"; stemId: string; soloed: boolean }
  | { kind: "stem.gain"; stemId: string; gain: number };

export interface StemStripState {
  stemId: string;
  label: string;
  muted: boolean;
  soloed: boolean;
  gain: number;
  meter?: MeterReading;
}

export type TriggerPadStatus = "active" | "pending" | "idle";

export interface TriggerPadTheme {
  themeId: string;
  label: string;
}

export interface PeakBucket {
  min: number;
  max: number;
}

/** Returns true if `stem` is audibly active given all `stems` (solo overrides mute). */
export function isStemAudiblyActive(
  stem: Pick<StemStripState, "muted" | "soloed">,
  allStems: ReadonlyArray<Pick<StemStripState, "soloed">>
): boolean {
  const anySolo = allStems.some((s) => s.soloed);
  return anySolo ? stem.soloed : !stem.muted;
}

/** Resolves visual status for an interactive `Wayfinder` trigger pad. */
export function triggerPadStatus(
  themeId: string,
  activeTheme?: string,
  pendingTheme?: string | null
): TriggerPadStatus {
  if (pendingTheme === themeId) return "pending";
  if (activeTheme === themeId) return "active";
  return "idle";
}

/** Downsamples mono `samples` into `bucketCount` min/max peak buckets for `WaveformView`. */
export function downsamplePeaks(
  samples: ArrayLike<number>,
  bucketCount: number
): PeakBucket[] {
  const count = Math.max(0, Math.floor(bucketCount));
  if (count === 0 || samples.length === 0) return [];
  const buckets: PeakBucket[] = new Array(count);
  const step = samples.length / count;
  for (let b = 0; b < count; b++) {
    const start = Math.floor(b * step);
    const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * step)));
    let min = Infinity;
    let max = -Infinity;
    for (let i = start; i < end; i++) {
      const v = samples[i];
      if (Number.isFinite(v)) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    buckets[b] = min <= max ? { min, max } : { min: 0, max: 0 };
  }
  return buckets;
}

/** Converts linear amplitude to dBFS (clamped at -100 dBFS). */
export function linearToDbfs(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 1e-5) return -100;
  return Math.max(-100, 20 * Math.log10(linear));
}

/** Normalizes dBFS in [-60, 0] to a 0..1 meter bar fill ratio. */
export function meterFillRatio(linear: number, floorDb = -60): number {
  const db = linearToDbfs(linear);
  if (db <= floorDb) return 0;
  if (db >= 0) return 1;
  return (db - floorDb) / -floorDb;
}

/**
 * Formats musical transport position as `BAR.BEAT @ BPM` for transport displays.
 */
export function formatTransport(state: TransportState): string {
  return `${state.bar}.${state.beat} @ ${state.bpm.toFixed(1)} BPM`;
}

export * from "./slider.js";
export * from "./keyboard.js";
export * from "./scale.js";
export * from "./knob.js";
export * from "./line.js";
export * from "./pan.js";
export * from "./place.js";
export * from "./piano-roll.js";
export * from "./fader.js";
export * from "./steps.js";
export * from "./transport.js";
export * from "./meter.js";
export * from "./meter-bridge.js";
export * from "./curve.js";
export * from "./waveform.js";
export * from "./waveform-display.js";
export * from "./waveform-handles.js";
