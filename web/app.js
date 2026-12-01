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
import { ring, poin, poinHariIni, updateHud } from "./fun.js";
import { renderDashboard } from "./dash.js";
import { initSync, AUTH_HASH, currentUser, enabled as loginOn, openLogin } from "./sync.js";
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
const stripAr = (s) => s.replace(/[ً-ٰٟۖ-ۭـ]/g, "").replace(/[ٱأإآ]/g, "ا").replace(/ى/g, "ي");
const rootSpaced = (r) => (r ? [...r].join(" ") : "—");
// Tulisan di mushaf (rasm Utsmani) bila berbeda dari ejaan standar.
const rasmHTML = (L) => (L.rasm ? `<span class="muted">Di mushaf:</span> <span class="ar">${L.rasm}</span>${L.rasmX ? ' <span class="pill khas">ejaan khas mushaf</span>' : ""}` : "");
// Info sharaf: wazan & mudhari' (fi'il), jamak & muannats (isim), catatan — sebagai pasangan <dt>/<dd>.
function sharafRows(L) {
  const r = [];
  if (L.wazan) r.push(["Wazan", `<span class="ar dar">${L.wazan}</span>${L.vform ? ` <span class="muted small">bentuk ${L.vform}</span>` : ""}`]);
  if (L.mudhari) r.push(["Mudhari'", `<span class="ar dar">${L.mudhari}</span>`]);
  if (L.jamak) r.push(["Jamak", L.jamak.map((j) => `<span class="jm"><span class="ar dar">${j.ar}</span> <span class="muted small">${esc(j.jenis)}</span>${j.wazan ? ` <span class="muted small">wazan</span> <span class="ar wz">${j.wazan}</span>` : ""}</span>`).join("")]);
  if (L.muannats) r.push(["Muannats", `<span class="ar dar">${L.muannats}</span>`]);
  if (L.mamnu) r.push(["I'rab", `<span class="small">Ghairu munsharif <span class="ar">(مَمْنُوعٌ مِنَ الصَّرْفِ)</span>: tidak menerima tanwin; majrurnya dengan fathah.</span>`]);
  if (L.catatan) r.push(["Catatan", `<span class="small">${esc(L.catatan)}</span>`]);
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
      ["tanya", "Kata tanya & seru", "isim istifham, isim fi'l", ["istifham_isim", "fil_isim"]]],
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
  const c = coverage(), d = S.dayRec();
  const sk = S.streak(), npd = S.st.npd;
  const lp = c.learned / TOTAL_WORDS, canCap = !loginOn() || currentUser();
  const quest = (ic, t, v, max, note) => { const f = max ? Math.min(1, v / max) : 1; return `<li class="quest${f >= 1 ? " qdone" : ""}"><span class="q-ic">${f >= 1 ? "✅" : ic}</span>
    <div class="q-b"><div class="q-t">${t}</div><div class="progress"><div style="width:${f * 100}%"></div></div></div><span class="q-v">${note ?? `${fmt(Math.min(v, max))}/${fmt(max)}`}</span></li>`; };
  $app.innerHTML = `
  <section class="hello">
    <div class="hello-l">
      <p class="hi">Assalamu'alaikum! 👋</p>
      <h1>${d.r ? "Lanjutkan semangatmu hari ini!" : sk ? `Hari ke-${sk + 1}, yuk jaga apimu! 🔥` : "Yuk, mulai petualangan memahami Al-Qur'an!"}</h1>
      <p class="lead">Kenali kata-kata yang paling sering muncul dalam Al-Qur'an, sedikit demi sedikit setiap hari. Kumpulkan poin, jaga hari beruntun, dan naik level.</p>
      <div class="row"><a class="btn primary big" href="#/latihan"><span aria-hidden="true">▶</span> Mulai latihan</a>
      <a class="btn" href="#/kosakata">📚 <span class="hide-m">Jelajahi </span>Kosakata</a></div>
    </div>
    <aside class="hello-r">
      ${ring(lp, { size: 150, stroke: 14, cls: "big", label: `<b>${pct(lp)}</b>`, sub: "kata Al-Qur'an kamu pahami" })}
      <div class="me-chips">
        <span class="chip-s fire">🔥 <b>${sk}</b> hari</span>
        <span class="chip-s star">⭐ <b>${fmt(poin())}</b> poin</span>
        <span class="chip-s ok">✅ <b>${fmt(c.nl)}</b> kata lulus</span>
      </div>
      ${canCap ? `<a class="small" href="#/capaian">Lihat semua capaian →</a>` : ""}
    </aside>
  </section>
  <section class="home-grid">
    <div class="card quests-card">
      <div class="card-h"><h2>🎯 Misi hari ini</h2><span class="muted small" id="qDue"></span></div>
      <ul class="quests" id="quests">
        ${quest("🆕", `Pelajari ${npd} kata baru`, d.n, npd)}
        ${quest("🔁", "Selesaikan ulangan hari ini", 0, 1, "…")}
        ${quest("⭐", "Kumpulkan 100 poin", poinHariIni(), 100)}
      </ul>
      <a class="btn primary" href="#/latihan">Kerjakan misi →</a>
    </div>
    <div class="card badges-card" id="bdg"><div class="card-h"><h2>🏅 Lencana</h2></div><p class="muted small">Memuat…</p></div>
  </section>
  <section class="card adv">
    <div class="card-h"><h2>🗺️ Peta petualangan</h2><span class="muted small" id="advSub"></span></div>
    <ol class="lvmap" id="lvmap"><li class="muted small">Memuat level…</li></ol>
  </section>
  <div class="sect-h"><h2>Pilih jalur belajar</h2><p class="muted">Dua cara mengambil kata baru. Bisa diganti kapan saja di halaman Latihan; progres hafalan tetap sama.</p></div>
  <section class="paths">
    <a class="path card" href="#/latihan" data-src="freq">
      <span class="path-k">Jalur 1 · Paling sering muncul</span>
      <b>Mulai dari 70% Plus</b>
      <span class="small muted">Level 1: <b id="p70">160 kata kunci</b> dari modul 70% Plus. Level 2: bonus sifat-sifat Allah, 25 nabi, nama, dan alam. Setelah itu naik level ke 80%+, 90%+, dan 95%+.</span>
      <span class="path-on">Jalur aktif</span>
    </a>
    <a class="path card" href="#/latihan" data-src="seq">
      <span class="path-k">Jalur 2 · Urut mushaf</span>
      <b>Mulai dari Juz 1</b>
      <span class="small muted">Kata baru diambil sesuai urutan kemunculan pertamanya, mulai Al-Fātiḥah. Tiap kata hanya dipelajari sekali; satu level = satu juz.</span>
      <span class="path-on">Jalur aktif</span>
    </a>
  </section>
  <div class="sect-h"><h2>Statistik isi Al-Qur'an</h2><p class="muted">Analisis ${fmt(WORDS)} kata dari 114 surah; huruf yang menempel (<span class="ar">وَ، فَ، بِ، لِ</span> …) dihitung sebagai kata tersendiri. Arahkan kursor (atau ketuk) grafik untuk detail; setiap grafik punya tabel datanya.</p></div>
  <div id="dash"><p class="muted">Menghitung statistik…</p></div>`;
  document.querySelectorAll(".path[data-src]").forEach((el) => {
    el.classList.toggle("on", el.dataset.src === S.st.src);
    el.onclick = () => { S.st.src = el.dataset.src; S.save(); };
  });
  getJSON("data/modul.json").then((M) => {
    const byBw = new Map(LEMMAS.map((L) => [L.bw, L])), ids = M.level[0].kata.map(([b]) => byBw.get(b)).filter(Boolean);
    const el = document.getElementById("p70");
    if (el) el.textContent = `${fmt(ids.length)} kata kunci (70%+)`;
  }).catch(() => {});
  homeSummary().then((H) => fillHome(H, d)).catch((e) => console.error(e));
  await renderDashboard(document.getElementById("dash"), { LEMMAS, TOTAL_WORDS, WORDS, fmt, getJSON, roots, npd: S.st.npd, level: S.level });
}

function fillHome(H, d) {
  const $ = (id) => document.getElementById(id);
  if (!$("lvmap")) return;
  const due = H.counts.rev + H.counts.lrn, done = d.r - d.n;
  const qs = $("quests").children[1];
  const f = due ? Math.max(0, done) / (Math.max(0, done) + due) : 1;
  qs.classList.toggle("qdone", !due);
  qs.querySelector(".q-ic").textContent = due ? "🔁" : "✅";
  qs.querySelector(".q-t").textContent = due ? `Selesaikan ${fmt(due)} ulangan` : "Tidak ada ulangan tertunda";
  qs.querySelector(".progress > div").style.width = f * 100 + "%";
  qs.querySelector(".q-v").textContent = due ? `${fmt(due)} lagi` : "Beres!";
  $("qDue").textContent = H.counts.nw ? `${fmt(H.counts.nw)} kata baru menunggu` : "";
  // peta level
  const L = H.levels, ci = H.ci;
  const from = H.src === "seq" ? Math.max(0, ci - 1) : 0, to = H.src === "seq" ? Math.min(L.length, from + 6) : L.length;
  $("advSub").textContent = `Jalur ${H.src === "seq" ? "urut mushaf" : "paling sering"} · Level ${ci + 1} dari ${L.length}`;
  $("lvmap").innerHTML = L.slice(from, to).map((lv, k) => {
    const i = from + k, p = lv.all ? lv.pass / lv.all : 0, ok = lv.all && lv.pass === lv.all, cur = i === ci && !ok;
    const st = ok ? "ok" : lv.lock ? "lock" : cur ? "cur" : i < ci ? "go" : "next";
    return `<li class="lvn ${st}">
      <a class="lvn-dot" href="#/latihan" aria-label="Level ${i + 1}">${ring(ok ? 1 : p, { size: 84, stroke: 8, label: `<span class="lvn-ic">${lv.lock ? "🔒" : ok ? "⭐" : lv.icon}</span>` })}</a>
      ${cur ? `<span class="lvn-flag">Kamu di sini</span>` : ""}
      <div class="lvn-t"><b>Level ${i + 1}</b>${lv.gelar ? ` · ${esc(lv.gelar)}` : ""}</div>
      <div class="lvn-s">${esc(lv.nama)}</div>
      <div class="lvn-n">${ok ? "Tuntas! 🎉" : `${fmt(lv.pass)}/${fmt(lv.all)} kata`}</div>
    </li>`;
  }).join("");
  // lencana
  const B = H.badges;
  $("bdg").innerHTML = `<div class="card-h"><h2>🏅 Lencana</h2><span class="muted small">${B.got}/${B.total}</span></div>
    ${B.list.length ? `<div class="bdg-row">${B.list.map((b) => `<span class="bdg" title="${esc(b.s)}"><span class="bdg-m">🏅</span><small>${esc(b.t)}</small></span>`).join("")}</div>` : `<p class="muted small">Belum ada lencana. Selesaikan latihan pertamamu untuk meraih lencana pertama!</p>`}
    ${B.next ? `<div class="bdg-next"><span class="bdg-m off">🎖️</span><div><div class="small muted">Lencana berikutnya</div><b>${esc(B.next.t)}</b> <span class="small muted">· ${esc(B.next.s)}</span></div></div>` : ""}`;
}

function pageVocab(q) {
  const state = { q: q.get("q") || "", pos: q.get("pos") || "", st: q.get("st") || "", limit: 100 };
  $app.innerHTML = `<h1>Kosakata</h1>
  <p class="muted">${fmt(LEMMAS.length)} kata dasar (lemma), diurutkan dari yang paling sering muncul. Lihat juga <a href="#/akar">daftar akar kata</a>.</p>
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
    return LEMMAS.filter((L) => {
      if (!matchJenis(L, state.pos)) return false;
      if (state.st !== "") { const lv = level(L.id); if (state.st === "2" ? lv < 2 : String(Math.min(lv, 2)) !== state.st) return false; }
      if (!qs) return true;
      if (isAr) return stripAr(L.ar).includes(qa) || stripAr(L.form).includes(qa) || (L.rasm && stripAr(L.rasm).includes(qa)) || (L.root && L.root.includes(qa.replace(/\s/g, "")));
      return L.mean.some((m) => m.toLowerCase().includes(qs)) || L.tr.toLowerCase().includes(qs);
    });
  }
  function render() {
    const items = filtered();
    $("count").textContent = `${fmt(items.length)} hasil`;
    $("list").innerHTML = items.slice(0, state.limit).map(lemmaRow).join("") || `<div class="empty muted">Tidak ada hasil.</div>`;
    $("more").style.display = items.length > state.limit ? "" : "none";
    const p = new URLSearchParams(); if (state.q) p.set("q", state.q); if (state.pos) p.set("pos", state.pos); if (state.st) p.set("st", state.st);
    history.replaceState(null, "", "#/kosakata" + (p.toString() ? "?" + p : ""));
  }
  let t; $("q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; state.limit = 100; render(); }, 150); });
  $("pos").onchange = (e) => { state.pos = e.target.value; state.limit = 100; render(); };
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
  $app.innerHTML = `
  <div class="lemma-head">
    <div>
      <div class="row"><span class="pill accent jenis" title="${esc(L.jenis[2])}">${esc(L.jenis[0])} · <span class="ar">${L.jenis[1]}</span> · ${esc(L.jenis[2])}</span><span class="pill rankpill">No. ${fmt(id + 1)} terbanyak</span>${L.menempel ? `<span class="pill" title="Ditulis bersambung dengan kata sesudahnya">huruf menempel</span>` : ""}</div>
      <div class="meanings">${esc(L.mean.join("; ") || "—")}</div>
      <div class="muted">${esc(L.tr)} · muncul <b>${fmt(L.n)}×</b> · akar ${R ? `<a href="#/akar/${encodeURIComponent(R.bw)}" class="ar" style="font-size:20px">${rootSpaced(L.root)}</a>` : "—"}</div>
      ${sharafRows(L) ? `<dl class="det sharaf">${sharafRows(L)}</dl>` : ""}
      ${L.homo ? `<div class="small homo">Tulisannya sama dengan kata lain (homograf): ${L.homo.map((h) => `<a href="#/kata/${h}">${esc(LEMMAS[h].mean[0] || "")}</a>`).join(", ")}</div>` : ""}
      <div class="muted small">Menguasai ${id + 1} kata teratas s.d. kata ini = ${pct(cum / TOTAL_WORDS)} kata Al-Qur'an.</div>
      <div class="row" style="margin-top:12px">
        <button class="btn sm ${s ? "" : "primary"}" id="learn">${s ? (level(id) === 3 ? "✓ Dikuasai" : level(id) === 2 ? "✓ Lulus · ulang " + S.fmtT(Math.max(0, s.due - Date.now())) + " lagi" : "Sedang dipelajari") : "+ Pelajari sekarang"}</button>
        ${s ? "" : `<button class="btn sm" id="known">Sudah hafal</button>`}
        ${s ? `<button class="btn sm" id="reset">Atur ulang</button>` : ""}
      </div>
    </div>
    <div class="big-wrap"><div class="ar big">${L.ar}</div>${L.rasm ? `<div class="rasm">${rasmHTML(L)}</div>` : ""}</div>
  </div>
  ${fam.length ? `<h2>Satu akar kata (${fam.length})</h2><div class="chips">${fam.slice(0, 30).map((F) => `<a class="chip" href="#/kata/${F.id}"><span class="ar">${F.ar}</span><span class="small">${esc(F.mean[0] || "")}</span></a>`).join("")}</div>` : ""}
  <h2>Contoh dalam ayat <span class="muted small">(${fmt(O.length)} kemunculan di ${fmt(groups.length)} ayat)</span></h2>
  <div id="verses"></div>
  <div class="row" style="justify-content:center;margin-top:12px"><button id="more" class="btn">Ayat lainnya</button></div>`;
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
  const [V, LI] = await Promise.all([surah(n), locIds()]);
  $app.innerHTML = `<p><a href="#/surah">← Semua surah</a></p>
  <div class="row" style="justify-content:space-between"><div><h1 style="margin-bottom:0">${c.n}. ${esc(c.name)}</h1>
  <div class="muted">${esc(c.arti)} · ${c.ayat} ayat · ${c.place === "makkah" ? "Makkiyah" : "Madaniyah"}</div></div>
  <div class="ar" style="font-size:36px">${c.ar}</div></div>
  <div class="toolbar"><label class="small"><input type="checkbox" id="m" ${settings.showM ? "checked" : ""}> Arti per kata</label>
  <label class="small"><input type="checkbox" id="t" ${settings.showT ? "checked" : ""}> Transliterasi</label>
  <span class="klg small"><span class="k-i">● Isim</span><span class="k-f">● Fi'il</span><span class="k-h">● Harf</span><span class="kn">▁ sudah lulus</span></span></div>
  <div id="ayat" class="${settings.showM ? "" : "hide-m"} ${settings.showT ? "" : "hide-t"}">${V.map((v) => `
    <div class="ayah" id="a${v.n}"><span class="num">${v.n}</span>
      <div class="words">${v.w.map((w, i) => `<a class="word k-${wordKind(LI.get(`${n}:${v.n}:${i + 1}`), w[3])}${level(w[3]) >= 2 ? " known" : ""}" href="#/kata/${w[3]}"><span class="ar">${w[0]}</span><span class="m">${esc(w[1])}</span><span class="t">${esc(w[2])}</span></a>`).join("")}</div>
      <div class="tr">${esc(v.t)}</div></div>`).join("")}</div>
  <div class="row" style="justify-content:space-between;margin-top:16px">
    ${n > 1 ? `<a class="btn" href="#/surah/${n - 1}">← ${esc(CHAPTERS[n - 2].name)}</a>` : "<span></span>"}
    ${n < 114 ? `<a class="btn" href="#/surah/${n + 1}">${esc(CHAPTERS[n].name)} →</a>` : ""}</div>`;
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
      ${uniq.length ? `<ol class="mkey">${uniq.map((x) => `<li><a href="#/kata/${x.id}"><span class="ar">${x.ar}</span><span class="mk-b"><span class="mk-m">${esc(x.mean.slice(0, 2).join("; "))}</span><span class="mk-n">${fmt(x.n)}× dalam Al-Qur'an</span></span></a></li>`).join("")}</ol>` : `<p class="muted small">Tidak ada kata baru di halaman ini.</p>`}</details>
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
  leaveStudy(); updateHud();
  try {
    switch (parts[0]) {
      case undefined: await pageHome(); break;
      case "kosakata": pageVocab(q); break;
      case "kata": await pageLemma(+parts[1]); break;
      case "akar": parts[1] ? await pageRoot(decodeURIComponent(parts[1])) : await pageRoots(q); break;
      case "surah": parts[1] ? await pageSurah(+parts[1], q) : pageSurahList(); break;
      case "mushaf": await pageMushaf(q); break;
      case "latihan": await pageStudy(); break;
      case "capaian": case "progres": case "statistik": await pageProgres(); break;
      default: notFound();
    }
  } catch (e) { console.error(e); $app.innerHTML = `<div class="empty"><h1>Gagal memuat</h1><p class="muted">${esc(e.message)}</p></div>`; }
  if (!q.get("a")) window.scrollTo(0, 0);
}

(async () => {
  let M;
  [LEMMAS, CHAPTERS, M] = await Promise.all([getJSON("data/lemmas.json"), getJSON("data/chapters.json"), mushaf()]);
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
