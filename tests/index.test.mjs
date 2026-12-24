import test from "node:test";
import assert from "node:assert/strict";
import {
  downsamplePeaks,
  formatTransport,
  isStemAudiblyActive,
  linearToDbfs,
  meterFillRatio,
  triggerPadStatus,
} from "../build/index.js";

test("isStemAudiblyActive respects mute and solo override", () => {
  const stems = [
    { muted: false, soloed: false },
    { muted: true, soloed: false },
    { muted: true, soloed: true },
  ];
  assert.equal(isStemAudiblyActive(stems[0], stems), false);
  assert.equal(isStemAudiblyActive(stems[2], stems), true);

  const noSolo = [
    { muted: false, soloed: false },
    { muted: true, soloed: false },
  ];
  assert.equal(isStemAudiblyActive(noSolo[0], noSolo), true);
  assert.equal(isStemAudiblyActive(noSolo[1], noSolo), false);
});

test("triggerPadStatus resolves active, pending, and idle", () => {
  assert.equal(triggerPadStatus("boss", "explore", "boss"), "pending");
  assert.equal(triggerPadStatus("explore", "explore", "boss"), "active");
  assert.equal(triggerPadStatus("town", "explore", "boss"), "idle");
});

test("downsamplePeaks computes min/max buckets and skips non-finite", () => {
  const buckets = downsamplePeaks([0.2, -0.5, Number.NaN, 0.8, -0.1, 0.4], 2);
  assert.equal(buckets.length, 2);
  assert.deepEqual(buckets[0], { min: -0.5, max: 0.2 });
  assert.deepEqual(buckets[1], { min: -0.1, max: 0.8 });
});

test("linearToDbfs, meterFillRatio, and formatTransport", () => {
  assert.equal(linearToDbfs(0), -100);
  assert.ok(Math.abs(linearToDbfs(1) - 0) < 1e-6);
  assert.equal(meterFillRatio(0), 0);
  assert.equal(meterFillRatio(1), 1);
  assert.equal(formatTransport({ playing: true, bar: 2, beat: 3, bpm: 120 }), "2.3 @ 120.0 BPM");
});
