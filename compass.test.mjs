import test from "node:test";
import assert from "node:assert/strict";
import { createInterferenceMonitor, createSmoother, orientationToHeading, startCompass } from "./compass.js";
import { angleDiff } from "./qibla.js";

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(angleDiff(a, b)) < tol, `${a} vs ${b}`);

test("HP rebah: arah = 360 - alpha", () => {
  for (const h of [0, 45, 90, 180, 294, 359]) near(orientationToHeading((360 - h) % 360, 0, 0).heading, h);
});
test("miring ke depan atau ke samping tidak mengubah arah", () => {
  for (const [b, g] of [[40, 0], [0, 35], [30, -25], [70, 10]]) near(orientationToHeading(66, b, g).heading, 294);
});
test("layar lanskap: sisi atas layar yang dihitung", () => {
  near(orientationToHeading(0, 0, 0, 90).heading, 90);
  near(orientationToHeading(0, 0, 0, 270).heading, 270);
});
test("kemiringan dan posisi tegak", () => {
  assert.ok(Math.abs(orientationToHeading(10, 0, 0).tilt) < 1e-6);
  assert.ok(Math.abs(orientationToHeading(10, 60, 0).tilt - 60) < 1e-6);
  assert.equal(orientationToHeading(10, 90, 0).heading, null);
});
test("penghalus melewati utara lewat jalur pendek dan konvergen", () => {
  const s = createSmoother(140);
  s.step(350, 16);
  let v;
  for (let i = 0; i < 200; i++) {
    v = s.step(10, 16);
    assert.ok(v >= 350 || v <= 10.001, String(v));
  }
  near(v, 10, 0.01);
});

const fakeWin = (extra) => Object.assign(new EventTarget(), { screen: { orientation: { angle: 0 } } }, extra);
const ev = (type, props) => Object.assign(new Event(type), props);

test("memakai event absolut bila tersedia", async () => {
  const win = fakeWin({ ondeviceorientationabsolute: null });
  const got = [];
  const stop = await startCompass({ win, onReading: (r) => got.push(r.heading), onUnavailable: assert.fail, waitMs: 20 });
  win.dispatchEvent(ev("deviceorientation", { alpha: 5, beta: 0, gamma: 0, absolute: false }));
  win.dispatchEvent(ev("deviceorientationabsolute", { alpha: 66, beta: 0, gamma: 0, absolute: true }));
  await new Promise((r) => setTimeout(r, 40));
  stop();
  win.dispatchEvent(ev("deviceorientationabsolute", { alpha: 1, beta: 0, gamma: 0, absolute: true }));
  assert.equal(got.length, 1);
  near(got[0], 294);
});
test("data relatif atau kosong dilaporkan sebagai tidak tersedia", async () => {
  const win = fakeWin({});
  const why = await new Promise((resolve) => {
    startCompass({ win, onReading: assert.fail, onUnavailable: resolve, waitMs: 20 }).then(() => {
      win.dispatchEvent(ev("deviceorientation", { alpha: 5, beta: 0, gamma: 0, absolute: false }));
      win.dispatchEvent(ev("deviceorientation", { alpha: null, beta: null, gamma: null, absolute: true }));
    });
  });
  assert.equal(why, "nodata");
});
test("izin ditolak", async () => {
  let why;
  await startCompass({
    win: fakeWin({ DeviceOrientationEvent: { requestPermission: async () => "denied" } }),
    onReading: assert.fail,
    onUnavailable: (w) => (why = w),
  });
  assert.equal(why, "denied");
});
test("izin yang butuh ketukan dibedakan dari penolakan", async () => {
  let why;
  await startCompass({
    win: fakeWin({ DeviceOrientationEvent: { requestPermission: async () => { throw new Error("NotAllowedError"); } } }),
    onReading: assert.fail,
    onUnavailable: (w) => (why = w),
  });
  assert.equal(why, "gesture");
});
test("gangguan magnet terdeteksi, putaran biasa tidak", () => {
  const run = (abs) => {
    const m = createInterferenceMonitor();
    let hit = false;
    for (let i = 0; i < 300; i++) {
      const rel = (i * 3) % 360; // HP diputar terus
      m.relative(rel, 5, i * 20);
      hit ||= m.absolute((((rel + 100 + abs(i)) % 360) + 360) % 360, 5, i * 20);
    }
    return hit;
  };
  assert.equal(run(() => 0), false);
  assert.equal(run((i) => 6 * Math.sin(i)), false); // derau wajar
  assert.equal(run((i) => (i > 150 ? 60 : 0)), true); // magnet didekatkan
});
test("peringatan gangguan berakhir, dan HP miring atau jeda tidak memicunya", () => {
  const m = createInterferenceMonitor();
  for (let i = 0; i < 20; i++) { m.relative(0, 5, i * 20); m.absolute(i < 10 ? 0 : 60, 5, i * 20); }
  assert.equal(m.absolute(60, 5, 500), true);
  m.relative(0, 5, 20000);
  assert.equal(m.absolute(60, 5, 20000), false);
  const t = createInterferenceMonitor();
  for (let i = 0; i < 40; i++) { t.relative(0, 80, i * 20); assert.equal(t.absolute((i * 40) % 360, 80, i * 20), false); }
  const g = createInterferenceMonitor();
  for (let i = 0; i < 20; i++) { const now = i < 10 ? i * 20 : 5000 + i * 20; g.relative(0, 5, now); assert.equal(g.absolute(i < 10 ? 0 : 90, 5, now), false); }
});
