import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CITIES, nearestCity } from "./cities.js";
import { manualLocation } from "./location.js";
import { civilDate, formatCountdown, formatTime, nextPrayer, prayerTimes } from "./prayer.js";

const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return { y, m, d }; };
const mins = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const ORDER = ["imsak", "subuh", "terbit", "duha", "zuhur", "asar", "magrib", "isya"];

// Jadwal imsakiyah 1447 H Majelis Tarjih PP Muhammadiyah, 18 Feb - 19 Mar 2026.
const ref = JSON.parse(readFileSync(new URL("./prayer.ref.json", import.meta.url)));
for (const place of ref) {
  test(`cocok dengan jadwal Muhammadiyah ${place.name}`, () => {
    const hist = {};
    for (const [date, ...official] of place.rows) {
      const t = prayerTimes(parse(date), place);
      ORDER.forEach((k, i) => {
        const e = mins(formatTime(t[k], place.tz)) - mins(official[i]);
        (hist[k] ??= {})[e] = (hist[k][e] ?? 0) + 1;
        assert.ok(Math.abs(e) <= (k === "terbit" ? 2 : 1), `${date} ${k} selisih ${e}`);
      });
    }
    console.log(place.name, JSON.stringify(hist).replaceAll('"', ""));
  });
}

test("urutan waktu benar sepanjang tahun di semua kota", () => {
  for (const c of CITIES) {
    for (let i = 0; i < 365; i += 5) {
      const date = civilDate(Date.UTC(2027, 0, 1 + i, 5), c.tz);
      const t = prayerTimes(date, c);
      for (let j = 1; j < ORDER.length; j++) assert.ok(t[ORDER[j]] > t[ORDER[j - 1]], `${c.name} ${ORDER[j]}`);
      assert.deepEqual(civilDate(t.subuh, c.tz), date);
      assert.deepEqual(civilDate(t.isya, c.tz), date);
    }
  }
});
test("lintang tinggi: waktu yang tidak terjadi bernilai null", () => {
  const t = prayerTimes({ y: 2027, m: 6, d: 21 }, { lat: 60, lon: 25 });
  assert.equal(t.subuh, null);
  assert.equal(t.imsak, null);
  assert.equal(formatTime(t.isya, "Europe/Helsinki"), "–");
  assert.ok(t.zuhur);
});
test("zona waktu mengikuti kota terdekat", () => {
  assert.equal(manualLocation({ lat: -8.51, lon: 115.26 }).tz, "Asia/Makassar");
  assert.equal(manualLocation({ lat: -8.1, lon: 112.17 }).tz, "Asia/Jakarta");
  assert.equal(nearestCity(-7.98, 112.62).city.name, "Malang");
});

const sby = CITIES.find((c) => c.name === "Surabaya");
const wib = (s) => Date.parse(`${s}+07:00`);
test("salat berikutnya, termasuk pergantian hari dan tahun", () => {
  const at = (s) => { const n = nextPrayer(wib(s), sby, sby.tz); return [n.name, formatTime(n.time, sby.tz), n.tomorrow]; };
  assert.deepEqual(at("2026-12-30T00:30:00"), ["subuh", "04:00", false]);
  assert.deepEqual(at("2026-12-30T07:01:00"), ["zuhur", "11:33", false]);
  assert.deepEqual(at("2026-12-30T11:33:00"), ["asar", "15:00", false]);
  const last = at("2026-12-31T23:00:00");
  assert.equal(last[0], "subuh");
  assert.equal(last[2], true);
});
test("hitung mundur", () => {
  assert.equal(formatCountdown(3 * 3600000 + 5 * 60000 + 9000), "3 jam 5 menit lagi");
  assert.equal(formatCountdown(3600000), "1 jam lagi");
  assert.equal(formatCountdown(61000), "1 menit 1 detik lagi");
  assert.equal(formatCountdown(900), "1 detik lagi");
});
