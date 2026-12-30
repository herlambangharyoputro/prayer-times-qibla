import { angleDiff, normalize360 } from "./qibla.js";

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

// Arah magnetik yang ditunjuk sisi atas layar, dari sudut W3C (R = Rz(alpha) Rx(beta) Ry(gamma)).
// tilt: 0 = rebah dengan layar ke atas, 90 = tegak. heading null bila sisi atas layar nyaris tegak lurus bumi.
export function orientationToHeading(alpha, beta, gamma, screenAngle = 0) {
  const [ca, sa] = [Math.cos(rad(alpha)), Math.sin(rad(alpha))];
  const [cb, sb] = [Math.cos(rad(beta)), Math.sin(rad(beta))];
  const [cg, sg] = [Math.cos(rad(gamma)), Math.sin(rad(gamma))];
  const [ct, st] = [Math.cos(rad(screenAngle)), Math.sin(rad(screenAngle))];
  // Sumbu x (kanan) dan y (atas) perangkat, dalam timur/utara bumi.
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg];
  const y = [-sa * cb, ca * cb];
  const east = ct * y[0] + st * x[0];
  const north = ct * y[1] + st * x[1];
  const tilt = deg(Math.acos(Math.max(-1, Math.min(1, cb * cg))));
  const heading = Math.hypot(east, north) < 0.1 ? null : normalize360(deg(Math.atan2(east, north)));
  return { heading, tilt };
}

// Penghalus sudut berbasis waktu; aman saat melewati utara (359 ke 0).
export function createSmoother(tauMs = 140) {
  let value = null;
  return {
    step(target, dtMs) {
      if (value === null) value = target;
      else value = normalize360(value + angleDiff(value, target) * (1 - Math.exp(-dtMs / tauMs)));
      return value;
    },
    reset() {
      value = null;
    },
  };
}

// Mendeteksi gangguan magnet: arah absolut (memakai magnet) dibandingkan dengan arah relatif
// (hanya giroskop). Selisih keduanya mestinya tetap; bila berayun, kompas sedang terganggu.
export function createInterferenceMonitor({ windowMs = 6000, limit = 25, holdMs = 8000 } = {}) {
  let relative = null;
  let samples = [];
  let until = -Infinity;
  return {
    relative(heading, tilt, now) {
      relative = heading === null || tilt > 45 ? null : { heading, now };
      if (!relative) samples = [];
    },
    absolute(heading, tilt, now) {
      if (heading === null || tilt > 45 || !relative || now - relative.now > 150) return now < until;
      if (samples.length && now - samples.at(-1).now > 1000) samples = []; // jeda: acuan relatif bisa berganti
      samples.push({ now, offset: angleDiff(relative.heading, heading) });
      samples = samples.filter((s) => now - s.now <= windowMs);
      const drift = samples.map((s) => angleDiff(samples[0].offset, s.offset));
      if (samples.length >= 10 && Math.max(...drift) - Math.min(...drift) > limit) until = now + holdMs;
      return now < until;
    },
  };
}

export const needsPermission = (win = globalThis) =>
  typeof win.DeviceOrientationEvent?.requestPermission === "function";

// Mulai membaca kompas. onReading({ heading, tilt, disturbed }) memakai utara magnetik.
// onUnavailable dipanggil bila tak ada data absolut dalam waitMs.
export async function startCompass({ onReading, onUnavailable, win = globalThis, waitMs = 3000 }) {
  if (needsPermission(win)) {
    let state;
    try {
      state = await win.DeviceOrientationEvent.requestPermission(true);
    } catch {
      state = "gesture"; // Browser mengharuskan ketukan pengguna lebih dulu.
    }
    if (state !== "granted") {
      onUnavailable(state === "gesture" ? "gesture" : "denied");
      return () => {};
    }
  }
  const type = "ondeviceorientationabsolute" in win ? "deviceorientationabsolute" : "deviceorientation";
  const monitor = createInterferenceMonitor();
  const clock = () => performance.now();
  const angleNow = () => win.screen?.orientation?.angle ?? 0;
  const relativeHandler = (e) => {
    if (e.absolute || !Number.isFinite(e.alpha)) return;
    const r = orientationToHeading(e.alpha, e.beta ?? 0, e.gamma ?? 0, angleNow());
    monitor.relative(r.heading, r.tilt, clock());
  };
  let got = false;
  const handler = (e) => {
    let reading;
    if (Number.isFinite(e.webkitCompassHeading)) {
      const accuracy = e.webkitCompassAccuracy;
      reading = {
        heading: normalize360(e.webkitCompassHeading + angleNow()),
        tilt: orientationToHeading(0, e.beta ?? 0, e.gamma ?? 0).tilt,
        disturbed: Number.isFinite(accuracy) && (accuracy < 0 || accuracy > 20), // iOS memberi perkiraan galat
      };
    } else if (Number.isFinite(e.alpha) && (e.absolute || type === "deviceorientationabsolute")) {
      reading = orientationToHeading(e.alpha, e.beta ?? 0, e.gamma ?? 0, angleNow());
      reading.disturbed = monitor.absolute(reading.heading, reading.tilt, clock());
    } else return;
    got = true;
    onReading(reading);
  };
  win.addEventListener(type, handler);
  if (type === "deviceorientationabsolute") win.addEventListener("deviceorientation", relativeHandler);
  const timer = setTimeout(() => got || onUnavailable("nodata"), waitMs);
  return () => {
    clearTimeout(timer);
    win.removeEventListener(type, handler);
    win.removeEventListener("deviceorientation", relativeHandler);
  };
}
