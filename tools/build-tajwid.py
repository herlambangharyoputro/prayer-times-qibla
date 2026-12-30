"""Membuat quran/tajwid.json dari anotasi cpfair/quran-tajweed (CC BY 4.0).

Anotasi itu dibuat untuk penyandian teks Tanzil tahun 2017, sehingga teks Uthmani 1.1 perlu
disamakan dulu. Berkas Quran sendiri tidak diubah; semua posisi dipetakan kembali ke teks aslinya.

  python3 tools/build-tajwid.py text > /tmp/teks.txt      # masukan untuk tajweed_classifier.py
  python3 tools/build-tajwid.py pack anotasi.json         # hasilnya menjadi quran/tajwid.json
"""
import json
import sys
import unicodedata
from pathlib import Path

QURAN = Path(__file__).resolve().parent.parent / "quran"
PAUSE = "\u06D6\u06D7\u06D8\u06D9\u06DA\u06DB\u06DE\u06E9"
RULES = [
    "ghunnah", "idghaam_ghunnah", "idghaam_shafawi", "idghaam_no_ghunnah", "idghaam_mutajanisayn",
    "idghaam_mutaqaribayn", "ikhfa", "ikhfa_shafawi", "iqlab", "qalqalah", "madd_2", "madd_246",
    "madd_muttasil", "madd_munfasil", "madd_6", "hamzat_wasl", "lam_shamsiyyah", "silent",
]


def load():
    for line in (QURAN / "quran-uthmani.txt").read_text("utf-8").split("\n"):
        if line[:1].isdigit():
            surah, ayah, text = line.split("|", 2)
            yield int(surah), int(ayah), text


def normalize(text):
    """Teks gaya 2017 dan indeks asli setiap hurufnya."""
    drop, t = set(), list(text)
    for i, c in enumerate(t):
        n = t[i + 1] if i + 1 < len(t) else ""
        if c == "\u0640" and n == "\u0670":
            drop.add(i)
        elif c == "\u0640" and n == "\u0654" and t[i - 1] in "\u064E\u0652" and t[i - 2] == "ل" and t[i + 2 : i + 4] == ["\u064E", "ا"]:
            drop.add(i)
            t[i + 1] = "ء"
        elif c == "\u0640" and n == "\u06E7":
            drop.add(i)
            t[i + 1] = "\u06E6"
        elif c in PAUSE or (c == "\u06DC" and t[i - 1] == " "):
            drop.add(i)
            if t[i - 1] == " ":
                drop.add(i - 1)
    keep = [i for i in range(len(t)) if i not in drop]
    return "".join(t[i] for i in keep), keep


def clusters(text):
    """[awal, akhir) tiap huruf beserta harakatnya."""
    out = []
    for i, c in enumerate(text):
        if out and unicodedata.category(c) == "Mn":
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1])
    return out


def runs(text, annotations, offset):
    _, keep = normalize(text)
    claims = {}
    for a in annotations:
        for i in range(a["start"], a["end"]):
            claims.setdefault(keep[i], []).append(a)
    out, last = [], None
    for start, end in clusters(text):
        if start < offset or text[start] == " ":
            continue
        # Hukum pada huruf dasar didahulukan daripada hukum yang hanya mengenai harakatnya.
        found = next((claims[i] for i in range(start, end) if i in claims), None)
        if not found:
            last = None
            continue
        a = min(found, key=lambda x: (x["end"] - x["start"], RULES.index(x["rule"])))
        if last is a and out[-1][1] + out[-1][2] == start - offset:
            out[-1][2] += end - start
        else:
            out.append([RULES.index(a["rule"]), start - offset, end - start])
        last = a
    return out


def pack(path):
    notes = {(o["surah"], o["ayah"]): o["annotations"] for o in json.loads(Path(path).read_text())}
    # 17:7: data terbitan tidak memuat mad lazim di sini.
    notes[17, 7] = [a for a in notes[17, 7] if a["rule"] != "madd_6"]
    surahs, best = [[] for _ in range(114)], {}
    for surah, ayah, text in load():
        offset = len(" ".join(text.split(" ")[:4])) + 1 if ayah == 1 and surah not in (1, 9) else 0
        found = runs(text, notes[surah, ayah], offset)
        surahs[surah - 1].append([n for r in found for n in r])
        body = text[offset:]
        keep = normalize(text)[1]
        spans = [(RULES.index(n["rule"]), keep[n["start"]] - offset, keep[n["end"] - 1] - offset) for n in notes[surah, ayah]]
        for rule, start, stop in spans:  # contoh ringkas: surat pendek, sedikit hukum lain
            a = body.rfind(" ", 0, start) + 1
            b = body.find(" ", stop)
            b = len(body) if b < 0 else b
            if any(c in PAUSE for c in body[a:b]):
                continue
            others = len({r for r, s, e in spans if r != rule and s < b and e >= a})
            score = (surah < 78 and surah != 1, others, abs((b - a) - 14), surah, ayah)
            if rule not in best or score < best[rule][0]:
                best[rule] = (score, [surah, ayah, a, b])
    data = {
        "source": "https://github.com/cpfair/quran-tajweed",
        "license": "CC BY 4.0, Collin Fair; positions remapped to Tanzil Uthmani 1.1 and widened to whole letters",
        "rules": RULES,
        # Qaf bertemu kaf (77:20) dipilih manual karena kedua hurufnya ada dalam satu kata.
        "examples": [[77, 20, 7, 18] if rule == "idghaam_mutaqaribayn" else best[i][1] for i, rule in enumerate(RULES)],
        "surahs": surahs,
    }
    (QURAN / "tajwid.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print("hukum terpasang:", sum(len(a) // 3 for s in surahs for a in s))


if __name__ == "__main__":
    if sys.argv[1:] == ["text"]:
        for s, a, t in load():
            print(f"{s}|{a}|{normalize(t)[0]}")
    elif len(sys.argv) == 3 and sys.argv[1] == "pack":
        pack(sys.argv[2])
    else:
        sys.exit(__doc__)
