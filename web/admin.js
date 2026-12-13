// Halaman admin: pendaftar, keaktifan, dan progres tiap pengguna.
// Data diambil lewat fungsi Supabase di docs/admin.sql yang hanya menjawab bila sesi milik email admin.
import * as S from "./srs.js";
import { freqLevels } from "./levels.js";
import { adminRpc, isAdmin, currentUser } from "./sync.js";

const DAY = 864e5;
const daysAgo = (t) => (t ? Math.floor((Date.now() - new Date(t).getTime()) / DAY) : Infinity);
const tgl = (t) => (t ? new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—");
// tautan WhatsApp: 08xx → 628xx
const waLink = (hp) => `https://wa.me/${String(hp).replace(/[^0-9]/g, "").replace(/^0/, "62")}`;
const lalu = (t) => { const d = daysAgo(t); return d === Infinity ? "belum pernah" : d === 0 ? "hari ini" : d === 1 ? "kemarin" : `${d} hari lalu`; };

export async function pageAdmin(C) {
  const { app, LEMMAS, TOTAL_WORDS, fmt, pct, esc, getJSON, K } = C;
  if (!currentUser() || !(await isAdmin())) {
    app.innerHTML = `<div class="empty gate"><div class="gate-ic">🔒</div><h1>Admin</h1><p class="muted">Halaman ini hanya untuk admin. Masuk dengan email admin terlebih dahulu.</p></div>`;
    return;
  }
  app.innerHTML = `<h1>Admin</h1><p class="muted">Memuat data pendaftar…</p>`;
  const [j, M] = await Promise.all([adminRpc("admin_ringkas"), getJSON("data/modul.json")]);
  if (!j.ok) { app.innerHTML = `<h1>Admin</h1><p class="muted">Gagal memuat (${esc(j.err || "")}).</p>`; return; }
  const LV = freqLevels(LEMMAS, TOTAL_WORDS, M).levels;
  const lvIds = LV.map((lv) => new Set(lv.ids));
  const T = S.today();
  const U = j.users.map((u) => {
    const lulus = u.lulus || [];
    const cov = lulus.reduce((t, id) => t + (LEMMAS[id]?.n || 0), 0) / TOTAL_WORDS;
    const L1 = lulus.filter((id) => lvIds[0].has(id)).length;
    let lv = LV.findIndex((l, i) => lulus.filter((id) => lvIds[i].has(id)).length < l.ids.length);
    if (lv < 0) lv = LV.length - 1;
    const sk = u.sk && u.sk.d >= T - 1 ? u.sk.n : 0;
    return { ...u, nl: lulus.length, cov, L1, lv, sk };
  });
  const n = U.length, baru7 = U.filter((u) => daysAgo(u.dibuat) < 7).length;
  const aktif0 = U.filter((u) => daysAgo(u.diubah) === 0).length, aktif7 = U.filter((u) => daysAgo(u.diubah) < 7).length;
  // pendaftar per hari, 30 hari terakhir
  const perHari = Array.from({ length: 30 }, (_, i) => { const d = 29 - i; return { d, n: U.filter((u) => daysAgo(u.dibuat) === d).length }; });
  const maxH = Math.max(1, ...perHari.map((x) => x.n));

  app.innerHTML = `<h1>Admin</h1>
  <div class="adm-tabs" role="tablist"><button type="button" class="on" data-t="user">👥 Pengguna</button><button type="button" data-t="kor">✏️ Koreksi arti</button></div>
  <div id="t-user">
  <p class="muted">Data pendaftar (masuk dengan email + PIN). Pengunjung yang belum masuk tidak tercatat di sini; lihat trafiknya di Cloudflare Web Analytics.</p>
  <div class="grid stats">
    <div class="card stat"><div class="v">${fmt(n)}</div><div class="k">total pendaftar</div></div>
    <div class="card stat"><div class="v">${fmt(baru7)}</div><div class="k">pendaftar baru 7 hari</div></div>
    <div class="card stat"><div class="v">${fmt(aktif0)}</div><div class="k">aktif hari ini</div></div>
    <div class="card stat"><div class="v">${fmt(aktif7)}</div><div class="k">aktif 7 hari</div></div>
  </div>
  <div class="card adm-chart"><div class="card-h"><h2>Pendaftar per hari</h2><span class="muted small">30 hari terakhir</span></div>
    <div class="adm-bars">${perHari.map((x) => `<div class="adm-b" title="${x.d === 0 ? "hari ini" : x.d + " hari lalu"}: ${x.n} pendaftar"><span style="height:${(x.n / maxH) * 100}%"></span>${x.n ? `<i>${x.n}</i>` : ""}</div>`).join("")}</div>
    <div class="adm-ax small muted"><span>30 hari lalu</span><span>hari ini</span></div></div>
  <div class="card">
    <div class="card-h"><h2>Pengguna</h2><input id="aq" type="search" placeholder="Cari nama, email, atau HP…" autocomplete="off"></div>
    <div class="dscroll"><table class="dtbl adm-t"><thead><tr>
      <th data-k="nama">Nama</th><th data-k="email">Email</th><th data-k="hp">HP</th><th data-k="dibuat">Daftar</th><th data-k="diubah">Terakhir aktif</th><th data-k="nl">Kata lulus</th>
      <th data-k="cov">Paham</th><th data-k="lv">Level</th><th data-k="sk">🔥</th><th data-k="hari">Hari aktif</th><th data-k="poin">Poin</th></tr></thead>
      <tbody id="arows"></tbody></table></div>
  </div>
  <section class="card adm-det" id="adet" hidden></section>
  </div>
  <div id="t-kor" hidden></div>`;
  const $ = (id) => document.getElementById(id);
  let key = "diubah", dir = -1;
  const val = (u, k) => (k === "dibuat" || k === "diubah" ? (u[k] ? new Date(u[k]).getTime() : 0) : ["email", "nama", "hp"].includes(k) ? (u[k] || "").toLowerCase() : u[k] || 0);
  function render() {
    const q = $("aq").value.trim().toLowerCase();
    const rows = U.filter((u) => !q || `${u.email} ${u.nama || ""} ${u.hp || ""}`.toLowerCase().includes(q)).sort((a, b) => (val(a, key) > val(b, key) ? dir : val(a, key) < val(b, key) ? -dir : 0));
    $("arows").innerHTML = rows.map((u) => `<tr data-e="${esc(u.email)}">
      <td><a href="#" class="adm-e">${esc(u.nama || "(tanpa nama)")}</a></td><td>${esc(u.email)}</td><td>${u.hp ? `<a href="${waLink(u.hp)}" target="_blank" rel="noopener">${esc(u.hp)}</a>` : "—"}</td><td>${tgl(u.dibuat)}</td><td>${lalu(u.diubah)}</td>
      <td>${fmt(u.nl)}</td><td>${pct(u.cov)}</td><td>${u.nl ? `Level ${u.lv + 1}` : "—"}</td><td>${u.sk || ""}</td><td>${fmt(u.hari)}</td><td>${fmt(u.poin)}</td></tr>`).join("")
      || `<tr><td colspan="11" class="muted">Belum ada pendaftar.</td></tr>`;
    document.querySelectorAll(".adm-t th").forEach((th) => th.classList.toggle("on", th.dataset.k === key));
  }
  $("aq").oninput = render;
  document.querySelector(".adm-t thead").onclick = (e) => { const k = e.target.closest("th")?.dataset.k; if (!k) return; dir = k === key ? -dir : -1; key = k; render(); };
  $("arows").onclick = async (e) => {
    if (e.target.closest('a[target="_blank"]')) return; // tautan WhatsApp
    const tr = e.target.closest("tr[data-e]"); if (!tr) return; e.preventDefault();
    const u = U.find((x) => x.email === tr.dataset.e);
    $("adet").hidden = false; $("adet").innerHTML = `<p class="muted">Memuat detail ${esc(u.email)}…</p>`;
    $("adet").scrollIntoView({ behavior: "smooth", block: "start" });
    const d = await adminRpc("admin_detail", { p_email: u.email });
    const st = d.state || { cards: {}, days: {} };
    const pass = (id) => st.cards[id]?.q === 1;
    const days = Array.from({ length: 30 }, (_, i) => { const k = T - 29 + i; return { k, ...(st.days?.["d" + k] || { r: 0, n: 0, ok: 0 }) }; });
    const maxR = Math.max(1, ...days.map((x) => x.r));
    $("adet").innerHTML = `<div class="card-h"><h2>${esc(u.nama || u.email)}</h2><button class="btn sm" id="aclose" type="button">Tutup</button></div>
      <p class="small">${esc(u.email)}${u.hp ? ` · <a href="${waLink(u.hp)}" target="_blank" rel="noopener">WhatsApp ${esc(u.hp)}</a>` : " · nomor HP belum diisi"}</p>
      <p class="muted small">Daftar ${tgl(u.dibuat)} · terakhir aktif ${lalu(u.diubah)} · ${fmt(u.nl)} kata lulus (${fmt(u.dikuasai)} dikuasai) · paham ${pct(u.cov)} kata Al-Qur'an · ${fmt(u.poin)} poin</p>
      <h3>Level jalur paling sering</h3>
      <div class="lvtab">${LV.map((lv, i) => { const p = lv.ids.filter(pass).length; return `<div class="lv${p === lv.ids.length ? " ok" : ""}"><div class="lv-h"><b>Level ${i + 1}</b> <span>${esc(lv.nama)}</span></div>
        <div class="progress"><div style="width:${(p / lv.ids.length) * 100}%"></div></div><div class="small">${fmt(p)}/${fmt(lv.ids.length)} lulus</div></div>`; }).join("")}</div>
      <h3>Aktivitas 30 hari</h3>
      <div class="adm-bars">${days.map((x) => `<div class="adm-b" title="${new Date(S.dayStart(x.k)).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}: ${x.r} ulasan, ${x.n} kata baru"><span style="height:${(x.r / maxR) * 100}%"></span></div>`).join("")}</div>
      <div class="adm-ax small muted"><span>30 hari lalu</span><span>hari ini</span></div>`;
    $("aclose").onclick = () => { $("adet").hidden = true; };
  };
  render();
  document.querySelector(".adm-tabs").onclick = (e) => {
    const t = e.target.closest("button")?.dataset.t; if (!t) return;
    document.querySelectorAll(".adm-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    $("t-user").hidden = t !== "user"; $("t-kor").hidden = t !== "kor";
    if (t === "kor" && !$("t-kor").dataset.ok) { $("t-kor").dataset.ok = 1; koreksiUI(C, $("t-kor")); }
  };
}

// ---------- Koreksi arti kata dasar ----------
const HARAKAT = /[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g;
const polos = (t) => String(t || "").replace(HARAKAT, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");

async function koreksiUI(C, box) {
  const { LEMMAS, fmt, esc, K } = C;
  const byBw = new Map(LEMMAS.map((L) => [L.bw, L]));
  const tabs = (xs, on = "") => [["", "Semua", "كُلُّ الْكَلِمَاتِ"], ["i", "Isim", "اسْمٌ"], ["f", "Fi'il", "فِعْلٌ"], ["h", "Harf", "حَرْفٌ"]].map(([v, lab, ar]) =>
    `<button type="button" data-v="${v}"${v === on ? ' class="on"' : ""}><span class="kt-l">${lab} <span class="ar">${ar}</span></span><b class="kt-n">${fmt(v ? xs.filter((L) => L.k === v).length : xs.length)}</b><span class="kt-s">kata</span></button>`).join("");
  // Pencocokan pencarian: huruf Arab (tanpa harakat), arti sekarang/asli, latin, atau kode buckwalter.
  const cocok = (L, raw) => {
    const q = raw.trim().toLowerCase(); if (!q) return true;
    if (/[\u0600-\u06FF]/.test(q)) return polos(L.ar).includes(polos(q));
    return (L.tr || "").toLowerCase().includes(q) || L.bw.toLowerCase() === q ||
      L.mean.some((m) => m.toLowerCase().includes(q)) || (L.mean0 || []).some((m) => m.toLowerCase().includes(q));
  };
  box.innerHTML = `<p class="muted">Ubah arti kata dasar (bukan terjemah per kata di ayat). Perubahan langsung berlaku untuk semua pengguna
    dan tidak memengaruhi progres hafalan. Arti asli tetap tersimpan dan bisa dikembalikan kapan saja.</p>
    <div class="card"><div class="card-h"><h2>Daftar kata</h2><span class="muted small" id="kcount"></span></div>
      <div class="kor-tabs" id="kk" role="group" aria-label="Kelas kata">${tabs(LEMMAS)}</div>
      <div class="toolbar"><input id="kq" type="search" placeholder="Cari kata Arab atau arti… (mis. قلب, hati)" autocomplete="off"></div>
      <div id="kres"></div>
      <div class="row" style="justify-content:center;margin-top:10px"><button id="kmore" class="btn" type="button">Tampilkan lebih banyak</button></div></div>
    <section class="card kor-ed" id="ked" hidden></section>
    <div class="card"><div class="card-h"><h2>Sudah dikoreksi</h2><span class="muted small" id="kn"></span></div>
      <div class="kor-tabs" id="dk" role="group" aria-label="Kelas kata (sudah dikoreksi)">${tabs([])}</div>
      <div class="toolbar"><input id="dq" type="search" placeholder="Cari kata yang sudah dikoreksi (Arab atau arti)…" autocomplete="off"></div>
      <div id="klist"><p class="muted">Memuat…</p></div></div>`;
  const $ = (id) => document.getElementById(id);
  let daftar = [];
  const row = (L, extra = "") => `<tr data-bw="${esc(L.bw)}"><td class="ar dar">${L.ar}</td><td>${esc(L.mean.join("; "))}${L.koreksi ? ' <span class="pill">dikoreksi</span>' : ""}</td>
    <td class="muted">${fmt(L.n)}×</td>${extra}<td><button type="button" class="btn sm">Ubah</button></td></tr>`;

  async function muatDaftar() {
    const j = await adminRpc("admin_koreksi_daftar").catch((e) => ({ ok: false, err: e.message }));
    if (!j.ok) { $("klist").innerHTML = `<p class="muted">Gagal memuat (${esc(j.err || "")}). Sudahkah docs/koreksi.sql dijalankan di Supabase?</p>`; return; }
    daftar = j.list.map((d) => ({ d, L: byBw.get(d.bw) })).filter((x) => x.L);
    $("dk").innerHTML = tabs(daftar.map((x) => x.L), dKelas);
    tampilDaftar();
  }
  let dKelas = "";
  function tampilDaftar() {
    const xs = daftar.filter(({ L }) => (!dKelas || L.k === dKelas) && cocok(L, $("dq").value));
    $("kn").textContent = xs.length === daftar.length ? `${fmt(daftar.length)} kata` : `${fmt(xs.length)} dari ${fmt(daftar.length)} kata`;
    $("klist").innerHTML = !daftar.length ? `<p class="muted">Belum ada koreksi.</p>` : !xs.length ? `<p class="muted">Tidak ditemukan.</p>`
      : `<div class="dscroll"><table class="dtbl kor-t"><thead><tr><th>Kata</th><th>Arti sekarang</th><th>×</th><th>Arti asli</th><th>Diubah</th><th></th></tr></thead><tbody>${
        xs.map(({ d, L }) => row(L, `<td class="muted">${esc((L.mean0 || []).join("; "))}</td><td class="muted small">${tgl(d.diubah)}</td>`)).join("")}</tbody></table></div>`;
  }
  // Daftar kata: default semua kata, urut seperti Kosakata (paling sering dulu); bisa disaring kelas kata & dicari.
  let kelas = "", batas = 100;
  function cari() {
    const hasil = LEMMAS.filter((L) => (!kelas || L.k === kelas) && cocok(L, $("kq").value));
    $("kcount").textContent = `${fmt(hasil.length)} kata`;
    $("kres").innerHTML = hasil.length ? `<div class="dscroll"><table class="kor-list"><thead><tr><th title="Peringkat di daftar ini"><span class="kl-wide">Peringkat</span><span class="kl-narrow">#</span></th><th title="Nomor urut kata di seluruh Al-Qur'an (paling sering = 1)">No.</th><th>Kata</th><th>Arti</th><th class="num">Muncul</th><th></th></tr></thead><tbody>${
      hasil.slice(0, batas).map((L, i) => `<tr data-bw="${esc(L.bw)}"><td><span class="kl-rk${i < 3 ? " top" : ""}">${fmt(i + 1)}</span></td><td><span class="kl-no">${fmt(L.id + 1)}</span></td>
        <td class="kl-ar"><a class="ar" href="#/kata/${L.id}" target="_blank" rel="noopener">${L.ar}</a></td>
        <td class="kl-m"><span>${esc(L.mean.join("; "))}</span>${L.koreksi ? ' <span class="pill kl-k">dikoreksi</span>' : ""}<small>${esc(L.jenis?.[0] || "")}<span class="kl-narrow"> · No. ${fmt(L.id + 1)} · ${fmt(L.n)}×</span></small></td>
        <td class="num kl-n">${fmt(L.n)}×</td><td><button type="button" class="btn sm">Ubah</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Tidak ditemukan.</p>`;
    $("kmore").style.display = hasil.length > batas ? "" : "none";
  }
  function ubah(bw) {
    const L = byBw.get(bw), ed = $("ked");
    ed.hidden = false;
    ed.innerHTML = `<div class="card-h"><h2><span class="ar dar">${L.ar}</span> <span class="muted small">No. ${fmt(L.id + 1)} · ${fmt(L.n)}× · ${esc(L.jenis?.[0] || "")}</span></h2>
        <a class="btn sm" href="#/kata/${L.id}" target="_blank" rel="noopener">Lihat kata ↗</a></div>
      <label class="kor-f"><b>Arti</b> <span class="muted small">satu arti per baris; baris pertama dipakai sebagai jawaban latihan</span>
        <textarea id="km" rows="3">${esc(L.mean.join("\n"))}</textarea></label>
      <div class="small muted">Arti asli: ${esc((L.mean0 || []).join("; "))}</div>
      <label class="kor-f"><b>Catatan</b> <span class="muted small">opsional, tampil di penjelasan kata</span>
        <textarea id="kc" rows="3">${esc(L.catatan || "")}</textarea></label>
      ${L.catatan0 ? `<div class="small muted">Catatan asli: ${esc(L.catatan0)}</div>` : ""}
      <div class="row"><button type="button" class="btn primary" id="ks">Simpan</button>
        ${L.koreksi ? `<button type="button" class="btn" id="kr">Kembalikan ke asli</button>` : ""}
        <button type="button" class="btn" id="kx">Batal</button><span class="small" id="kmsg"></span></div>`;
    ed.scrollIntoView({ behavior: "smooth", block: "start" });
    const kirim = async (m, c) => {
      $("kmsg").textContent = "Menyimpan…";
      const j = await adminRpc("admin_koreksi_simpan", { p_bw: bw, p_mean: m, p_catatan: c }).catch((e) => ({ ok: false, err: e.message }));
      if (!j.ok) { $("kmsg").textContent = `Gagal: ${j.err}`; return; }
      K.setOne(LEMMAS, bw, m || c ? { m, c } : null);
      ed.hidden = true; cari(); muatDaftar();
    };
    $("ks").onclick = () => {
      const m = $("km").value.split(/\n|;/).map((x) => x.trim()).filter(Boolean);
      if (!m.length) { $("kmsg").textContent = "Arti tidak boleh kosong."; return; }
      const c = $("kc").value.trim();
      const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      kirim(sama(m, L.mean0) ? null : m, c === (L.catatan0 || "") ? null : c || null);
    };
    if ($("kr")) $("kr").onclick = () => { if (confirm("Kembalikan arti dan catatan kata ini ke aslinya?")) kirim(null, null); };
    $("kx").onclick = () => { ed.hidden = true; };
  }
  let t; $("kq").oninput = () => { clearTimeout(t); t = setTimeout(() => { batas = 100; cari(); }, 150); };
  $("kk").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; kelas = b.dataset.v; batas = 100;
    $("kk").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); cari(); };
  let t2; $("dq").oninput = () => { clearTimeout(t2); t2 = setTimeout(tampilDaftar, 150); };
  $("dk").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; dKelas = b.dataset.v;
    $("dk").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); tampilDaftar(); };
  $("kmore").onclick = () => { batas += 200; cari(); };
  cari();
  box.onclick = (e) => { const b = e.target.closest("tr[data-bw] button.btn"); if (b) ubah(b.closest("tr").dataset.bw); };
  muatDaftar();
}
