import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SURAHS } from "./quran-meta.js";
import { parseQuran } from "./quran.js";
import { TAJWID } from "./tajwid.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const quran = parseQuran(read("./quran/quran-uthmani.txt"));
const data = JSON.parse(read("./quran/tajwid.json"));
const each = (fn) =>
  data.surahs.forEach((ayahs, s) =>
    ayahs.forEach((runs, a) => {
      for (let i = 0; i < runs.length; i += 3) fn(data.rules[runs[i]], runs[i + 1], runs[i + 2], quran[s].ayahs[a], `${s + 1}:${a + 1}`);
    }),
  );
const rulesOf = (s, a) => {
  const runs = data.surahs[s - 1][a - 1];
  const text = quran[s - 1].ayahs[a - 1];
  return Array.from({ length: runs.length / 3 }, (_, i) => [data.rules[runs[i * 3]], text.slice(runs[i * 3 + 1], runs[i * 3 + 1] + runs[i * 3 + 2])]);
};

test("semua ayat punya data dan semua hukum punya keterangan", () => {
  assert.equal(data.surahs.length, 114);
  data.surahs.forEach((a, i) => assert.equal(a.length, SURAHS[i].ayahs));
  assert.deepEqual([...data.rules].sort(), Object.keys(TAJWID).sort());
  for (const rule of data.rules) assert.ok(TAJWID[rule].name && TAJWID[rule].info && TAJWID[rule].group);
});
test("warna selalu mengenai huruf utuh, berurutan, dan tidak bertumpuk", () => {
  let last = { where: "", end: 0 };
  each((rule, start, size, text, where) => {
    assert.ok(size > 0 && start + size <= text.length, where);
    assert.ok(!/\p{Mn}/u.test(text[start]) && !/\p{Mn}/u.test(text[start + size] ?? " "), `${where} ${rule}`);
    assert.ok(text[start] !== " ", where);
    if (where === last.where) assert.ok(start >= last.end, where);
    last = { where, end: start + size };
  });
});
test("huruf sesuai dengan hukumnya", () => {
  each((rule, start, size, text, where) => {
    const c = text[start];
    if (rule === "ghunnah") assert.ok("نم".includes(c) && text.slice(start, start + size).includes("\u0651"), where);
    if (rule === "hamzat_wasl") assert.equal(c, "ٱ", where);
    if (rule === "lam_shamsiyyah") assert.equal(c, "ل", where);
    if (rule === "qalqalah") assert.ok("قطبجد".includes(c), where);
  });
});
test("contoh yang dikenal", () => {
  const has = (s, a, rule, letters) => assert.ok(rulesOf(s, a).some(([r, t]) => r === rule && t.normalize("NFD").replace(/[\p{M}ـ]/gu, "").startsWith(letters)), `${s}:${a} ${rule}`);
  has(1, 7, "madd_6", "ا");
  has(112, 1, "qalqalah", "د");
  has(114, 1, "ghunnah", "ن");
  has(105, 4, "ikhfa_shafawi", "م");
  has(104, 4, "iqlab", "ن");
  has(77, 20, "idghaam_mutaqaribayn", "ق");
});

for (const name of ["indonesia", "indopak"]) {
  const style = JSON.parse(read(`./quran/${name}.json`));
  const bare = (t) => t.normalize("NFD").replace(/[\p{M}\s\u0640\u06D4\u06D5\u06DD\u06DE\u06E5\u06E6\u06E9\u08E2]/gu, "").replace(/[اٱءأإآوؤىيئیےۓ]/g, "").replace(/ک/g, "ك").replace(/[ہھۃة]/g, "ه");
  test(`gaya ${name}: lengkap, kerangka huruf sama dengan Tanzil`, () => {
    assert.equal(style.surahs.length, 114);
    style.surahs.forEach((ayahs, s) => {
      assert.equal(ayahs.length, SURAHS[s].ayahs);
      ayahs.forEach((text, a) => {
        const where = `${s + 1}:${a + 1}`;
        if (["10:96", "72:16"].includes(where)) return; // perbedaan rasm yang dikenal
        assert.equal(bare(text), bare(quran[s].ayahs[a]), where);
      });
    });
  });
  test(`gaya ${name}: warna mengenai huruf utuh dan sesuai hukumnya`, () => {
    let count = 0;
    style.tajwid.forEach((ayahs, s) =>
      ayahs.forEach((runs, a) => {
        const text = style.surahs[s][a];
        let end = 0;
        for (let i = 0; i < runs.length; i += 3) {
          const [rule, start, size] = [data.rules[runs[i]], runs[i + 1], runs[i + 2]];
          const where = `${s + 1}:${a + 1} ${rule}`;
          const part = text.slice(start, start + size);
          assert.ok(start >= end && start + size <= text.length, where);
          assert.ok(!/\p{Mn}/u.test(text[start]) && !/\p{Mn}/u.test(text[start + size] ?? " "), where);
          if (rule === "ghunnah") assert.ok("نم".includes(part[0]) && part.includes("\u0651"), where);
          if (rule === "qalqalah") assert.ok("قطبجد".includes(part[0]), where);
          if (rule === "lam_shamsiyyah") assert.equal(part[0], "ل", where);
          if (["madd_muttasil", "madd_munfasil", "madd_6"].includes(rule)) assert.match(part, /[\u0653\u06E4\u089Cآ]/, where);
          end = start + size;
          count++;
        }
      }),
    );
    assert.ok(count > 67000);
  });
}
