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

export const needsPermission = (win = globalThis) =>
  typeof win.DeviceOrientationEvent?.requestPermission === "function";

// Mulai membaca kompas. onReading({ heading, tilt }) memakai utara magnetik.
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
  let got = false;
  const handler = (e) => {
    let reading;
    if (Number.isFinite(e.webkitCompassHeading)) {
      const angle = win.screen?.orientation?.angle ?? 0;
      reading = {
        heading: normalize360(e.webkitCompassHeading + angle),
        tilt: orientationToHeading(0, e.beta ?? 0, e.gamma ?? 0).tilt,
      };
    } else if (Number.isFinite(e.alpha) && (e.absolute || type === "deviceorientationabsolute")) {
      reading = orientationToHeading(e.alpha, e.beta ?? 0, e.gamma ?? 0, win.screen?.orientation?.angle ?? 0);
    } else return;
    got = true;
    onReading(reading);
  };
  win.addEventListener(type, handler);
  const timer = setTimeout(() => got || onUnavailable("nodata"), waitMs);
  return () => {
    clearTimeout(timer);
    win.removeEventListener(type, handler);
  };
}
