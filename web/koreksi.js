// Koreksi arti kata dasar dari admin (tabel Supabase "koreksi", lihat docs/koreksi.sql).
// Arti bawaan ada di data/lemmas.json; koreksi menimpanya saat web dibuka. Disimpan juga di browser
// supaya tetap berlaku saat luring atau saat server lambat. Progres tidak tersentuh (progres memakai nomor kata).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const CACHE = "kq.koreksi";
const get = () => { try { return JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch { return {}; } };
const put = (m) => { try { localStorage.setItem(CACHE, JSON.stringify(m)); } catch { /* mode privat */ } };

// Terapkan peta koreksi {bw: {m, c}} ke LEMMAS. Arti/catatan asli disimpan di mean0/catatan0.
export function apply(LEMMAS, map) {
  for (const L of LEMMAS) {
    if (!("mean0" in L)) { L.mean0 = L.mean; L.catatan0 = L.catatan; }
    const k = map[L.bw];
    L.mean = k?.m?.length ? k.m : L.mean0;
    L.catatan = k?.c || L.catatan0;
    L.koreksi = !!k;
  }
}

// Ubah satu kata (dipakai halaman admin setelah menyimpan). k = {m, c} atau null untuk kembali ke asli.
export function setOne(LEMMAS, bw, k) {
  const map = get();
  if (k) map[bw] = k; else delete map[bw];
  put(map);
  const L = LEMMAS.find((x) => x.bw === bw);
  if (L) apply([L], map);
}

// Pasang koreksi tersimpan, lalu ambil yang terbaru dari server. onChange dipanggil bila ada yang berubah.
export function init(LEMMAS, onChange) {
  const lama = get();
  apply(LEMMAS, lama);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  fetch(`${SUPABASE_URL}/rest/v1/rpc/koreksi_ambil`, {
    method: "POST", signal: ctl.signal,
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: "{}",
  }).then((r) => (r.ok ? r.json() : null)).then((baru) => {
    if (!baru || typeof baru !== "object") return;
    put(baru);
    if (JSON.stringify(baru) !== JSON.stringify(lama)) { apply(LEMMAS, baru); onChange?.(); }
  }).catch(() => { /* belum dipasang / luring: pakai yang tersimpan */ }).finally(() => clearTimeout(t));
}
