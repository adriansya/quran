"""Data jalur belajar "70% Plus" untuk aplikasi -> web/data/modul.json

    python3 build_modul.py

Isi: daftar kata per level (kunci Buckwalter + nama kelompok), urut seperti di materi.
Level 1 = 170 kata inti (kelompok dari materi_list.py, urutan kelompok mengikuti kurikulum: URUT), Level 2 = 100 kata bonus.
Inti = 160 kata paling sering + 6 jamak taksir dari kata inti (berdampingan dengan mufradnya) + 3 isim pilihan + مَا nafi.
Nomor kata (id) sengaja tidak dipakai supaya data ini tetap benar walau nomor kata bergeser.
"""
import json, os, runpy, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# materi inti: jalankan materi_list.py dengan argumen yang sama dengan materi 70% Plus
# 160 kata inti dibekukan (scripts/inti160.json, hasil peringkat sebelum jamak taksir dipisah) supaya daftar
# tidak bergeser saat frekuensi mufrad berkurang karena bentuk jamak taksirnya pindah ke kartu sendiri.
INTI160 = json.load(open(os.path.join(HERE, "inti160.json")))
TAMBAH = [
    # jamak taksir paling sering dari kata inti (berdampingan dengan mufradnya)
    "TKS:>anfus", "TKS:quluwb", "TKS:EibaAd", "TKS:rusul", "TKS:>aSoHa`b", "TKS:mala`}ikap",
    # isim pilihan
    "kaviyr", "qaliyl", "Ea`lam",
    # مَا nafi (tidak), dipisah dari مَا maushul; menggantikan خَالِدٌ supaya tetap 170 kata
    "maA2",
]
sys.argv = ["materi_list.py", "0", "0", "0", "Jenjang 70%", ",".join("+" + b for b in INTI160 + TAMBAH)]
M = runpy.run_path(os.path.join(HERE, "materi_list.py"))
os.replace(os.path.join(ROOT, "materi", "kata-0-0-0.md"), os.path.join(ROOT, "materi", "jenjang-70-persen.md"))

# Urutan kelompok mengikuti kurikulum kelas 70% Plus: kata-kata kecil (harf & isim mabni) dulu,
# lalu kata depan, kata ganti, isim mu'rab (kata benda/sifat, berdampingan dengan jamak taksirnya),
# serba-serbi huruf & isim, dan terakhir fi'il.
URUT = [
    "Kata sambung", "Kata tunjuk", "Kata tanya, syarat & seru", "Kata tanya", "Kata seru", "Kata penghubung",
    "Kata depan", "Kata ganti orang",
    "Nama", "Kata benda: orang & makhluk", "Kata benda: benda & hal", "Sifat-sifat Allah", "Kata sifat",
    "Kata keterangan", "Keterangan waktu", "Keterangan tempat", "Kata jumlah",
    "Kata kerja",
]
grup = {}
for k, _, _ in M["CLASS"]:
    g = {}
    for x in M["pick"][k]:
        g.setdefault(M["group_of"](x), []).append(x)
    for j, _ in M["GROUPS"][k]:
        ys = M["pair_taksir"](g.get(j, []))
        if j == "Kata ganti orang":  # urutan tabel berpasangan: terpisah lalu bersambung
            have = {x["bw"] for x in ys}
            order = [b for _, a, c, _ in M["PRON_PAIRS"] for b in dict.fromkeys((a, c)) if b in have]
            ys = sorted(ys, key=lambda x: order.index(x["bw"]))
        if ys:
            grup[j] = ys
assert set(grup) <= set(URUT), set(grup) - set(URUT)
inti = [[x["bw"], j] for j in URUT for x in grup.get(j, [])]
assert len(inti) == 170, len(inti)

BONUS = [
    ("Sifat-sifat Allah", ["xabiyr", "Hay~", "ganiY~", "Hamiyd", "Haliym", "wa`siE", "HafiyZ", "taw~aAb", "Ealiy~",
                           "qawiY~", "ra'uwf", "muHiyT", "$akuwr", "laTiyf", "qah~aAr", "gaf~aAr"]),
    # urut masa hidup; Musa sudah di inti, Dzulkifli (ذُو الْكِفْلِ) dua kata sehingga tidak jadi kartu
    ("25 nabi dan rasul", ["A^dam", "<idoriys", "nuwH", "huwd", "Sa`liH2", "<iboraAhiym", "luwT", "<isomaAEiyl",
                           "<isoHaAq", "yaEoquwb", "yuwsuf", ">ay~uwb", "$uEayob", "ha`ruwn", "daAwud", "sulayoma`n",
                           "<iloyaAs", "{loyasaEa", "yuwnus", "zakariy~aA", "yaHoyaY`", "EiysaY", "muHam~ad"]),
    ("Kitab, tokoh & tempat", ["quro'aAn", "t~aworaY`p", "<injiyl", "firoEawon", "<isoraA}iyl", "maroyam", "vamuwd",
                               "EaAd2", "<iboliys", "masiyH", "ha`ma`n", "qa`ruwn", "jiboriyl", "jahan~am", "Eadon",
                               "madoyan", "miSor"]),
    ("Alam", ["nahaAr", "nuwr", "$amos", "riyH", "qamar", "$ahor", "sanap", "Zil~", "n~ajom", "saHaAb", "SaAEiqap",
              "m~aTar", "fajor", "baroq", "kawokab", "maA^'", "nahar", "baHor", "jabal", "bar~", "turaAb", "Tiyn",
              "HijaArap", "*ahab", "waAd", "Hadiyd", "fiD~ap", "$ajarap", "naxol", "vamarap", "fa`kihap", "Einab",
              "zaroE", "nabaAt", "Hab~", "z~ayotuwn", "n~aEam", "Tayor", "daA^b~ap", "naAqap", "baqarap", "kalob",
              "xayol"]),
    # pengganti Dzulkifli supaya level 2 genap 100 kata: isim paling sering berikutnya di luar modul
    ("Kata benda", ["Hayaw`p"]),
]
L = json.load(open(os.path.join(ROOT, "web", "data", "lemmas.json")))
bws = {x["bw"] for x in L}
bonus = [[b, g] for g, bs in BONUS for b in bs]
missing = [b for b, _ in inti + bonus if b not in bws]
assert not missing, missing
dup = {b for b, _ in bonus} & {b for b, _ in inti}
assert not dup, dup
assert len(bonus) == 100, len(bonus)

out = {
    "nama": "70% Plus",
    "level": [
        {"nama": "70%+ Inti", "ket": "170 kata kunci: harf, isim, dan fi'il yang paling sering muncul", "kata": inti},
        {"nama": "70%+ Bonus", "ket": "sifat-sifat Allah, 25 nabi, nama kitab/tokoh/tempat, alam, dan kata benda", "kata": bonus},
    ],
}
path = os.path.join(ROOT, "web", "data", "modul.json")
json.dump(out, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
print(path, len(inti), len(bonus))
