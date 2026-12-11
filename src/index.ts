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
  | { kind: "theme.trigger"; themeId: string };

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
