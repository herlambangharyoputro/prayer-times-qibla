import test from "node:test";
import assert from "node:assert/strict";
import { MARK_KEY, isEnd, loadMark, looksAccidental, moveMark, percentRead, resumePlace, saveMark } from "./bookmark.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

test("simpan, muat, pindah, dan batal", () => {
  const s = memory();
  assert.equal(loadMark(s), null);
  const a = moveMark(null, 2, 142, 1000);
  assert.ok(saveMark(a, s));
  assert.deepEqual(loadMark(s), a);
  const b = moveMark(loadMark(s), 2, 150, 2000);
  saveMark(b, s);
  assert.deepEqual(loadMark(s).prev, { surah: 2, ayah: 142, at: 1000, khatam: 0 });
  saveMark(null, s);
  assert.equal(loadMark(s), null);
});
test("data rusak diabaikan", () => {
  const s = memory();
  for (const bad of ["{", "null", '{"surah":115,"ayah":1}', '{"surah":1,"ayah":8}', '{"surah":2,"ayah":0}', '{"surah":"2","ayah":1}']) {
    s.setItem(MARK_KEY, bad);
    assert.equal(loadMark(s), null, bad);
  }
});
test("penyimpanan ditolak dilaporkan", () => {
  assert.equal(saveMark({ surah: 1, ayah: 1 }, { setItem() { throw new Error("QuotaExceeded"); } }), false);
});
test("khatam dihitung sekali dan putaran baru dimulai", () => {
  const end = moveMark(moveMark(null, 114, 5, 1), 114, 6, 2);
  assert.ok(isEnd(end));
  assert.equal(end.khatam, 1);
  assert.equal(percentRead(end), 100);
  assert.deepEqual(resumePlace(end), { surah: 1, ayah: 1 });
  const again = moveMark(end, 2, 5, 3);
  assert.equal(again.khatam, 1);
  assert.equal(looksAccidental(again), false);
});
test("persentase dan tempat melanjutkan", () => {
  assert.equal(percentRead({ surah: 114, ayah: 5 }), 99.9);
  assert.equal(percentRead({ surah: 1, ayah: 1 }), 0);
  assert.deepEqual(resumePlace({ surah: 2, ayah: 142 }), { surah: 2, ayah: 142 });
  assert.deepEqual(resumePlace({ surah: 2, ayah: 286 }), { surah: 3, ayah: 1 });
});
test("lompatan mencurigakan", () => {
  const at = (s, a) => moveMark({ surah: 2, ayah: 142, at: 1, khatam: 0 }, s, a, 2);
  assert.equal(looksAccidental(at(2, 160)), false);
  assert.equal(looksAccidental(at(2, 100)), true);
  assert.equal(looksAccidental(at(18, 10)), true);
  assert.equal(looksAccidental(moveMark(null, 18, 10, 2)), false);
});
