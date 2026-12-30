import test from "node:test";
import assert from "node:assert/strict";
import { CITIES } from "./cities.js";
import { STORAGE_KEY, getGpsLocation, loadLocation, parseCoords, saveLocation, searchCities } from "./location.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const okPos = { coords: { latitude: -7.25, longitude: 112.75, accuracy: 12 }, timestamp: 1 };

test("parseCoords menerima format umum", () => {
  const want = { lat: -7.2575, lon: 112.7521 };
  for (const s of ["-7.2575, 112.7521", "-7.2575,112.7521", "-7,2575; 112,7521", "-7.2575 112.7521", "-7,2575 112,7521", "-7,2575, 112,7521", "−7.2575°, 112.7521°"]) {
    assert.deepEqual(parseCoords(s), want, s);
  }
});

test("parseCoords menolak yang tidak valid", () => {
  for (const s of ["", "Malang", "91, 10", "10, 181", "-7.25", "1,2,3", "-7,2575,112,7521"]) assert.equal(parseCoords(s), null, s);
});

test("GPS berhasil", async () => {
  const loc = await getGpsLocation({ getCurrentPosition: (ok) => ok(okPos) });
  assert.equal(loc.lat, -7.25);
  assert.equal(loc.accuracy, 12);
});

test("GPS timeout lalu memakai lokasi jaringan", async () => {
  const modes = [];
  const loc = await getGpsLocation({
    getCurrentPosition: (ok, fail, o) => {
      modes.push(o.enableHighAccuracy);
      o.enableHighAccuracy ? fail({ code: 3 }) : ok(okPos);
    },
  });
  assert.deepEqual(modes, [true, false]);
  assert.equal(loc.lon, 112.75);
});

test("izin ditolak tidak dicoba ulang", async () => {
  let n = 0;
  await assert.rejects(getGpsLocation({ getCurrentPosition: (_, fail) => { n++; fail({ code: 1 }); } }), { code: 1 });
  assert.equal(n, 1);
});

test("GPS tidak didukung", async () => {
  await assert.rejects(getGpsLocation(null), { code: 0 });
});

test("simpan dan muat, data rusak diabaikan", () => {
  const s = memory();
  const loc = { source: "city", name: "Malang", lat: -7.9666, lon: 112.6326 };
  assert.equal(loadLocation(s), null);
  assert.ok(saveLocation(loc, s));
  assert.deepEqual(loadLocation(s), loc);
  for (const bad of ["{", "null", '{"source":"city","lat":999,"lon":0}', '{"source":"x","lat":1,"lon":1}']) {
    s.setItem(STORAGE_KEY, bad);
    assert.equal(loadLocation(s), null, bad);
  }
});

test("pencarian kota", () => {
  assert.equal(searchCities(CITIES, "sura")[0].name, "Surabaya");
  assert.ok(searchCities(CITIES, "solo").some((c) => c.name.includes("Solo")));
  assert.deepEqual(searchCities(CITIES, "  "), []);
});

test("koordinat kota berada di wilayah Indonesia dan nama unik", () => {
  assert.equal(new Set(CITIES.map((c) => c.name)).size, CITIES.length);
  for (const c of CITIES) assert.ok(c.lat > -11.1 && c.lat < 6.1 && c.lon > 95 && c.lon < 141.1, c.name);
});
