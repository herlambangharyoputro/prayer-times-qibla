import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { JUZ, SURAHS, TOTAL_AYAHS, ayahIndex, juzOf } from "./quran-meta.js";
import { parseQuran } from "./quran.js";

const file = readFileSync(new URL("./quran/quran-uthmani.txt", import.meta.url));
const source = file.toString("utf8");
const quran = parseQuran(source);

test("berkas Tanzil tidak berubah satu byte pun", () => {
  const sha = createHash("sha256").update(file).digest("hex");
  assert.equal(sha, "6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f");
  assert.match(source, /Tanzil Quran Text \(Uthmani, Version 1\.1\)/);
});
test("114 surat, 6236 ayat, tanpa ayat kosong", () => {
  assert.equal(quran.length, 114);
  quran.forEach((s, i) => {
    assert.equal(s.ayahs.length, SURAHS[i].ayahs, SURAHS[i].name);
    s.ayahs.forEach((a, j) => assert.ok(a?.trim(), `${i + 1}:${j + 1}`));
  });
  assert.equal(quran.reduce((n, s) => n + s.ayahs.length, 0), TOTAL_AYAHS);
});
test("basmalah dipisah tanpa mengubah teks", () => {
  const plain = (t) => t.normalize("NFD").replace(/\p{M}/gu, "");
  const opening = plain(quran[0].ayahs[0]);
  const rebuilt = quran.flatMap((s, i) =>
    s.ayahs.map((a, j) => `${i + 1}|${j + 1}|${j === 0 && s.basmalah ? `${s.basmalah} ` : ""}${a}`),
  );
  assert.deepEqual(rebuilt, source.split("\n").filter((l) => /^\d/.test(l)));
  quran.forEach((s, i) => {
    if (i === 0 || i === 8) assert.equal(s.basmalah, "");
    else assert.equal(plain(s.basmalah), opening, SURAHS[i].name);
  });
});
test("indeks ayat dan juz", () => {
  assert.equal(ayahIndex(1, 1), 1);
  assert.equal(ayahIndex(114, 6), TOTAL_AYAHS);
  assert.equal(JUZ.length, 30);
  JUZ.forEach(([s, a], i) => assert.equal(juzOf(s, a), i + 1));
  assert.equal(juzOf(2, 141), 1);
  assert.equal(juzOf(114, 6), 30);
});
