/**
 * Display-rate bridge from push or pull meter streams (e.g. AudioWorklet MessagePort or ring buffer)
 * into a Glyphwork `Meter`, coalescing bursty audio-thread updates to one `show()` per animation frame.
 */
import type { MeterReading } from "./index.js";
import type { Meter } from "./meter.js";

/** A `MessagePort`-like endpoint carrying `{ peak, rms }` arrays or interleaved `Float32Array` payloads. */
export interface MeterMessagePort {
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
}

/** Source of meter readings: pull (polled per frame), push (`subscribe`), or a `MessagePort`. */
export type MeterStreamSource =
  | {
      /** Reads channel levels into `out` and returns how many channels were written. */
      read(out: MeterReading[]): number;
    }
  | {
      /** Calls `onLevels` whenever new readings arrive; returns an unsubscribe function. */
      subscribe(onLevels: (levels: readonly MeterReading[] | Float32Array) => void): () => void;
    }
  | MeterMessagePort;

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
export function decodeInterleavedMeters(packed: Float32Array, out: MeterReading[] = []): number {
  const count = Math.floor(packed.length / 2);
  for (let i = 0; i < count; i += 1) {
    const peak = packed[i * 2];
    const rms = packed[i * 2 + 1];
    if (out[i]) {
      out[i].peak = peak;
      out[i].rms = rms;
    } else {
      out[i] = { peak, rms };
    }
  }
  out.length = count;
  return count;
}

function copyLevels(input: readonly MeterReading[] | Float32Array, out: MeterReading[]): void {
  if (input instanceof Float32Array) {
    decodeInterleavedMeters(input, out);
    return;
  }
  const count = input.length;
  for (let i = 0; i < count; i += 1) {
    const entry = input[i];
    if (out[i]) {
      out[i].peak = entry.peak;
      out[i].rms = entry.rms;
    } else {
      out[i] = { peak: entry.peak, rms: entry.rms };
    }
  }
  out.length = count;
}

function isLevelsPayload(data: unknown): data is readonly MeterReading[] | Float32Array {
  return data instanceof Float32Array || Array.isArray(data);
}

/**
 * Connects a push, pull, or `MessagePort` meter source to a Glyphwork `Meter` at display rate.
 * Bursty push updates between animation frames are coalesced into a single `meter.show()` call.
 */
export function connectMeterStream(
  meter: Meter,
  source: MeterStreamSource,
  options: MeterBridgeOptions = {}
): MeterBridge {
  const host = options.window ?? (globalThis as unknown as Pick<Window, "requestAnimationFrame" | "cancelAnimationFrame">);
  const buffer: MeterReading[] = [];
  let stopped = false;
  let pendingId: number | null = null;
  let frames = 0;
  let unsubscribe: (() => void) | null = null;

  const schedulePush = (): void => {
    if (stopped || pendingId !== null) return;
    pendingId = host.requestAnimationFrame(() => {
      pendingId = null;
      if (stopped) return;
      frames += 1;
      meter.show(buffer);
    });
  };

  if ("read" in source) {
    const poll = (): void => {
      if (stopped) return;
      const count = source.read(buffer);
      if (count >= 0 && count !== buffer.length) buffer.length = count;
      frames += 1;
      meter.show(buffer);
      if (!stopped) pendingId = host.requestAnimationFrame(poll);
    };
    pendingId = host.requestAnimationFrame(poll);
  } else if ("subscribe" in source) {
    unsubscribe = source.subscribe((levels) => {
      if (stopped) return;
      copyLevels(levels, buffer);
      schedulePush();
    });
  } else {
    const onMessage = (event: { data: unknown }): void => {
      if (stopped || !isLevelsPayload(event.data)) return;
      copyLevels(event.data, buffer);
      schedulePush();
    };
    source.addEventListener("message", onMessage);
    unsubscribe = () => source.removeEventListener("message", onMessage);
  }

  return {
    get frames(): number {
      return frames;
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      if (pendingId !== null) {
        host.cancelAnimationFrame(pendingId);
        pendingId = null;
      }
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    },
  };
}
