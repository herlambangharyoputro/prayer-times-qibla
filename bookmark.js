// Satu penanda "sudah dibaca sampai sini", tersimpan di HP ini saja.
import { SURAHS, TOTAL_AYAHS, ayahIndex } from "./quran-meta.js";

export const MARK_KEY = "kiblat.quran.mark.v1";

const validPlace = (p) => Number.isInteger(p?.surah) && Number.isInteger(p?.ayah) && p.ayah >= 1 && p.ayah <= (SURAHS[p.surah - 1]?.ayahs ?? 0);

export function loadMark(storage) {
  try {
    const mark = JSON.parse((storage ?? globalThis.localStorage).getItem(MARK_KEY));
    if (!validPlace(mark)) return null;
    return { surah: mark.surah, ayah: mark.ayah, at: Number(mark.at) || 0, khatam: Number(mark.khatam) || 0, prev: validPlace(mark.prev) ? mark.prev : null };
  } catch {
    return null;
  }
}

// mark null menghapus penanda. Mengembalikan false bila penyimpanan ditolak browser.
export function saveMark(mark, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    if (mark) store.setItem(MARK_KEY, JSON.stringify(mark));
    else store.removeItem(MARK_KEY);
    return true;
  } catch {
    return false;
  }
}

export const isEnd = (p) => ayahIndex(p.surah, p.ayah) === TOTAL_AYAHS;

// Penanda baru; menandai ayat terakhir An-Nas menambah hitungan khatam.
export function moveMark(old, surah, ayah, now) {
  const khatam = (old?.khatam ?? 0) + (isEnd({ surah, ayah }) ? 1 : 0);
  const prev = old && { surah: old.surah, ayah: old.ayah, at: old.at, khatam: old.khatam };
  return { surah, ayah, at: now, khatam, prev };
}

export const readCount = (mark) => ayahIndex(mark.surah, mark.ayah);

// Pembulatan ke bawah agar 100% hanya muncul saat benar-benar khatam.
export const percentRead = (mark) => Math.floor((readCount(mark) / TOTAL_AYAHS) * 1000) / 10;

// Tempat melanjutkan: ayat yang ditandai, atau awal surat berikutnya bila suratnya sudah selesai.
export function resumePlace(mark) {
  if (mark.ayah < SURAHS[mark.surah - 1].ayahs) return { surah: mark.surah, ayah: mark.ayah };
  return { surah: mark.surah === 114 ? 1 : mark.surah + 1, ayah: 1 };
}

// Lompatan mundur atau sangat jauh mungkin salah ketuk, jadi tawarkan kembali ke penanda sebelumnya.
export function looksAccidental(mark) {
  if (!mark.prev || isEnd(mark.prev)) return false;
  const delta = readCount(mark) - readCount(mark.prev);
  return delta < 0 || delta > 300;
}
