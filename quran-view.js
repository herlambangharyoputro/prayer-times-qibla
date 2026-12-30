import { JUZ, SURAHS, juzOf } from "./quran-meta.js";
import { loadQuran, loadTranslation } from "./quran.js";

const $ = (id) => document.getElementById(id);
const PREFS_KEY = "kiblat.quran.prefs.v1";
const SIZES = [24, 28, 32, 36, 42, 48];

const prefs = { size: 2, translation: true, list: "surat" };
try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY));
  if (SIZES[saved?.size]) prefs.size = saved.size;
  if (typeof saved?.translation === "boolean") prefs.translation = saved.translation;
  if (saved?.list === "juz") prefs.list = "juz";
} catch {
  // Pakai pengaturan bawaan.
}
function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Pengaturan hanya berlaku untuk sesi ini.
  }
}

const juzStart = new Map(JUZ.map(([s, a], i) => [`${s}:${a}`, i + 1]));
let listScroll = 0;
let opened = 0; // surat yang sedang tampil, 0 = daftar
let ticket = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const simplify = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

// "2:255", "2 255", atau "al-baqarah 255" menjadi { surah, ayah }.
export function parseReference(query) {
  const m = /^(.*?)[\s:]+(\d+)$/.exec(query.trim());
  if (!m) return null;
  const name = m[1].trim();
  const surah = /^\d+$/.test(name) ? Number(name) : (matches(name)[0]?.number ?? 0);
  const ayah = Number(m[2]);
  return SURAHS[surah - 1] && ayah >= 1 && ayah <= SURAHS[surah - 1].ayahs ? { surah, ayah } : null;
}

function matches(query) {
  const q = simplify(query);
  if (!q) return SURAHS;
  if (/^\d+$/.test(q)) return SURAHS.filter((s) => String(s.number).startsWith(q)).sort((a, b) => (b.number == q) - (a.number == q));
  // Cocokkan juga tanpa kata sandang: "baqarah" untuk "Al-Baqarah".
  const rank = (s) => {
    const full = simplify(s.name);
    const bare = simplify(s.name.replace(/^[A-Z][a-z]{1,2}-/, ""));
    return full === q || bare === q ? 0 : full.startsWith(q) || bare.startsWith(q) ? 1 : full.includes(q) ? 2 : 3;
  };
  return SURAHS.filter((s) => rank(s) < 3).sort((a, b) => rank(a) - rank(b) || a.number - b.number);
}

const row = (href, number, title, detail) =>
  el(
    "li",
    {},
    el("a", { href }, el("span", { className: "num", textContent: number }), el("span", { className: "name", textContent: title }), el("span", { className: "mute", textContent: detail })),
  );

function drawList() {
  const query = $("quran-search").value;
  const juz = prefs.list === "juz" && !query.trim();
  $("list-surat").setAttribute("aria-pressed", String(!juz));
  $("list-juz").setAttribute("aria-pressed", String(juz));
  const ref = parseReference(query);
  const rows = juz
    ? JUZ.map(([s, a], i) => row(`#quran/${s}/${a}`, i + 1, `Juz ${i + 1}`, `${SURAHS[s - 1].name} ${a}`))
    : ref
      ? [row(`#quran/${ref.surah}/${ref.ayah}`, ref.surah, `${SURAHS[ref.surah - 1].name} ayat ${ref.ayah}`, `Juz ${juzOf(ref.surah, ref.ayah)}`)]
      : matches(query).map((s) => row(`#quran/${s.number}`, s.number, s.name, `${s.ayahs} ayat`));
  $("quran-items").replaceChildren(...(rows.length ? rows : [el("li", { className: "mute", textContent: "Surat tidak ditemukan." })]));
}

function applyPrefs() {
  $("quran-text").style.setProperty("--arab", `${SIZES[prefs.size]}px`);
  $("smaller").disabled = prefs.size === 0;
  $("larger").disabled = prefs.size === SIZES.length - 1;
  $("translation").setAttribute("aria-pressed", String(prefs.translation));
  $("quran-text").classList.toggle("no-translation", !prefs.translation);
}

function translationNode({ text, notes }) {
  const p = el("p", { className: "arti" });
  for (const part of text.split(/(\[\d+\])/)) p.append(/^\[\d+\]$/.test(part) ? el("sup", { textContent: part }) : part);
  if (!notes) return p;
  return el("div", { className: "arti" }, p, el("details", {}, el("summary", { textContent: "Catatan kaki" }), el("p", { textContent: notes })));
}

// Di teks Tanzil tanda waqaf didahului spasi. Ikat dengan kata sebelumnya agar tidak pindah
// ke awal baris berikutnya; isi teksnya sendiri tidak berubah.
function arabNode(text) {
  const node = el("p", { className: "arab", lang: "ar", dir: "rtl" });
  for (const part of text.split(/(\S+(?: [\u06D6-\u06DC\u06DE\u06E9]+)+)/)) {
    if (/ [\u06D6-\u06DC\u06DE\u06E9]/.test(part)) node.append(el("span", { className: "keep", textContent: part }));
    else if (part) node.append(part);
  }
  return node;
}

// Nomor ayat dalam bintang delapan (rub el hizb).
function badge(ayah) {
  const node = el("div", { className: "badge" });
  node.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 8h28v28H8Z"/><path d="M8 8h28v28H8Z" transform="rotate(45 22 22)"/><circle cx="22" cy="22" r="14"/></svg>';
  node.append(el("span", { textContent: ayah, ariaLabel: `Ayat ${ayah}` }));
  return node;
}

function ayahNode(surah, ayah, text, translation) {
  const node = el("li", { id: `ayat-${ayah}`, className: "ayah" });
  const juz = juzStart.get(`${surah}:${ayah}`);
  if (juz) node.append(el("div", { className: "juz", textContent: `Juz ${juz}` }));
  node.append(badge(ayah), arabNode(text));
  if (translation) node.append(translationNode(translation));
  return node;
}

async function openSurah(surah, ayah) {
  const mine = ++ticket;
  const info = SURAHS[surah - 1];
  $("quran-list").hidden = true;
  $("quran-read").hidden = false;
  $("surah-name").textContent = info.name;
  $("surah-info").textContent = `Surat ke-${surah} · ${info.ayahs} ayat`;
  if (opened !== surah) {
    opened = 0;
    $("quran-text").replaceChildren(el("p", { className: "mute", textContent: "Memuat…" }));
    let quran;
    let translation = null;
    try {
      [quran, translation] = await Promise.all([loadQuran(), loadTranslation().catch(() => null), document.fonts.load("32px 'Amiri Quran'", "ب").catch(() => {})]);
    } catch (err) {
      if (mine !== ticket) return;
      const retry = el("button", { type: "button", textContent: "Coba lagi" });
      retry.addEventListener("click", () => openSurah(surah, ayah));
      $("quran-text").replaceChildren(el("p", { textContent: `${err.message}. Periksa koneksi internet.` }), retry);
      return;
    }
    if (mine !== ticket) return;
    const { basmalah, ayahs } = quran[surah - 1];
    const nodes = [];
    if (basmalah) nodes.push(el("p", { className: "arab basmalah", lang: "ar", dir: "rtl", textContent: basmalah }));
    if (!translation) nodes.push(el("p", { className: "mute", textContent: "Terjemahan belum bisa dimuat." }));
    nodes.push(el("ol", {}, ...ayahs.map((text, i) => ayahNode(surah, i + 1, text, translation?.[surah - 1]?.[i]))));
    const nav = el("div", { className: "pager" });
    nav.append(
      surah > 1 ? el("a", { href: `#quran/${surah - 1}`, textContent: `‹ ${SURAHS[surah - 2].name}` }) : el("span"),
      surah < 114 ? el("a", { href: `#quran/${surah + 1}`, textContent: `${SURAHS[surah].name} ›` }) : el("span"),
    );
    nodes.push(nav);
    $("quran-text").replaceChildren(...nodes);
    $("quran-text").dataset.surah = surah;
    opened = translation ? surah : 0; // tanpa terjemahan, coba muat lagi saat dibuka ulang
  }
  const goal = ayah > 1 && $(`ayat-${ayah}`);
  if (goal) goal.scrollIntoView();
  else scrollTo(0, 0);
}

// Dipanggil saat alamat berubah: #quran, #quran/2, atau #quran/2/255.
export function showQuran(hash) {
  const [, s, a] = hash.split("/").map(Number);
  if (SURAHS[s - 1]) return openSurah(s, a >= 1 && a <= SURAHS[s - 1].ayahs ? a : 1);
  ticket++;
  $("quran-read").hidden = true;
  $("quran-list").hidden = false;
  if (!$("quran-items").childElementCount) drawList();
  scrollTo(0, listScroll);
}

export function initQuran() {
  applyPrefs();
  for (const kind of ["surat", "juz"]) {
    $(`list-${kind}`).addEventListener("click", () => {
      prefs.list = kind;
      savePrefs();
      $("quran-search").value = "";
      drawList();
    });
  }
  $("quran-search").addEventListener("input", drawList);
  $("quran-search").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("quran-items").querySelector("a")?.click();
  });
  $("quran-items").addEventListener("click", () => (listScroll = scrollY));
  const change = (fn) => () => {
    // Pertahankan ayat yang sedang dibaca saat ukuran atau terjemahan berubah.
    const top = $("quran-bar").getBoundingClientRect().bottom;
    const anchor = [...document.querySelectorAll(".ayah")].find((n) => n.getBoundingClientRect().bottom > top + 24);
    const before = anchor?.getBoundingClientRect().top;
    fn();
    savePrefs();
    applyPrefs();
    if (anchor) scrollBy(0, anchor.getBoundingClientRect().top - before);
  };
  $("smaller").addEventListener("click", change(() => prefs.size--));
  $("larger").addEventListener("click", change(() => prefs.size++));
  $("translation").addEventListener("click", change(() => (prefs.translation = !prefs.translation)));
}
