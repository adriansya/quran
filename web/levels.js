// Level jalur "paling sering": dipakai bersama oleh Latihan, Statistik, dan Beranda supaya angkanya selalu sama.
// Level 1–2 = modul 70% Plus (data/modul.json), lalu kata paling sering berikutnya sampai 80%+, 90%+, 95%+, 99%+.
// Angka yang ditampilkan dibulatkan (label "70%+" dst.); cakupan persisnya tetap disimpan di `cum`.
// Jumlah kata tambahan dibulatkan ke atas (kelipatan 50; di atas 500 kata kelipatan 100).

// Gelar saat level selesai, dari yang pertama sampai tuntas.
export const GELAR = ["Pemula", "Pelajar", "Menengah", "Mahir", "Ahli", "Tuntas"];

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
    return { nama: l.nama, label: "70%+", ket: l.ket, ids, cum: cum / TOTAL };
  });
  const rest = LEMMAS.filter((L) => !used.has(L.id)).map((L) => L.id);
  let i = 0;
  for (const t of [80, 90, 95, 99]) {
    const ids = [], take = (id) => { ids.push(id); cum += nOf(id); i++; };
    while (i < rest.length && (cum / TOTAL) * 100 < t) take(rest[i]);
    const step = ids.length > 500 ? 100 : 50;
    while (i < rest.length && ids.length % step) take(rest[i]);
    if (ids.length) lv.push({ nama: `${t}%+`, label: `${t}%+`, ket: `${ids.length} kata paling sering berikutnya`, ids, cum: cum / TOTAL });
  }
  let tot = 0;
  lv.forEach((l, k) => { l.tot = tot += l.ids.length; l.gelar = GELAR[k]; });
  return { levels: lv, grp };
}
