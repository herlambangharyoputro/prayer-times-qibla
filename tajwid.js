// Keterangan hukum tajwid dan pewarnaannya. Warna memakai CSS Custom Highlight API,
// jadi teks Quran tidak dipecah atau diubah dan huruf tetap bersambung di semua browser.
const DENGUNG = "dengung";

export const TAJWID = {
  ghunnah: { group: "ghunnah", name: "Ghunnah", info: `Nun atau mim bertasydid. Ditahan dengan ${DENGUNG} sekitar 2 harakat.` },
  idghaam_ghunnah: { group: "bighunnah", name: "Idgham bighunnah", info: `Nun mati atau tanwin bertemu ya, nun, mim, atau wau. Dilebur dengan ${DENGUNG}.` },
  idghaam_shafawi: { group: "bighunnah", name: "Idgham mimi", info: `Mim mati bertemu mim. Dilebur dengan ${DENGUNG}.` },
  idghaam_no_ghunnah: { group: "bilaghunnah", name: "Idgham bilaghunnah", info: `Nun mati atau tanwin bertemu lam atau ra. Dilebur tanpa ${DENGUNG}.` },
  idghaam_mutajanisayn: { group: "bilaghunnah", name: "Idgham mutajanisain", info: "Dua huruf dengan makhraj sama tetapi sifat berbeda, misalnya dal bertemu ta. Huruf pertama dilebur ke huruf kedua." },
  idghaam_mutaqaribayn: { group: "bilaghunnah", name: "Idgham mutaqaribain", info: "Dua huruf dengan makhraj berdekatan, misalnya qaf bertemu kaf. Huruf pertama dilebur ke huruf kedua." },
  ikhfa: { group: "ikhfa", name: "Ikhfa haqiqi", info: `Nun mati atau tanwin bertemu salah satu dari 15 huruf ikhfa. Dibaca samar dengan ${DENGUNG}.` },
  ikhfa_shafawi: { group: "ikhfa", name: "Ikhfa syafawi", info: `Mim mati bertemu ba. Dibaca samar di bibir dengan ${DENGUNG}.` },
  iqlab: { group: "iqlab", name: "Iqlab", info: `Nun mati atau tanwin bertemu ba. Bunyinya berubah menjadi mim dengan ${DENGUNG}.` },
  qalqalah: { group: "qalqalah", name: "Qalqalah", info: "Huruf qaf, tha, ba, jim, atau dal yang mati. Bunyinya dipantulkan." },
  madd_2: { group: "mad2", name: "Mad 2 harakat", info: "Mad yang ditulis dengan alif, wau, atau ya kecil. Mad asli dengan huruf biasa tidak diwarnai." },
  madd_246: { group: "mad246", name: "Mad 'aridh lissukun dan mad lin", info: "Berlaku saat berhenti. Dipanjangkan 2, 4, atau 6 harakat." },
  madd_muttasil: { group: "mad45", name: "Mad wajib muttashil", info: "Huruf mad bertemu hamzah dalam satu kata. Dipanjangkan 4 atau 5 harakat." },
  madd_munfasil: { group: "mad45", name: "Mad jaiz munfashil", info: "Huruf mad bertemu hamzah di kata berikutnya. Dipanjangkan 4 atau 5 harakat saat disambung." },
  madd_6: { group: "mad6", name: "Mad lazim", info: "Huruf mad bertemu sukun asli atau tasydid. Dipanjangkan 6 harakat." },
  hamzat_wasl: { group: "diam", name: "Hamzah washal", info: "Tidak dibaca saat disambung dengan kata sebelumnya." },
  lam_shamsiyyah: { group: "diam", name: "Lam syamsiyah", info: "Lam tidak dibaca, melebur ke huruf sesudahnya." },
  silent: { group: "diam", name: "Huruf tidak dibaca", info: "Tertulis tetapi tidak dibunyikan." },
};

export const canColor = () => typeof Highlight === "function" && Boolean(globalThis.CSS?.highlights);

const highlightName = (group) => `tj-${group}`;

function textNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let start = 0;
  while (walker.nextNode()) {
    nodes.push({ node: walker.currentNode, start });
    start += walker.currentNode.data.length;
  }
  return nodes;
}

function rangeOf(nodes, from, to) {
  const at = (offset, end) => {
    const found = nodes.findLast((n) => (end ? n.start < offset : n.start <= offset));
    return [found.node, offset - found.start];
  };
  const [startContainer, startOffset] = at(from, false);
  const [endContainer, endOffset] = at(to, true);
  return new StaticRange({ startContainer, startOffset, endContainer, endOffset });
}

// items: [{ node, runs }], runs berisi [hukum, awal, panjang, ...] terhadap isi teks node.
export function paint(rules, items, scope = "") {
  if (!canColor()) return;
  const ranges = {};
  for (const { node, runs } of items) {
    const nodes = textNodes(node);
    for (let i = 0; i < runs.length; i += 3) {
      const { group } = TAJWID[rules[runs[i]]];
      (ranges[group] ??= []).push(rangeOf(nodes, runs[i + 1], runs[i + 1] + runs[i + 2]));
    }
  }
  for (const group of new Set(Object.values(TAJWID).map((t) => t.group))) {
    const name = highlightName(group) + scope;
    if (ranges[group]) CSS.highlights.set(name, new Highlight(...ranges[group]));
    else CSS.highlights.delete(name);
  }
}

export const clearPaint = (scope = "") => paint([], [], scope);

// Hukum pada huruf yang diketuk, atau null.
export function ruleAt(rules, node, runs, x, y) {
  const caret = document.caretPositionFromPoint?.(x, y);
  const spot = caret ? { node: caret.offsetNode, offset: caret.offset } : ((r) => r && { node: r.startContainer, offset: r.startOffset })(document.caretRangeFromPoint?.(x, y));
  const nodes = textNodes(node);
  const home = spot && nodes.find((n) => n.node === spot.node);
  if (!home) return null;
  const offset = home.start + spot.offset;
  for (let i = 0; i < runs.length; i += 3) {
    const [start, end] = [runs[i + 1], runs[i + 1] + runs[i + 2]];
    if (offset < start || offset > end) continue;
    const range = document.createRange();
    const exact = rangeOf(nodes, start, end);
    range.setStart(exact.startContainer, exact.startOffset);
    range.setEnd(exact.endContainer, exact.endOffset);
    if ([...range.getClientRects()].some((r) => x >= r.left - 3 && x <= r.right + 3)) return TAJWID[rules[runs[i]]];
  }
  return null;
}
