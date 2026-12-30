import { isEnd, loadMark, looksAccidental, moveMark, percentRead, readCount, resumePlace, saveMark } from "./bookmark.js";
import { JUZ, SURAHS, TOTAL_AYAHS, juzOf } from "./quran-meta.js";
import { STYLES, loadLatin, loadQuran, loadTajwid, loadTranslation } from "./quran.js";
import { TAJWID, canColor, clearPaint, paint, ruleAt } from "./tajwid.js";
import { formatWhen } from "./time.js";

const $ = (id) => document.getElementById(id);
const PREFS_KEY = "kiblat.quran.prefs.v1";
const SIZES = [24, 28, 32, 36, 42, 48];
const FONTS = { madinah: "'Amiri Quran'", indonesia: "'Scheherazade New'", indopak: "'DigitalKhatt IndoPak'" };

const prefs = { style: "madinah", size: 2, translation: true, latin: false, tajwid: true, list: "surat" };
try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY));
  if (SIZES[saved?.size]) prefs.size = saved.size;
  if (Object.hasOwn(STYLES, saved?.style ?? "")) prefs.style = saved.style;
  for (const key of ["translation", "latin", "tajwid"]) if (typeof saved?.[key] === "boolean") prefs[key] = saved[key];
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

// Garis penutup basmalah dengan bintang delapan, sama dengan bingkai nomor ayat.
const ORNAMENT =
  '<svg class="ornament" viewBox="0 0 64 26" aria-hidden="true"><path d="M26 7h12v12H26Z"/><path d="M26 7h12v12H26Z" transform="rotate(45 32 13)"/><circle cx="32" cy="13" r="2.2"/><circle cx="14" cy="13" r="1.6"/><circle cx="50" cy="13" r="1.6"/></svg>';

const juzStart = new Map(JUZ.map(([s, a], i) => [`${s}:${a}`, i + 1]));
let listScroll = 0;
let opened = 0; // surat yang sedang tampil, 0 = daftar
let ticket = 0;
let rules = null; // daftar nama hukum tajwid, setelah dimuat
let runs = null; // posisi tajwid untuk gaya tulisan yang tampil
let basmalahRuns = null;
let complete = false;
let shown = ""; // gaya tulisan yang sedang tampil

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
  for (const name of Object.keys(STYLES)) {
    $(`style-${name}`).setAttribute("aria-pressed", String(name === prefs.style));
    $("quran-text").classList.toggle(`style-${name}`, name === prefs.style);
  }
  $("size-label").textContent = `${prefs.size + 1} dari ${SIZES.length}`;
  $("translation").checked = prefs.translation;
  $("latin").checked = prefs.latin;
  $("tajwid").checked = prefs.tajwid && canColor();
  $("tajwid").disabled = !canColor();
  $("tajwid-note").hidden = canColor();
  $("quran-text").classList.toggle("no-translation", !prefs.translation);
  $("quran-text").classList.toggle("no-latin", !prefs.latin);
  colorTajwid();
}

const runsOf = (ayah) => runs?.[opened - 1]?.[ayah - 1] ?? [];

function colorTajwid() {
  if (!opened || !rules || !runs || !prefs.tajwid) return clearPaint();
  const items = [...$("quran-text").querySelectorAll(".ayah .arab")].map((node, i) => ({ node, runs: runsOf(i + 1) }));
  const opening = $("quran-text").querySelector(".basmalah");
  if (opening && basmalahRuns) items.push({ node: opening, runs: basmalahRuns });
  paint(rules, items);
}

// Daftar warna; contohnya diambil dari teks Quran sendiri, bukan ditulis ulang.
async function openTajwidInfo() {
  closeMenu();
  const dialog = $("tajwid-info");
  dialog.showModal();
  if ($("tajwid-list").childElementCount) return;
  let data;
  let quran;
  try {
    [data, quran] = await Promise.all([loadTajwid(), loadQuran()]);
  } catch (err) {
    $("tajwid-list").replaceChildren();
    return toast(err.message);
  }
  const samples = [];
  const items = data.rules.map((rule, index) => {
    const { name, info, group } = TAJWID[rule];
    const [s, a, from, to] = data.examples[index];
    const sample = el("span", { className: "sample", lang: "ar", dir: "rtl", textContent: quran[s - 1].ayahs[a - 1].slice(from, to) });
    const runs = data.surahs[s - 1][a - 1];
    const own = [];
    for (let i = 0; i < runs.length; i += 3) if (runs[i] === index && runs[i + 1] >= from && runs[i + 1] < to) own.push(index, runs[i + 1] - from, runs[i + 2]);
    samples.push({ node: sample, runs: own });
    const swatch = el("span", { className: `swatch sw-${group}` });
    return el("li", {}, swatch, el("div", {}, el("strong", { textContent: name }), el("p", { textContent: info })), sample);
  });
  $("tajwid-list").replaceChildren(...items);
  paint(data.rules, samples, "-contoh");
}

function closeMenu() {
  $("menu").hidden = true;
  $("menu-button").setAttribute("aria-expanded", "false");
}

function translationNode({ text, notes }) {
  const p = el("p", { className: "arti" });
  for (const part of text.split(/(\[\d+\])/)) p.append(/^\[\d+\]$/.test(part) ? el("sup", { textContent: part }) : part);
  if (!notes) return p;
  return el("div", { className: "arti" }, p, el("details", {}, el("summary", { textContent: "Catatan kaki" }), el("p", { textContent: notes })));
}

// Tanda waqaf kadang didahului spasi. Ikat dengan kata sebelumnya agar tidak pindah
// ke awal baris berikutnya; isi teksnya sendiri tidak berubah.
const SIGNS = "[\\u0615\\u0617\\u06D4-\\u06DC\\u06DE\\u06DF\\u06E9\\u08D5-\\u08E2]";
const WITH_SIGN = new RegExp(`(\\S+(?: ${SIGNS}+)+)`);
const HAS_SIGN = new RegExp(` ${SIGNS}`);
function arabNode(text) {
  const node = el("p", { className: "arab", lang: "ar", dir: "rtl" });
  for (const part of text.split(WITH_SIGN)) {
    if (HAS_SIGN.test(part)) node.append(el("span", { className: "keep", textContent: part }));
    else if (part) node.append(part);
  }
  return node;
}

// Nomor ayat dalam bintang delapan (rub el hizb); mengetuknya memindahkan penanda bacaan.
function badge(ayah) {
  const node = el("button", { className: "badge", type: "button", ariaLabel: `Ayat ${ayah}, tandai sudah dibaca sampai sini` });
  node.dataset.ayah = ayah;
  node.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 8h28v28H8Z"/><path d="M8 8h28v28H8Z" transform="rotate(45 22 22)"/><circle cx="22" cy="22" r="14"/></svg>';
  node.append(el("span", { textContent: ayah }));
  return node;
}

function ayahNode(surah, ayah, text, translation, latin) {
  const node = el("li", { id: `ayat-${ayah}`, className: "ayah" });
  const juz = juzStart.get(`${surah}:${ayah}`);
  if (juz) node.append(el("div", { className: "juz", textContent: `Juz ${juz}` }));
  node.append(el("div", { className: "top" }, badge(ayah), el("span", { className: "marked" })), arabNode(text));
  if (latin) node.append(el("p", { className: "latin", textContent: latin }));
  if (translation) node.append(translationNode(translation));
  return node;
}

async function openSurah(surah, ayah) {
  const mine = ++ticket;
  const info = SURAHS[surah - 1];
  closeMenu();
  $("quran-list").hidden = true;
  $("quran-read").hidden = false;
  $("surah-name").textContent = info.name;
  $("surah-info").textContent = `Surat ke-${surah} · ${info.ayahs} ayat`;
  if (opened !== surah || !complete || shown !== prefs.style) {
    $("toast").hidden = true;
    opened = 0;
    clearPaint();
    $("quran-text").replaceChildren(el("p", { className: "mute", textContent: "Memuat…" }));
    const style = prefs.style;
    let quran;
    let colors = null;
    let translation = null;
    let latin = null;
    try {
      [quran, translation, colors, latin] = await Promise.all([STYLES[style](), loadTranslation().catch(() => null), loadTajwid().catch(() => null), loadLatin().catch(() => null), document.fonts.load(`32px ${FONTS[style]}`, "ب").catch(() => {})]);
    } catch (err) {
      if (mine !== ticket) return;
      const retry = el("button", { type: "button", textContent: "Coba lagi" });
      retry.addEventListener("click", () => openSurah(surah, ayah));
      $("quran-text").replaceChildren(el("p", { textContent: `${err.message}. Periksa koneksi internet.` }), retry);
      return;
    }
    if (mine !== ticket) return;
    rules = colors?.rules ?? null;
    runs = quran.runs;
    const { basmalah, ayahs } = quran.surahs[surah - 1];
    basmalahRuns = basmalah === quran.surahs[0].ayahs[0] ? runs?.[0][0] : null;
    const nodes = [];
    if (basmalah) {
      const opening = el("p", { className: "arab basmalah", lang: "ar", dir: "rtl", textContent: basmalah });
      opening.insertAdjacentHTML("beforeend", ORNAMENT);
      nodes.push(opening);
    }
    if (!translation) nodes.push(el("p", { className: "mute", textContent: "Terjemahan belum bisa dimuat." }));
    nodes.push(el("ol", {}, ...ayahs.map((text, i) => ayahNode(surah, i + 1, text, translation?.[surah - 1]?.[i], latin?.surahs[surah - 1][i]))));
    const nav = el("div", { className: "pager" });
    nav.append(
      surah > 1 ? el("a", { href: `#quran/${surah - 1}`, textContent: `‹ ${SURAHS[surah - 2].name}` }) : el("span"),
      surah < 114 ? el("a", { href: `#quran/${surah + 1}`, textContent: `${SURAHS[surah].name} ›` }) : el("span"),
    );
    nodes.push(nav);
    $("quran-text").replaceChildren(...nodes);
    $("quran-text").dataset.surah = surah;
    showMark();
    opened = surah;
    shown = style;
    complete = Boolean(translation && rules && runs && latin); // bila ada yang gagal, coba muat lagi saat dibuka ulang
    colorTajwid();
  }
  const goal = ayah > 1 && $(`ayat-${ayah}`);
  if (goal) goal.scrollIntoView();
  else scrollTo(0, 0);
}

const placeName = ({ surah, ayah }) => `${SURAHS[surah - 1].name} ayat ${ayah}`;
const percent = (mark) => `${percentRead(mark).toLocaleString("id-ID")}%`;

// Samakan penanda di halaman baca dan kartu "Lanjutkan membaca" dengan yang tersimpan.
function showMark() {
  const mark = loadMark();
  const old = document.querySelector(".ayah.is-marked");
  if (old) {
    old.classList.remove("is-marked");
    old.querySelector(".marked").textContent = "";
  }
  if (mark && Number($("quran-text").dataset.surah) === mark.surah) {
    const node = $(`ayat-${mark.ayah}`);
    node?.classList.add("is-marked");
    if (node) node.querySelector(".marked").textContent = `Dibaca sampai sini · ${formatWhen(mark.at)}`;
  }

  $("resume").hidden = !mark;
  $("resume-tip").hidden = Boolean(mark);
  if (!mark) return;
  const done = isEnd(mark);
  const target = resumePlace(mark);
  $("resume-title").textContent = done ? `Khatam ke-${mark.khatam} selesai` : "Lanjutkan membaca";
  $("resume-place").textContent = done ? "Alhamdulillah" : placeName(mark);
  $("resume-detail").textContent = `Juz ${juzOf(mark.surah, mark.ayah)} · ditandai ${formatWhen(mark.at)}`;
  $("resume-bar").value = readCount(mark);
  $("resume-count").textContent = `${percent(mark)} · ${readCount(mark).toLocaleString("id-ID")} dari ${TOTAL_AYAHS.toLocaleString("id-ID")} ayat${mark.khatam && !done ? ` · khatam ${mark.khatam} kali` : ""}`;
  $("resume-link").href = `#quran/${target.surah}/${target.ayah}`;
  $("resume-link").textContent = done ? "Mulai lagi dari Al-Fatihah" : target.surah === mark.surah ? "Lanjutkan" : `Lanjut ke ${SURAHS[target.surah - 1].name}`;
  $("restore").hidden = !looksAccidental(mark);
  if (mark.prev) $("restore").textContent = `Kembalikan ke ${placeName(mark.prev)}`;
}

let toastTimer = 0;
function toast(message, undo) {
  $("toast-text").textContent = message;
  $("undo").hidden = !undo;
  $("undo").onclick = () => {
    undo();
    $("toast").hidden = true;
  };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 10000);
}

function markAyah(surah, ayah) {
  const old = loadMark();
  if (old?.surah === surah && old.ayah === ayah) return toast("Penanda sudah ada di ayat ini.");
  const mark = moveMark(old, surah, ayah, Date.now());
  if (!saveMark(mark)) return toast("Penanda tidak bisa disimpan di browser ini.");
  navigator.storage?.persist?.().catch(() => {}); // minta browser tidak menghapusnya otomatis
  showMark();
  toast(isEnd(mark) ? `Khatam ke-${mark.khatam}, alhamdulillah.` : `Ditandai: ${placeName(mark)}`, () => {
    saveMark(old);
    showMark();
  });
}

// Dipanggil saat alamat berubah: #quran, #quran/2, atau #quran/2/255.
export function showQuran(hash) {
  const [, s, a] = hash.split("/").map(Number);
  if (SURAHS[s - 1]) return openSurah(s, a >= 1 && a <= SURAHS[s - 1].ayahs ? a : 1);
  ticket++;
  $("quran-read").hidden = true;
  $("quran-list").hidden = false;
  if (!$("quran-items").childElementCount) drawList();
  showMark();
  scrollTo(0, listScroll);
}

export function initQuran() {
  applyPrefs();
  $("quran-text").addEventListener("click", (e) => {
    const button = e.target.closest(".badge");
    if (button) return markAyah(Number($("quran-text").dataset.surah), Number(button.dataset.ayah));
    const line = e.target.closest(".arab");
    if (!line || !rules || !prefs.tajwid || !canColor()) return;
    const ayah = Number(line.closest(".ayah")?.id.slice(5));
    const rule = ruleAt(rules, line, ayah ? runsOf(ayah) : (basmalahRuns ?? []), e.clientX, e.clientY);
    if (rule) toast(`${rule.name}: ${rule.info}`);
  });
  $("restore").addEventListener("click", () => {
    const { prev } = loadMark() ?? {};
    if (prev) saveMark({ ...prev, prev: null });
    showMark();
  });
  $("resume-link").addEventListener("click", () => (listScroll = 0));
  document.addEventListener("visibilitychange", () => document.hidden || showMark());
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
  $("translation").addEventListener("change", change(() => (prefs.translation = $("translation").checked)));
  for (const name of Object.keys(STYLES)) {
    $(`style-${name}`).addEventListener("click", async () => {
      if (name === prefs.style) return;
      const top = $("quran-bar").getBoundingClientRect().bottom;
      const here = [...document.querySelectorAll(".ayah")].findIndex((n) => n.getBoundingClientRect().bottom > top + 24) + 1;
      prefs.style = name;
      savePrefs();
      applyPrefs();
      await openSurah(Number($("quran-text").dataset.surah), here || 1);
    });
  }
  $("latin").addEventListener("change", change(() => (prefs.latin = $("latin").checked)));
  $("tajwid").addEventListener("change", change(() => (prefs.tajwid = $("tajwid").checked)));
  $("menu-button").addEventListener("click", () => {
    const open = $("menu").hidden;
    $("menu").hidden = !open;
    $("menu-button").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (e) => e.target.closest("#menu, #menu-button") || closeMenu());
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeMenu());
  for (const id of ["tajwid-button", "tajwid-more"]) $(id).addEventListener("click", openTajwidInfo);
  $("tajwid-close").addEventListener("click", () => $("tajwid-info").close());
  $("tajwid-info").addEventListener("click", (e) => e.target === e.currentTarget && e.currentTarget.close());
}
