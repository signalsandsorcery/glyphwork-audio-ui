/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
/**
 * Decodes an interleaved `[peak0, rms0, peak1, rms1, ...]` `Float32Array` into `out`,
 * reusing existing objects to avoid per-frame allocations. Returns the channel count.
 */
export function decodeInterleavedMeters(packed, out = []) {
    const count = Math.floor(packed.length / 2);
    for (let i = 0; i < count; i += 1) {
        const peak = packed[i * 2];
        const rms = packed[i * 2 + 1];
        if (out[i]) {
            out[i].peak = peak;
            out[i].rms = rms;
        }
        else {
            out[i] = { peak, rms };
        }
    }
    out.length = count;
    return count;
}
function copyLevels(input, out) {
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
        }
        else {
            out[i] = { peak: entry.peak, rms: entry.rms };
        }
    }
    out.length = count;
}
function isLevelsPayload(data) {
    return data instanceof Float32Array || Array.isArray(data);
}
/**
 * Connects a push, pull, or `MessagePort` meter source to a Glyphwork `Meter` at display rate.
 * Bursty push updates between animation frames are coalesced into a single `meter.show()` call.
 */
export function connectMeterStream(meter, source, options = {}) {
    const host = options.window ?? globalThis;
    const buffer = [];
    let stopped = false;
    let pendingId = null;
    let frames = 0;
    let unsubscribe = null;
    const schedulePush = () => {
        if (stopped || pendingId !== null)
            return;
        pendingId = host.requestAnimationFrame(() => {
            pendingId = null;
            if (stopped)
                return;
            frames += 1;
            meter.show(buffer);
        });
    };
    if ("read" in source) {
        const poll = () => {
            if (stopped)
                return;
            const count = source.read(buffer);
            if (count >= 0 && count !== buffer.length)
                buffer.length = count;
            frames += 1;
            meter.show(buffer);
            if (!stopped)
                pendingId = host.requestAnimationFrame(poll);
        };
        pendingId = host.requestAnimationFrame(poll);
    }
    else if ("subscribe" in source) {
        unsubscribe = source.subscribe((levels) => {
            if (stopped)
                return;
            copyLevels(levels, buffer);
            schedulePush();
        });
    }
    else {
        const onMessage = (event) => {
            if (stopped || !isLevelsPayload(event.data))
                return;
            copyLevels(event.data, buffer);
            schedulePush();
        };
        source.addEventListener("message", onMessage);
        unsubscribe = () => source.removeEventListener("message", onMessage);
    }
    return {
        get frames() {
            return frames;
        },
        stop() {
            if (stopped)
                return;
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
