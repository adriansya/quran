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
  const { app, LEMMAS, TOTAL_WORDS, fmt, pct, esc, getJSON } = C;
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
  <section class="card adm-det" id="adet" hidden></section>`;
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
}
