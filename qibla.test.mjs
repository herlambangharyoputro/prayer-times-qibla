import test from "node:test";
import assert from "node:assert/strict";
import { KAABA, qiblaBearing, qiblaDistanceKm, angleDiff, normalize360 } from "./qibla.js";

const R = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const vec = (lat, lon) => [
  Math.cos(rad(lat)) * Math.cos(rad(lon)),
  Math.cos(rad(lat)) * Math.sin(rad(lon)),
  Math.sin(rad(lat)),
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Metode pembanding independen: proyeksi vektor 3D ke sumbu timur & utara lokal.
function viaVectors(lat, lon) {
  const k = vec(KAABA.lat, KAABA.lon);
  const east = [-Math.sin(rad(lon)), Math.cos(rad(lon)), 0];
  const north = [
    -Math.sin(rad(lat)) * Math.cos(rad(lon)),
    -Math.sin(rad(lat)) * Math.sin(rad(lon)),
    Math.cos(rad(lat)),
  ];
  return {
    bearing: normalize360(deg(Math.atan2(dot(k, east), dot(k, north)))),
    km: R * Math.acos(Math.max(-1, Math.min(1, dot(k, vec(lat, lon))))),
  };
}

const cities = {
  Surabaya: [-7.2575, 112.7521],
  Jakarta: [-6.2088, 106.8456],
  "Banda Aceh": [5.5483, 95.3238],
  Jayapura: [-2.5337, 140.7181],
  London: [51.5074, -0.1278],
  "New York": [40.7128, -74.006],
  "Cape Town": [-33.9249, 18.4241],
  Auckland: [-36.8485, 174.7633],
};

for (const [name, [lat, lon]] of Object.entries(cities)) {
  test(name, () => {
    const b = qiblaBearing(lat, lon);
    const d = qiblaDistanceKm(lat, lon);
    const ref = viaVectors(lat, lon);
    console.log(`${name}: ${b.toFixed(2)} deg, ${d.toFixed(0)} km`);
    assert.ok(Math.abs(angleDiff(b, ref.bearing)) < 1e-6);
    assert.ok(Math.abs(d - ref.km) < 0.01);
  });
}

test("5000 titik acak cocok dengan metode vektor", () => {
  for (let i = 0; i < 5000; i++) {
    const lat = Math.random() * 178 - 89;
    const lon = Math.random() * 360 - 180;
    assert.ok(Math.abs(angleDiff(qiblaBearing(lat, lon), viaVectors(lat, lon).bearing)) < 1e-4);
  }
});

test("arah mata angin di sekitar Ka'bah", () => {
  assert.ok(Math.abs(angleDiff(qiblaBearing(KAABA.lat - 1, KAABA.lon), 0)) < 1e-9);
  assert.ok(Math.abs(angleDiff(qiblaBearing(KAABA.lat + 1, KAABA.lon), 180)) < 1e-9);
  assert.ok(Math.abs(angleDiff(qiblaBearing(KAABA.lat, KAABA.lon + 0.01), 270)) < 0.01);
  assert.ok(Math.abs(angleDiff(qiblaBearing(KAABA.lat, KAABA.lon - 0.01), 90)) < 0.01);
});

test("angleDiff melewati utara dengan benar", () => {
  assert.equal(angleDiff(350, 10), 20);
  assert.equal(angleDiff(10, 350), -20);
});

test("koordinat tidak valid ditolak", () => {
  assert.throws(() => qiblaBearing(91, 0), RangeError);
  assert.throws(() => qiblaBearing(0, 181), RangeError);
  assert.throws(() => qiblaBearing(NaN, 0), RangeError);
});
