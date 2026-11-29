// Kosakata Al-Qur'an — single-page app statis (tanpa build step).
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
import { initStudy, pageStudy, pageStats, leaveStudy, coverage } from "./study.js";
import { renderDashboard } from "./dash.js";
import { initSync, AUTH_HASH } from "./sync.js";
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
// Pilihan filter jenis kata: kelas utama (isim/fi'il/harf) lalu jenis rinci yang ada di data.
const KELAS_AR = { i: ["Isim", "اسْمٌ", "kata benda"], f: ["Fi'il", "فِعْلٌ", "kata kerja"], h: ["Harf", "حَرْفٌ", "partikel"] };
function jenisOptions() {
  const by = {};
  for (const L of LEMMAS) (by[L.k] ||= new Map()).set(L.jk, [L.jenis, ((by[L.k].get(L.jk) || [])[1] || 0) + 1]);
  let h = `<option value="">Semua jenis kata</option>`;
  for (const k of ["i", "f", "h"]) {
    const [lat, , id] = KELAS_AR[k];
    h += `<option value="k:${k}">${lat} — semua (${id})</option><optgroup label="${lat}">`;
    for (const [jk, [j, n]] of [...(by[k] || new Map())].sort((a, b) => b[1][1] - a[1][1]))
      h += `<option value="${jk}">${esc(j[0])} · ${esc(j[2])} (${n})</option>`;
    h += `</optgroup>`;
  }
  return h;
}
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
  const c = coverage();
  const due = Object.values(S.st.cards).filter((s) => s.due <= Date.now()).length, sk = S.streak();
  const lp = c.learned / TOTAL_WORDS;
  $app.innerHTML = `
  <section class="intro">
    <div class="intro-txt">
      <p class="eyebrow">Kosakata Al-Qur'an · <span class="ar">كَلِمَاتُ الْقُرْآنِ</span></p>
      <h1>Pahami Al-Qur'an, satu kata setiap hari.</h1>
      <p class="lead">Belajar dari kata yang paling sering muncul, lengkap dengan akar kata, sharaf, dan contoh ayat beserta terjemah Kemenag.</p>
      <div class="row"><a class="btn primary" href="#/latihan">Mulai latihan${due ? ` · ${due} perlu diulang` : ""}</a>
      <a class="btn" href="#/kosakata">Jelajahi kosakata</a></div>
    </div>
    <aside class="me">
      <div class="me-h"><span>Progres kamu</span>${sk ? `<span class="pill">🔥 ${sk} hari</span>` : ""}</div>
      <div class="me-v">${pct(lp)}</div>
      <div class="me-k">kata Al-Qur'an yang sudah kamu pahami</div>
      <div class="meter" role="img" aria-label="Progres ${pct(lp)}"><div style="width:${Math.min(100, lp * 100)}%"></div></div>
      <div class="me-s">${fmt(c.nl)} kata dasar lulus · ${fmt(c.lrn)} sedang dipelajari · ${fmt(c.nm)} dikuasai · <a href="#/statistik">statistik</a></div>
    </aside>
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
  await renderDashboard(document.getElementById("dash"), { LEMMAS, TOTAL_WORDS, WORDS, fmt, getJSON, roots, npd: S.st.npd, level: S.level });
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
      if (state.pos && (state.pos.startsWith("k:") ? L.k !== state.pos.slice(2) : L.jk !== state.pos)) return false;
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

async function pageSurah(n, q) {
  const c = CHAPTERS[n - 1]; if (!c) return notFound();
  const V = await surah(n);
  $app.innerHTML = `<p><a href="#/surah">← Semua surah</a></p>
  <div class="row" style="justify-content:space-between"><div><h1 style="margin-bottom:0">${c.n}. ${esc(c.name)}</h1>
  <div class="muted">${esc(c.arti)} · ${c.ayat} ayat · ${c.place === "makkah" ? "Makkiyah" : "Madaniyah"}</div></div>
  <div class="ar" style="font-size:36px">${c.ar}</div></div>
  <div class="toolbar"><label class="small"><input type="checkbox" id="m" ${settings.showM ? "checked" : ""}> Arti per kata</label>
  <label class="small"><input type="checkbox" id="t" ${settings.showT ? "checked" : ""}> Transliterasi</label></div>
  <div id="ayat" class="${settings.showM ? "" : "hide-m"} ${settings.showT ? "" : "hide-t"}">${V.map((v) => `
    <div class="ayah" id="a${v.n}"><span class="num">${v.n}</span>
      <div class="words">${v.w.map((w) => `<a class="word ${level(w[3]) >= 2 ? "known" : ""}" href="#/kata/${w[3]}"><span class="ar">${w[0]}</span><span class="m">${esc(w[1])}</span><span class="t">${esc(w[2])}</span></a>`).join("")}</div>
      <div class="tr">${esc(v.t)}</div></div>`).join("")}</div>
  <div class="row" style="justify-content:space-between;margin-top:16px">
    ${n > 1 ? `<a class="btn" href="#/surah/${n - 1}">← ${esc(CHAPTERS[n - 2].name)}</a>` : "<span></span>"}
    ${n < 114 ? `<a class="btn" href="#/surah/${n + 1}">${esc(CHAPTERS[n].name)} →</a>` : ""}</div>`;
  const box = document.getElementById("ayat");
  document.getElementById("m").onchange = (e) => { settings.showM = e.target.checked; saveSettings(); box.classList.toggle("hide-m", !settings.showM); };
  document.getElementById("t").onchange = (e) => { settings.showT = e.target.checked; saveSettings(); box.classList.toggle("hide-t", !settings.showT); };
  const a = q.get("a"); if (a) document.getElementById("a" + a)?.scrollIntoView({ block: "center" });
}

// ---------- Mushaf (latihan mandiri): baris sesuai Mushaf Madinah ----------
// Kata yang pertama kali muncul (dihitung dari halaman 1) berwarna merah; kata yang sudah pernah muncul hitam.
// Arti semua kata muncul sebagai popup saat disentuh/diklik (atau kursor diarahkan).
const MUSHAF_MAX_PAGE = 5; // uji coba: Juz 1, 5 halaman pertama
const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const BASMALAH = "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ";
async function pageMushaf(q) {
  $app.innerHTML = `<p class="muted">Memuat mushaf…</p>`;
  const nums = Array.from({ length: MUSHAF_MAX_PAGE }, (_, i) => i + 1);
  const [O, ...P] = await Promise.all([occ(), ...nums.map((p) => getJSON(`data/halaman/${String(p).padStart(3, "0")}.json`))]);
  const sNeed = [...new Set(P.flatMap((pg) => pg.l.flat().map((t) => t[0])))];
  const SV = Object.fromEntries(await Promise.all(sNeed.map(async (sn) => [sn, await surah(sn)])));
  // huruf yang menempel (وَ، فَ، بِ، لِ …) per lokasi kata, karena juga dihitung sebagai kata tersendiri
  const pfx = new Map();
  for (const L of LEMMAS) if (L.menempel) for (const loc of O[L.id]) { if (!pfx.has(loc)) pfx.set(loc, []); pfx.get(loc).push(L.id); }
  const seen = new Set(), W = [];
  let prevTrail = false; // halaman sebelumnya berakhir dengan judul surah (basmalah di awal halaman ini)
  const pageHTML = (pg) => {
    const L = pg.l, newIds = new Set(); let nTok = 0;
    const lastS = (() => { for (let i = L.length - 1; i >= 0; i--) if (L[i].length) return L[i][L[i].length - 1][0]; return 1; })();
    const filled = L.map((x) => x.length > 0);
    const lines = L.map((toks, i) => {
      if (!toks.length) {
        // baris kosong: judul surah / basmalah untuk surah yang dimulai sesudahnya
        let j = i; while (j < L.length && !L[j].length) j++;
        let k = i; while (k > 0 && !L[k - 1].length) k--;
        const run = j - k, pos = i - k;
        if (j >= L.length) { const sn = lastS + 1; return pos === 0 ? headHTML(sn) : sn !== 9 ? `<div class="ml mbas ar">${BASMALAH}</div>` : ""; }
        const sn = L[j][0][0];
        if (run >= 2) return pos === 0 ? headHTML(sn) : pos === 1 && sn !== 1 && sn !== 9 ? `<div class="ml mbas ar">${BASMALAH}</div>` : `<div class="ml"></div>`;
        if (sn === 1 || sn === 9) return headHTML(sn);
        return k === 0 && prevTrail ? `<div class="ml mbas ar">${BASMALAH}</div>` : headHTML(sn);
      }
      return `<div class="ml">${toks.map(([sn, a, w]) => {
        if (!w) return `<span class="mnum ar" title="QS ${esc(CHAPTERS[sn - 1].name)} ${sn}:${a}">﴿${arNum(a)}﴾</span>`;
        const word = SV[sn][a - 1].w[w - 1], ids = [...(pfx.get(`${sn}:${a}:${w}`) || []), word[3]], nu = ids.filter((id) => !seen.has(id));
        ids.forEach((id) => seen.add(id)); nu.forEach((id) => newIds.add(id)); nTok++;
        const i2 = W.push({ w: word, ids }) - 1;
        return `<span class="mw${nu.length ? " new" : ""}" data-i="${i2}" tabindex="0">${word[0]}</span>`;
      }).join("")}</div>`;
    });
    prevTrail = !filled[filled.length - 1];
    const uniq = [...newIds].map((id) => LEMMAS[id]).filter(Boolean);
    return `<section class="mpage${pg.p <= 2 ? " mcenter" : ""}" id="hal-${pg.p}">
      <div class="mpage-h"><b>Halaman ${pg.p}</b><span class="muted small">Juz 1</span><span class="pill mnew">${fmt(uniq.length)} kata baru</span><span class="muted small">${fmt(nTok)} kata</span></div>
      <div class="msheet">${lines.join("")}</div>
      <details class="mlist"><summary>Kunci: daftar kata baru di halaman ini (${uniq.length})</summary>
        <div class="chips">${uniq.map((x) => `<a class="chip" href="#/kata/${x.id}"><span class="ar">${x.ar}</span><span class="small">${esc(x.mean[0] || "")}</span></a>`).join("")}</div></details>
    </section>`;
  };
  const headHTML = (sn) => { const c = CHAPTERS[sn - 1]; return c ? `<div class="ml mhead"><span class="ar">سُورَةُ ${c.ar}</span></div>` : `<div class="ml"></div>`; };
  $app.innerHTML = `<h1>Mushaf</h1>
  <p class="muted">Latihan mandiri dengan susunan baris Mushaf Madinah. <span class="mk-new">Kata merah</span> adalah kata yang <b>pertama kali muncul</b>: coba tebak artinya, lalu ketuk atau arahkan kursor untuk mengecek. Kata <b>hitam</b> sudah pernah muncul sebelumnya, artinya juga bisa dilihat dengan cara yang sama.</p>
  <div class="mnav">${nums.map((p) => `<a class="btn sm" href="#/mushaf?hal=${p}">Hal. ${p}</a>`).join("")}<span class="small muted">Uji coba: ${MUSHAF_MAX_PAGE} halaman pertama Juz 1</span></div>
  ${P.map(pageHTML).join("")}`;
  // sesuaikan ukuran huruf agar satu baris mushaf muat selebar halaman
  const fit = () => $app.querySelectorAll(".msheet").forEach((sh) => {
    sh.style.fontSize = "30px";
    let r = 1;
    sh.querySelectorAll(".ml").forEach((l) => { if (l.clientWidth) r = Math.max(r, l.scrollWidth / l.clientWidth); });
    sh.style.fontSize = Math.max(12, Math.floor(30 / r) - 0.5) + "px";
  });
  fit(); document.fonts?.ready.then(fit);
  if (!window.__mfit) { window.__mfit = true; addEventListener("resize", () => { if (location.hash.startsWith("#/mushaf")) fit(); }); }
  // popup arti
  let pop = document.getElementById("mpop");
  if (!pop) { pop = document.createElement("div"); pop.id = "mpop"; pop.className = "mpop"; pop.setAttribute("role", "tooltip"); document.body.append(pop); }
  let pinned = null;
  const show = (el) => {
    const { w, ids } = W[+el.dataset.i];
    pop.innerHTML = `<div class="ar mp-ar">${w[0]}</div><div class="mp-m">${esc(w[1])}</div>` + ids.map((id) => LEMMAS[id]).filter(Boolean).map((L) =>
      `<div class="small mp-l"><a href="#/kata/${L.id}" class="ar">${L.ar}</a> ${esc(L.mean.slice(0, 2).join("; "))} <span class="muted">· ${fmt(L.n)}×</span></div>`).join("");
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
  const h = q.get("hal"); if (h) document.getElementById("hal-" + h)?.scrollIntoView();
}

function notFound() { $app.innerHTML = `<div class="empty"><h1>Halaman tidak ditemukan</h1><a href="#/">Kembali ke beranda</a></div>`; }

// ---------- router ----------
async function route() {
  const [path, qs] = (AUTH_HASH.test(location.hash) ? "/" : location.hash.slice(1) || "/").split("?"); // sisa login: tampilkan beranda
  const q = new URLSearchParams(qs), parts = path.split("/").filter(Boolean);
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === (["kata", "akar"].includes(parts[0]) ? "kosakata" : parts[0] || "home")));
  leaveStudy();
  try {
    switch (parts[0]) {
      case undefined: await pageHome(); break;
      case "kosakata": pageVocab(q); break;
      case "kata": await pageLemma(+parts[1]); break;
      case "akar": parts[1] ? await pageRoot(decodeURIComponent(parts[1])) : await pageRoots(q); break;
      case "surah": parts[1] ? await pageSurah(+parts[1], q) : pageSurahList(); break;
      case "mushaf": await pageMushaf(q); break;
      case "latihan": await pageStudy(); break;
      case "statistik": await pageStats(); break;
      default: notFound();
    }
  } catch (e) { console.error(e); $app.innerHTML = `<div class="empty"><h1>Gagal memuat</h1><p class="muted">${esc(e.message)}</p></div>`; }
  if (!q.get("a") && !q.get("hal")) window.scrollTo(0, 0);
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
