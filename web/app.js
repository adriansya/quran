// Makna Qur'an (pahami Al-Qur'an kata demi kata) — single-page app statis (tanpa build step).
const $app = document.getElementById("app");
// Penyebut persentase cakupan: kata + huruf yang menempel (وَ، فَ، بِ، لِ …), karena keduanya jadi kartu.
// Dihitung dari data saat dimuat (77.429 kata + 20.293 huruf menempel = 97.722).
let TOTAL_WORDS = 0, WORDS = 0;

// ---------- data ----------
const cache = new Map();
const getJSON = (p) => {
  if (!cache.has(p)) cache.set(p, fetch(p).then((r) => { if (!r.ok) throw new Error(p); return r.json(); }));
  return cache.get(p);
};
let LEMMAS = [], CHAPTERS = [];
const surah = (n) => getJSON(`data/surah/${String(n).padStart(3, "0")}.json`);
const occ = () => getJSON("data/occ.json");
const roots = () => getJSON("data/roots.json");

// ---------- penyimpanan progres (per perangkat) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem("kq." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("kq." + k, JSON.stringify(v)); } catch { /* mode privat */ } },
};
import * as S from "./srs.js";
import { initStudy, pageStudy, pageStats, leaveStudy, coverage, homeSummary } from "./study.js";
import { ring, poin, updateHud } from "./fun.js";
import { renderDashboard } from "./dash.js";
import { initSync, AUTH_HASH, currentUser, enabled as loginOn, openLogin, isAdmin } from "./sync.js";
import { pageAdmin } from "./admin.js";
import * as K from "./koreksi.js";
S.load();
const settings = Object.assign({ showT: true, showM: true }, store.get("settings", {}));
const saveSettings = () => store.set("settings", settings);
const level = S.level;
const mushaf = () => getJSON("data/mushaf.json");
let PAGE_LABEL = {};

// ---------- util ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => (x * 100).toFixed(1).replace(".", ",") + "%";
const fmt = (n) => n.toLocaleString("id-ID");
const PRON_SUFFIX = new Set(["PRON:h", "PRON:hA", "PRON:k", "PRON:km", "PRON:kmA", "PRON:y", "PRON:nA"]);
const PRON_BOTH = new Set(["PRON:hm", "PRON:hn", "PRON:hmA"]);
const stripAr = (s) => s.replace(/[ً-ٰٟۖ-ۭـ]/g, "").replace(/[ٱأإآ]/g, "ا").replace(/ى/g, "ي");
const rootSpaced = (r) => (r ? [...r].join(" ") : "—");
// Tulisan di mushaf (rasm Utsmani) bila berbeda dari ejaan standar.
const rasmHTML = (L) => (L.rasm ? `<span class="muted">Di mushaf:</span> <span class="ar">${L.rasm}</span>${L.rasmX ? ' <span class="pill khas">ejaan khas mushaf</span>' : ""}` : "");
// Info sharaf: wazan & mudhari' (fi'il), jamak & muannats (isim), catatan — sebagai pasangan <dt>/<dd>.
const MABNI_AR = { sukun: "السُّكُونِ", fathah: "الْفَتْحِ", dhammah: "الضَّمِّ", kasrah: "الْكَسْرِ" };
// Potongan teks Arab di dalam kalimat Latin dibungkus <bdi> supaya urutan kata, angka & tanda baca tidak tertukar.
const AR_RUN = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:[ /\u2026]+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g;
const arBidi = (html) => html.replace(AR_RUN, (m) => `<bdi class="ar" dir="rtl">${m}</bdi>`);
function sharafRows(L) {
  const r = [];
  if (L.wazan) r.push(["Wazan", `<span class="ar dar">${L.wazan}</span>${L.vform ? ` <span class="muted small">bentuk ${L.vform}</span>` : ""}`]);
  if (L.k === "f" && (L.mudhari || L.amr)) {  // tashrif istilahi, dibaca kanan ke kiri: madhi – mudhari' – amr
    // angka = kemunculan di Al-Qur'an (semua orang/jumlah); bentuk yang tidak pernah muncul ditulis merah tanpa angka
    const tn = L.tn || [];
    const it = [[L.ar, "Madhi", "lampau", tn[0]], [L.mudhari, "Mudhari'", "sekarang/akan", tn[1]], [L.amr, "Amr", "perintah", tn[2]]].filter(([a]) => a);
    r.push(["Tashrif", `<div class="tsr" dir="rtl">${it.map(([a, lab, arti, n]) => `<div class="tsr-i${n === 0 ? " tsr-0" : ""}" dir="ltr"${n === 0 ? ' title="Bentuk ini tidak ada di Al-Qur\'an"' : ""}>
      <span class="tsr-l">${lab}<small>${arti}</small></span><span class="ar tsr-a">${a}</span>${n ? `<span class="tsr-n">${fmt(n)}×</span>` : ""}</div>`).join("")}</div>`]);
  } else if (L.mudhari) r.push(["Mudhari'", `<span class="ar dar">${L.mudhari}</span>`]);
  const link = (id) => { const X = LEMMAS[id]; return X ? `<a class="jm" href="#/kata/${X.id}"><span class="ar dar">${X.ar}</span> <span class="muted small">${esc(X.mean[0] || "")} · ${fmt(X.n)}×</span></a>` : ""; };
  if (Number.isInteger(L.mufrad)) r.push(["Mufrad", link(L.mufrad) + ` <span class="muted small">(kartu ini bentuk jamak taksirnya)</span>`]);
  if (L.taksir) r.push(["Jamak taksir", L.taksir.map(link).join("")]);
  if (L.jamak) r.push(["Jamak", L.jamak.map((j) => `<span class="jm"><span class="ar dar">${j.ar}</span> <span class="muted small">${esc(j.jenis)}</span>${j.wazan ? ` <span class="muted small">wazan</span> <span class="ar wz">${j.wazan}</span>` : ""}</span>`).join("")]);
  if (L.muannats) r.push(["Muannats", `<span class="ar dar">${L.muannats}</span>`]);
  if (L.mamnu) r.push(["I'rab", `<span class="small">Ghairu munsharif <span class="ar">(مَمْنُوعٌ مِنَ الصَّرْفِ)</span>: tidak menerima tanwin; majrurnya dengan fathah.</span>`]);
  if (L.mabni) r.push(["I'rab", `<span class="small"><b>Mabni</b> <span class="ar">(مَبْنِيٌّ عَلَى ${MABNI_AR[L.mabni]})</span>: akhirnya selalu ${esc(L.mabni)}, tidak berubah walau kedudukannya dalam kalimat berubah.${L.mabniKet ? " " + esc(L.mabniKet) : ""}</span>`]);
  else if (L.mabniCatatan) r.push(["I'rab", `<span class="small">${esc(L.mabniCatatan)}</span>`]);
  if (L.catatan) r.push(["Catatan", `<span class="small">${arBidi(esc(L.catatan))}</span>`]);
  if (L.dibentuk) r.push(["Catatan", `<span class="small muted">Bentuk madhi ini tidak tertulis di Al-Qur'an; disusun dari akar dan wazannya.</span>`]);
  return r.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
}
// Pilihan filter jenis kata: kelas utama (isim/fi'il/harf), lalu kelompok jenis kata dalam bahasa Indonesia
// (sama dengan pengelompokan di materi 70% Plus), supaya pilihannya tidak terlalu banyak.
const KELAS_AR = { i: ["Isim", "اسْمٌ", "kata benda"], f: ["Fi'il", "فِعْلٌ", "kata kerja"], h: ["Harf", "حَرْفٌ", "kata tugas"] };
const JENIS_GROUP = {
  i: [["benda", "Kata benda", "isim, masdar, tempat, alat", ["isim", "masdar", "masdar_mimi", "makan", "zaman", "alat", "nisbah", "tasghir"]],
      ["sifat", "Kata sifat & pelaku", "isim fa'il/maf'ul, sifat, tafdhil", ["fail", "maful", "musyabbahah", "tafdhil"]],
      ["allah", "Sifat \"Maha\" & \"sangat\"", "Asmaul Husna, shighah mubalaghah", ["mubalaghah"]],
      ["nama", "Nama", "isim 'alam", ["alam"]],
      ["ganti", "Kata ganti, tunjuk & penghubung", "dhamir, isyarah, maushul", ["dhamir", "isyarah", "maushul"]],
      ["ket", "Keterangan waktu & tempat", "zharaf", ["zharaf_zaman", "zharaf_makan"]],
      ["bilangan", "Kata bilangan", "isim 'adad", ["adad"]],
      ["tanya", "Kata tanya, syarat & seru", "isim istifham, isim syarth, isim fi'l", ["istifham_isim", "syarth_isim", "fil_isim"]]],
  f: [["mujarrad", "Kata kerja asli (3 huruf)", "tsulatsi mujarrad", ["f_mujarrad"]],
      ["mazid", "Kata kerja berimbuhan", "tsulatsi mazid", ["f_mazid"]],
      ["lain", "Kata kerja 4 huruf, bantu & khusus", "ruba'i, naqish, jamid", ["f_rubai", "f_naqish", "f_jamid"]]],
  h: [["sambung", "Kata sambung", "'athf, nashb, mashdari, istitsna', …", ["athf", "nashb", "mashdari", "istitsna", "idhrab", "istidrak", "tafshil"]],
      ["depan", "Kata depan", "harf jar", ["jar"]],
      ["ket", "Kata keterangan", "penegas, ingkar, akan", ["taukid", "tahqiq", "nafy", "jazm", "istiqbal"]],
      ["tanya", "Kata tanya, syarat, seru & jawab", "istifham, syarth, nida', …", ["istifham", "syarth", "nida", "jawab", "tanbih", "istiftah", "rad", "fujaah", "tahdhidh"]],
      ["muqathaah", "Huruf muqaththa'ah", "الٓمٓ، حمٓ، …", ["muqathaah"]]],
};
const JENIS_OF = {}; // "k:jk" -> kunci kelompok
for (const k in JENIS_GROUP) for (const [g, , , jks] of JENIS_GROUP[k]) for (const jk of jks) JENIS_OF[k + ":" + jk] = g;
const groupOf = (L) => (L.bw === "<in~" ? "ket" : null) || JENIS_OF[L.k + ":" + L.jk] || (L.k === "i" ? "benda" : L.k === "f" ? "mazid" : "sambung");
function jenisOptions() {
  const n = {};
  for (const L of LEMMAS) { const key = L.k + ":" + groupOf(L); n[key] = (n[key] || 0) + 1; n[L.k] = (n[L.k] || 0) + 1; }
  let h = `<option value="">Semua jenis kata</option>`;
  for (const k of ["i", "f", "h"]) {
    const [lat, ar, id] = KELAS_AR[k];
    h += `<optgroup label="${lat} · ${id}"><option value="k:${k}">Semua ${lat.toLowerCase()} (${fmt(n[k] || 0)})</option>`;
    for (const [g, nama] of JENIS_GROUP[k]) if (n[k + ":" + g]) h += `<option value="g:${k}:${g}">${esc(nama)} (${fmt(n[k + ":" + g])})</option>`;
    h += `</optgroup>`;
  }
  return h;
}
const matchJenis = (L, pos) => !pos || (pos.startsWith("k:") ? L.k === pos.slice(2) : pos.startsWith("g:") ? pos === `g:${L.k}:${groupOf(L)}` : L.jk === pos);
const chapterName = (n) => CHAPTERS[n - 1]?.name ?? n;

function lemmaRow(L) {
  return `<a class="vitem" href="#/kata/${L.id}">
    <span class="rank" title="Urutan frekuensi: 1 = paling sering muncul">${fmt(L.id + 1)}</span>
    <span><div class="mean">${esc(L.mean.slice(0, 2).join("; ") || "—")}</div>
      <div class="meta">${esc(L.tr)} · ${esc(L.jenis[0])} · ${fmt(L.n)}×</div></span>
    <span class="ar-col"><span class="ar-stack"><span class="ar">${L.ar}</span>${L.rasm ? `<span class="ar rasm-sm" title="tulisan mushaf">${L.rasm}</span>` : ""}</span><span class="dot s${level(L.id)}" title="status hafalan"></span></span>
  </a>`;
}

// ---------- halaman ----------
async function pageHome() {
  const c = coverage(), sk = S.streak(), npd = S.st.npd;
  const started = Object.keys(S.st.cards).length > 0, lp = c.learned / TOTAL_WORDS;
    $app.innerHTML = `
  <section class="hello">
    <div class="hello-l">
      <p class="hi">70% Plus · gratis · ${started ? "selamat datang kembali 👋" : "Assalamu'alaikum 👋"}</p>
      <h1>Pahami 70% kata Al-Qur'an cukup dengan <span class="hl">170 kata</span>.</h1>
      <p class="lead">Sebagian kecil kata muncul ribuan kali di setiap halaman mushaf. Hafalkan kata-kata itu lebih dulu, sedikit demi sedikit setiap hari, dan rasakan ayat-ayat yang kamu baca makin bermakna.</p>
      <div class="row"><a class="btn primary big" href="#/latihan"><span aria-hidden="true">▶</span> ${started ? "Lanjutkan latihan" : "Mulai gratis"}</a>
      <a class="btn" href="#/kosakata?m=70">📜 <span class="hide-m">Lihat </span>170 kata</a></div>
      ${started ? `<div class="me-strip" id="meStrip"><span class="chip-s fire">🔥 <b>${sk}</b> hari</span><span class="chip-s star">⭐ <b>${fmt(poin())}</b> poin</span><span class="chip-s ok" id="meLv">…</span></div>` : ""}
    </div>
    <aside class="hello-r">
      ${started
        ? ring(lp / 0.7, { size: 210, stroke: 18, cls: "big", label: `<b>${pct(lp)}</b>`, sub: "kata Al-Qur'an sudah kamu pahami" }) + `<div class="hr-t">Target pertama: <b>70%+</b></div>`
        : ring(0.7, { size: 210, stroke: 18, cls: "big", label: "<b>70%+</b>", sub: "kata Al-Qur'an dari 170 kata" })}
    </aside>
  </section>
  <section class="how">
    <div class="how-s"><span class="how-n">1</span><div><b>Hafal ${npd} kata sehari</b><p>Kuis pilihan ganda singkat, mulai dari kata yang paling sering muncul.</p></div></div>
    <div class="how-s"><span class="how-n">2</span><div><b>Diulang tepat waktu</b><p>Web mengingatkan kapan kata perlu diulang, sebelum kamu lupa.</p></div></div>
    <div class="how-s"><span class="how-n">3</span><div><b>Temukan di ayat</b><p>Di menu Mushaf, kata baru berwarna merah. Tebak artinya, lalu cek.</p></div></div>
      <p class="how-more"><a href="#/panduan">📘 Baca panduan lengkap &amp; glosarium →</a></p>
  </section>
  <section class="card adv">
    <div class="card-h"><h2>🗺️ Peta petualangan</h2>
      <div class="seg sm" id="hSrc"><button type="button" data-m="freq">Paling sering</button><button type="button" data-m="seq">Urut mushaf</button></div></div>
    <p class="muted small adv-sub" id="advSub"></p>
    <ol class="lvmap" id="lvmap"><li class="muted small">Memuat level…</li></ol>
    <div class="target-moti">
      <div class="tmo-ic" aria-hidden="true">🌱</div>
      <div class="tmo-b">
        <p class="tmo-h">Sedikit, tapi setiap hari.</p>
        <p>Kata yang kamu hafal hari ini akan kamu jumpai lagi berulang kali setiap membuka mushaf. Cukup <b>${npd} kata sehari</b>: dalam <b>${lama(Math.ceil(170 / npd))}</b> kamu sudah mengenali <b>70%+</b> kata yang kamu baca. Setiap level berikutnya membuat ayat-ayat terasa makin dekat dan makin bermakna.</p>
        <p class="tmo-q"><span class="ar">أَحَبُّ الْأَعْمَالِ إِلَى اللّٰهِ أَدْوَمُهَا وَإِنْ قَلَّ</span><span>"Amalan yang paling dicintai Allah adalah yang paling rutin, walaupun sedikit." (HR. Bukhari dan Muslim)</span></p>
      </div>
    </div>
  </section>
  <section class="firstw">
    <div class="sect-h"><h2>Kenalan dengan kata pertamamu</h2><p class="muted">Kata-kata pembuka dari 170 kata kunci 70% Plus. Ketuk untuk melihat contoh ayatnya.</p></div>
    <div class="marq" id="fw"></div>
    <div class="row fw-cta"><a class="btn primary" href="#/latihan">Mulai hafalkan →</a><a class="btn" href="#/kosakata?m=70">Lihat semua 170 kata</a></div>
  </section>
  <div class="sect-h"><h2>Buktinya dalam angka</h2></div>
  <div id="proof"><p class="muted">Menghitung…</p></div>
  <div class="sect-h"><h2>Fakta menarik</h2><p class="muted">Analisis ${fmt(WORDS)} kata dari 114 surah; huruf yang menempel (<span class="ar">وَ، فَ، بِ، لِ</span> …) dihitung sebagai kata tersendiri. Ketuk grafik untuk detail.</p></div>
  <div id="dash"><p class="muted">Menghitung statistik…</p></div>`;
  getJSON("data/modul.json").then((M) => {
    const byBw = new Map(LEMMAS.map((L) => [L.bw, L])), first = M.level[0].kata.slice(0, 20).map(([b]) => byBw.get(b)).filter(Boolean);
    const card = (L, i) => `<a class="fw" href="#/kata/${L.id}"><span class="fw-i">${i + 1}</span><span class="ar">${L.ar}</span><span class="fw-m">${esc(L.mean[0] || "")}</span><span class="fw-n">${fmt(L.n)}× perulangan</span></a>`;
    const row = first.map(card).join("");
    const el = document.getElementById("fw");
    // isi digandakan supaya karosel berjalan tanpa putus; salinan kedua disembunyikan dari pembaca layar
    if (el) el.innerHTML = `<div class="marq-t"><div class="marq-g">${row}</div><div class="marq-g" aria-hidden="true">${row}</div></div>`;
  }).catch(() => {});
  const loadMap = () => homeSummary().then(fillHome).catch((e) => console.error(e));
  document.getElementById("hSrc").onclick = (e) => { const m = e.target.closest("button")?.dataset.m; if (!m) return; S.st.src = m; S.save(); loadMap(); };
  loadMap();
  await renderDashboard(document.getElementById("dash"), { LEMMAS, TOTAL_WORDS, WORDS, fmt, getJSON, roots, npd, level: S.level, proof: document.getElementById("proof") });
}

async function modulIds() {
  const M = await getJSON("data/modul.json"), byBw = new Map(LEMMAS.map((L) => [L.bw, L.id]));
  return M.level[0].kata.map(([b]) => byBw.get(b)).filter((x) => x != null);
}
const lama = (d) => (d <= 45 ? `± ${d} hari` : d < 75 ? `± ${Math.round(d / 7)} minggu` : `± ${(Math.round(d / 15) / 2).toString().replace(".", ",")} bulan`);
function fillHome(H) {
  const $ = (id) => document.getElementById(id);
  if (!$("lvmap")) return;
  $("hSrc").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.m === H.src));
  const L = H.levels, ci = H.ci, npd = S.st.npd;
  if ($("meLv")) $("meLv").innerHTML = `✅ Level ${ci + 1} · <b>${fmt(L[ci].pass)}</b>/${fmt(L[ci].all)}`;
  const from = H.src === "seq" ? Math.max(0, ci - 1) : 0, to = H.src === "seq" ? Math.min(L.length, from + 6) : L.length;
  $("advSub").textContent = H.src === "seq"
    ? "Jalur urut mushaf: kata baru diambil sesuai urutan kemunculannya, satu level = satu juz."
    : `Mulai dari 70% Plus (170 kata), lalu naik level sampai 95%+. Perkiraan waktu dihitung dari ${npd} kata baru per hari (bisa diubah di halaman Latihan); "total" dihitung dari awal Level 1.`;
  $("lvmap").innerHTML = L.slice(from, to).map((lv, k) => {
    const i = from + k, p = lv.all ? lv.pass / lv.all : 0, ok = lv.all && lv.pass === lv.all, cur = i === ci && !ok;
    const st = ok ? "ok" : lv.lock ? "lock" : cur ? "cur" : i < ci ? "go" : "next";
    return `<li class="lvn ${st}">
      <a class="lvn-dot" href="#/latihan" aria-label="Level ${i + 1}">${ring(ok ? 1 : p, { size: 84, stroke: 8, label: `<span class="lvn-ic">${lv.lock ? "🔒" : ok ? "⭐" : lv.icon}</span>` })}</a>
      ${cur ? `<span class="lvn-flag">${H.levels.some((x) => x.start) ? "Kamu di sini" : "Mulai di sini"}</span>` : ""}
      ${H.src === "freq" ? `<div class="lvn-p">${esc(lv.label)}${/Inti|Bonus/.test(lv.nama) ? `<small>${esc(lv.nama.split(" ").pop())}</small>` : ""}</div>` : ""}
      <div class="lvn-t"><b>Level ${i + 1}</b>${lv.gelar ? ` · ${esc(lv.gelar)}` : ""}</div>
      <div class="lvn-s">${H.src === "freq" ? `${fmt(lv.tot)} kata` : esc(lv.nama)}</div>
      <div class="lvn-n">${ok ? "Tuntas! 🎉" : lv.pass ? `${fmt(lv.pass)}/${fmt(lv.all)} lulus` : H.src === "freq" ? `⏱ ${lama(Math.ceil(lv.all / npd))}` : `${fmt(lv.all)} kata baru`}</div>
      ${H.src === "freq" && i > 0 && !ok ? `<div class="lvn-c">total ${lama(Math.ceil(lv.tot / npd))}</div>` : ""}
    </li>`;
  }).join("");
}

// mod: daftar nomor kata modul 70% Plus (urut seperti materi) bila ?m=70
function pageVocab(q, mod) {
  const state = { q: q.get("q") || "", pos: q.get("pos") || "", st: q.get("st") || "", limit: mod ? 200 : 100 };
  const base = mod ? mod.map((id) => LEMMAS[id]) : LEMMAS;
  $app.innerHTML = `<h1>${mod ? "170 kata kunci 70% Plus" : "Kosakata"}</h1>
  <p class="muted">${mod ? `Kata-kata yang mencakup sekitar 70% kata Al-Qur'an, urut seperti materi 70% Plus (kata depan, kata sambung, … kata kerja). <a href="#/kosakata">Lihat semua kosakata</a>.`
    : `${fmt(LEMMAS.length)} kata dasar (lemma), diurutkan dari yang paling sering muncul. Lihat juga <a href="#/kosakata?m=70">170 kata kunci 70% Plus</a> dan <a href="#/akar">daftar akar kata</a>.`}</p>
  <div class="seg kls" id="kls" role="group" aria-label="Kelas kata"><button data-v="">Semua</button>${["i", "f", "h"].map((k) => `<button data-v="k:${k}">${KELAS_AR[k][0]} <span class="ar">${KELAS_AR[k][1]}</span></button>`).join("")}</div>
  <div class="toolbar">
    <input id="q" type="search" placeholder="Cari arti, latin, atau Arab…" value="${esc(state.q)}" autocomplete="off">
    <select id="pos" aria-label="Jenis kata">${jenisOptions()}</select>
    <select id="st"><option value="">Semua status</option><option value="0">Belum dipelajari</option><option value="1">Sedang dipelajari</option><option value="2">Sudah lulus</option></select>
  </div>
  <div id="count" class="muted small"></div>
  <div id="list" class="vlist" style="margin-top:8px"></div>
  <div class="row" style="justify-content:center;margin-top:12px"><button id="more" class="btn">Tampilkan lebih banyak</button></div>`;
  const $ = (id) => document.getElementById(id);
  $("pos").value = state.pos; $("st").value = state.st;
  function filtered() {
    const qs = state.q.trim().toLowerCase(), qa = stripAr(qs);
    const isAr = /[؀-ۿ]/.test(qs);
    return base.filter((L) => {
      if (!matchJenis(L, state.pos)) return false;
      if (state.st !== "") { const lv = level(L.id); if (state.st === "2" ? lv < 2 : String(Math.min(lv, 2)) !== state.st) return false; }
      if (!qs) return true;
      if (isAr) return stripAr(L.ar).includes(qa) || stripAr(L.form).includes(qa) || (L.rasm && stripAr(L.rasm).includes(qa)) || (L.root && L.root.includes(qa.replace(/\s/g, "")));
      return L.mean.some((m) => m.toLowerCase().includes(qs)) || L.tr.toLowerCase().includes(qs);
    });
  }
  function render() {
    const items = filtered();
    const kls = state.pos.match(/^[kg]:([ifh])/)?.[1] || "";
    $("kls").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === (kls ? "k:" + kls : "")));
    $("count").textContent = `${fmt(items.length)} hasil`;
    $("list").innerHTML = items.slice(0, state.limit).map(lemmaRow).join("") || `<div class="empty muted">Tidak ada hasil.</div>`;
    $("more").style.display = items.length > state.limit ? "" : "none";
    const p = new URLSearchParams(); if (mod) p.set("m", "70"); if (state.q) p.set("q", state.q); if (state.pos) p.set("pos", state.pos); if (state.st) p.set("st", state.st);
    history.replaceState(null, "", "#/kosakata" + (p.toString() ? "?" + p : ""));
  }
  let t; $("q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; state.limit = 100; render(); }, 150); });
  $("pos").onchange = (e) => { state.pos = e.target.value; state.limit = 100; render(); };
  $("kls").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; state.pos = b.dataset.v; $("pos").value = state.pos; state.limit = 100; render(); };
  $("st").onchange = (e) => { state.st = e.target.value; state.limit = 100; render(); };
  $("more").onclick = () => { state.limit += 200; render(); };
  render();
}

// locs: satu lokasi "s:a:k" atau beberapa lokasi dalam ayat yang sama
async function verseHTML(locs) {
  locs = [].concat(locs);
  const [s, a] = locs[0].split(":").map(Number);
  const hl = new Set(locs.map((l) => +l.split(":")[2]));
  const v = (await surah(s))[a - 1];
  const ar = v.w.map((x, i) => (hl.has(i + 1) ? `<mark>${x[0]}</mark>` : x[0])).join(" ");
  return `<div class="verse"><div class="ref"><a href="#/surah/${s}?a=${a}">QS ${chapterName(s)} ${s}:${a}</a></div>
    <div class="ar">${ar}</div><div class="tr">${esc(v.t)}</div></div>`;
}

async function pageLemma(id) {
  const L = LEMMAS[id];
  if (!L) return notFound();
  const O = (await occ())[id];
  const groups = []; // kelompokkan per ayat agar ayat tidak berulang
  for (const loc of O) {
    const key = loc.split(":").slice(0, 2).join(":");
    if (groups.length && groups[groups.length - 1].key === key) groups[groups.length - 1].locs.push(loc);
    else groups.push({ key, locs: [loc] });
  }
  const R = L.root ? (await roots()).find((r) => r.root === L.root) : null;
  const fam = R ? R.lemmas.filter((x) => x !== L.id).map((x) => LEMMAS[x]) : [];
  const cum = LEMMAS.slice(0, id + 1).reduce((a, x) => a + x.n, 0);
  const s = S.card(id);
  const sh = sharafRows(L);
  const covP = cum / TOTAL_WORDS;
  $app.innerHTML = `
  <article class="lp">
  <section class="lp-hero">
    <div class="lp-word">
      <div class="ar lp-big">${L.ar}</div>
      ${L.rasm ? `<div class="rasm">${rasmHTML(L)}</div>` : ""}
      ${L.form && stripAr(L.form) !== stripAr(L.ar) ? `<div class="lp-form"><span>bentuk tersering</span><span class="ar">${L.form}</span><span class="lp-tr">${esc(L.tr)}</span></div>` : `<div class="lp-form"><span class="lp-tr">${esc(L.tr)}</span></div>`}
    </div>
    <div class="lp-main">
      <div class="lp-tags"><span class="pill accent jenis" title="${esc(L.jenis[2])}">${esc(L.jenis[0])} · <span class="ar">${L.jenis[1]}</span> · ${esc(L.jenis[2])}</span>${L.menempel ? `<span class="pill" title="Ditulis bersambung dengan kata sesudahnya">huruf menempel</span>` : ""}</div>
      <h1 class="lp-mean">${esc(L.mean.join("; ") || "—")}</h1>
      <div class="lp-stats">
        <div class="lp-st"><b>${fmt(L.n)}×</b><span>kali muncul</span></div>
        <div class="lp-st"><b>No. ${fmt(id + 1)}</b><span>paling sering</span></div>
        ${R ? `<a class="lp-st" href="#/akar/${encodeURIComponent(R.bw)}"><b class="ar">${rootSpaced(L.root)}</b><span>akar kata →</span></a>` : `<div class="lp-st"><b>—</b><span>tanpa akar</span></div>`}
      </div>
      <div class="lp-cov"><div class="lp-cov-bar"><i style="width:${(covP * 100).toFixed(1)}%"></i></div>
        <span>Hafal ${fmt(id + 1)} kata teratas sampai kata ini = <b>${pct(covP)}</b> kata Al-Qur'an</span></div>
      <div class="row lp-act">
        <button class="btn ${s ? "" : "primary"}" id="learn">${s ? (level(id) === 3 ? "✓ Dikuasai" : level(id) === 2 ? "✓ Lulus · ulang " + S.fmtT(Math.max(0, s.due - Date.now())) + " lagi" : "Sedang dipelajari") : "+ Pelajari sekarang"}</button>
        ${s ? "" : `<button class="btn" id="known">Sudah hafal</button>`}
        ${s ? `<button class="btn" id="reset">Atur ulang</button>` : ""}
      </div>
    </div>
  </section>
  ${sh || L.homo ? `<section class="lp-card"><h2 class="lp-h">Sharaf &amp; catatan <small>bentuk, perubahan, dan keterangan kata</small></h2>
    ${sh ? `<dl class="det sharaf">${sh}</dl>` : ""}
    ${L.homo ? `<div class="lp-homo">⚠️ Tulisannya sama dengan kata lain (homograf): ${L.homo.map((h) => `<a href="#/kata/${h}"><span class="ar">${LEMMAS[h].ar}</span> ${esc(LEMMAS[h].mean[0] || "")}</a>`).join(", ")}</div>` : ""}
  </section>` : ""}
  ${fam.length ? `<section class="lp-card"><h2 class="lp-h">Satu akar kata <span class="lp-count">${fam.length}</span>${R ? ` <a class="small" href="#/akar/${encodeURIComponent(R.bw)}">lihat semua →</a>` : ""}</h2>
    <div class="chips">${fam.slice(0, 30).map((F) => `<a class="chip" href="#/kata/${F.id}"><span class="ar">${F.ar}</span><span class="small">${esc(F.mean[0] || "")}</span></a>`).join("")}</div></section>` : ""}
  <section class="lp-sec">
    <h2 class="lp-h">Contoh dalam ayat <small>${fmt(O.length)} kemunculan di ${fmt(groups.length)} ayat</small></h2>
    <div id="verses" class="lp-verses"></div>
    <div class="row" style="justify-content:center;margin-top:14px"><button id="more" class="btn">Ayat lainnya</button></div>
  </section>
  </article>`;
  const $ = (x) => document.getElementById(x);
  $("learn").onclick = () => { if (!S.card(id)) { S.st.cards[id] = { q: 0, s: 0, iv: 0, ef: 2.5, due: Date.now(), r: 0, l: 0 }; S.save(); location.hash = "#/latihan"; } };
  if ($("known")) $("known").onclick = () => { S.st.cards[id] = { q: 1, s: 0, iv: 30, ef: 2.5, due: S.dayStart(S.today() + 30), r: 1, l: 0 }; S.save(); pageLemma(id); };
  if ($("reset")) $("reset").onclick = () => { delete S.st.cards[id]; S.save(); pageLemma(id); };
  let shown = 0;
  async function more() {
    const next = groups.slice(shown, shown + 10); shown += next.length;
    const html = await Promise.all(next.map((g) => verseHTML(g.locs)));
    $("verses").insertAdjacentHTML("beforeend", html.join(""));
    $("more").style.display = shown < groups.length ? "" : "none";
  }
  $("more").onclick = more;
  await more();
}

async function pageRoots(q) {
  const R = await roots();
  $app.innerHTML = `<h1>Akar kata</h1>
  <p class="muted">${fmt(R.length)} akar. Kata-kata Arab dibentuk dari akar 3–4 huruf; mempelajari akar membantu menebak arti kata baru.</p>
  <div class="toolbar"><input id="q" type="search" placeholder="Cari akar (mis. ك ت ب) atau arti…" value="${esc(q.get("q") || "")}"></div>
  <div id="list" class="rgrid"></div>`;
  const render = (qs) => {
    qs = qs.trim(); const qa = stripAr(qs).replace(/\s/g, ""), isAr = /[؀-ۿ]/.test(qs), ql = qs.toLowerCase();
    const items = R.filter((r) => !qs || (isAr ? r.root.includes(qa) : r.lemmas.some((id) => LEMMAS[id].mean.some((m) => m.toLowerCase().includes(ql)))));
    document.getElementById("list").innerHTML = items.slice(0, 300).map((r) => `<a class="rcard" href="#/akar/${encodeURIComponent(r.bw)}">
      <div class="ar">${rootSpaced(r.root)}</div><div class="small">${esc(LEMMAS[r.lemmas[0]].mean[0] || "")}</div>
      <div class="muted small">${fmt(r.n)}× · ${r.lemmas.length} kata</div></a>`).join("") || `<div class="empty muted">Tidak ada hasil.</div>`;
  };
  let t; document.getElementById("q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => render(e.target.value), 150); });
  render(q.get("q") || "");
}

async function pageRoot(bw) {
  const r = (await roots()).find((x) => x.bw === bw);
  if (!r) return notFound();
  $app.innerHTML = `<p><a href="#/akar">← Semua akar</a></p>
  <div class="row" style="justify-content:space-between"><h1>Akar <span class="ar" style="letter-spacing:.2em">${rootSpaced(r.root)}</span></h1>
  <span class="pill accent">${fmt(r.n)} kemunculan · ${r.lemmas.length} kata</span></div>
  <div class="vlist">${r.lemmas.map((id) => lemmaRow(LEMMAS[id])).join("")}</div>`;
}

function pageSurahList() {
  $app.innerHTML = `<h1>Baca per surah</h1><p class="muted">Kata per kata dengan arti, transliterasi, dan terjemah Kemenag. Ketuk kata untuk melihat kosakatanya.</p>
  <div class="toolbar"><input id="q" type="search" placeholder="Cari surah…"></div><div id="list" class="slist"></div>`;
  const render = (qs) => {
    qs = qs.toLowerCase();
    document.getElementById("list").innerHTML = CHAPTERS.filter((c) => !qs || `${c.n} ${c.name} ${c.arti}`.toLowerCase().includes(qs)).map((c) => `
      <a class="scard" href="#/surah/${c.n}"><span class="num">${c.n}</span>
      <span><b>${esc(c.name)}</b><div class="muted small">${esc(c.arti)} · ${c.ayat} ayat</div></span><span class="ar">${c.ar}</span></a>`).join("");
  };
  document.getElementById("q").addEventListener("input", (e) => render(e.target.value));
  render("");
}

// Jenis kata untuk pewarnaan di halaman Surah. Kata gabungan yang hanya berisi harf + kata ganti
// (عَلَيْكُمْ، لَكُمْ، بِهِ، وَهُوَ) atau harf + harf (وَلَا، فَلَا) diwarnai sebagai harf.
let LOC_IDS = null;
async function locIds() {
  if (LOC_IDS) return LOC_IDS;
  const m = new Map();
  (await occ()).forEach((locs, id) => { for (const l of locs) { const a = m.get(l); if (a) a.push(id); else m.set(l, [id]); } });
  return (LOC_IDS = m);
}
const isPron = (L) => L.bw.startsWith("PRON:");
function wordKind(ids, main) {
  const Ls = (ids || [main]).map((id) => LEMMAS[id]).filter(Boolean);
  if (Ls.some((L) => L.k === "h") && Ls.every((L) => L.k === "h" || isPron(L))) return "h";
  return LEMMAS[main]?.k || "i";
}

async function pageSurah(n, q) {
  const c = CHAPTERS[n - 1]; if (!c) return notFound();
  const m70 = q.get("m") === "70";
  const [V, LI, MI] = await Promise.all([surah(n), locIds(), m70 ? modulIds() : null]);
  // Mode 70% Plus: kata yang seluruh bagiannya termasuk 170 kata inti diberi warna hijau, sisanya "kata baru"
  let m70box = "";
  const inti = new Set(MI || []), wIn = (loc, main) => (LI.get(loc) || [main]).every((id) => inti.has(id));
  if (m70) {
    let tot = 0, cov = 0; const seenIn = new Map(), seenOut = new Map();
    V.forEach((v) => v.w.forEach((w, i) => {
      for (const id of LI.get(`${n}:${v.n}:${i + 1}`) || [w[3]]) { tot++; if (inti.has(id)) { cov++; seenIn.set(id, (seenIn.get(id) || 0) + 1); } else seenOut.set(id, (seenOut.get(id) || 0) + 1); }
    }));
    const li = (m) => [...m].map(([id, k]) => LEMMAS[id]).filter(Boolean).map((L) => `<li><a href="#/kata/${L.id}"><span class="ar">${L.ar}</span><span class="mk-b"><span class="mk-m">${esc(L.mean.slice(0, 2).join("; "))}</span><span class="mk-n">${fmt(L.n)}× perulangan</span></span></a></li>`).join("");
    m70box = `<section class="m70 card">
      <div class="m70-h"><div class="m70-p">${pct(cov / tot)}</div><div><b>kata di surat ini sudah tercakup 170 kata inti 70% Plus</b>
        <div class="small muted">${fmt(cov)} dari ${fmt(tot)} satuan kata (huruf yang menempel seperti وَ، فَ، لِ dihitung tersendiri). <span class="m70-in">Hijau</span> = kata 70% Plus, <span class="m70-out">merah</span> = kata baru di luar 170 kata.</div></div></div>
      <details open><summary>Kata 70% Plus di surat ini (${seenIn.size})</summary><ol class="mkey m70-l in">${li(seenIn)}</ol></details>
      <details open><summary>Kata baru, di luar 170 kata (${seenOut.size})</summary><ol class="mkey m70-l out">${li(seenOut)}</ol></details>
    </section>`;
  }
  $app.innerHTML = `<p><a href="#/surah">← Semua surah</a></p>
  <div class="row" style="justify-content:space-between"><div><h1 style="margin-bottom:0">${c.n}. ${esc(c.name)}</h1>
  <div class="muted">${esc(c.arti)} · ${c.ayat} ayat · ${c.place === "makkah" ? "Makkiyah" : "Madaniyah"}</div></div>
  <div class="ar" style="font-size:36px">${c.ar}</div></div>
  <div class="toolbar"><label class="small"><input type="checkbox" id="m" ${settings.showM ? "checked" : ""}> Arti per kata</label>
  <label class="small"><input type="checkbox" id="t" ${settings.showT ? "checked" : ""}> Transliterasi</label>
  ${m70 ? `<span class="klg small"><span class="m70-in">● 70% Plus</span><span class="m70-out">● kata baru</span></span><a class="btn sm" href="#/surah/${n}">Tampilan biasa</a>`
    : `<span class="klg small"><span class="k-i">● Isim</span><span class="k-f">● Fi'il</span><span class="k-h">● Harf</span><span class="kn">▁ sudah lulus</span></span><a class="btn sm" href="#/surah/${n}?m=70">Lihat kata 70% Plus</a>`}</div>
  ${m70box}
  <div id="ayat" class="${settings.showM ? "" : "hide-m"} ${settings.showT ? "" : "hide-t"}">${V.map((v) => `
    <div class="ayah" id="a${v.n}"><span class="num">${v.n}</span>
      <div class="words">${v.w.map((w, i) => `<a class="word ${m70 ? (wIn(`${n}:${v.n}:${i + 1}`, w[3]) ? "w70" : "wnew") : "k-" + wordKind(LI.get(`${n}:${v.n}:${i + 1}`), w[3])}${!m70 && level(w[3]) >= 2 ? " known" : ""}" href="#/kata/${w[3]}"><span class="ar">${w[0]}</span><span class="m">${esc(w[1])}</span><span class="t">${esc(w[2])}</span></a>`).join("")}</div>
      <div class="tr">${esc(v.t)}</div></div>`).join("")}</div>
  <div class="row" style="justify-content:space-between;margin-top:16px">
    ${n > 1 ? `<a class="btn" href="#/surah/${n - 1}${m70 ? "?m=70" : ""}">← ${esc(CHAPTERS[n - 2].name)}</a>` : "<span></span>"}
    ${n < 114 ? `<a class="btn" href="#/surah/${n + 1}${m70 ? "?m=70" : ""}">${esc(CHAPTERS[n].name)} →</a>` : ""}</div>`;
  const box = document.getElementById("ayat");
  document.getElementById("m").onchange = (e) => { settings.showM = e.target.checked; saveSettings(); box.classList.toggle("hide-m", !settings.showM); };
  document.getElementById("t").onchange = (e) => { settings.showT = e.target.checked; saveSettings(); box.classList.toggle("hide-t", !settings.showT); };
  const a = q.get("a"); if (a) document.getElementById("a" + a)?.scrollIntoView({ block: "center" });
}

// ---------- Mushaf (latihan mandiri), per ayat, satu halaman per tampilan ----------
// Kata yang pertama kali muncul di seluruh Al-Qur'an (urut mushaf) berwarna merah; kata yang sudah pernah muncul hitam.
// Arti kata muncul sebagai popup saat diketuk/diklik; terjemah ayat tersembunyi dan bisa dibuka.
const MUSHAF_PAGES = 604;
const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const BASMALAH = "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ";
let MIDX = null; // indeks halaman: halaman -> [[surah, ayat]], halaman pertama tiap juz, lokasi pertama tiap kata
async function mushafIndex() {
  if (MIDX) return MIDX;
  const [M, O] = await Promise.all([mushaf(), occ()]);
  const byPage = Array.from({ length: MUSHAF_PAGES + 1 }, () => []), pageJuz = [], juzFirst = [];
  for (let sn = 1; sn <= 114; sn++) M[sn].p.forEach((p, i) => {
    byPage[p].push([sn, i + 1]);
    const j = M[sn].j[i];
    pageJuz[p] ||= j;
    if (!juzFirst[j] || p < juzFirst[j]) juzFirst[j] = p;
  });
  const pfx = new Map(); // huruf menempel (وَ، فَ، بِ، لِ …) per lokasi kata
  for (const L of LEMMAS) if (L.menempel) for (const loc of O[L.id]) { if (!pfx.has(loc)) pfx.set(loc, []); pfx.get(loc).push(L.id); }
  MIDX = { byPage, pageJuz, juzFirst, pfx, first: O.map((o) => o[0]) };
  return MIDX;
}
async function pageMushaf(q) {
  $app.innerHTML = `<p class="muted">Memuat mushaf…</p>`;
  const X = await mushafIndex();
  let p = Math.min(MUSHAF_PAGES, Math.max(1, +q.get("hal") || store.get("mushafHal", 1)));
  store.set("mushafHal", p);
  const ayat = X.byPage[p];
  const SV = Object.fromEntries(await Promise.all([...new Set(ayat.map((x) => x[0]))].map(async (sn) => [sn, await surah(sn)])));
  const W = [], newIds = new Set();
  let nTok = 0;
  const body = ayat.map(([sn, a]) => {
    const c = CHAPTERS[sn - 1], v = SV[sn][a - 1];
    const head = a === 1 ? `<div class="msurah"><span class="ar">سُورَةُ ${c.ar}</span><span class="small muted">${esc(c.name)} · ${c.ayat} ayat</span></div>${sn !== 1 && sn !== 9 ? `<div class="mbas ar">${BASMALAH}</div>` : ""}` : "";
    const ws = v.w.map((w, k) => {
      const loc = `${sn}:${a}:${k + 1}`, ids = [...(X.pfx.get(loc) || []), w[3]], nu = ids.filter((id) => X.first[id] === loc);
      nu.forEach((id) => newIds.add(id)); nTok++;
      return `<span class="mw${nu.length ? " new" : ""}" data-i="${W.push({ w, ids }) - 1}" tabindex="0">${w[0]}</span>`;
    }).join("");
    return `${head}<div class="mayah" id="a-${sn}-${a}"><div class="mtext ar">${ws}<span class="mnum" title="QS ${esc(c.name)} ${sn}:${a}">﴿${arNum(a)}﴾</span></div>
      <details class="mtr"><summary>Terjemah <span class="muted">· QS ${esc(c.name)} ${sn}:${a}</span></summary><p>${esc(v.t)}</p></details></div>`;
  }).join("");
  const uniq = [...newIds].map((id) => LEMMAS[id]).filter(Boolean);
  const j = X.pageJuz[p], names = [...new Set(ayat.map((x) => CHAPTERS[x[0] - 1].name))].join(", ");
  const nav = (cls) => `<div class="mnav ${cls}">
      <a class="btn sm" href="#/mushaf?hal=${p - 1}" ${p <= 1 ? 'aria-disabled="true" tabindex="-1"' : ""}>‹ Hal. ${p - 1 || "–"}</a>
      <span class="mnav-mid">Halaman <b>${p}</b> / ${MUSHAF_PAGES}</span>
      <a class="btn sm" href="#/mushaf?hal=${p + 1}" ${p >= MUSHAF_PAGES ? 'aria-disabled="true" tabindex="-1"' : ""}>Hal. ${p < MUSHAF_PAGES ? p + 1 : "–"} ›</a></div>`;
  $app.innerHTML = `<h1>Mushaf</h1>
  <p class="muted">Latihan mandiri, ayat demi ayat. <span class="mk-new">Kata merah</span> adalah kata yang <b>pertama kali muncul</b> di Al-Qur'an: coba tebak artinya, lalu ketuk kata itu untuk mengecek. Kata <b>hitam</b> sudah pernah muncul sebelumnya. Terjemah ayat bisa dibuka di bawah setiap ayat.</p>
  <div class="mpick">
    <select id="mJuz" aria-label="Juz">${Array.from({ length: 30 }, (_, i) => `<option value="${X.juzFirst[i + 1]}" ${j === i + 1 ? "selected" : ""}>Juz ${i + 1}</option>`).join("")}</select>
    <select id="mSurah" aria-label="Surah"><option value="">Surah…</option>${CHAPTERS.map((c) => `<option value="${c.n}">${c.n}. ${esc(c.name)}</option>`).join("")}</select>
    <label class="small muted">Hal. <input id="mHal" type="number" min="1" max="${MUSHAF_PAGES}" value="${p}" inputmode="numeric"></label>
  </div>
  ${nav("top")}
  <section class="mpage" id="hal-${p}">
    <div class="mpage-h"><b>Halaman ${p}</b><span class="muted small">Juz ${j} · ${esc(names)}</span><span class="pill mnew">${fmt(uniq.length)} kata baru</span><span class="muted small">${fmt(nTok)} kata</span></div>
    ${body}
    <details class="mlist"><summary>Kunci: daftar kata baru di halaman ini (${uniq.length})</summary>
      ${uniq.length ? `<ol class="mkey">${uniq.map((x) => `<li><a href="#/kata/${x.id}"><span class="ar">${x.ar}</span><span class="mk-b"><span class="mk-m">${esc(x.mean.slice(0, 2).join("; "))}</span><span class="mk-n">${fmt(x.n)}× perulangan</span></span></a></li>`).join("")}</ol>` : `<p class="muted small">Tidak ada kata baru di halaman ini.</p>`}</details>
  </section>
  ${nav("bottom")}`;
  const go = (n) => { if (n >= 1 && n <= MUSHAF_PAGES) location.hash = `#/mushaf?hal=${n}`; };
  document.getElementById("mJuz").onchange = (e) => go(+e.target.value);
  document.getElementById("mSurah").onchange = async (e) => { const sn = +e.target.value; if (sn) go((await mushaf())[sn].p[0]); };
  document.getElementById("mHal").onchange = (e) => go(Math.round(+e.target.value));
  // popup arti
  let pop = document.getElementById("mpop");
  if (!pop) { pop = document.createElement("div"); pop.id = "mpop"; pop.className = "mpop"; pop.setAttribute("role", "tooltip"); document.body.append(pop); }
  let pinned = null;
  const show = (el) => {
    const { w, ids } = W[+el.dataset.i];
    const Ls = ids.map((id) => LEMMAS[id]).filter(Boolean), main = Ls[Ls.length - 1];
    pop.innerHTML = `<div class="ar mp-ar">${w[0]}</div><div class="mp-m">${esc(w[1])}</div>` + Ls.map((L) =>
      `<div class="small mp-l"><a href="#/kata/${L.id}" class="ar">${L.ar}</a> ${esc(L.mean.slice(0, 2).join("; "))} <span class="muted">· ${fmt(L.n)}×</span></div>`).join("") +
      (main ? `<a class="btn sm primary mp-go" href="#/kata/${main.id}">Detail kosakata →</a>` : "");
    pop.style.display = "block";
    const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8) + "px";
    pop.style.top = (r.top - ph - 8 > 8 ? r.top - ph - 8 : r.bottom + 8) + "px";
  };
  const hide = () => { pop.style.display = "none"; pinned = null; };
  $app.querySelectorAll(".mw").forEach((el) => {
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !pinned) show(el); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !pinned) pop.style.display = "none"; });
    el.addEventListener("click", (e) => { e.stopPropagation(); if (pinned === el) return hide(); pinned = el; show(el); });
  });
  if (!pop.dataset.bound) {
    pop.dataset.bound = "1";
    document.addEventListener("click", (e) => { if (!pop.contains(e.target)) { pop.style.display = "none"; } });
    addEventListener("scroll", () => { pop.style.display = "none"; }, { passive: true });
    addEventListener("hashchange", () => { pop.style.display = "none"; });
  }
  document.addEventListener("click", () => { pinned = null; });
}

// Capaian pribadi (statistik latihan, level, lencana): hanya untuk yang sudah masuk.
async function pageProgres() {
  if (loginOn() && !currentUser()) {
    $app.innerHTML = `<div class="empty gate"><div class="gate-ic">🔒</div><h1>Capaian</h1>
      <p class="muted">Halaman capaian menampilkan perkembangan belajarmu: kata yang sudah lulus, level, aktivitas harian, dan lencana. Masuk dulu dengan email dan PIN (gratis) untuk melihatnya.</p>
      <button class="btn primary" type="button" id="gateIn">Masuk / daftar gratis</button></div>`;
    document.getElementById("gateIn").onclick = () => openLogin();
    return;
  }
  await pageStats();
}

function notFound() { $app.innerHTML = `<div class="empty"><h1>Halaman tidak ditemukan</h1><a href="#/">Kembali ke beranda</a></div>`; }

// ---------- router ----------
async function route() {
  const [path, qs] = (AUTH_HASH.test(location.hash) ? "/" : location.hash.slice(1) || "/").split("?"); // sisa login: tampilkan beranda
  const q = new URLSearchParams(qs), parts = path.split("/").filter(Boolean);
  const navKey = ["kata", "akar"].includes(parts[0]) ? "kosakata" : ["statistik", "progres"].includes(parts[0]) ? "capaian" : parts[0] || "home";
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));
  document.querySelector('[data-nav="capaian"]').hidden = loginOn() && !currentUser(); // menu Capaian hanya setelah masuk
  isAdmin().then((ok) => { document.querySelector('[data-nav="admin"]').hidden = !ok; });
  leaveStudy(); updateHud();
  try {
    switch (parts[0]) {
      case undefined: await pageHome(); break;
      case "kosakata": pageVocab(q, q.get("m") === "70" ? await modulIds() : null); break;
      case "kata": await pageLemma(+parts[1]); break;
      case "akar": parts[1] ? await pageRoot(decodeURIComponent(parts[1])) : await pageRoots(q); break;
      case "surah": parts[1] ? await pageSurah(+parts[1], q) : pageSurahList(); break;
      case "mushaf": await pageMushaf(q); break;
      case "latihan": await pageStudy(); break;
      case "panduan": (await import("./panduan.js")).pagePanduan({ app: $app, LEMMAS, fmt, esc }); break;
      case "capaian": case "progres": case "statistik": await pageProgres(); break;
      case "admin": await pageAdmin({ app: $app, LEMMAS, TOTAL_WORDS, fmt, pct, esc, getJSON, K }); break;
      default: notFound();
    }
  } catch (e) { console.error(e); $app.innerHTML = `<div class="empty"><h1>Gagal memuat</h1><p class="muted">${esc(e.message)}</p></div>`; }
  if (!q.get("a")) window.scrollTo(0, 0);
}

(async () => {
  let M;
  [LEMMAS, CHAPTERS, M] = await Promise.all([getJSON("data/lemmas.json"), getJSON("data/chapters.json"), mushaf()]);
  // Tampilan bersambung: huruf yang menempel di depan kata (فَـ، لِـ، كَـ) dan kata ganti bersambung di akhir kata
  // (ـكَ، ـكُمْ). هُمْ، هُنَّ، هُمَا bisa terpisah maupun bersambung, jadi ditulis keduanya.
  for (const L of LEMMAS) {
    if (L.menempel) L.ar += "ـ";
    else if (PRON_SUFFIX.has(L.bw)) L.ar = "ـ" + L.ar;
    else if (PRON_BOTH.has(L.bw)) L.ar = `${L.ar} / ـ${L.ar}`;
  }
  // koreksi arti dari admin (Supabase); bila berubah, halaman digambar ulang kecuali sedang latihan/admin
  K.init(LEMMAS, () => { if (!/^#\/(latihan|admin)/.test(location.hash)) route(); });
  TOTAL_WORDS = LEMMAS.reduce((a, x) => a + x.n, 0);
  WORDS = TOTAL_WORDS - LEMMAS.reduce((a, x) => a + (x.menempel ? x.n : 0), 0);
  // pindahkan progres lama ke nomor kata versi terbaru, bertahap (v1 -> v2 -> v3)
  if (!Object.keys(S.st.cards).length) { S.st.dv = S.DATA_VERSION; S.save(); }
  while (S.st.dv < S.DATA_VERSION) S.remapIds(await getJSON(`data/remap-v${S.st.dv}.json`));
  for (const sn in M) M[sn].p.forEach((p, i) => { if (!PAGE_LABEL[p]) PAGE_LABEL[p] = `${CHAPTERS[sn - 1].name} ${i + 1}`; });
  const fat = await surah(1);
  initStudy({
    app: $app, LEMMAS, CHAPTERS, TOTAL_WORDS, occ, mushaf, modul: () => getJSON("data/modul.json"), verseHTML, esc, fmt, pct, rootSpaced,
    pageLabel: (p) => PAGE_LABEL[p] || "", rasmHTML, sharafRows, surahLemmas: { 1: [...new Set(fat.flatMap((v) => v.w.map((w) => w[3])))] },
  });
  window.addEventListener("hashchange", route);
  route();
  // login & sinkron progres (aktif bila web/config.js diisi)
  initSync({
    migrate: async (st) => {
      st = { ...st };
      if (S.isEmpty(st)) st.dv = S.DATA_VERSION;
      while ((st.dv || 1) < S.DATA_VERSION) st = S.remapState(st, await getJSON(`data/remap-v${st.dv || 1}.json`));
      return st;
    },
    onChange: route,
  });
})();
