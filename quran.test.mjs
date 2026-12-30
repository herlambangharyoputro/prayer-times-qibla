import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { JUZ, SURAHS, TOTAL_AYAHS, ayahIndex, juzOf } from "./quran-meta.js";
import { parseCsv, parseQuran, parseTranslation } from "./quran.js";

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
test("terjemahan Kemenag v1.0.1 utuh dan lengkap", () => {
  const csv = readFileSync(new URL("./quran/indonesian_affairs.csv", import.meta.url));
  assert.equal(createHash("sha256").update(csv).digest("hex"), "2128f33fe41e683af4abe78090f0e35b5283514260896c7f1ba9eefe0b31a80d");
  const tr = parseTranslation(csv.toString("utf8"));
  assert.equal(tr.length, 114);
  tr.forEach((s, i) => {
    assert.equal(s.length, SURAHS[i].ayahs, SURAHS[i].name);
    s.forEach((a, j) => assert.ok(a?.text.trim(), `${i + 1}:${j + 1}`));
  });
  assert.equal(tr.flat().filter((a) => a.notes).length, 825);
  assert.ok(tr[113][5].text.endsWith('manusia."'));
});
test("pembaca CSV", () => {
  assert.deepEqual(parseCsv('a,"b ""c"", d\ne",\n1,2,3'), [["a", 'b "c", d\ne', ""], ["1", "2", "3"]]);
});
test("cara baca Latin lengkap", () => {
  const { surahs } = JSON.parse(readFileSync(new URL("./quran/latin.json", import.meta.url)));
  assert.equal(surahs.length, 114);
  surahs.forEach((s, i) => {
    assert.equal(s.length, SURAHS[i].ayahs, SURAHS[i].name);
    s.forEach((a, j) => assert.match(a, /^[\p{Script=Latin}\s'‘,.\-…]+$/u, `${i + 1}:${j + 1}`));
  });
  assert.equal(surahs[111][0], "Qul huwallāhu aḥad.");
});
