/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources 0da9199380bd119af71e2a68d85dba631e568efff647dba9e50f7f99902392c5 */
var Glyphwork = (() => {
"use strict";
const slider = (() => {
/**
 * A slider: the browser's own range input, with its value as text beside it.
 * The input keeps what the browser gives it: arrow, Page, Home and End keys, touch, and its role for screen readers.
 */
/** Two presses this close in time are one double press. */
const DOUBLE_MS = 350;
/**
 * Makes `input`, an `<input type="range">` with its `min`, `max` and `step`, a slider that writes its value to `output`.
 * How far it is filled is the style property `--fill`, from 0% to 100%, for the track's background.
 */
function bindSlider(input, output, options) {
    const { unit, home, format = String, onInput, onEnd } = options;
    let chosen = false; // since the last end
    const show = (value) => {
        input.value = String(value);
        // The input keeps the value within its range and on its steps.
        const kept = Number(input.value);
        const [min, max] = [Number(input.min || 0), Number(input.max || 100)];
        input.style.setProperty("--fill", `${max > min ? (100 * (kept - min)) / (max - min) : 0}%`);
        const small = input.ownerDocument.createElement("small");
        small.textContent = unit;
        output.replaceChildren(`${format(kept)} `, small);
        input.setAttribute("aria-valuetext", `${format(kept)} ${unit}`);
    };
    const choose = (value) => {
        show(value);
        chosen = true;
        onInput(Number(input.value));
    };
    const end = () => {
        if (!chosen)
            return;
        chosen = false;
        onEnd?.(Number(input.value));
    };
    input.addEventListener("input", () => choose(Number(input.value)));
    // The browser says "change" when the hand lets go, and not when the scrolling page took the finger away.
    input.addEventListener("change", end);
    input.addEventListener("pointercancel", end);
    if (home !== undefined) {
        // By pointers and not by "dblclick" or "click": a finger on a range input makes neither. A press that dragged is no press.
        let last = { at: -Infinity, x: 0 };
        let down = 0;
        input.addEventListener("pointerdown", (event) => { down = event.clientX; });
        input.addEventListener("pointerup", (event) => {
            const still = Math.abs(event.clientX - down) < 6;
            const again = still && event.timeStamp - last.at < DOUBLE_MS && Math.abs(event.clientX - last.x) < 24;
            last = again || !still ? { at: -Infinity, x: 0 } : { at: event.timeStamp, x: event.clientX };
            if (!again)
                return;
            choose(home);
            end();
        });
    }
    show(Number(input.value));
    return { show };
}
return { bindSlider };
})();
const index = (() => {
/**
 * Glyphwork: generic audio UI primitives — data in, intentions out.
 * Zero engine state, zero external dependencies; runs in Browser, Electron, and Tauri v2.
 */
/** Returns true if `stem` is audibly active given all `stems` (solo overrides mute). */
function isStemAudiblyActive(stem, allStems) {
    const anySolo = allStems.some((s) => s.soloed);
    return anySolo ? stem.soloed : !stem.muted;
}
/** Resolves visual status for an interactive `Wayfinder` trigger pad. */
function triggerPadStatus(themeId, activeTheme, pendingTheme) {
    if (pendingTheme === themeId)
        return "pending";
    if (activeTheme === themeId)
        return "active";
    return "idle";
}
/** Downsamples mono `samples` into `bucketCount` min/max peak buckets for `WaveformView`. */
function downsamplePeaks(samples, bucketCount) {
    const count = Math.max(0, Math.floor(bucketCount));
    if (count === 0 || samples.length === 0)
        return [];
    const buckets = new Array(count);
    const step = samples.length / count;
    for (let b = 0; b < count; b++) {
        const start = Math.floor(b * step);
        const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * step)));
        let min = Infinity;
        let max = -Infinity;
        for (let i = start; i < end; i++) {
            const v = samples[i];
            if (Number.isFinite(v)) {
                if (v < min)
                    min = v;
                if (v > max)
                    max = v;
            }
        }
        buckets[b] = min <= max ? { min, max } : { min: 0, max: 0 };
    }
    return buckets;
}
/** Converts linear amplitude to dBFS (clamped at -100 dBFS). */
function linearToDbfs(linear) {
    if (!Number.isFinite(linear) || linear <= 1e-5)
        return -100;
    return Math.max(-100, 20 * Math.log10(linear));
}
/** Normalizes dBFS in [-60, 0] to a 0..1 meter bar fill ratio. */
function meterFillRatio(linear, floorDb = -60) {
    const db = linearToDbfs(linear);
    if (db <= floorDb)
        return 0;
    if (db >= 0)
        return 1;
    return (db - floorDb) / -floorDb;
}
/**
 * Formats musical transport position as `BAR.BEAT @ BPM` for transport displays.
 */
function formatTransport(state) {
    return `${state.bar}.${state.beat} @ ${state.bpm.toFixed(1)} BPM`;
}
return { ...slider, isStemAudiblyActive, triggerPadStatus, downsamplePeaks, linearToDbfs, meterFillRatio, formatTransport };
})();
return index;
})();
