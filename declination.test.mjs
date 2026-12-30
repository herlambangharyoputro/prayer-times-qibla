import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { magneticDeclination } from "./declination.js";

// Nilai acuan dihitung dengan pustaka pygeomag (implementasi WMM2025 terpisah).
const ref = JSON.parse(readFileSync(new URL("./declination.ref.json", import.meta.url)));
test("deklinasi cocok dengan pustaka acuan", () => {
  let worst = 0;
  for (const [lat, lon, iso, want] of ref) {
    const diff = Math.abs(((magneticDeclination(lat, lon, new Date(iso)) - want + 540) % 360) - 180);
    worst = Math.max(worst, diff);
  }
  console.log(`selisih terbesar ${worst.toFixed(4)} derajat dari ${ref.length} titik`);
  assert.ok(worst < 0.02);
});
