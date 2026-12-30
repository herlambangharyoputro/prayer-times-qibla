// Perhitungan arah kiblat (great-circle, utara sejati).
export const KAABA = Object.freeze({ lat: 21.422487, lon: 39.826206 });

const EARTH_RADIUS_KM = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export const normalize360 = (d) => ((d % 360) + 360) % 360;

// Selisih sudut terpendek dari a ke b, hasil -180..180 (positif = putar ke kanan).
export const angleDiff = (a, b) => normalize360(b - a + 180) - 180;

function assertCoords(lat, lon) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new RangeError("Lintang harus di antara -90 dan 90");
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new RangeError("Bujur harus di antara -180 dan 180");
  }
}

// Arah ke Ka'bah dalam derajat, searah jarum jam dari utara sejati.
export function qiblaBearing(lat, lon) {
  assertCoords(lat, lon);
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const dLon = rad(KAABA.lon - lon);
  const y = Math.sin(dLon) * Math.cos(p2);
  const x =
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
  return normalize360(deg(Math.atan2(y, x)));
}

// Jarak permukaan ke Ka'bah dalam km (haversine).
export function qiblaDistanceKm(lat, lon) {
  assertCoords(lat, lon);
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const a =
    Math.sin((p2 - p1) / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(rad(KAABA.lon - lon) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}
