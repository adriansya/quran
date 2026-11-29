"""Tata letak baris Mushaf Madinah (15 baris per halaman) -> web/data/halaman/NNN.json

    python3 build_halaman.py

Sumber: Quran.com (page_number & line_number per kata, edisi Madinah). Isi tiap file:
  {"p": halaman, "l": [baris1, baris2, ...]}  — baris = daftar token [surah, ayat, kata];
  kata 0 = tanda akhir ayat. Baris kosong = tempat judul surah / basmalah.
"""
import json, os
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw", "qurancom")
OUT = os.path.join(ROOT, "web", "data", "halaman")
os.makedirs(OUT, exist_ok=True)

pages = defaultdict(lambda: defaultdict(list))
for s in range(1, 115):
    for v in json.load(open(os.path.join(RAW, f"{s:03}.json"))):
        a = v["verse_number"]
        for w in v["words"]:
            tok = [s, a, w["position"]] if w["char_type_name"] == "word" else [s, a, 0]
            pages[w["page_number"]][w["line_number"]].append(tok)

for p, lines in pages.items():
    n = max(lines)
    json.dump({"p": p, "l": [lines.get(i, []) for i in range(1, n + 1)]},
              open(os.path.join(OUT, f"{p:03}.json"), "w"), separators=(",", ":"))
print(len(pages), "halaman ->", OUT)
