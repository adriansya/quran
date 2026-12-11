"""Gabungkan Quran.com (kata, arti per kata Indonesia, terjemah Kemenag) dengan
Quranic Arabic Corpus (akar, lemma, jenis kata) menjadi JSON statis untuk web app.

Masukan:
  data/raw/qurancom/*.json                     (scripts/fetch_qurancom.py)
  data/raw/quranic-corpus-morphology-0.4.txt   (corpus.quran.com/download)
Keluaran: web/data/
  chapters.json   daftar surah
  lemmas.json     kosakata (lemma) + arti + frekuensi
  roots.json      akar kata + daftar lemma
  occ.json        lokasi kemunculan per lemma
  surah/NNN.json  ayat per surah: kata per kata + terjemah Kemenag
"""
import collections
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from arabic_std import PRONOUNS, consonant_key, std  # noqa: E402
import canon as CANON  # noqa: E402
import naw as NAW  # noqa: E402
import review_fix as REVIEW  # noqa: E402
import modul_mean as MODUL  # noqa: E402
import amr as AMR  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "web" / "data"

# Extended Buckwalter (Quranic Arabic Corpus) -> Unicode
BW = {
    "'": "ء", ">": "أ", "&": "ؤ", "<": "إ", "}": "ئ",
    "A": "ا", "b": "ب", "p": "ة", "t": "ت", "v": "ث",
    "j": "ج", "H": "ح", "x": "خ", "d": "د", "*": "ذ",
    "r": "ر", "z": "ز", "s": "س", "$": "ش", "S": "ص",
    "D": "ض", "T": "ط", "Z": "ظ", "E": "ع", "g": "غ",
    "_": "ـ", "f": "ف", "q": "ق", "k": "ك", "l": "ل",
    "m": "م", "n": "ن", "h": "ه", "w": "و", "Y": "ى",
    "y": "ي", "F": "ً", "N": "ٌ", "K": "ٍ", "a": "َ",
    "u": "ُ", "i": "ِ", "~": "ّ", "o": "ْ", "^": "ٓ",
    "#": "ٔ", "`": "ٰ", "{": "ٱ", ":": "ۜ", "@": "۟",
    '"': "۠", "[": "ۢ", ";": "ۣ", ",": "ۥ", ".": "ۦ",
    "!": "ۨ", "-": "۪", "+": "۫", "%": "۬", "]": "ۭ",
}


def bw2ar(s):
    return "".join(BW.get(c, c) for c in s)


# kelas kata tradisional: fi'il (f), isim (i), harf (h)
ISIM = {"N", "PN", "ADJ", "PRON", "DEM", "REL", "T", "LOC", "IMPN"}
KELAS = lambda pos: "f" if pos == "V" else "i" if pos in ISIM else "h"  # noqa: E731

POS_ID = {
    "N": "Kata benda", "V": "Kata kerja", "PN": "Nama diri", "ADJ": "Kata sifat",
    "PRON": "Kata ganti", "DEM": "Kata tunjuk", "REL": "Kata ganti relatif",
    "P": "Preposisi", "CONJ": "Kata sambung", "SUB": "Kata sambung", "NEG": "Partikel negasi",
    "T": "Keterangan waktu", "LOC": "Keterangan tempat", "COND": "Partikel syarat",
    "INTG": "Kata tanya", "ACC": "Partikel nasab", "VOC": "Panggilan",
}
VERB_FORMS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
TAG_RE = re.compile(r"<sup[^>]*>.*?</sup>|<[^>]+>")


def load_corpus():
    words = collections.defaultdict(list)
    with open(RAW / "quranic-corpus-morphology-0.4.txt", encoding="utf-8") as f:
        for line in f:
            if not line.startswith("("):
                continue
            loc, form, tag, feat = line.rstrip("\n").split("\t")
            key = loc.strip("()").rsplit(":", 1)[0]
            words[key].append((form, tag, feat.split("|")))
    return words


def skel(s):
    """Kerangka huruf: tanpa harakat & tanda; varian alif/hamzah/ya disamakan."""
    s = re.sub(r"[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", s)
    for a, b in (("ٱ", "ا"), ("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ى", "ي"), ("ئ", "ي"), ("ؤ", "و"), ("ء", "")):
        s = s.replace(a, b)
    return s


def khas(rasm, ar):
    """Tulisan mushaf berbeda hurufnya dari ejaan standar, selain alif kecil (ٰ) dan ىٰ."""
    norm = lambda x: skel(x.replace("ىٰ", "ى").replace("\u0670", "ا"))  # noqa: E731
    return norm(rasm) != norm(ar) and norm(rasm) != skel(ar)


def noun_bw(bw, root, pcpl):
    """Bentuk kamus isim: ta' marbuthah (bukan ta' maftuhah mushaf), tanpa tanwin, manqush -> ـٍ."""
    s = bw
    if s.endswith("at") and root and root[-1] != "t":
        s = s[:-2] + "ap"
    s = re.sub(r"(?<=[^FY])[NF]$", "", s)
    if pcpl and root and root[-1] in "wy" and s.endswith("iy"):
        s = s[:-2] + "K"
    elif pcpl and root and root[-1] in "wy" and re.search(r"o[Yy]$", s):
        s = s[:-1] + "yK"  # مُحْيٍ
    return s


def _plain(s):
    return skel(std(s))


def norm_stem(st, root=None):
    """Bentuk dasar jamak/muannats: tanpa i'rab, tanwin, tanda mushaf; hamzah & ta' diseragamkan."""
    s = re.sub(r"^(.)~", r"\1", st)
    s = re.sub(r"[\[\]@:\"^;!\-+%]", "", s)  # tanda waqaf/kecil mushaf (hamzah _# dan ۥ ۦ dibiarkan untuk std)
    s = s.replace(",", "w").replace(".", "y")  # wawu/ya kecil = huruf (النَّبِيِّـۧن)
    s = re.sub(r"(?<=[&w]u)A$", "", s)  # عُلَمَاؤُا، يَرْجُوا -> tanpa alif
    s = re.sub(r"uwA$", "uw", s)
    s = re.sub(r"FY$", "aY", s)  # قُرًى -> قُرَى
    s = re.sub(r"FA$", "", s)
    if root and root[-1] in "wy":
        s = re.sub(r"(?<=[^aiuoA~'>&}#t`])K$", "iy", s)  # manqush: لَيَالٍ -> لَيَالِي، أَيْدٍ -> أَيْدِي
    s = re.sub(r"[aiuNFK]+$", "", s)
    s = re.sub(r"[A`][&}>]$", "A'", s)  # آبَاؤُ/آبَائِ/عُلَمَاؤُ -> آبَاء، عُلَمَاء
    if root and root[-1] != "t":
        s = re.sub(r"(?<=[aiu])t$", "p", s)  # ta' maftuhah mushaf -> ta' marbuthah
    s = re.sub(r"^(['>]|_#)aA", "|", s)  # أَالِهَة -> آلِهَة
    return s


def plural_kinds(L, lemma_ar):
    """Jenis tiap bentuk jamak yang muncul: stem Corpus -> (bw ternormal, tulisan Arab, jenis)."""
    res = {}
    salim_base = {_plain(re.sub(r"(uwn|iyn)$", "", norm_stem(st, L["root"]))) for (st, _), _ in L["plural"].items()
                  if re.search(r"(uwn|iyn)$", norm_stem(st, L["root"]))}
    lp = _plain(lemma_ar)
    base_ok = lambda b: _plain(b) == lp or (lp.endswith("ي") and _plain(b) == lp[:-1])  # noqa: E731
    for (st, mp), n in L["plural"].items():
        s = norm_stem(st, L["root"])
        kind = None
        if re.search(r"(uwn|iyn)$", s):
            if base_ok(s[:-3]):
                s, kind = s[:-3] + "uwn", "jamak mudzakkar salim"
            elif L["root"] and L["root"][-1] == "n":
                kind = None
            else:
                s, kind = s[:-3] + "uwn", "mulhaq jamak mudzakkar salim"
        elif re.search(r"(uw|iy|iY)~?$", s) and (base_ok(re.sub(r"(uw|iy|iY)~?$", "", s)) or _plain(re.sub(r"(uw|iy|iY)~?$", "", s)) in salim_base):
            label = "jamak mudzakkar salim" if base_ok(re.sub(r"(uw|iy|iY)~?$", "", s)) else "mulhaq jamak mudzakkar salim"
            s, kind = re.sub(r"(uw|iy|iY)~?$", "uwn", s), label
        elif re.search(r"(aAt|a`t)$", s):
            s, kind = re.sub(r"a`t$", "aAt", s), "jamak muannats salim"
        s = re.sub(r"uwnaA$", "uwn", s)
        ar = std(s)
        if not ar or skel(ar) == skel(lemma_ar):
            continue
        res[st] = (s, ar, kind or "jamak taksir")
    return res


def plural_forms(L, lemma_ar):
    """Daftar bentuk jamak + jenis + wazan dari kemunculan di Al-Qur'an."""
    out = {}
    # pangkal jamak salim yang tertulis lengkap (بَنُون) -> bentuk mudhafnya (بَنِي، بَنِيَّ) ikut salim
    salim_base = {_plain(re.sub(r"(uwn|iyn)$", "", norm_stem(st, L["root"]))) for (st, _), _ in L["plural"].items()
                  if re.search(r"(uwn|iyn)$", norm_stem(st, L["root"]))}
    for (st, mp), n in L["plural"].most_common():
        s = norm_stem(st, L["root"])
        kind = None
        lp = _plain(lemma_ar)
        base_ok = lambda b: _plain(b) == lp or (lp.endswith("ي") and _plain(b) == lp[:-1])  # noqa: E731
        if re.search(r"(uwn|iyn)$", s):
            if base_ok(s[:-3]):
                s, kind = s[:-3] + "uwn", "jamak mudzakkar salim"
            elif L["root"] and L["root"][-1] == "n":
                kind = None  # ن huruf akar: jamak taksir (عُيُون)
            else:
                s, kind = s[:-3] + "uwn", "mulhaq jamak mudzakkar salim"
        elif re.search(r"(uw|iy|iY)~?$", s) and (base_ok(re.sub(r"(uw|iy|iY)~?$", "", s)) or _plain(re.sub(r"(uw|iy|iY)~?$", "", s)) in salim_base):
            label = "jamak mudzakkar salim" if base_ok(re.sub(r"(uw|iy|iY)~?$", "", s)) else "mulhaq jamak mudzakkar salim"
            s, kind = re.sub(r"(uw|iy|iY)~?$", "uwn", s), label
        elif False:
            s, kind = re.sub(r"(uw|iy|iY)$", "uwn", s), "jamak mudzakkar salim"
        elif re.search(r"(aAt|a`t)$", s):
            s, kind = re.sub(r"a`t$", "aAt", s), "jamak muannats salim"
        s = re.sub(r"uwnaA$", "uwn", s)  # alif ithlaq (الظُّنُونَا)
        ar = std(s)
        if not ar or skel(ar) == skel(lemma_ar):
            continue
        w = None
        if kind is None:
            kind = "jamak taksir"
            w = CANON.plural_wazan(s.replace("`", "A"), L["root"])
        if ar not in out:
            out[ar] = {"ar": ar, "jenis": kind, "n": 0, "bw": s, "tan": 0, "gf": 0, **({"wazan": w} if w else {})}
        out[ar]["n"] += n
        out[ar]["tan"] += L["pl_tan"][st]
        out[ar]["gf"] += L["pl_gf"][st]
    # أَأٰلِهَة (hamzah istifham + آلِهَة) bukan bentuk jamak tersendiri
    for a in list(out):
        if a.startswith("أَا") and ("آ" + a[3:]) in out:
            out["آ" + a[3:]]["n"] += out.pop(a)["n"]
    # لَيَال & لَيَالِي -> satu (bentuk manqush lengkap)
    for a in list(out):
        if a + "ي" in out or a + "ِي" in out:
            b = out.pop(a)
            (out.get(a + "ي") or out.get(a + "ِي"))["n"] += b["n"]
    res = []
    for x in sorted(out.values(), key=lambda x: -x["n"])[:4]:
        if x["tan"]:
            mun = True
        elif "salim" in x["jenis"]:
            mun = True
        else:
            mun = not NAW.mamnu_by_rule(x["ar"], x["bw"], L["root"], "isim", "N")
        item = {"ar": NAW.marfu_ar(x["ar"], mun, plural="salim" in x["jenis"]), "jenis": x["jenis"]}
        if x.get("wazan"):
            item["wazan"] = x["wazan"]
        if not mun:
            item["mamnu"] = True
        res.append(item)
    return res


RASM_FIX = {"SaY`Hib": "صَٰحِب"}
MUDHARI_FIX = {"jaA^'a": "يَجِيءُ", ">anzala": "يُنْزِلُ", "mak~a": "يُمَكِّنُ", ">aAxa*a": "يُؤَاخِذُ",
               "saqaY`": "يَسْقِي", "EaraDa": "يَعْرِضُ", "Hamiya": "يَحْمَى"}

# Mudhari' kata kerja yang di Al-Qur'an hanya muncul dalam bentuk madhi (dilengkapi manual supaya tashrif utuh)
MUDHARI_FIX.update({
    "taEa`laY`": "يَتَعَالَى", "haAda": "يَهُودُ", "dal~aY`": "يُدَلِّي", "baA^'a": "يَبُوءُ", "salafa": "يَسْلُفُ",
    "*aAda": "يَذُودُ", ">alaA": "يَأْلُو", "TaraHa": "يَطْرَحُ", "naHara": "يَنْحَرُ", "nafaY": "يَنْفِي",
    "nakasa": "يَنْكُسُ", "naqara": "يَنْقُرُ", "qaSada": "يَقْصِدُ", "qalaba": "يَقْلِبُ", "raj~a": "يَرُجُّ",
    "saAHa": "يَسِيحُ", "saEida": "يَسْعَدُ", "saTaHa": "يَسْطَحُ", "vabata": "يَثْبُتُ", "waliya": "يَلِي",
    "wasama": "يَسِمُ", "Zal~a": "يَظَلُّ", "baAta": "يَبِيتُ",
    ">aEotada": "يُعْتِدُ", ">asoraY`": "يُسْرِي", "laq~aY`": "يُلَقِّي", "{sotamotaEa": "يَسْتَمْتِعُ",
    ">aHoSana": "يُحْصِنُ", ">ajorama": "يُجْرِمُ", "qar~aba": "يُقَرِّبُ", "tawaASaY": "يَتَوَاصَى",
    "t~aqaT~aEa": "يَتَقَطَّعُ", "{kotasaba": "يَكْتَسِبُ", "{n$aq~a": "يَنْشَقُّ", "{qotaraba": "يَقْتَرِبُ",
    ">ahal~a": "يُهِلُّ", "$ab~aha": "يُشَبِّهُ", "$ar~ada": "يُشَرِّدُ", ">a$oraba": "يُشْرِبُ", ">aEaA*a": "يُعِيذُ",
    ">abo$ara": "يُبْشِرُ", ">ajolaba": "يُجْلِبُ", ">akofara": "يُكْفِرُ", ">amohala": "يُمْهِلُ", ">amokana": "يُمْكِنُ",
    ">amosaY": "يُمْسِي", ">aqonaY`": "يُقْنِي", "Sad~ada": "يُصَدِّدُ", "Taw~aqa": "يُطَوِّقُ", "na$~a>a": "يُنَشِّئُ",
    "nak~ara": "يُنَكِّرُ", "qaAsama": "يُقَاسِمُ", "raAbaTa": "يُرَابِطُ", "saAbaqa": "يُسَابِقُ", "saE~ara": "يُسَعِّرُ",
    "saj~ara": "يُسَجِّرُ", "sak~ara": "يُسَكِّرُ", "taHas~asa": "يَتَحَسَّسُ", "taTaAwala": "يَتَطَاوَلُ",
    "tabat~ala": "يَتَبَتَّلُ", "tafas~aHa": "يَتَفَسَّحُ", "tahaj~ada": "يَتَهَجَّدُ", "tamay~aza": "يَتَمَيَّزُ",
    "taqaAsama": "يَتَقَاسَمُ", "taraAjaEa": "يَتَرَاجَعُ", "tasal~ala": "يَتَسَلَّلُ", "tazaw~ada": "يَتَزَوَّدُ",
    "vab~aTa": "يُثَبِّطُ", "vaw~aba": "يُثَوِّبُ", "waq~ata": "يُوَقِّتُ", "xal~afa": "يُخَلِّفُ", "zaHozaHa": "يُزَحْزِحُ",
    "zay~ala": "يُزَيِّلُ", "{SoTaAda": "يَصْطَادُ", "{jotav~a": "يَجْتَثُّ", "{kotataba": "يَكْتَتِبُ",
    "{lotamasa": "يَلْتَمِسُ", "{motaAza": "يَمْتَازُ", "{nfalaqa": "يَنْفَلِقُ", "{nofaTara": "يَنْفَطِرُ",
    "{nofajara": "يَنْفَجِرُ", "{qotadaY": "يَقْتَدِي", "{sotaEoSama": "يَسْتَعْصِمُ", "{sotaEolaY`": "يَسْتَعْلِي",
    "{sotaHofaZa": "يَسْتَحْفِظُ", "{sotaToEama": "يَسْتَطْعِمُ", "{sotanobaTa": "يَسْتَنْبِطُ", "{sotanoqa*a": "يَسْتَنْقِذُ",
    "{t~amana": "يَأْتَمِنُ", "|safa": "يُؤْسِفُ",
})
# Kata kerja yang tidak lazim diberi bentuk amr
AMR_SKIP = {"taEa`laY`", ">alaA", "layosa"}


def marfu_mudhari(m, root):
    """Bentuk kamus mudhari' = marfu': يَقْتُلَ/يَجِدْ -> يَقْتُلُ/يَجِدُ; يَتَّقِ -> يَتَّقِي; يَدْعُ -> يَدْعُو; يَخْشَ -> يَخْشَى."""
    FA, DA, KA, SK, SH = "\u064E", "\u064F", "\u0650", "\u0652", "\u0651"
    weak = root[-1:] in ("w", "y")
    last = m[-1:]
    if last not in (FA, DA, KA, SK):
        return m
    base = m[:-1]
    if last == SK and len(base) >= 3 and base[-1] == base[-3] and base[-2] == KA:
        return {"يُمْدِدْ": "يُمِدُّ", "يَسْتَعْفِفْ": "يَسْتَعِفُّ"}.get(m, m)  # mudha'af fakk -> idgham
    if last == FA and base[-1:] in ("ي", "و"):
        return base  # يُبْدِيَ -> يُبْدِي
    if weak:
        if last == KA:
            return m + "ي"  # يَتَّقِ -> يَتَّقِي
        if last == DA and base[-1:] not in ("و",):
            return m + ("و" if root[-1] == "w" else "")  # يَدْعُ -> يَدْعُو
        if last == FA:
            return m + "ى"  # يَخْشَ -> يَخْشَى
    if last == DA:
        return m
    return base + DA  # يَقْتُلَ، يَجِدْ، يَسْتَغْفِرِ، يَصُدَّ -> ...ُ


def sharaf_info(k, L, pos, ar, notes):
    info = {}
    if pos == "V":
        form = L["vform"].most_common(1)[0][0] if L["vform"] else "I"
        w = CANON.verb_wazan(form, k)
        if L["root"] and len(L["root"]) == 4 and form in (None, "I"):
            w = "فَعْلَلَ"  # fi'il ruba'i mujarrad (وَسْوَسَ، زَلْزَلَ)
        if w:
            info["wazan"] = w
        if k in REVIEW.MUDHARI:
            info["mudhari"] = REVIEW.MUDHARI[k]
        elif k in MUDHARI_FIX and not L["impf"]:
            info["mudhari"] = MUDHARI_FIX[k]
        if L["impf"]:
            # utamakan bentuk marfu' (يَدْعُو، يَأْتِي، يَرَى), bukan majzum (يَدْعُ، يَأْتِ)
            ranked = sorted(L["impf"].items(), key=lambda x: (
                0 if re.search(r"(iy|uw|aY`?|aA)$", x[0]) else 1 if x[0].endswith("u") else 2, -x[1]))
            cands = [x[0] for x in ranked]
            info["mudhari"] = REVIEW.MUDHARI.get(k) or MUDHARI_FIX.get(k) or marfu_mudhari(std(re.sub(r"^(.)~", r"\1", cands[0])), L["root"] or "")
        if info.get("mudhari") and k not in AMR_SKIP and NAW.classify(k, pos, L["root"], L["feat"], [], form) != "f_jamid":
            a = AMR.amr(info["mudhari"], form, ar)
            if a:
                info["amr"] = a
        info["tn"] = [L["asp"]["PERF"], L["asp"]["IMPF"], L["asp"]["IMPV"]]  # kemunculan madhi, mudhari', amr
    elif pos in ("N", "ADJ"):
        pl = REVIEW.JAMAK[k] if k in REVIEW.JAMAK else plural_forms(L, ar)
        if pl:
            info["jamak"] = pl
        if L["fem"] and not ar.endswith("ة"):
            f = std(norm_stem(L["fem"].most_common(1)[0][0], L["root"]))
            if f.endswith("ة") and skel(f) != skel(ar):
                info["muannats"] = NAW.marfu_ar(f, True)
            elif re.search(r"(اء|ى)$", f) and skel(f) != skel(ar):
                info["muannats"] = NAW.marfu_ar(f, False)  # فَعْلَاءُ / فُعْلَى
        if L["nums"]["P"] == sum(L["nums"].values()) and k not in L["orig"]:
            info["catatan"] = "Di Al-Qur'an hanya muncul dalam bentuk jamak."
    if k in BENTUK:
        info["catatan"] = "Bentuk: " + BENTUK[k] + "."
    why = [v for v in notes.values() if v and v not in ("madhi di Al-Qur'an",)]
    plural_only = [CANON.PLURAL_ONLY[o] for o in L["orig"] if o in CANON.PLURAL_ONLY]
    if plural_only:
        info["catatan"] = plural_only[0][0].upper() + plural_only[0][1:] + "."
    if k in MODUL.NOTE:
        info["catatan"] = MODUL.NOTE[k]
    if any(v == "dibentuk dari akar & wazan" for v in why) and k not in L["orig"]:
        info["dibentuk"] = True  # madhi tidak tertulis di Al-Qur'an; dibentuk dari kaidah
    return info


def corpus_stats(order, occ, mushaf, chapters, surah_out):
    """Agregat untuk dashboard: per juz (kemunculan, kata dasar, kata dasar baru) & Makkiyah/Madaniyah."""
    place = {c["id"]: c["revelation_place"] for c in chapters}
    lid = {k: i for i, k in enumerate(order)}
    juz = [{"j": j, "tok": 0, "lem": set(), "new": 0} for j in range(31)]
    plc = {"makkah": {"tok": 0, "lem": set()}, "madinah": {"tok": 0, "lem": set()}}
    first = {}
    events = []
    for k in order:
        for loc in occ[k]:
            s, a, w = map(int, loc.split(":"))
            events.append((s, a, w, lid[k]))
    for s, a, w, i in sorted(events):
        j = mushaf[s]["j"][a - 1]
        juz[j]["tok"] += 1
        juz[j]["lem"].add(i)
        if i not in first:
            first[i] = j
            juz[j]["new"] += 1
        p = plc[place[s]]
        p["tok"] += 1
        p["lem"].add(i)
    mk, md = plc["makkah"]["lem"], plc["madinah"]["lem"]
    forms = {w[0] for vs in surah_out.values() for v in vs for w in v["w"]}
    return {
        "verses": sum(len(v) for v in surah_out.values()),
        "forms": len(forms),
        "juz": [{"j": x["j"], "tok": x["tok"], "lem": len(x["lem"]), "new": x["new"]} for x in juz[1:]],
        "place": {
            "makkah": {"tok": plc["makkah"]["tok"], "lem": len(mk), "only": len(mk - md),
                       "surah": sum(1 for c in chapters if c["revelation_place"] == "makkah")},
            "madinah": {"tok": plc["madinah"]["tok"], "lem": len(md), "only": len(md - mk),
                        "surah": sum(1 for c in chapters if c["revelation_place"] == "madinah")},
            "both": len(mk & md),
        },
    }


VOWEL_I = {}

LEAD_CONJ = re.compile(r"^(?:dan|maka|lalu|kemudian|sungguh|dan sungguh|maka sungguh|dan sesungguhnya)\s+(?=\S)", re.I)
LEAD_ART = re.compile(r"^(?:suatu|seorang|sebuah|para|beberapa)\s+(?=\S)")
LEAD_PREP = re.compile(r"^(?:dengan|bagi|kepada|pada|dari|untuk|terhadap|dalam|oleh|dengan/dalam|di antara)\s+(?=\S)", re.I)
LEAD_PRON = re.compile(r"^(?:\([^)]*\)|maka/lalu|maka/karena itu|keduanya|ia|dia|Dia|mereka|Mereka|kamu|Kamu|engkau|Engkau|kami|Kami|aku|Aku|kalian|Kalian|telah|sungguh|benar-benar|akan|yang|"
                       r"apakah|karena|supaya|agar|untuk|hendak|hendaklah|hendaknya|niscaya|tentu|pasti)\s+(?=\S)")
TRAIL_OBJ = re.compile(r"\s+(?:keduanya|kepada keduanya|mereka|kamu|kami|kalian|dia|engkau|aku|kita|Kami|Aku|Mu|Ku|Nya|dengannya|kepadanya|kepadamu|kepada mereka|"
                       r"kepada kami|kepadaku|kepada kamu|bagimu|bagi mereka|atasnya|padanya|olehmu|itu)$")
SUFFIX = re.compile(r"(?<=\w{4})(?:-?Nya|-?nya|-?Mu|mu|-?Ku|ku)$")
KEEP_SUFFIX = re.compile(r"^(?:ber|men|mem|meng|me|di|ter|ke)?(ilmu|tamu|jamu|semu|temu|ibu|abu|baku|buku|kuku|laku|saku|paku|suku|rindu|madu|biru|batu|satu|ragu|"
                         r"tahu|bahu|kayu|pintu|waktu|tentu|malu|palu|lalu|bulu|hulu|debu|ratu|dahulu|tunggu|punya|bertemu|seminggu|"
                         r"kubu|candu|dungu|liku|jitu|perlu|setuju|bambu|guru|baru|haru|seluruhnya|sesungguhnya|selamanya|semuanya|"
                         r"keduanya|sebenarnya|seharusnya|biasanya|lainnya|akhirnya|sendirinya|selanjutnya|sebelumnya|sesudahnya|"
                         r"setelahnya|sepenuhnya|seandainya|sekiranya|nyanya|ramu|jemu|hantu|merdu|tanya|hanya|punya|adakalanya|bahwasanya|kaku|beku|siku|benalu|semu|kelabu|minyak)$", re.I)


def _strip_suffix(m):
    words = m.split(" ")
    last = words[-1]
    keep = (KEEP_SUFFIX.search(last) or last.startswith(("Maha", "maha")) or re.match(r"(?i)^se.+nya$", last)
            or re.match(r"(?i)^(mengaku|menanya|engaku|henti-hentinya)$", last))
    if not keep:
        words[-1] = SUFFIX.sub("", last)
    return " ".join(w for w in words if w)


def clean_mean(m, verb):
    """Rapikan arti per kata menjadi arti kamus: buang 'dan/maka' (dari وَ/فَ), kata depan & dhamir (isim),
    pelaku/objek & kata bantu (fi'il)."""
    m = (m or "").strip()
    prev = None
    while prev != m:
        prev = m
        m = LEAD_CONJ.sub("", m)
        if verb:
            m = LEAD_PRON.sub("", m)
            m = TRAIL_OBJ.sub("", m)
        else:
            m = LEAD_ART.sub("", m)
            m = LEAD_PREP.sub("", m)
            m = TRAIL_OBJ.sub("", m)
    if not verb or " " in m:
        m = _strip_suffix(m)
    else:
        m = _strip_suffix(m)
    return m.strip(" ,;")


def bad_mean(m, verb):
    """Arti yang sebaiknya tidak dijadikan arti utama (perintah, pasif, masih berdhamir)."""
    if verb and (re.search(r"lah$", m) and not re.search(r"(salah|telah|olah)$", m)):
        return 1
    if verb and re.match(r"di[a-z]", m) and not re.match(r"(diam|diri)", m):
        return 1
    if re.search(r"\b(mereka|kamu|kami|kalian|engkau)\b", m):
        return 1
    return 0


MEAN_FIX = {}  # diisi dari scripts/mean_fix.py (koreksi manual arti kamus)
try:
    from mean_fix import MEAN_FIX  # noqa: E402,F401
except ImportError:
    pass
PFX_FORMS = collections.defaultdict(collections.Counter)
# Jamak taksir dipisah menjadi kartu sendiri: (lemma, stem Corpus) -> "TKS:<bw jamak>"
TAKSIR = {}
TKS_INFO = {}  # "TKS:.." -> {"parent": lemma induk, "ar": tulisan Arab marfu', "mamnu": bool}
# Isim maushul & isyarah mabni: tiap bentuk adalah kata tersendiri (Corpus menyatukannya dalam satu lemma).
SPLIT = {
    "{l~a*iY": [(r"\*iyn", "{l~a*iyna"), (r"\*aAn|\*ayon", "{l~a*aAni"), (r"a`(ti|_#i)", "{l~a`tiY"),
                (r"l~ati", "{l~atiY"), (r"", "{l~a*iY")],
    "*a`lik": [(r"^til", "tiloka"), (r"", "*a`lik")],
    # Corpus menggabungkan عِظَام (tulang, jamak عَظْم) ke عَظِيم (agung)
    "EaZiym": [(r"^EiZa", "EaZom"), (r"", "EaZiym")],
    "duEaA^'": [(r"^>adoEiyaA", "daEiy~"), (r"", "duEaA^'")],  # أَدْعِيَاء (anak angkat) bukan jamak دُعَاء
    "ha`*aA": [(r"&ulaA", "ha`&ulaA'i"), (r"\*ihi", "ha`*ihi"), (r"", "ha`*aA")],
}
BENTUK = {
    "{l~a*iY": "mufrad mudzakkar", "{l~a*iyna": "jamak mudzakkar (mufradnya الَّذِي)",
    "{l~a*aAni": "mutsanna mudzakkar (manshub/majrur: اللَّذَيْنِ)", "{l~atiY": "mufrad muannats",
    "{l~a`tiY": "jamak muannats (juga اللَّائِي)", "{l~a`^_#iY": "jamak muannats (juga اللَّاتِي)",
    "ha`*aA": "mufrad mudzakkar, dekat", "ha`*ihi": "mufrad muannats, dekat",
    "ha`&ulaA'i": "jamak (mudzakkar & muannats), dekat", "ha`*a`n": "mutsanna mudzakkar, dekat",
    "*a`lik": "mufrad mudzakkar, jauh (ذٰلِكُمْ، ذٰلِكُمَا dengan kaf khithab)", "tiloka": "mufrad muannats, jauh",
    ">uwla`^}ik": "jamak, jauh",
    "*a`nik": "mutsanna mudzakkar, jauh", "tilokum": "mufrad muannats, jauh (kaf khithab jamak)",
    "ha`tayon": "mutsanna muannats, dekat (marfu': هَاتَانِ)", ">uwlaA^'": "jamak (أُولَاءِ), tanpa kaf khithab",
    "hunaA": "isyarah tempat, dekat (di sini)", "ha`ka*aA": "isyarah dengan kaf tasybih (seperti ini)",
}
CMAP = {}  # lemma Corpus -> lemma kanonik (diisi di main)

# Huruf yang menempel (awalan) dijadikan kartu tersendiri. اَلْ (penanda ma'rifat) tidak.
# kunci -> (tulisan, jenis, arti, transliterasi, catatan, tag awalan di Corpus)
PREFIX = {
    "PFX:wa": ("وَ", "athf", ["dan", "demi (sumpah)", "sedangkan"], "wa",
               "Wawu 'athf (dan), isti'naf (awal kalimat baru), haal (sedangkan/padahal), qasam (demi …, termasuk harf jar), dan ma'iyyah (bersama). Selalu menempel pada kata sesudahnya.",
               ("w:CONJ+", "w:REM+", "w:CIRC+", "w:SUP+", "w:P+", "w:COM+")),
    "PFX:fa": ("فَ", "athf", ["maka", "lalu", "karena itu"], "fa",
               "Fa' 'athf (lalu, berurutan), sababiyah (karena itu), jawab syarth (maka), dan isti'naf. Selalu menempel pada kata sesudahnya.",
               ("f:REM+", "f:CONJ+", "f:RSLT+", "f:SUP+", "f:CAUS+")),
    "PFX:bi": ("بِ", "jar", ["dengan", "karena", "pada/di"], "bi",
               "Ba' jar: alat atau sebab (dengan, karena), tempat (di), penyerta, dan sumpah (بِاللّٰهِ). Selalu menempel.",
               ("bi+",)),
    "PFX:li": ("لِ", "jar", ["untuk", "milik/bagi", "agar"], "li",
               "Lam jar: kepemilikan (milik, bagi) dan tujuan (untuk); sebelum fi'il mudhari' bermakna agar (lam ta'lil). Berharakat fathah bila bertemu dhamir: لَهُ، لَكُمْ.",
               ("l:P+", "l:PRP+")),
    "PFX:la": ("لَ", "taukid", ["sungguh", "benar-benar"], "la",
               "Lam taukid/ibtida' dan lam jawab qasam: لَقَدْ، لَيَقُولُنَّ. Bedakan dengan لِ (untuk).",
               ("l:EMPH+",)),
    "PFX:lamr": ("لِ", "jazm", ["hendaklah"], "li",
                 "Lam amr: masuk ke fi'il mudhari' dan menjazmkannya: لِيُنْفِقْ (hendaklah ia berinfak). Setelah وَ/فَ biasanya disukun: فَلْيَعْبُدُوا.",
                 ("l:IMPV+",)),
    "PFX:ka": ("كَ", "jar", ["seperti", "bagaikan"], "ka", "Kaf tasybih (harf jar): كَمَثَلِ، كَالْأَنْعَامِ.", ("ka+",)),
    "PFX:ta": ("تَ", "jar", ["demi (sumpah)"], "ta", "Ta' qasam, hanya dipakai dengan lafal Allah: تَاللّٰهِ.", ("ta+",)),
    "PFX:a": ("أَ", "istifham", ["apakah"], "a",
              "Hamzah istifham (apakah …?); juga hamzah taswiyah (sama saja … atau …): سَوَاءٌ عَلَيْهِمْ أَأَنْذَرْتَهُمْ.",
              ("A:INTG+", "A:EQ+")),
    "PFX:sa": ("سَ", "istiqbal", ["akan"], "sa",
               "Sin tanfis: masuk ke fi'il mudhari', bermakna akan (waktu dekat): سَيَقُولُ. Bandingkan سَوْفَ (kelak).", ("sa+",)),
    "PFX:ya": ("يَا", "nida", ["wahai"], "yā", "Harf nida'; di mushaf ditulis menempel: يٰٓأَيُّهَا، يٰقَوْمِ.", ("ya+",)),
    "PFX:ha": ("هَا", "tanbih", ["nah", "ingatlah"], "hā", "Ha' tanbih: هٰٓأَنْتُمْ (nah, kalian ini …).", ("ha+",)),
}
PREFIX_OF = {tag: k for k, v in PREFIX.items() for tag in v[5]}


def analyse(segs):
    """Ambil lemma, akar, POS dan bentuk kata kerja dari segmen STEM."""
    stem = next(s for s in segs if "STEM" in s[2])
    feats = stem[2]
    get = lambda p: next((f[len(p):] for f in feats if f.startswith(p)), None)  # noqa: E731
    lem = get("LEM:")
    pos = get("POS:") or stem[1]
    if lem is None:  # kata ganti dsb. tidak punya lemma di Corpus
        # kunci = konsonan saja, agar نَا/نَآ, هِۦ/هِۦٓ, أَنَا/أَنَا۠ menjadi satu kata
        lem = f"{pos}:{consonant_key(stem[0]) or stem[0]}"
    form = None
    if pos == "V":
        form = next((f.strip("()") for f in feats if f.startswith("(") and f.endswith(")")), "I")
    bare = len(segs) == 1
    orig = lem
    lem = CMAP.get(lem, lem)
    if lem in SPLIT:
        clean = re.sub(r"[\[\]@^]", "", stem[0])
        lem = next(key for rx, key in SPLIT[lem] if re.search(rx, clean))
    lem = TAKSIR.get((lem, stem[0]), lem)  # jamak taksir = kartu sendiri
    has_al = any("Al+" in f for s in segs for f in s[2])
    return {"lem": lem, "orig": orig, "root": get("ROOT:"), "pos": pos, "vform": form, "bare": bare,
            "stem": stem[0], "feats": feats, "al": has_al}


def main():
    corpus = load_corpus()
    # kanonisasi lemma (fi'il -> madhi; isim -> mufrad mudzakkar)
    by_lem = collections.defaultdict(list)
    for segs in corpus.values():
        st = next(x for x in segs if "STEM" in x[2])
        lem = next((f[4:] for f in st[2] if f.startswith("LEM:")), None)
        if lem:
            pos = next((f[4:] for f in st[2] if f.startswith("POS:")), st[1])
            by_lem[lem].append((st[0], st[2], pos))
    cmap, cnotes, _ = CANON.build(by_lem)
    CMAP.update(cmap)
    chapters = json.loads((RAW / "qurancom" / "chapters.json").read_text())

    def collect():
        PFX_FORMS.clear()
        lemmas = {}  # bw -> info
        occ = collections.defaultdict(list)
        surah_out = {}
        mushaf = {}  # surah -> halaman & juz per ayat

        for ch in chapters:
            n = ch["id"]
            verses = json.loads((RAW / "qurancom" / f"{n:03}.json").read_text())
            vs = []
            for v in verses:
                ws = []
                for w in v["words"]:
                    if w["char_type_name"] != "word":
                        continue
                    loc = w["location"]
                    a = analyse(corpus[loc])
                    L = lemmas.setdefault(a["lem"], {
                        "root": a["root"], "pos": collections.Counter(), "vform": collections.Counter(),
                        "mean": collections.Counter(), "core": collections.Counter(),
                        "forms": collections.Counter(), "asp": collections.Counter(), "stems": collections.Counter(), "tr": {},
                        "orig": collections.Counter(), "plural": collections.Counter(), "fem": collections.Counter(),
                        "impf": collections.Counter(), "pcpl": 0, "nums": collections.Counter(), "dict": collections.Counter(), "plain": collections.Counter(),
                        "feat": collections.Counter(), "pl_tan": collections.Counter(), "pl_gf": collections.Counter(),
                    })
                    L["orig"][a["orig"]] += 1
                    ft = a["feats"]
                    num = "P" if any(x in ("MP", "FP", "P") for x in ft) else "D" if any(x in ("MD", "FD", "D") for x in ft) else "S"
                    L["nums"][num] += 1
                    if "PCPL" in ft:
                        L["pcpl"] += 1
                    F = L["feat"]
                    F["_n"] += 1
                    F["VN"] += "VN" in ft
                    F["PCPL_ACT"] += "PCPL" in ft and "PASS" not in ft
                    F["PCPL_PASS"] += "PCPL" in ft and "PASS" in ft
                    F["al"] += a["al"]
                    # bukti munsarif (bertanwin) / mamnu' (majrur dengan fathah) dari bentuk nakirah tanpa al-
                    st0 = re.sub(r"[\[\]@:\"^;!\-+%]", "", a["stem"])
                    if not a["al"]:
                        tan = bool(re.search(r"[NFK]$|FA$", st0))
                        gf = "GEN" in ft and st0.endswith("a")
                        if num == "S" or a["pos"] == "PN":  # 'alam: Corpus kadang menandai bilangan (قُرَيْشٍ "P")
                            F["tan"] += tan
                            F["gf"] += gf
                        elif num == "P":
                            L["pl_tan"][a["stem"]] += tan
                            L["pl_gf"][a["stem"]] += gf
                    if a["pos"] in ("N", "ADJ"):
                        if num == "P":
                            L["plural"][(a["stem"], "MP" in ft)] += 1
                        elif num == "S" and ("F" in ft or "FS" in ft):
                            L["fem"][a["stem"]] += 1
                    elif a["pos"] == "V" and "IMPF" in ft and "3MS" in ft and "PASS" not in ft:
                        L["impf"][a["stem"]] += 1
                    L["pos"][a["pos"]] += 1
                    if a["pos"] == "V":
                        L["asp"]["PERF" if "PERF" in ft else "IMPV" if "IMPV" in ft else "IMPF"] += 1
                    if a["vform"]:
                        L["vform"][a["vform"]] += 1
                    meaning = (w["translation"]["text"] or "").strip()
                    L["mean"][meaning] += 1
                    if a["bare"]:
                        L["core"][meaning] += 1
                    segs_ = corpus[loc]
                    sfx = any(sg[2][0] == "SUFFIX" for sg in segs_)
                    pfx = [sg[2][1] for sg in segs_ if sg[2][0] == "PREFIX"]
                    light = all(t.startswith(("w:", "f:")) or t == "Al+" for t in pfx)  # awalan yang artinya mudah dibuang
                    if not sfx and not (a["pos"] == "V" and ("IMPV" in ft or "PASS" in ft)):
                        L["plain"][clean_mean(meaning, a["pos"] == "V")] += 1  # tanpa dhamir menempel, bukan perintah/pasif
                    if not sfx and light:
                        if a["pos"] == "V" and "PERF" in ft and "3MS" in ft and "PASS" not in ft:
                            L["dict"][clean_mean(meaning, True)] += 1  # madhi orang ketiga tunggal = bentuk kamus
                        elif a["pos"] != "V" and num == "S":
                            L["dict"][clean_mean(meaning, False)] += 1
                    L["stems"][a["stem"]] += 1
                    L["forms"][w["text_uthmani"]] += 1
                    L["tr"].setdefault(w["text_uthmani"], w["transliteration"]["text"])
                    occ[a["lem"]].append(loc)
                    for seg in corpus[loc]:  # huruf menempel (وَ، فَ، بِ، لِ …) = kemunculan kartu tersendiri
                        pk = PREFIX_OF.get(seg[2][1]) if seg[2][0] == "PREFIX" else None
                        if pk and occ[pk][-1:] != [loc]:
                            occ[pk].append(loc)
                            PFX_FORMS[pk][w["text_uthmani"]] += 1
                    ws.append([w["text_uthmani"], meaning, w["transliteration"]["text"], a["lem"]])
                tr = TAG_RE.sub("", v["translations"][0]["text"]).strip()
                vs.append({"n": v["verse_number"], "w": ws, "t": tr})
            surah_out[n] = vs
            mushaf[n] = {"p": [v["page_number"] for v in verses], "j": [v["juz_number"] for v in verses]}
        return lemmas, occ, surah_out, mushaf

    lemmas, occ, surah_out, mushaf = collect()
    # Jamak taksir menjadi kartu sendiri (bila kata induknya juga muncul dalam bentuk lain),
    # lalu data dikumpulkan ulang supaya kemunculan, arti, dan teks surah ikut terpisah.
    for k, L in lemmas.items():
        if ":" in k or not L["plural"] or L["pos"].most_common(1)[0][0] not in ("N", "ADJ"):
            continue
        display = re.sub(r"\d+$", "", k)
        lemma_ar = REVIEW.AR.get(k) or std(noun_bw(display, L["root"], L["pcpl"] > 0))
        kinds = {st: v for st, v in plural_kinds(L, lemma_ar).items() if v[2] == "jamak taksir"}
        n_tks = sum(c for (st, _), c in L["plural"].items() if st in kinds)
        if not kinds or n_tks >= len(occ[k]):
            continue  # hanya muncul dalam bentuk jamak: tetap satu kartu
        by_ar = {}  # satu kartu per tulisan jamak (stem Corpus berbeda harakat akhir/i'rab digabung)
        for st, (sb, ar, _) in sorted(kinds.items(), key=lambda x: -sum(c for (t, _), c in L["plural"].items() if t == x[0])):
            ar0 = std(ar)
            if ar0.startswith("أَا") and any(std(v[1]) == "آ" + ar0[3:] for v in kinds.values()):
                ar0 = "آ" + ar0[3:]  # أَأٰلِهَة = hamzah istifham + آلِهَة
            if ar0 in by_ar:
                TAKSIR[(k, st)] = by_ar[ar0]
                TKS_INFO[by_ar[ar0]]["tan"] += L["pl_tan"][st]
                continue
            key = "TKS:" + sb
            if key in TKS_INFO and TKS_INFO[key]["parent"] != k:
                key += "~" + k  # bentuk jamak sama untuk dua kata induk berbeda
            by_ar[ar0] = key
            TAKSIR[(k, st)] = key
            inf = TKS_INFO.setdefault(key, {"parent": k, "ar": ar0, "tan": 0})
            inf["tan"] += L["pl_tan"][st]
    for key, inf in TKS_INFO.items():
        P = lemmas[inf["parent"]]
        mun = bool(inf["tan"]) or not NAW.mamnu_by_rule(inf["ar"], key[4:], P["root"], "isim", "N")
        inf["mamnu"] = not mun
        inf["ar"] = NAW.marfu_ar(inf["ar"], mun)
    if TAKSIR:
        lemmas, occ, surah_out, mushaf = collect()

    # harakat 'ain fi'il bentuk I per akar (untuk membedakan mubalaghah vs shifah musyabbahah)
    for kk, LL in lemmas.items():
        if LL["pos"].most_common(1)[0][0] == "V" and LL["root"] and (not LL["vform"] or LL["vform"].most_common(1)[0][0] == "I"):
            m = re.match(r"^[>|']?.a.([aiu])", kk)
            if m:
                VOWEL_I.setdefault(LL["root"], m.group(1))

    # urutkan lemma berdasarkan frekuensi -> id numerik
    order = sorted([*lemmas, *(k for k in PREFIX if occ[k])], key=lambda k: (-len(occ[k]), k))
    lid = {k: i for i, k in enumerate(order)}

    roots = {}
    lemma_list = []
    for k in order:
        if k in PREFIX:
            ar, jk, means, tr, note, _ = PREFIX[k]
            lemma_list.append({
                "id": lid[k], "ar": ar, "bw": k, "root": None, "pos": "P", "posId": NAW.TERMS[jk][0],
                "jenis": list(NAW.TERMS[jk]), "jk": jk, "vform": None, "k": "h", "n": len(occ[k]), "mean": MODUL.MEAN.get(k, means),
                "form": PFX_FORMS[k].most_common(1)[0][0], "tr": tr, "catatan": note, "menempel": True,
            })
            continue
        L = lemmas[k]
        pos = L["pos"].most_common(1)[0][0]
        top_form = L["forms"].most_common(1)[0][0]
        display = k.split(":", 1)[1] if ":" in k and k.split(":")[0] in POS_ID else k
        display = re.sub(r"\d+$", "", display)
        means = []
        n_all = sum(L["mean"].values())
        isv = pos == "V"
        d_all = sum(L["dict"].values())
        # arti dari bentuk kamus (madhi 3MS / isim mufrad tanpa dhamir) bila cukup sering; sisanya cara lama
        dict_c = [(m, c) for m, c in L["dict"].most_common(3) if m and (c >= 2 or d_all <= 2)]
        rest = L["plain"].most_common(8) or [(clean_mean(m, isv), c) for m, c in L["core"].most_common(3) + L["mean"].most_common(8)]
        # arti bersih (bukan perintah/pasif/berdhamir) didahulukan; urutan frekuensi tetap di dalam tiap kelompok
        cands = sorted(dict_c + rest, key=lambda mc: bad_mean(mc[0], isv))
        seen_l = set()
        for i, (m, c) in enumerate(cands):
            if means and c < max(2, 0.03 * n_all) and (m, c) not in dict_c:  # buang arti jarang/tidak selaras
                continue
            if means and bad_mean(m, isv):
                continue  # arti tambahan yang masih berdhamir/perintah/pasif tidak dipakai
            if m and m.lower() not in seen_l:
                means.append(m)
                seen_l.add(m.lower())
        means = MODUL.MEAN.get(k) or REVIEW.MEAN.get(k) or MEAN_FIX.get(k) or means[:4]
        kind, _, key = k.partition(":") if ":" in k and k.split(":")[0] in POS_ID or k.startswith("INL:") else ("", "", k)
        if k.startswith("TKS:"):  # kartu jamak taksir
            inf = TKS_INFO[k]
            jk = NAW.classify(inf["parent"], pos, L["root"], L["feat"], means, None, None)
            item = {
                "id": lid[k], "ar": inf["ar"], "bw": k, "root": bw2ar(L["root"]) if L["root"] else None, "pos": pos,
                "posId": NAW.TERMS[jk][0], "jenis": list(NAW.TERMS[jk]), "jk": jk, **({"mamnu": True} if inf["mamnu"] else {}),
                "vform": None, "k": "i", "n": len(occ[k]), "mean": means, "form": top_form, "tr": L["tr"][top_form],
                "mufrad": inf["parent"],  # diganti nomor kata setelah semua kata selesai
            }
            lemma_list.append(item)
            if L["root"]:
                r = roots.setdefault(L["root"], {"root": bw2ar(L["root"]), "bw": L["root"], "n": 0, "lemmas": []})
                r["n"] += item["n"]
                r["lemmas"].append(item["id"])
            continue
        if kind == "PRON" and key in PRONOUNS:
            ar, means = PRONOUNS[key][0], PRONOUNS[key][1]
        elif kind:  # huruf muqatta'ah dll: pakai tulisan mushaf (tanpa tanda waqaf di belakangnya)
            ar = re.sub(r"[\s\u06D6-\u06DC]+$", "", top_form)
        else:
            ar = std(noun_bw(display, L["root"], L["pcpl"] > 0) if pos in ("N", "ADJ") else display)
        jk = NAW.classify(k, pos, L["root"], L["feat"], means, L["vform"].most_common(1)[0][0] if L["vform"] else None,
                          VOWEL_I.get(L["root"]))
        mamnu = False
        zh = NAW.ZHARAF.get(k)
        if k in REVIEW.AR:
            ar_plain, ar = ar, REVIEW.AR[k]
        elif k in NAW.MABNI_FORM:
            ar_plain, ar = ar, NAW.MABNI_FORM[k]  # harf/isim mabni: harakat bina' ditulis (مِنْ، إِنَّ، كَيْفَ)
        elif zh:
            ar_plain, ar = ar, zh[1]  # zharaf ditulis sesuai pemakaiannya (قَبْلَ، فَوْقَ، حَيْثُ)
        elif pos in ("N", "ADJ", "PN") and not kind:
            F = L["feat"]
            rule = NAW.mamnu_by_rule(ar, noun_bw(display, L["root"], L["pcpl"] > 0), L["root"], jk, pos)
            if F["tan"]:
                munsarif = True  # bukti: muncul bertanwin
            elif pos == "PN":
                # 'alam: bukti majrur dengan fathah, atau kaidah; yang selalu ber-al ditulis nakirah bertanwin
                # 'alam: bukti majrur berfathah; wazan ghairu munsharif (الشِّعْرَى); >3 huruf tanpa al- ('ajam/muannats)
                pat = NAW.mamnu_by_rule(ar, noun_bw(display, L["root"], L["pcpl"] > 0), L["root"], jk, pos, pattern_only=True)
                munsarif = not (F["gf"] or pat or (rule and F["al"] == 0))
            else:
                munsarif = not rule
            # kata yang memang selalu ber-al (اللّٰهُ، اللّٰهُمَّ، اللَّاتُ، الْعُزَّى) tidak disebut ghairu munsharif
            mamnu = not munsarif and not ar.startswith("ال")
            ar_plain = ar
            ar = NAW.marfu_ar(ar, munsarif)
        if not zh and not (pos in ("N", "ADJ", "PN") and not kind):
            ar_plain = ar
        mamnu = (mamnu or k in NAW.MAMNU_BW) and k not in NAW.MUNSARIF_BW
        # bentuk kanonik ini memang tertulis di Al-Qur'an? (kalau dibentuk dari kaidah, tak ada tulisan mushafnya)
        attested = k in L["orig"] or any(cnotes.get(o) == "madhi di Al-Qur'an" for o in L["orig"])
        sharaf = sharaf_info(k, L, pos, ar_plain, {o: cnotes.get(o) for o in L["orig"]})
        # tulisan di mushaf (rasm Utsmani): lemma Corpus apa adanya; kata ganti: semua variannya
        if kind == "PRON":
            # varian yang beda tulisan saja (mad, wawu/ya kecil), bukan beda harakat
            seen = {}
            for st, _ in L["stems"].most_common():
                f = bw2ar(st)
                seen.setdefault(re.sub(r"[\u064B-\u0652]", "", f), f)
            rasm = "، ".join(list(seen.values())[:4]) if len(seen) > 1 else ar
        elif kind:
            rasm = ar
        else:
            rasm = RASM_FIX.get(k) or (bw2ar(display) if attested else ar)
        item = {
            "id": lid[k],
            "ar": ar,
            **({"rasm": rasm} if rasm not in (ar, ar_plain) else {}),
            # "ejaan khas mushaf": huruf berbeda selain alif kecil (mis. صَلَوٰة, رَءَا, سَيِّـَٔات)
            **({"rasmX": True} if kind != "PRON" and rasm not in (ar, ar_plain) and khas(rasm, ar_plain) else {}),
            "bw": k,
            "root": bw2ar(L["root"]) if L["root"] else None,
            "pos": pos,
            "posId": NAW.TERMS[jk][0],
            "jenis": list(NAW.TERMS[jk]),
            "jk": jk,
            **({"mamnu": True} if mamnu else {}),
            "vform": L["vform"].most_common(1)[0][0] if L["vform"] else None,
            # kelas mengikuti jenis bila jenisnya dikoreksi manual (أَقْنَى = fi'il, رُبَّ = harf jar)
            "k": "i" if jk in ("istifham_isim", "syarth_isim", "fil_isim") else "f" if jk.startswith("f_") else "h" if pos in ("N", "ADJ") and jk in NAW.HARF_JK else KELAS(pos),
            "n": len(occ[k]),
            "mean": means,
            "form": top_form,
            "tr": L["tr"][top_form],
            **sharaf,
        }
        if item["k"] == "i":
            item.update(NAW.mabni_info(k, jk, ar))
        lemma_list.append(item)
        if L["root"]:
            r = roots.setdefault(L["root"], {"root": bw2ar(L["root"]), "bw": L["root"], "n": 0, "lemmas": []})
            r["n"] += item["n"]
            r["lemmas"].append(item["id"])

    # jamak taksir <-> kata induk (mufrad)
    for it in lemma_list:
        if it["bw"].startswith("TKS:"):
            par = lemma_list[lid[it["mufrad"]]]
            it["mufrad"] = par["id"]
            par.setdefault("taksir", []).append(it["id"])
            if par.get("jamak"):
                par["jamak"] = [j for j in par["jamak"] if j["jenis"] != "jamak taksir"] or None
                if not par["jamak"]:
                    del par["jamak"]

    # homograf: tulisan sama, kata berbeda (mis. صَالِح "saleh" vs Nabi Saleh)
    same = collections.defaultdict(list)
    for it in lemma_list:
        same[it["ar"]].append(it["id"])
    for ids in same.values():
        if len(ids) > 1:
            for i in ids:
                lemma_list[i]["homo"] = [j for j in ids if j != i]

    root_list = sorted(roots.values(), key=lambda r: -r["n"])
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "surah").mkdir(exist_ok=True)
    dump = lambda p, o: (OUT / p).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")))  # noqa: E731
    dump("lemmas.json", lemma_list)
    dump("roots.json", root_list)
    dump("occ.json", [occ[k] for k in order])
    dump("mushaf.json", mushaf)
    dump("stats.json", corpus_stats(order, occ, mushaf, chapters, surah_out))
    dump("chapters.json", [{
        "n": c["id"], "ar": c["name_arabic"], "name": c["name_simple"],
        "arti": c["translated_name"]["name"], "ayat": c["verses_count"], "place": c["revelation_place"],
    } for c in chapters])
    for n, vs in surah_out.items():
        for v in vs:
            for w in v["w"]:
                w[3] = lid[w[3]]
        dump(f"surah/{n:03}.json", vs)

    total = sum(len(o) for o in occ.values())
    print(f"kata: {total}, lemma: {len(lemma_list)}, akar: {len(root_list)}")
    cum, marks = 0, [50, 100, 200, 300, 500, 1000]
    for i, L in enumerate(lemma_list, 1):
        cum += L["n"]
        if i in marks:
            print(f"  {i:>5} lemma teratas = {cum / total:.1%} kata Al-Qur'an")


if __name__ == "__main__":
    main()
