import test from "node:test";
import assert from "node:assert/strict";
import { connectMeterStream, decodeInterleavedMeters } from "../build/index.js";

function fakeWindow() {
  let nextId = 1;
  const queued = new Map();
  const win = {
    requestAnimationFrame(cb) {
      const id = nextId++;
      queued.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      queued.delete(id);
    },
  };
  const flush = () => {
    const batch = [...queued.entries()];
    queued.clear();
    for (const [, cb] of batch) cb(0);
  };
  return { win, queued, flush };
}

function fakeMeter() {
  const calls = [];
  return {
    calls,
    show(channels) {
      calls.push(channels.map((c) => ({ peak: c.peak, rms: c.rms })));
    },
    remove() {},
  };
}

test("decodeInterleavedMeters unpacks peak/rms pairs and reuses objects", () => {
  const out = [];
  const count = decodeInterleavedMeters(new Float32Array([0.8, 0.4, 0.5, 0.25]), out);
  assert.equal(count, 2);
  assert.deepEqual(out, [{ peak: 0.800000011920929, rms: 0.4000000059604645 }, { peak: 0.5, rms: 0.25 }]);
  const first = out[0];
  const shrunk = decodeInterleavedMeters(new Float32Array([0.2, 0.1, 0.9]), out);
  assert.equal(shrunk, 1);
  assert.equal(out.length, 1);
  assert.equal(out[0], first, "reuses existing MeterReading object");
  assert.ok(Math.abs(out[0].peak - 0.2) < 1e-6);
});

test("push subscribe coalesces bursty updates to one show() per animation frame", () => {
  const { win, queued, flush } = fakeWindow();
  const meter = fakeMeter();
  let emit;
  let unsubscribed = false;
  const bridge = connectMeterStream(
    meter,
    {
      subscribe(onLevels) {
        emit = onLevels;
        return () => { unsubscribed = true; };
      },
    },
    { window: win }
  );

  emit([{ peak: 0.1, rms: 0.05 }]);
  emit([{ peak: 0.4, rms: 0.2 }]);
  emit([{ peak: 0.9, rms: 0.6 }]);
  assert.equal(queued.size, 1);
  assert.equal(meter.calls.length, 0);

  flush();
  assert.equal(bridge.frames, 1);
  assert.deepEqual(meter.calls, [[{ peak: 0.9, rms: 0.6 }]]);

  bridge.stop();
  assert.equal(unsubscribed, true);
  emit([{ peak: 1, rms: 1 }]);
  assert.equal(queued.size, 0);
});

test("MessagePort source decodes Float32Array and ignores non-meter payloads", () => {
  const { win, queued, flush } = fakeWindow();
  const meter = fakeMeter();
  const port = new EventTarget();
  const bridge = connectMeterStream(meter, port, { window: win });

  port.dispatchEvent(Object.assign(new Event("message"), { data: { kind: "ready" } }));
  assert.equal(queued.size, 0);

  port.dispatchEvent(Object.assign(new Event("message"), { data: new Float32Array([0.5, 0.25, 0.75, 0.5]) }));
  assert.equal(queued.size, 1);
  flush();
  assert.equal(bridge.frames, 1);
  assert.deepEqual(meter.calls, [[{ peak: 0.5, rms: 0.25 }, { peak: 0.75, rms: 0.5 }]]);

  bridge.stop();
  port.dispatchEvent(Object.assign(new Event("message"), { data: new Float32Array([1, 1]) }));
  assert.equal(queued.size, 0);
});

test("pull source polls on each animation frame and stops cleanly", () => {
  const { win, queued, flush } = fakeWindow();
  const meter = fakeMeter();
  let step = 0;
  const bridge = connectMeterStream(
    meter,
    {
      read(out) {
        step += 1;
        out[0] = { peak: step * 0.1, rms: step * 0.05 };
        return 1;
      },
    },
    { window: win }
  );

  assert.equal(queued.size, 1);
  flush();
  flush();
  assert.equal(bridge.frames, 2);
  assert.deepEqual(meter.calls, [
    [{ peak: 0.1, rms: 0.05 }],
    [{ peak: 0.2, rms: 0.1 }],
  ]);

  bridge.stop();
  assert.equal(queued.size, 0);
  flush();
  assert.equal(bridge.frames, 2);
});
