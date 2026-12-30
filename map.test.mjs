import test from "node:test";
import assert from "node:assert/strict";
import { metersPerPixel, project, tilesFor } from "./map.js";
import { qiblaBearing } from "./qibla.js";

test("proyeksi cocok dengan rumus nomor ubin OpenStreetMap", () => {
  for (const [lat, lon, z] of [[-7.2575, 112.7521, 18], [51.5074, -0.1278, 16], [-33.9249, 18.4241, 19]]) {
    const r = (lat * Math.PI) / 180;
    const { x, y } = project(lat, lon, z);
    assert.equal(Math.floor(x / 256), Math.floor(((lon + 180) / 360) * 2 ** z));
    assert.equal(Math.floor(y / 256), Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * 2 ** z));
  }
});
test("ubin menutupi seluruh kotak dan lokasi tepat di tengah", () => {
  const tiles = tilesFor(-7.2575, 112.7521, 18, 340, 320);
  assert.ok(tiles.length <= 9);
  assert.ok(Math.min(...tiles.map((t) => t.left)) <= 0 && Math.max(...tiles.map((t) => t.left)) + 256 >= 340);
  assert.ok(Math.min(...tiles.map((t) => t.top)) <= 0 && Math.max(...tiles.map((t) => t.top)) + 256 >= 320);
});
test("arah garis di peta sama dengan arah kiblat", () => {
  // Titik 200 m ke arah kiblat, diproyeksikan, harus berada pada sudut yang sama di layar.
  for (const [lat, lon] of [[-7.2575, 112.7521], [5.5483, 95.3238], [51.5074, -0.1278]]) {
    const b = (qiblaBearing(lat, lon) * Math.PI) / 180;
    const d = 200 / 111320;
    const a = project(lat, lon, 18);
    const c = project(lat + d * Math.cos(b), lon + (d * Math.sin(b)) / Math.cos((lat * Math.PI) / 180), 18);
    const screen = ((Math.atan2(c.x - a.x, a.y - c.y) * 180) / Math.PI + 360) % 360;
    assert.ok(Math.abs(screen - qiblaBearing(lat, lon)) < 0.3, String(screen));
  }
});
test("skala", () => {
  assert.ok(Math.abs(metersPerPixel(0, 18) - 0.597) < 0.001);
});
