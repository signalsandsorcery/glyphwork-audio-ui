/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 143d3bd99d8bedf0a4b7c4acc968a0df32c55e6b2b06595bf243ba39bb82e25c */
/**
 * Display-rate bridge from push or pull meter streams (e.g. AudioWorklet MessagePort or ring buffer)
 * into a Glyphwork `Meter`, coalescing bursty audio-thread updates to one `show()` per animation frame.
 */
import type { MeterReading } from "./index.js";
import type { Meter } from "./meter.js";
/** A `MessagePort`-like endpoint carrying `{ peak, rms }` arrays or interleaved `Float32Array` payloads. */
export interface MeterMessagePort {
    addEventListener(type: "message", listener: (event: {
        data: unknown;
    }) => void): void;
    removeEventListener(type: "message", listener: (event: {
        data: unknown;
    }) => void): void;
}
/** Source of meter readings: pull (polled per frame), push (`subscribe`), or a `MessagePort`. */
export type MeterStreamSource = {
    /** Reads channel levels into `out` and returns how many channels were written. */
    read(out: MeterReading[]): number;
} | {
    /** Calls `onLevels` whenever new readings arrive; returns an unsubscribe function. */
    subscribe(onLevels: (levels: readonly MeterReading[] | Float32Array) => void): () => void;
} | MeterMessagePort;
export interface MeterBridgeOptions {
    /** Animation-frame scheduler (defaults to `globalThis`). */
    window?: Pick<Window, "requestAnimationFrame" | "cancelAnimationFrame">;
}
export interface MeterBridge {
    /** Number of animation frames flushed to `meter.show()`. */
    readonly frames: number;
    /** Detaches listeners and cancels any pending animation frame. */
    stop(): void;
}
/**
 * Decodes an interleaved `[peak0, rms0, peak1, rms1, ...]` `Float32Array` into `out`,
 * reusing existing objects to avoid per-frame allocations. Returns the channel count.
 */
export declare function decodeInterleavedMeters(packed: Float32Array, out?: MeterReading[]): number;
/**
 * Connects a push, pull, or `MessagePort` meter source to a Glyphwork `Meter` at display rate.
 * Bursty push updates between animation frames are coalesced into a single `meter.show()` call.
 */
export declare function connectMeterStream(meter: Meter, source: MeterStreamSource, options?: MeterBridgeOptions): MeterBridge;
