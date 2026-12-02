// Masuk dengan email + PIN 4 angka, lalu sinkron progres latihan lewat Supabase (fungsi RPC di docs/login-pin.sql).
// Tanpa masuk aplikasi tetap jalan seperti biasa: progres hanya tersimpan di browser.
// Setelah masuk, progres disimpan ke server (satu baris per email) dan digabung dengan progres di perangkat lain,
// jadi tidak ada ulasan yang hilang.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import * as S from "./srs.js";

const OWNER = "kq.owner"; // email pemilik progres yang tersimpan di browser ini
const DIRTY = "kq.dirty"; // ada perubahan yang belum terkirim
const SYNCT = "kq.syncT"; // cap waktu progres akun saat terakhir sinkron
const SESI = "kq.sesi";   // {token, email}
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* mode privat */ } },
};

let user = null, status = "idle", timer = null, busy = null, opts = {};
// sisa alamat dari login lama (tautan email/Google); dibersihkan saat dimuat
export const AUTH_HASH = /^#(access_token|error)=|[#&](access_token|error_description)=/;
export const enabled = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
export const currentUser = () => user;
export const openLogin = () => { if (enabled()) openDialog(); };

// ---------- server ----------
async function rpc(fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (r.status === 404) throw new Error("Fitur masuk belum aktif di server.");
  if (!r.ok) throw new Error(`Server menolak permintaan (${r.status}).`);
  return r.json();
}

// Panggilan khusus admin (docs/admin.sql). Hasil cek admin disimpan per sesi.
let adminFor = null, adminOk = false;
export async function isAdmin() {
  if (!user) return false;
  if (adminFor === user.token) return adminOk;
  try { adminOk = (await rpc("admin_cek", { p_token: user.token })) === true; } catch { adminOk = false; }
  adminFor = user.token;
  return adminOk;
}
export async function adminRpc(fn, args = {}) {
  if (!user) throw new Error("Belum masuk.");
  return rpc(fn, { p_token: user.token, ...args });
}

// ---------- sinkron ----------
function sessionLost() {
  // token tidak berlaku lagi (mis. PIN diganti di perangkat lain): keluar di browser ini, progres tetap ada
  ls.set(SESI, null); user = null; setStatus("idle"); render();
  alert("Sesi masukmu sudah berakhir. Silakan masuk lagi dengan email dan PIN.");
}
let askedProfile = false; // ajakan melengkapi nama & HP cukup sekali per kunjungan
async function fetchRemote() {
  const j = await rpc("ambil_progres", { p_token: user.token });
  if (!j.ok) { if (j.err === "sesi") { sessionLost(); return undefined; } throw new Error(j.err); }
  if ("nama" in j && j.nama !== user.nama) { user.nama = j.nama; ls.set(SESI, JSON.stringify(user)); render(); }
  if (j.lengkap === false && !askedProfile) { askedProfile = true; setTimeout(() => openProfileDialog(true), 600); }
  return j.state ? opts.migrate(j.state) : null;
}
// Ambil progres akun, gabung dengan progres di browser, simpan ke keduanya.
async function syncNow({ first = false } = {}) {
  if (!user) return;
  while (busy) await busy;
  busy = (async () => {
    setStatus("saving");
    try {
      const remote = await fetchRemote();
      if (remote === undefined) return;
      let owner = ls.get(OWNER);
      if (owner && !owner.includes("@")) owner = null; // pemilik dari login lama (bukan email): anggap belum terhubung
      let local = S.st;
      // Akun tidak diubah perangkat lain sejak sinkron terakhir: progres di browser ini yang berlaku
      // (supaya "reset" atau hapus kartu tidak kembali lagi karena digabung).
      const fresh = owner === user.email && remote && (remote.t || 0) <= +(ls.get(SYNCT) || 0);
      if (owner && owner !== user.email) local = null; // progres milik akun lain: jangan dicampur
      else if (first && !owner && !S.isEmpty(local) && remote && !S.isEmpty(remote)) {
        const n = Object.keys(local.cards).length;
        if (!confirm(`Di browser ini ada progres ${n} kata yang belum terhubung ke akun.\nGabungkan ke akunmu?\n\nOK = gabungkan · Batal = pakai progres akun saja`)) local = null;
      }
      const merged = fresh ? local : !remote ? (local || S.blankState()) : local && !S.isEmpty(local) ? S.mergeStates(remote, local) : remote;
      S.setLocal(merged); ls.set(OWNER, user.email);
      const j = await rpc("simpan_progres", { p_token: user.token, p_state: S.st });
      if (!j.ok) { if (j.err === "sesi") return sessionLost(); throw new Error(j.err); }
      ls.set(DIRTY, null); ls.set(SYNCT, String(S.st.t || 0)); setStatus("ok");
    } catch (e) {
      console.warn("sinkron gagal", e); ls.set(DIRTY, "1"); setStatus("err");
    }
  })();
  try { await busy; } finally { busy = null; }
}
// Progres berubah (setiap menilai kartu, ubah pengaturan, dll.): kirim beberapa detik kemudian.
function queue() {
  if (!user) return;
  ls.set(DIRTY, "1"); setStatus("pending");
  clearTimeout(timer); timer = setTimeout(() => syncNow(), 2500);
}
const flush = () => { if (user && ls.get(DIRTY)) { clearTimeout(timer); syncNow(); } };

// ---------- masuk / keluar ----------
async function login(email, pin, daftar, nama, hp) {
  const j = await rpc("masuk", daftar ? { p_email: email, p_pin: pin, p_daftar: true, p_nama: nama, p_hp: hp } : { p_email: email, p_pin: pin, p_daftar: false });
  if (!j.ok) return j;
  user = { email: j.email, token: j.token, nama: j.nama || "" };
  ls.set(SESI, JSON.stringify(user));
  closeDialog(); render();
  await syncNow({ first: true }); opts.onChange?.();
  return j;
}
async function logout() {
  if (ls.get(DIRTY)) await syncNow();
  if (ls.get(DIRTY) && !confirm("Ada progres yang belum tersimpan ke akun (sedang offline?). Tetap keluar? Progres itu akan hilang dari browser ini.")) return;
  try { await rpc("keluar", { p_token: user.token }); } catch { /* tetap keluar di browser ini */ }
  user = null; S.setLocal(S.blankState()); ls.set(SESI, null); ls.set(OWNER, null); ls.set(DIRTY, null); ls.set(SYNCT, null);
  setStatus("idle"); render(); opts.onChange?.();
}

// ---------- tampilan ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const STATUS = {
  idle: ["", ""], ok: ["ok", "Progres tersimpan di akun"], pending: ["wait", "Menunggu disimpan…"],
  saving: ["wait", "Menyimpan…"], err: ["err", "Belum tersimpan (offline?). Dicoba lagi otomatis."],
};
function setStatus(s) { status = s; const el = document.querySelector(".acct-st"); if (el) { el.className = "acct-st " + STATUS[s][0]; el.textContent = STATUS[s][1]; } const d = document.querySelector(".acct-dot"); if (d) d.className = "acct-dot " + STATUS[s][0]; }
function render() {
  const slot = document.getElementById("acct");
  if (!slot) return;
  if (!enabled()) { slot.innerHTML = ""; return; }
  if (!user) {
    slot.innerHTML = `<button class="btn sm primary" type="button" id="acctIn">Masuk</button>`;
    slot.querySelector("#acctIn").onclick = () => openDialog();
    return;
  }
  slot.innerHTML = `
    <details class="acct-menu">
      <summary class="acct-btn" aria-label="Akun"><span>${esc((user.nama || user.email)[0].toUpperCase())}</span><i class="acct-dot ${STATUS[status][0]}"></i></summary>
      <div class="acct-pop">
        ${user.nama ? `<div class="acct-name"><b>${esc(user.nama)}</b></div>` : ""}<div class="acct-name small muted">${esc(user.email)}</div>
        <div class="acct-st ${STATUS[status][0]}">${STATUS[status][1]}</div>
        <button class="btn sm" type="button" id="acctSync">Sinkron sekarang</button>
        <button class="btn sm" type="button" id="acctProf">Ubah data diri</button>
        <button class="btn sm" type="button" id="acctPin">Ganti PIN</button>
        <button class="btn sm" type="button" id="acctOut">Keluar</button>
      </div>
    </details>`;
  slot.querySelector("#acctSync").onclick = () => syncNow();
  slot.querySelector("#acctPin").onclick = () => openPinDialog();
  slot.querySelector("#acctProf").onclick = () => openProfileDialog(false);
  slot.querySelector("#acctOut").onclick = () => logout();
}
document.addEventListener("click", (e) => { const d = document.querySelector(".acct-menu[open]"); if (d && !d.contains(e.target)) d.open = false; });

let dlg = null;
function closeDialog() { if (dlg?.open) dlg.close(); }
function dialog() {
  if (!dlg) { dlg = document.createElement("dialog"); dlg.className = "login"; document.body.append(dlg); }
  return dlg;
}
const pinField = (id, label) => `<label class="login-l" for="${id}">${label}</label>
  <input type="password" id="${id}" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" autocomplete="current-password" placeholder="••••" class="login-pin">`;
const jam = (iso) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const profFields = (nama = "", hp = "") => `
      <label class="login-l" for="pfNama">Nama</label>
      <input type="text" id="pfNama" required minlength="2" maxlength="80" placeholder="Nama lengkap" autocomplete="name" value="${esc(nama)}">
      <label class="login-l" for="pfHp">Nomor HP (WhatsApp)</label>
      <input type="tel" id="pfHp" required inputmode="tel" placeholder="08xxxxxxxxxx" autocomplete="tel" value="${esc(hp)}">`;
const hpOk = (h) => { h = h.replace(/[^0-9+]/g, "").replace(/^\+62/, "0").replace(/^62/, "0"); return /^0[0-9]{8,14}$/.test(h) || /^\+[0-9]{8,15}$/.test(h); };
const ERR = {
  email: "Format email belum benar.", pin: "PIN harus 4 angka.", nama: "Nama minimal 2 huruf.", hp: "Nomor HP belum benar (contoh: 081234567890).",
  salah: (j) => `PIN salah.${j.sisa ? ` Sisa ${j.sisa} percobaan sebelum dikunci 15 menit.` : " Akun dikunci 15 menit."}`,
  kunci: (j) => `Terlalu banyak percobaan. Coba lagi pukul ${jam(j.sampai)}.`,
};
function openDialog(tab = "in") {
  const d = dialog();
  d.innerHTML = `
    <form method="dialog" class="login-x"><button class="btn sm" aria-label="Tutup">✕</button></form>
    <div class="login-ar" lang="ar">معاني القرآن</div>
    <h2>Masuk ke Makna Qur'an</h2>
    <p class="muted">Simpan progres latihanmu, lalu lanjutkan dari HP maupun laptop.</p>
    <div class="seg login-tabs" role="tablist"><button type="button" data-t="in" role="tab">Masuk</button><button type="button" data-t="up" role="tab">Daftar baru</button></div>
    <form id="lgForm" class="login-f">
      <div id="lgUp">${profFields()}</div>
      <label class="login-l" for="lgEmail">Email</label>
      <input type="email" id="lgEmail" required placeholder="nama@email.com" autocomplete="email">
      ${pinField("lgPin", "PIN 4 angka")}
      <p class="small muted" id="lgPinHint">Buat PIN 4 angka sendiri dan <b>ingat baik-baik</b>, karena dipakai setiap kali masuk.</p>
      <button class="btn primary" type="submit" id="lgGo">Masuk</button>
    </form>
    <p class="login-msg small" id="lgMsg" role="status"></p>
    <p class="small muted">Tanpa masuk pun aplikasi tetap bisa dipakai; progres hanya tersimpan di browser ini.</p>`;
  const $ = (id) => d.querySelector("#" + id), msg = (t, err) => { $("lgMsg").textContent = t; $("lgMsg").classList.toggle("err", !!err); };
  const setTab = (t) => {
    tab = t; const up = t === "up";
    d.querySelectorAll(".login-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    $("lgUp").hidden = !up; $("lgPinHint").hidden = !up;
    $("pfNama").required = up; $("pfHp").required = up;
    $("lgGo").textContent = up ? "Daftar & masuk" : "Masuk";
    d.querySelector("h2").textContent = up ? "Daftar ke Makna Qur'an" : "Masuk ke Makna Qur'an";
    $("lgPin").autocomplete = up ? "new-password" : "current-password";
  };
  d.querySelector(".login-tabs").onclick = (e) => { const t = e.target.closest("button")?.dataset.t; if (t) { setTab(t); msg(""); } };
  $("lgForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("lgGo"), up = tab === "up";
    const email = $("lgEmail").value.trim(), pin = $("lgPin").value.trim(), nama = $("pfNama").value.trim(), hp = $("pfHp").value.trim();
    if (up && nama.length < 2) return msg(ERR.nama, true);
    if (up && !hpOk(hp)) return msg(ERR.hp, true);
    if (!/^\d{4}$/.test(pin)) return msg(ERR.pin, true);
    btn.disabled = true; msg("");
    try {
      const j = await login(email, pin, up, nama, hp);
      if (j.ok) return;
      if (j.err === "baru") { setTab("up"); return msg(`Email ${email.toLowerCase()} belum terdaftar. Lengkapi nama dan nomor HP untuk membuat akun.`, true); }
      const m = ERR[j.err]; msg(typeof m === "function" ? m(j) : m || "Gagal masuk.", true);
    } catch (er) { msg(er.message || "Tidak bisa terhubung. Periksa internet lalu coba lagi.", true); } finally { btn.disabled = false; }
  };
  setTab(tab);
  d.showModal();
}
// Lengkapi / ubah nama & nomor HP. ajak = true: ajakan untuk akun lama yang belum mengisi.
function openProfileDialog(ajak) {
  if (!user) return;
  const d = dialog();
  if (d.open) return;
  d.innerHTML = `
    <form method="dialog" class="login-x"><button class="btn sm" aria-label="Tutup">✕</button></form>
    <h2>${ajak ? "Lengkapi data dirimu" : "Ubah data diri"}</h2>
    <p class="muted">${ajak ? "Akunmu belum memiliki nama dan nomor HP. Isi sekali saja supaya kami bisa mengenalmu dan mengabarkan program belajar berikutnya." : esc(user.email)}</p>
    <form id="pfForm" class="login-f">${profFields(user.nama || "")}
      <button class="btn primary" type="submit" id="pfGo">Simpan</button>
      ${ajak ? `<button class="btn" type="button" id="pfLater">Nanti saja</button>` : ""}
    </form>
    <p class="login-msg small" id="pfMsg" role="status"></p>`;
  const $ = (id) => d.querySelector("#" + id), msg = (t, err) => { $("pfMsg").textContent = t; $("pfMsg").classList.toggle("err", !!err); };
  if ($("pfLater")) $("pfLater").onclick = () => d.close();
  $("pfForm").onsubmit = async (e) => {
    e.preventDefault();
    const nama = $("pfNama").value.trim(), hp = $("pfHp").value.trim();
    if (nama.length < 2) return msg(ERR.nama, true);
    if (!hpOk(hp)) return msg(ERR.hp, true);
    $("pfGo").disabled = true;
    try {
      const j = await rpc("ubah_profil", { p_token: user.token, p_nama: nama, p_hp: hp });
      if (j.ok) { user.nama = j.nama; ls.set(SESI, JSON.stringify(user)); render(); msg("Tersimpan. Terima kasih!"); setTimeout(closeDialog, 1200); }
      else msg(j.err === "sesi" ? "Sesi berakhir, silakan masuk lagi." : ERR[j.err] || "Gagal menyimpan.", true);
    } catch (er) { msg(er.message, true); } finally { $("pfGo").disabled = false; }
  };
  d.showModal();
}
function openPinDialog() {
  const d = dialog();
  d.innerHTML = `
    <form method="dialog" class="login-x"><button class="btn sm" aria-label="Tutup">✕</button></form>
    <h2>Ganti PIN</h2>
    <p class="muted">${esc(user.email)}</p>
    <form id="pnForm" class="login-f">
      ${pinField("pnOld", "PIN lama")}
      ${pinField("pnNew", "PIN baru (4 angka)")}
      <button class="btn primary" type="submit">Simpan PIN baru</button>
    </form>
    <p class="login-msg small" id="pnMsg" role="status"></p>`;
  const $ = (id) => d.querySelector("#" + id), msg = (t, err) => { $("pnMsg").textContent = t; $("pnMsg").classList.toggle("err", !!err); };
  $("pnForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.submitter, lama = $("pnOld").value.trim(), baru = $("pnNew").value.trim();
    if (!/^\d{4}$/.test(baru)) return msg("PIN baru harus 4 angka.", true);
    btn.disabled = true;
    try {
      const j = await rpc("ganti_pin", { p_token: user.token, p_lama: lama, p_baru: baru });
      if (j.ok) { msg("PIN berhasil diganti. Perangkat lain perlu masuk lagi dengan PIN baru."); $("pnForm").hidden = true; setTimeout(closeDialog, 2500); }
      else msg(j.err === "salah" ? "PIN lama salah." : j.err === "sesi" ? "Sesi berakhir, silakan masuk lagi." : "Gagal mengganti PIN.", true);
    } catch (er) { msg(er.message, true); } finally { btn.disabled = false; }
  };
  d.showModal();
}

// ---------- mulai ----------
// opts.migrate(state) -> state versi data terbaru; opts.onChange() dipanggil setelah progres berganti.
export async function initSync(o) {
  opts = o;
  if (AUTH_HASH.test(location.hash)) history.replaceState(null, "", location.pathname + "#/");
  if (!enabled()) return;
  // sesi login lama (Supabase Auth) tidak dipakai lagi
  try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); } catch { /* abaikan */ }
  S.onSave(queue);
  window.addEventListener("online", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); else if (user) syncNow(); });
  try { const s = JSON.parse(ls.get(SESI) || "null"); if (s?.token && s?.email) user = s; } catch { /* abaikan */ }
  render();
  if (user) { await syncNow(); opts.onChange?.(); }
}
