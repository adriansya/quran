"""Daftar kata materi per jenjang, dikelompokkan per kelas & jenis kata (bahasa Indonesia).

    python3 materi_list.py ISIM FIIL HARF [JUDUL] [+bw,+bw ...]
    contoh: python3 materi_list.py 90 30 30 "Jenjang 70%" +hal,+kayof,...  ->  materi/kata-90-30-30.md
    +bw = kata tambahan yang wajib masuk (kunci Buckwalter).
"""
import collections, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = json.load(open(os.path.join(ROOT, "web", "data", "lemmas.json")))
TOTAL = 97722  # semua kata + huruf menempel (tanpa ال)
BW = {x["bw"]: x for x in L}
if sys.argv[1] == "--bw":  # daftar kata dari file JSON (kunci Buckwalter): --bw FILE JUDUL NAMA_FILE
    xs = sorted((BW[b] for b in json.load(open(sys.argv[2]))), key=lambda y: y["id"])
    pick = {k: [x for x in xs if x["k"] == k] for k in "hif"}
    judul, fname = sys.argv[3], sys.argv[4]
    sub = sys.argv[5] if len(sys.argv) > 5 else ""  # kalimat tambahan di bawah judul
else:
    ni, nf, nh = (int(a) for a in sys.argv[1:4])
    judul = sys.argv[4] if len(sys.argv) > 4 else f"{ni} isim · {nf} fi'il · {nh} harf"
    plus = [b.lstrip("+") for b in sys.argv[5].split(",")] if len(sys.argv) > 5 else []
    # jamak taksir (kunci TKS:) punya kartu sendiri, tetapi tidak ikut peringkat otomatis: masuk hanya lewat +bw
    by = {k: [x for x in L if x["k"] == k and not x["bw"].startswith("TKS:")] for k in "ihf"}
    pick = {"h": by["h"][:nh], "i": by["i"][:ni], "f": by["f"][:nf]}
    for b in plus:
        x = BW[b]
        if x not in pick[x["k"]]:
            pick[x["k"]] = sorted(pick[x["k"]] + [x], key=lambda y: y["id"])
    fname = f"kata-{ni}-{nf}-{nh}.md"
ALL = pick["h"] + pick["i"] + pick["f"]


def pct(xs):
    return f"{sum(x['n'] for x in xs) / TOTAL * 100:.1f}".replace(".", ",")


# Kelompok berdasarkan jenis kata dalam bahasa Indonesia (bukan istilah nahwu).
# Urutan di sini = urutan tampil. Nilai: (nama kelompok, contoh arti).
GROUPS = {
    "h": [("Kata depan", "dari, di, ke, untuk, dengan"), ("Kata sambung", "dan, lalu, atau, bahkan, bahwa, kecuali, agar"),
          ("Kata keterangan", "sungguh, telah, tidak, belum, akan"),
          ("Kata tanya, syarat & seru", "apakah, bagaimana, jika, seandainya, wahai")],
    "i": [("Kata ganti orang", "dia, kamu, kami, mereka"), ("Kata tunjuk", "ini, itu"),
          ("Kata penghubung", "yang, siapa, apa"), ("Kata tanya", "mana, yang mana"), ("Nama", "Allah, nama nabi, dll."),
          ("Sifat-sifat Allah", "Maha …"), ("Keterangan waktu", "ketika, sebelum, sesudah"),
          ("Keterangan tempat", "antara, di sisi, bersama"), ("Kata sifat", "baik, besar, pertama, lebih …"),
          ("Kata jumlah", "setiap, sebagian, selain"), ("Kata seru", "wahai"),
          ("Kata benda: orang & makhluk", "Tuhan, rasul, manusia, hamba"),
          ("Kata benda: benda & hal", "bumi, hari, kitab, rahmat")],
    "f": [("Kata kerja", "berkata, mengetahui, menjadikan, adalah")],
}
BY_JENIS = {
    "Harf 'athf": "Kata sambung", "Harf idhrab": "Kata sambung", "Harf mashdari": "Kata sambung",
    "Adat istitsna'": "Kata sambung", "Harf istidrak": "Kata sambung", "Harf tafshil": "Kata sambung",
    "Harf jar": "Kata depan", "Harf taukid": "Kata keterangan", "Harf tahqiq": "Kata keterangan",
    "Harf nafy": "Kata keterangan", "Harf jazm": "Kata keterangan", "Harf istifham": "Kata tanya, syarat & seru",
    "Adat syarth": "Kata tanya, syarat & seru",
    "Harf nida'": "Kata tanya, syarat & seru", "Harf tahdhidh": "Kata tanya, syarat & seru",
    "Harf istiftah": "Kata tanya, syarat & seru", "Harf nashb": "Kata sambung", "Harf istiqbal": "Kata keterangan",
    "Isim dhamir": "Kata ganti orang", "Isim isyarah": "Kata tunjuk", "Isim maushul": "Kata penghubung",
    "Isim istifham": "Kata tanya, syarat & seru", "Isim 'alam": "Nama", "Shighah mubalaghah": "Sifat-sifat Allah",
    "Zharaf zaman": "Keterangan waktu", "Zharaf makan": "Keterangan tempat",
    "Isim tafdhil": "Kata sifat",
}
BY_BW = {  # pengecualian per kata
    "<in~": "Kata keterangan", "baSiyr": "Sifat-sifat Allah", ">an~": "Kata sambung", "laEal~": "Kata sambung",
    "Sa`liH": "Kata sifat", "m~ubiyn": "Kata sifat", "EaZiym": "Kata sifat", "xayor": "Kata sifat", "A^xir": "Kata sifat",
    "kul~": "Kata jumlah", "baEoD": "Kata jumlah", "gayor": "Kata jumlah", ">ay~uhaA": "Kata seru",
    "rab~": "Kata benda: orang & makhluk", "qawom": "Kata benda: orang & makhluk", "rasuwl": "Kata benda: orang & makhluk",
    "n~aAs": "Kata benda: orang & makhluk", "mu&omin": "Kata benda: orang & makhluk", "kaAfir": "Kata benda: orang & makhluk",
    "ZaAlim": "Kata benda: orang & makhluk", "<ila`h": "Kata benda: orang & makhluk", "{bon": "Kata benda: orang & makhluk",
    "Eabod": "Kata benda: orang & makhluk", ">ahol": "Kata benda: orang & makhluk", ">abN": "Kata benda: orang & makhluk",
    "SaY`Hib": "Kata benda: orang & makhluk", "malak": "Kata benda: orang & makhluk", "waliY~": "Kata benda: orang & makhluk",
    ">ax": "Kata benda: orang & makhluk",
    # tambahan jenjang 80%
    "zawoj": "Kata benda: orang & makhluk",
    "n~abiY~": "Kata benda: orang & makhluk",
    "<insa`n": "Kata benda: orang & makhluk",
    ">um~ap": "Kata benda: orang & makhluk",
    "SaAdiq": "Kata benda: orang & makhluk",
    "nisaA^'": "Kata benda: orang & makhluk",
    "na*iyr": "Kata benda: orang & makhluk",
    "rajul": "Kata benda: orang & makhluk",
    "walad": "Kata benda: orang & makhluk",
    "Eaduw~": "Kata benda: orang & makhluk",
    "mujorim": "Kata benda: orang & makhluk",
    "mu$orik": "Kata benda: orang & makhluk",
    "mut~aqK": "Kata benda: orang & makhluk",
    "musolim": "Kata benda: orang & makhluk",
    "muHosin": "Kata benda: orang & makhluk",
    "$ariyk": "Kata benda: orang & makhluk",
    ">uwliY": "Kata benda: orang & makhluk",
    "kaviyr": "Kata sifat",
    "xa`lid": "Kata sifat",
    ">aliym": "Kata sifat",
    "qaliyl": "Kata sifat",
    "$adiyd": "Kata sifat",
    "kabiyr": "Kata sifat",
    "Tay~ib": "Kata sifat",
    "mivol": "Kata sifat",
    "jamiyE": "Kata jumlah",
    ">aHad": "Kata jumlah",
    ">aY~": "Kata tanya", "*uw": "Kata benda: orang & makhluk", "nafos": "Kata benda: orang & makhluk",
}


# Penjelasan tiap judul: kata-kata di bawahnya tentang apa (istilah Arab boleh, asal dijelaskan).
CLASS_DESC = {
    "h": "**Harf** (حَرْفٌ) adalah kata tugas: kata yang tidak punya arti lengkap kalau berdiri sendiri, tetapi "
         "menghubungkan dan memberi makna pada kata lain, seperti \"dan\", \"dari\", \"tidak\". Jumlahnya sedikit, "
         "tetapi paling sering muncul, sehingga paling cepat menaikkan pemahaman.",
    "i": "**Isim** (اسْمٌ) adalah kata yang menunjuk orang, benda, tempat, waktu, sifat, atau nama, dan tidak terikat "
         "waktu. Dalam bahasa Indonesia mencakup kata benda, kata ganti, kata sifat, dan sebagian kata keterangan. "
         "Isim ditulis dalam bentuk tunggal (mufrad); bentuk mutsanna dan jamak salim ikut terhitung. Jamak taksir yang sering muncul punya kartu sendiri dan ditulis tepat di bawah mufradnya.",
    "f": "**Fi'il** (فِعْلٌ) adalah kata kerja: kata yang menunjukkan perbuatan atau kejadian yang terikat waktu "
         "(lampau, sekarang, atau perintah).",
}
DESC = {
    # --- harf
    "Kata sambung": "Kata yang menghubungkan kata atau kalimat: \"dan\", \"lalu\", \"kemudian\", \"atau\", \"bahkan\", "
                    "\"bahwa\", \"kecuali\", \"agar\". Dalam nahwu sebagian besar disebut **harf 'athf** "
                    "(حَرْفُ عَطْفٍ, huruf penghubung). وَ dan فَ ditulis menempel pada kata sesudahnya.",
    "Kata depan": "Kata yang diletakkan di depan kata benda untuk menunjukkan tempat, arah, asal, atau tujuan: \"dari\", "
                  "\"di\", \"ke\", \"atas\", \"untuk\", \"dengan\". Dalam nahwu disebut **harf jar** (حَرْفُ جَرٍّ), "
                  "karena kata benda sesudahnya dibaca kasrah (majrur). لِ، بِ، كَ ditulis menempel.",
    "Kata keterangan": "Kata yang memberi warna pada kalimat: **penegas** (\"sesungguhnya\", \"sungguh\", \"telah\"), "
                       "**ingkar** atau peniadaan (\"tidak\", \"belum\", \"tidak akan\"; dalam nahwu disebut "
                       "**harf nafy**, حَرْفُ نَفْيٍ), dan penanda masa depan (سَ = \"akan\").",
    "Kata tanya, syarat & seru": "Kata untuk **bertanya** (\"apakah\", \"bagaimana\"; dalam nahwu **istifham**, "
                                 "اسْتِفْهَامٌ), membuat **pengandaian** (\"jika\", \"seandainya\"; dalam nahwu "
                                 "**syarth**, شَرْطٌ), dan **memanggil** (\"wahai\"; dalam nahwu **nida'**, نِدَاءٌ).",
    # --- isim
    "Kata ganti orang": "Kata pengganti orang: dia, kamu, kalian, aku, kami, mereka. Dalam nahwu disebut **dhamir** "
                        "(ضَمِيرٌ). Setiap kata ganti punya dua bentuk dengan arti sama: **terpisah** (berdiri sendiri, "
                        "dhamir munfashil) dan **bersambung** (menempel di akhir kata, dhamir muttashil, ditandai ـ). "
                        "هُمْ ditulis sama dalam kedua bentuk, jadi dihitung satu kata.",
    "Kata tunjuk": "Kata untuk menunjuk sesuatu: \"ini\", \"itu\", \"mereka itu\". Dalam nahwu disebut "
                   "**isim isyarah** (اسْمُ إِشَارَةٍ).",
    "Kata penghubung": "Kata \"yang\" untuk menyambung dengan keterangan sesudahnya, misalnya \"orang-orang yang "
                       "beriman\". Dalam nahwu disebut **isim maushul** (اسْمٌ مَوْصُولٌ). مَا dan مَنْ juga sering "
                       "berarti \"apa\" dan \"siapa\".",
    "Nama": "Nama diri: nama Allah, nabi, dan makhluk tertentu. Dalam nahwu disebut **isim 'alam** (اسْمُ عَلَمٍ).",
    "Sifat-sifat Allah": "Sifat-sifat Allah yang paling sering disebut di Al-Qur'an, bagian dari **Asmaul Husna** "
                         "(الْأَسْمَاءُ الْحُسْنَى, nama-nama Allah yang indah). Kebanyakan berpola "
                         "**shighah mubalaghah** (صِيغَةُ مُبَالَغَةٍ), bentuk yang berarti \"sangat\" atau \"Maha\". "
                         "Sering muncul di akhir ayat, misalnya عَلِيمٌ حَكِيمٌ.",
    "Keterangan waktu": "Kata yang menunjukkan waktu: \"ketika\", \"apabila\", \"sebelum\", \"sesudah\". Dalam "
                        "nahwu disebut **zharaf zaman** (ظَرْفُ زَمَانٍ).",
    "Keterangan tempat": "Kata yang menunjukkan tempat atau posisi: \"antara\", \"di sisi\", \"bersama\", \"selain\". "
                         "Dalam nahwu disebut **zharaf makan** (ظَرْفُ مَكَانٍ).",
    "Kata sifat": "Kata yang menerangkan keadaan: \"baik\", \"saleh\", \"jelas\", \"agung\", \"pertama\", "
                  "\"lebih banyak\". Termasuk **isim tafdhil** (اسْمُ تَفْضِيلٍ), yaitu bentuk \"lebih …\" atau "
                  "\"paling …\" seperti أَكْثَرُ.",
    "Kata tanya": "Isim untuk bertanya: \"mana\", \"siapa\", \"yang mana\". Dalam nahwu disebut **isim istifham** "
                  "(اسْمُ اسْتِفْهَامٍ).",
    "Kata jumlah": "Kata yang menunjukkan jumlah atau batasan: \"setiap/semua\", \"sebagian\", \"selain\".",
    "Kata seru": "Kata panggilan \"wahai\" yang selalu diikuti kata benda ber-al, seperti يَا أَيُّهَا النَّاسُ "
                 "(wahai manusia).",
    "Kata benda: orang & makhluk": "Sebutan untuk Tuhan, manusia, malaikat, dan kelompok orang: \"Tuhan\", \"rasul\", "
                                   "\"kaum\", \"hamba\", \"orang beriman\". Sebagian berpola **isim fa'il** "
                                   "(اسْمُ فَاعِلٍ, sebutan pelaku), misalnya مُؤْمِنٌ \"orang yang beriman\".",
    "Kata benda: benda & hal": "Benda nyata (bumi, langit, api, tangan) dan hal yang abstrak (rahmat, ilmu, agama, "
                               "petunjuk). Sebagian berupa **masdar** (مَصْدَرٌ), yaitu kata benda yang berasal dari "
                               "kata kerja, misalnya قَوْلٌ \"perkataan\" dari قَالَ \"berkata\".",
    # --- fi'il
    "Kata kerja": "Kata yang menunjukkan perbuatan. Ditulis dalam dua bentuk: **madhi** (مَاضٍ, lampau) – "
                  "**mudhari'** (مُضَارِعٌ, sekarang/akan datang). Satu kata kerja mewakili **semua bentuknya**: madhi, "
                  "mudhari', dan **amr** (أَمْرٌ, perintah), termasuk perubahan untuk dia/kamu/mereka. Jumlah kemunculan "
                  "(×) sudah menghitung semuanya. Contoh: قَالَ mencakup قَالُوا، يَقُولُ، نَقُولُ، قُلْ، قُولُوا. "
                  "Termasuk juga كَانَ \"adalah/ada\" dan لَيْسَ \"bukan\" (dalam nahwu disebut **fi'il naqish**, "
                  "kata kerja bantu).",
}
# kata ganti orang: (orang, kunci terpisah, kunci bersambung, contoh bersambung)
PRON_PAIRS = [("dia (laki-laki)", "PRON:hw", "PRON:h", "لَهُ (baginya)"),
              ("dia (perempuan)", "PRON:hy", "PRON:hA", "بِهَا (dengannya)"),
              ("mereka", "PRON:hm", "PRON:hm", "لَهُمْ (bagi mereka)"),
              ("kamu", "PRON:>nt", "PRON:k", "رَبُّكَ (Tuhanmu)"),
              ("kalian", "PRON:>ntm", "PRON:km", "لَكُمْ (bagi kalian)"),
              ("aku", "PRON:>nA", "PRON:y", "لِي (bagiku)"),
              ("kami", "PRON:nHn", "PRON:nA", "رَبَّنَا (Tuhan kami)")]


SEQ = [0]


def nomor():
    SEQ[0] += 1
    return SEQ[0]


def num(n):
    return f"{n:,}".replace(",", ".")


def pron_table(ys):
    have = {x["bw"]: x for x in ys}
    rows = ["| No. | Orang | Terpisah | Bersambung | Contoh | × |", "|---|---|---|---|---|---|"]
    used = set()
    for orang, a, b, contoh in PRON_PAIRS:
        if a not in have and b not in have:
            continue
        ta = have[a]["ar"] if a in have else "—"
        tb = "ـ" + have[b]["ar"] if b in have else "—"
        n = num(have[a]["n"]) if a == b else " · ".join(num(have[k]["n"]) for k in (a, b) if k in have)
        nos = [str(nomor()) for k in dict.fromkeys((a, b)) if k in have]
        rows.append(f"| {'–'.join(nos)} | {orang} | {ta} | {tb} | {contoh} | {n} |")
        used |= {a, b}
    rest = [x for x in ys if x["bw"] not in used]
    assert not rest, [x["bw"] for x in rest]
    return rows


def group_of(x):
    if isinstance(x.get("mufrad"), int):  # jamak taksir ikut kelompok mufradnya
        return group_of(L[x["mufrad"]])
    if x["bw"] in BY_BW:
        return BY_BW[x["bw"]]
    if x["k"] == "i" and x["jenis"][0] in ("Isim istifham", "Isim syarth"):  # kata tanya/syarat yang isim
        return "Kata tanya"
    if x["jenis"][0] in BY_JENIS:
        return BY_JENIS[x["jenis"][0]]
    return {"h": "Kata sambung", "i": "Kata benda: benda & hal", "f": "Kata kerja"}[x["k"]]


def pair_taksir(ys):
    """Jamak taksir diletakkan tepat sesudah mufradnya (bila mufradnya ada di daftar)."""
    have = {x["id"] for x in ys}
    out = []
    for x in ys:
        if isinstance(x.get("mufrad"), int) and x["mufrad"] in have:
            continue
        out.append(x)
        out += [y for y in ys if y.get("mufrad") == x["id"]]
    return out


CLASS = [("h", "Harf", "حَرْفٌ"), ("i", "Isim", "اسْمٌ"), ("f", "Fi'il", "فِعْلٌ")]

out = [f"# Materi {judul}", "",
       f"**{len(ALL)} kata dasar = {pct(ALL)}% dari seluruh kata dalam Al-Qur'an**", "",
       *([globals().get("sub")] if globals().get("sub") else []), *([""] if globals().get("sub") else []),
       "| Kelas | Jumlah kata | Cakupan |", "|---|---|---|"]
for k, name, ar in CLASS:
    out.append(f"| {name} {ar} | {len(pick[k])} | {pct(pick[k])}% |")
out += ["", "Keterangan kolom:",
        "- **No.** adalah nomor urut kata dalam materi ini.",
        "- **×** adalah jumlah kemunculan, termasuk semua bentuk turunannya.",
        "- Fi'il ditulis madhi – mudhari'; isim dalam bentuk tunggal; ـ menandai huruf yang menempel pada kata sesudahnya.",
        "- Persentase dihitung dari 97.722 satuan kata (semua kata + huruf menempel; ال tidak dihitung).", ""]

for k, name, ar in CLASS:
    xs = pick[k]
    g = collections.defaultdict(list)
    for x in xs:
        g[group_of(x)].append(x)
    out += [f"## {name} {ar} ({len(xs)} kata · {pct(xs)}%)", "", CLASS_DESC[k], ""]
    for j, contoh in GROUPS[k]:
        ys = pair_taksir(g.pop(j, []))
        if not ys:
            continue
        out += [f"### {j} ({len(ys)} kata · {pct(ys)}%)", "", DESC[j], ""]
        if j == "Kata ganti orang":
            out += pron_table(ys) + [""]
            continue
        out += ["| No. | Kata | Arti | × |", "|---|---|---|---|"]
        for x in ys:
            w = x["ar"] + ("ـ" if x.get("menempel") else "")
            if isinstance(x.get("mufrad"), int):
                w += f" (jamak {L[x['mufrad']]['ar']})"
            if x.get("mudhari"):
                w += " – " + x["mudhari"]
            out.append(f"| {nomor()} | {w} | {'; '.join(x['mean'][:3])} | {str(f"{x['n']:,}").replace(",", ".")} |")
        out.append("")
    assert not g, f"kelompok tak terdaftar: {list(g)}"

os.makedirs(os.path.join(ROOT, "materi"), exist_ok=True)
path = os.path.join(ROOT, "materi", fname)
open(path, "w").write("\n".join(out))
print(path, pct(ALL))
