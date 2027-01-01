/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 75e1abd80242c7f84d17d0266948bae3520680a98ecd991fe1030bae9dbc8a87 */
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
export type GlyphworkIntent = {
    kind: "transport.play";
} | {
    kind: "transport.pause";
} | {
    kind: "gain.setDb";
    targetId: string;
    db: number;
} | {
    kind: "theme.trigger";
    themeId: string;
} | {
    kind: "stem.mute";
    stemId: string;
    muted: boolean;
} | {
    kind: "stem.solo";
    stemId: string;
    soloed: boolean;
} | {
    kind: "stem.gain";
    stemId: string;
    gain: number;
};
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
export declare function isStemAudiblyActive(stem: Pick<StemStripState, "muted" | "soloed">, allStems: ReadonlyArray<Pick<StemStripState, "soloed">>): boolean;
/** Resolves visual status for an interactive `Wayfinder` trigger pad. */
export declare function triggerPadStatus(themeId: string, activeTheme?: string, pendingTheme?: string | null): TriggerPadStatus;
/** Downsamples mono `samples` into `bucketCount` min/max peak buckets for `WaveformView`. */
export declare function downsamplePeaks(samples: ArrayLike<number>, bucketCount: number): PeakBucket[];
/** Converts linear amplitude to dBFS (clamped at -100 dBFS). */
export declare function linearToDbfs(linear: number): number;
/** Normalizes dBFS in [-60, 0] to a 0..1 meter bar fill ratio. */
export declare function meterFillRatio(linear: number, floorDb?: number): number;
/**
 * Formats musical transport position as `BAR.BEAT @ BPM` for transport displays.
 */
export declare function formatTransport(state: TransportState): string;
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
