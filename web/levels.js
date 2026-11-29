// Level jalur "paling sering": dipakai bersama oleh Latihan, Statistik, dan Beranda supaya angkanya selalu sama.
// Level 1–2 = modul 70% Plus (data/modul.json), lalu kata paling sering berikutnya sampai 80+, 90+, 95+.
// Jumlah kata tambahan dibulatkan ke atas (kelipatan 50; di atas 500 kata kelipatan 100).

export const GELAR = [
  { lat: "Mubtadi'", ar: "مُبْتَدِئٌ", id: "pemula" },
  { lat: "Muta'allim", ar: "مُتَعَلِّمٌ", id: "pelajar" },
  { lat: "Mutawassith", ar: "مُتَوَسِّطٌ", id: "menengah" },
  { lat: "Mutaqaddim", ar: "مُتَقَدِّمٌ", id: "lanjutan" },
  { lat: "Mahir", ar: "مَاهِرٌ", id: "mahir" },
];

export function freqLevels(LEMMAS, TOTAL, MD) {
  const byBw = new Map(LEMMAS.map((L) => [L.bw, L.id])), grp = {}, used = new Set(), nOf = (id) => LEMMAS[id].n;
  let cum = 0;
  const lv = MD.level.map((l) => {
    const ids = [];
    for (const [bw, g] of l.kata) {
      const id = byBw.get(bw);
      if (id == null || used.has(id)) continue;
      used.add(id); ids.push(id); grp[id] = g; cum += nOf(id);
    }
    return { nama: l.nama, ket: l.ket, ids, cum: cum / TOTAL };
  });
  const rest = LEMMAS.filter((L) => !used.has(L.id)).map((L) => L.id);
  let i = 0;
  for (const t of [80, 90, 95]) {
    const ids = [], take = (id) => { ids.push(id); cum += nOf(id); i++; };
    while (i < rest.length && (cum / TOTAL) * 100 < t) take(rest[i]);
    const step = ids.length > 500 ? 100 : 50;
    while (i < rest.length && ids.length % step) take(rest[i]);
    if (ids.length) lv.push({ nama: `${t}+`, ket: `${ids.length} kata paling sering berikutnya`, ids, cum: cum / TOTAL });
  }
  let tot = 0;
  lv.forEach((l, k) => { l.tot = tot += l.ids.length; l.gelar = GELAR[k]; });
  return { levels: lv, grp };
}
