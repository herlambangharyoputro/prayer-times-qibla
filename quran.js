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

// Muat sekali; kegagalan tidak disimpan agar bisa dicoba lagi.
function once(url, parse, message) {
  let cached = null;
  return () =>
    (cached ??= fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(message);
        return res.text();
      })
      .then(parse)
      .catch(() => {
        cached = null;
        throw new Error(message);
      }));
}

export const loadQuran = once(TEXT_URL, parseQuran, "Teks Quran gagal dimuat");

// Pembaca CSV secukupnya: kolom berkutip, kutip ganda, dan baris baru di dalam kolom.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[i++];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") {
      row.push(field);
      field = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else if (c !== "\r") field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

// Hasil: [surat][ayat] = { text, notes }.
export function parseTranslation(csv) {
  const out = [];
  for (const [id, surah, ayah, text, notes] of parseCsv(csv)) {
    if (!/^\d+$/.test(id)) continue;
    (out[surah - 1] ??= [])[ayah - 1] = { text, notes };
  }
  return out;
}

// Data tajwid: [surat][ayat] berisi deret [hukum, awal, panjang, ...] terhadap teks yang ditampilkan.
export const loadTajwid = once(new URL("./quran/tajwid.json", import.meta.url), JSON.parse, "Data tajwid gagal dimuat");

// Gaya tulisan lain memuat teks dan posisi tajwidnya sekaligus, dengan nomor ayat yang sama.
const parseStyle = (source) => {
  const { basmalah, surahs, tajwid } = JSON.parse(source);
  return { runs: tajwid, surahs: surahs.map((ayahs, i) => ({ basmalah: i === 0 || i === 8 ? "" : basmalah, ayahs })) };
};
const styleFile = (name) => once(new URL(`./quran/${name}.json`, import.meta.url), parseStyle, "Teks Quran gagal dimuat");

// Setiap gaya: { surahs, runs }; runs null bila data tajwid gagal dimuat.
export const STYLES = {
  madinah: async () => {
    const [surahs, colors] = await Promise.all([loadQuran(), loadTajwid().catch(() => null)]);
    return { surahs, runs: colors?.surahs ?? null };
  },
  indonesia: styleFile("indonesia"),
  indopak: styleFile("indopak"),
};

// Cara baca Latin ejaan Indonesia: surahs[surat][ayat].
export const loadLatin = once(new URL("./quran/latin.json", import.meta.url), JSON.parse, "Cara baca gagal dimuat");

const TRANSLATION_URL = new URL("./quran/indonesian_affairs.csv", import.meta.url);
export const loadTranslation = once(TRANSLATION_URL, parseTranslation, "Terjemahan gagal dimuat");
