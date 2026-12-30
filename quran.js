// Membaca teks Tanzil apa adanya. Berkas sumber tidak pernah diubah; hanya basmalah pembuka
// yang dipisahkan saat ditampilkan, karena Tanzil menempelkannya di ayat pertama.
const TEXT_URL = new URL("./quran/quran-uthmani.txt", import.meta.url);

export function parseQuran(source) {
  const surahs = [];
  for (const line of source.split("\n")) {
    const m = /^(\d+)\|(\d+)\|(.+)$/.exec(line);
    if (!m) continue;
    const [surah, ayah] = [Number(m[1]), Number(m[2])];
    const s = (surahs[surah - 1] ??= { basmalah: "", ayahs: [] });
    let text = m[3];
    if (ayah === 1 && surah !== 1 && surah !== 9) {
      const words = text.split(" ");
      s.basmalah = words.slice(0, 4).join(" ");
      text = words.slice(4).join(" ");
    }
    s.ayahs[ayah - 1] = text;
  }
  return surahs;
}

let cached = null;
export function loadQuran() {
  cached ??= fetch(TEXT_URL)
    .then((res) => {
      if (!res.ok) throw new Error("Teks Quran gagal dimuat");
      return res.text();
    })
    .then(parseQuran)
    .catch((err) => {
      cached = null;
      throw err;
    });
  return cached;
}
