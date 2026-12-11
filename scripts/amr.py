"""Fi'il amr (perintah, mufrad mudzakkar) dari mudhari' marfu' + bentuk (wazan) fi'il.

    amr("يَكْتُبُ", "I") -> "اُكْتُبْ"     amr("يَقُولُ", "I") -> "قُلْ"      amr("يَدْعُو", "I") -> "اُدْعُ"
    amr("يُنْزِلُ", "IV") -> "أَنْزِلْ"    amr("يُؤْمِنُ", "IV") -> "آمِنْ"   amr("يَتَّقِي", "VIII") -> "اِتَّقِ"

Hamzah washal ditulis berharakat (اُ / اِ) supaya cara membacanya jelas.
"""
FA, DA, KA, SK, SH = "َ", "ُ", "ِ", "ْ", "ّ"
MARKS = set("ًٌٍَُِّْٰ")
# amr tak beraturan (fi'il mahmuz fa' yang hamzahnya dibuang)
KHUSUS = {"يَأْخُذُ": "خُذْ", "يَأْكُلُ": "كُلْ", "يَأْمُرُ": "مُرْ"}


def _clusters(s):
    out = []
    for ch in s:
        if ch in MARKS and out:
            out[-1][1] += ch
        else:
            out.append([ch, ""])
    return out


def _join(cs):
    return "".join(b + m for b, m in cs)


def _vowel(m):
    return next((v for v in (FA, DA, KA) if v in m), "")


def amr(mudhari, form="I", madhi=None):
    if not mudhari or mudhari[0] != "ي":
        return None
    if mudhari in KHUSUS:
        return KHUSUS[mudhari]
    cs = _clusters(mudhari)
    # 1. jazm: buang dhammah akhir / huruf 'illat akhir (يَدْعُو، يَرْمِي، يَخْشَى)
    last = cs[-1]
    if last[0] in "وىي" and not last[1] and len(cs) >= 2 and _vowel(cs[-2][1]):
        cs = cs[:-1]  # naqish: harakat sebelumnya tetap (اُدْعُ، اِرْمِ، اِخْشَ)
    else:
        if DA not in last[1]:
            return None
        last[1] = last[1].replace(DA, FA if SH in last[1] else SK)  # مُدَّ / اُكْتُبْ
        # ajwaf: huruf panjang di tengah dibuang saat bertemu sukun (يَقُولْ -> يَقُلْ، يَخَافْ -> يَخَفْ)
        if SK in last[1] and len(cs) >= 3:
            mid, prev = cs[-2], cs[-3]
            if not mid[1] and ((mid[0] == "و" and DA in prev[1]) or (mid[0] == "ي" and KA in prev[1]) or (mid[0] == "ا" and FA in prev[1])):
                cs = cs[:-2] + [cs[-1]]
                if cs[-1][0] in "ءأئؤ":  # kursi hamzah mengikuti harakat sebelumnya: جِئْ، شَأْ
                    pv = _vowel(cs[-2][1])
                    cs[-1][0] = {KA: "ئ", FA: "أ", DA: "ؤ"}.get(pv, cs[-1][0])
    # 2. buang huruf mudhara'ah
    pre, rest = cs[0], cs[1:]
    if not rest:
        return None
    if DA in pre[1]:  # يُ...: bentuk II, III, IV, ruba'i
        if form == "IV":
            if rest[0][0] == "و" and not rest[0][1] and madhi:  # mitsal: يُوحِي -> أَوْحِ، يُوقِنُ -> أَيْقِنْ
                mc = _clusters(madhi)
                if len(mc) > 1:
                    rest[0] = [mc[1][0], SK]
            if rest[0][0] == "ؤ" and SK in rest[0][1]:
                return "آ" + _join(rest[1:])  # يُؤْمِنُ -> آمِنْ
            return "أَ" + _join(rest)
        if rest[0][0] == "ؤ":
            rest[0][0] = "أ"  # يُؤَخِّرُ -> أَخِّرْ
        return _join(rest)
    first = rest[0][1]
    if first and SK not in first and SH not in first:
        return _join(rest)  # قُلْ، عِدْ، تَعَلَّمْ، رَ
    # 3. huruf pertama mati: tambah hamzah washal
    v = KA
    if form in (None, "I") and len(rest) >= 2 and DA in rest[1][1]:
        v = DA  # 'ain berharakat dhammah: اُكْتُبْ، اُدْعُ
    if rest[0][0] == "أ":  # mahmuz fa': يَأْتِي -> اِئْتِ
        rest = [["ئ" if v == KA else "و", rest[0][1] if v == KA else ""]] + rest[1:]
    return "ا" + v + _join(rest)
