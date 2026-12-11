// Unsur permainan (gamifikasi): poin, HUD di bilah atas, cincin progres, konfeti, dan teks melayang.
// Semua dihitung dari data progres yang sudah ada (tidak menambah data baru yang disimpan).
import * as S from "./srs.js";

export const POIN_BENAR = 10; // tiap jawaban benar
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n) => n.toLocaleString("id-ID");

// Poin = jawaban benar × 10, dijumlah dari catatan harian.
export function poin() {
  let t = 0;
  for (const d of Object.values(S.st.days || {})) t += (d.ok || 0) * POIN_BENAR;
  return t;
}
export const poinHariIni = () => (S.dayRec().ok || 0) * POIN_BENAR;

// Chip 🔥 hari beruntun dan ⭐ poin di bilah atas.
export function updateHud() {
  const el = document.getElementById("hud");
  if (!el) return;
  const sk = S.streak(), p = poin();
  el.innerHTML = `<span class="hud-c fire${sk ? "" : " off"}" title="Hari beruntun"><span aria-hidden="true">🔥</span><b>${sk}</b></span>` +
    `<span class="hud-c star" title="Poin (jawaban benar × ${POIN_BENAR})"><span aria-hidden="true">⭐</span><b>${fmt(p)}</b></span>`;
}

// Cincin progres SVG. p = 0..1
export function ring(p, { size = 120, stroke = 12, cls = "", label = "", sub = "" } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p));
  return `<div class="ring ${cls}" style="width:${size}px;height:${size}px" role="img" aria-label="${Math.round(v * 100)}%">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <div class="ring-in">${label}${sub ? `<small>${sub}</small>` : ""}</div></div>`;
}

// Konfeti ringan tanpa library. from: elemen asal (default tengah layar).
const COLORS = ["#0f7a5c", "#d6a63e", "#ecc56c", "#3fbf93", "#c27a2c", "#2b639e"];
export function confetti(from, n = 28) {
  if (reduce()) return;
  const r = from?.getBoundingClientRect?.() || { left: innerWidth / 2 - 1, top: innerHeight / 3, width: 2, height: 2 };
  const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
  const box = document.createElement("div");
  box.className = "confetti";
  for (let i = 0; i < n; i++) {
    const s = document.createElement("i"), a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 140;
    s.style.left = x0 + "px"; s.style.top = y0 + "px";
    s.style.background = COLORS[i % COLORS.length];
    s.style.setProperty("--dx", Math.cos(a) * d + "px");
    s.style.setProperty("--dy", Math.sin(a) * d - 60 + "px");
    s.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
    s.style.animationDelay = Math.random() * 80 + "ms";
    if (i % 3 === 0) s.style.borderRadius = "50%";
    box.append(s);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1400);
}

// Teks kecil yang melayang naik (mis. "+10").
export function floatText(from, text, cls = "") {
  if (!from) return;
  const r = from.getBoundingClientRect(), t = document.createElement("div");
  t.className = "floaty " + cls; t.textContent = text;
  t.style.left = r.left + r.width / 2 + "px"; t.style.top = r.top + "px";
  document.body.append(t);
  setTimeout(() => t.remove(), 1100);
}

// Ikon level (urut jalur paling sering) dan ikon juz.
export const LEVEL_IC = ["🌱", "🌿", "🌳", "⛰️", "🏆"];
// Jalur urut mushaf: 30 level (satu per juz), ikon bertahap dari tunas → bunga → pohon → buah → puncak → piala.
export const JUZ_IC = ["🌱", "🌿", "☘️", "🍀", "🪴", "🌾", "🌷", "🌼", "🌸", "🌻", "🌹", "💐", "🎋", "🌲", "🌳",
  "🌴", "🍏", "🍎", "🍐", "🍊", "🍇", "🍒", "🌄", "⛰️", "🏔️", "🌙", "⭐", "🌟", "👑", "🏆"];
export const levelIcon = (i, src = "freq") => (src === "freq" ? LEVEL_IC[i] || "⭐" : JUZ_IC[i] || "📖");
