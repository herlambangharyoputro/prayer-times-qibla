"""Membuat quran/indonesia.json dan quran/indopak.json: teks gaya lain beserta posisi tajwidnya.

Hukum tajwid tidak dihitung ulang. Setiap huruf disejajarkan dengan huruf yang sama di teks
Tanzil, lalu hukumnya dipindahkan. Bacaannya sama-sama Hafs, hanya ejaannya yang berbeda.

  python3 tools/build-styles.py /path/ke/risan/quran-json
"""
import importlib
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
base = importlib.import_module("build-tajwid")
QURAN, RULES = base.QURAN, base.RULES
MADD = {"madd_2", "madd_246", "madd_muttasil", "madd_munfasil", "madd_6"}
SMALL = "\u0640\u06E5\u06E6"  # tatweel, wau kecil, ya kecil: di gaya lain sering menjadi tanda saja
SIGNS = "\u06D4\u06D5\u06DE\u06E9\u06DD"  # tanda di antara kata, bukan huruf bacaan
MADDAH = "\u0653\u06E4\u089Cآ"
VOWELS = "\u064B\u064C\u064D\u064E\u064F\u0650\u0652\u0657\u0656\u08E2"
CLASS = {c: k for k, cs in {"a": "اٱأإآء", "w": "وؤ", "y": "يىئیے", "h": "هةھہ", "k": "كک"}.items() for c in cs}


def is_letter(c):
    return unicodedata.category(c) in ("Lo", "Lm") and c not in SIGNS


def letters(text):
    return [c for c in base.clusters(text) if is_letter(text[c[0]])]


def cost(x, y):
    (a, long_a), (b, long_b) = x, y
    return letter_cost(a, b) + (0.05 if long_a != long_b else 0)


def seen(text, spans):
    """Huruf dasar beserta ada tidaknya tanda mad panjang."""
    return [(text[a], any(m in text[a:b] for m in MADDAH)) for a, b in spans]


def letter_cost(a, b):
    if a == b:
        return 0
    if CLASS.get(a, a) == CLASS.get(b, b):
        return 0.1
    if a == "\u0640" and CLASS.get(b) in ("a", "y", "w"):
        return 0.5  # alif kecil atau hamzah di atas tatweel yang di sini ditulis sebagai huruf
    if {CLASS.get(a), CLASS.get(b)} <= {"a", "w", "y"}:
        return 0.6
    return 3


def align(src, dst):
    """Pasangan indeks (i, j); salah satunya None bila huruf itu tidak punya padanan."""
    n, m = len(src), len(dst)
    gap = lambda x: 0.3 if x[0] in SMALL else 1
    D = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        D[i][0] = D[i - 1][0] + gap(src[i - 1])
    for j in range(1, m + 1):
        D[0][j] = D[0][j - 1] + gap(dst[j - 1])
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i][j] = min(D[i - 1][j - 1] + cost(src[i - 1], dst[j - 1]), D[i - 1][j] + gap(src[i - 1]), D[i][j - 1] + gap(dst[j - 1]))
    out, i, j = [], n, m
    while i or j:
        if i and j and D[i][j] == D[i - 1][j - 1] + cost(src[i - 1], dst[j - 1]):
            i, j = i - 1, j - 1
            out.append((i, j))
        elif i and D[i][j] == D[i - 1][j] + gap(src[i - 1]):
            i -= 1
            out.append((i, None))
        else:
            j -= 1
            out.append((None, j))
    return out[::-1], D[n][m]


def fits(rule, cluster, last):
    """Apakah hukum masuk akal pada huruf di gaya tujuan?"""
    c, marks = cluster[0], cluster[1:]
    if rule == "hamzat_wasl":
        return CLASS.get(c) == "a" and not any(v in marks for v in VOWELS)  # berharakat = dibaca
    if rule == "lam_shamsiyyah":
        return c == "ل" and not any(v in marks for v in VOWELS)
    if rule == "madd_2":
        return any(m in marks for m in "\u0670\u0656\u0657") or c in "\u06E5\u06E6"
    if rule in ("madd_muttasil", "madd_munfasil", "madd_6"):
        return any(m in cluster for m in MADDAH)
    if rule == "qalqalah":
        return c in "قطبجد"
    if rule == "silent":
        return not any(v in marks for v in VOWELS)
    return True


def transfer(text, runs, target):
    """Hukum per huruf untuk teks tujuan, sebagai deret [hukum, awal, panjang, ...]."""
    src, dst = letters(text), letters(target)
    rule_of = {}
    for k in range(0, len(runs), 3):
        for i, (a, _) in enumerate(src):
            if runs[k + 1] <= a < runs[k + 1] + runs[k + 2]:
                rule_of[i] = (k, RULES[runs[k]])
    pairs, total = align(seen(text, src), seen(target, dst))
    got, loose, before = {}, [], None
    for i, j in pairs:
        if j is not None:
            before = j
        if i in rule_of:
            (got.__setitem__(j, rule_of[i]) if j is not None else loose.append((before, rule_of[i])))
    for j, tag in loose:  # alif, wau, atau ya kecil yang di sini menjadi tanda pada huruf sebelumnya
        if j is not None and tag[1] in MADD and (j not in got or got[j][1] == "madd_2"):
            got[j] = tag
    # Tanda mad kadang berpindah ke huruf sebelah: "عَلَىٰ" di sini ditulis "عَلٰى".
    shape = lambda j: target[slice(*dst[j])]
    for j, tag in sorted(got.items()):
        if tag[1] in MADD and not fits(tag[1], shape(j), False):
            for k in (j + 1, j - 1):
                if 0 <= k < len(dst) and k not in got and fits(tag[1], shape(k), False):
                    got[k] = got.pop(j)
                    break
    dropped = [(tag[1], target[slice(*dst[j])]) for j, tag in got.items() if not fits(tag[1], target[slice(*dst[j])], j == len(dst) - 1)]
    out, last = [], None
    for j, (a, b) in enumerate(dst):
        tag = got.get(j)
        if not tag or not fits(tag[1], target[a:b], j == len(dst) - 1):
            last = None
        elif last == tag and out[-1][1] + out[-1][2] == a:
            out[-1][2] += b - a
        else:
            out.append([RULES.index(tag[1]), a, b - a])
            last = tag
        if tag and last is None:
            last = None
    return [n for r in out for n in r], total, dropped


def verses(path):
    data = json.loads(path.read_text("utf-8"))
    return {(r["chapter"], r["verse"]): r["text"] for v in data.values() for r in v}


# Salah ketik spasi di teks Kemenag, diperiksa satu per satu terhadap batas kata Tanzil. Ejaan yang
# memang berbeda, misalnya "بَعْدَمَا" (2:181) atau "اَنَّ مَا" (31:27), sengaja tidak diubah.
SPLIT = {
    (2, 71), (2, 102), (2, 145), (2, 163), (2, 177), (2, 246), (3, 21), (3, 67), (8, 47), (8, 63), (8, 67), (8, 68),
    (8, 69), (9, 9), (11, 22), (11, 53), (36, 43), (38, 19), (42, 15), (43, 68), (45, 26),
}
JOIN = {(2, 205), (3, 106), (5, 58), (9, 17), (11, 32), (43, 84), (56, 51)}


def respace(texts, tanzil):
    """Perbaiki spasi pada ayat di SPLIT dan JOIN. Huruf dan harakat tidak disentuh."""
    done = []
    for key in sorted(SPLIT | JOIN):
        text, target = tanzil[key], texts[key]
        src, dst = letters(text), letters(target)
        pairs, _ = align(seen(text, src), seen(target, dst))
        to = {i: j for i, j in pairs if i is not None and j is not None}
        edits = []
        for i in range(1, len(src)):
            if i not in to or i - 1 not in to or to[i] != to[i - 1] + 1:
                continue
            a, b = dst[to[i - 1]][1], dst[to[i]][0]
            spaced = " " in text[src[i - 1][1] : src[i][0]]
            if key in SPLIT and spaced and a == b:
                edits.append((a, " "))
            elif key in JOIN and not spaced and target[a:b] == " ":
                edits.append((a, ""))
        assert edits, key
        for at, new in reversed(edits):
            target = target[:at] + new + target[at if new else at + 1 :]
        assert target.replace(" ", "") == texts[key].replace(" ", "")
        texts[key] = target
        done.append([*key, len(edits)])
    return done


def write(name, texts, tanzil, colors, basmalah, info):
    surahs, runs, dropped = [[] for _ in range(114)], [[] for _ in range(114)], {}
    for (s, a), text in tanzil.items():
        got, _, lost = transfer(text, colors["surahs"][s - 1][a - 1], texts[s, a])
        surahs[s - 1].append(texts[s, a])
        runs[s - 1].append(got)
        for rule, _ in lost:
            dropped[rule] = dropped.get(rule, 0) + 1
    data = {**info, "basmalah": basmalah, "surahs": surahs, "tajwid": runs}
    (QURAN / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(name, "hukum:", sum(len(a) // 3 for s in runs for a in s), "gugur:", dropped)


def main(root):
    colors = json.loads((QURAN / "tajwid.json").read_text())
    tanzil = {}
    for s, a, t in base.load():
        tanzil[s, a] = " ".join(t.split(" ")[4:]) if a == 1 and s not in (1, 9) else t

    kemenag = {k: re.sub(" +", " ", t).strip() for k, t in verses(root / "data/kemenag/quran.json").items()}
    fixes = respace(kemenag, tanzil)
    print("spasi diperbaiki:", len(fixes), fixes)
    write("indonesia.json", kemenag, tanzil, colors, kemenag[1, 1], {
        "source": "https://quran.kemenag.go.id/ (via https://github.com/risan/quran-json)",
        "note": "Mushaf Standar Indonesia text. Only spacing typos were corrected; see spacing.",
        "spacing": fixes,
    })

    raw = verses(root / "data/digitalkhatt/quran.json")
    opening = re.search("بِسْمِ.*", raw[27, 30])[0]
    opening = "".join(c for c in opening if c not in base.PAUSE + "\u08E2").strip()
    fatihah = [opening, *(raw[1, i] for i in range(1, 6)), f"{raw[1, 6]} {raw[1, 7]}"]  # basmalah = ayat 1
    indopak = {**raw, **{(1, i + 1): t for i, t in enumerate(fatihah)}}
    write("indopak.json", indopak, tanzil, colors, opening, {
        "source": "https://github.com/DigitalKhatt/digitalkhatt-js (via https://github.com/risan/quran-json)",
        "license": "MIT",
        "note": "Al-Fatihah renumbered so that the basmalah is verse 1, as in the other styles.",
    })


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
