// Dashboard analitik kosakata Al-Qur'an (Beranda). Grafik SVG/HTML murni, tanpa library.
// Prinsip: satu sumbu per grafik, warna mengikuti entitas (isim/fi'il/harf selalu sama),
// label angka selektif, tooltip saat hover/fokus, dan tabel data untuk setiap grafik.

import { freqLevels } from "./levels.js";

let C, tipEl;
const KELAS = [
  { k: "i", lat: "Isim", ar: "اسْمٌ", id: "kata benda", s: "s1" },
  { k: "f", lat: "Fi'il", ar: "فِعْلٌ", id: "kata kerja", s: "s2" },
  { k: "h", lat: "Harf", ar: "حَرْفٌ", id: "kata tugas", s: "s3" },
];

// ---------- util ----------
const el = (tag, attrs = {}, kids = []) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") n.textContent = v;
    else if (k === "html") n.innerHTML = v; // hanya untuk markup buatan sendiri, bukan data
    else n.setAttribute(k, v);
  }
  for (const c of [].concat(kids)) if (c) n.append(c);
  return n;
};
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
const pct1 = (x) => (x * 100).toFixed(1).replace(".", ",") + "%";
const pct0 = (x) => Math.round(x * 100) + "%";
const compact = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",") + " rb" : String(n));

// Tooltip bersama. Isi lewat textContent (data bisa berasal dari luar).
function tip(evt, title, rows) {
  if (!tipEl) { tipEl = el("div", { class: "dtip", role: "tooltip" }); document.body.append(tipEl); }
  tipEl.replaceChildren(el("div", { class: "dtip-t", text: title }),
    ...rows.map(([v, k, sw]) => el("div", { class: "dtip-r" }, [sw ? el("i", { class: "dtip-k " + sw }) : null, el("b", { text: v }), el("span", { text: " " + k })])));
  tipEl.style.display = "block";
  const r = evt.currentTarget?.getBoundingClientRect?.();
  const x = evt.clientX ?? (r ? r.left + r.width / 2 : 0), y = evt.clientY ?? (r ? r.top : 0);
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.min(Math.max(8, x + 14), innerWidth - w - 8) + "px";
  tipEl.style.top = Math.max(8, y - h - 12) + "px";
}
const untip = () => { if (tipEl) tipEl.style.display = "none"; };
function hover(node, fn) {
  node.setAttribute("tabindex", "0");
  node.addEventListener("pointermove", fn); node.addEventListener("focus", fn);
  node.addEventListener("pointerleave", untip); node.addEventListener("blur", untip);
}

function card(title, sub, body, table, wide) {
  const c = el("section", { class: "dcard" + (wide ? " wide" : "") }, [
    el("h3", { text: title }), sub ? el("p", { class: "dsub", html: sub }) : null, body,
  ]);
  if (table) {
    const t = el("table", { class: "dtbl" });
    t.append(el("thead", {}, el("tr", {}, table.head.map((h) => el("th", { text: h })))));
    const tb = el("tbody");
    for (const r of table.rows) tb.append(el("tr", {}, r.map((v) => el("td", { text: v }))));
    t.append(tb);
    c.append(el("details", { class: "dtable" }, [el("summary", { text: "Lihat tabel" }), el("div", { class: "dscroll" }, t)]));
  }
  return c;
}

// ---------- komponen grafik ----------
// Batang horizontal berurutan (satu warna). rows: {label, labelAr?, value, note?, href?}
function hbars(rows, fmtv, opts = {}) {
  const max = Math.max(...rows.map((r) => r.value));
  const box = el("div", { class: "hbars" + (opts.ar ? " ar-labels" : "") });
  for (const r of rows) {
    const lab = opts.stack
      ? el("div", { class: "hb-l stack" }, [el("span", { class: "hb-main", text: r.label }), el("span", { class: "ar hb-sub", text: r.labelAr || "" })])
      : el("div", { class: "hb-l" }, [r.labelAr ? el("span", { class: "ar", text: r.labelAr }) : null, el("span", { class: "hb-t", text: r.label })]);
    const bar = el("div", { class: "hb-bar " + (opts.cls || "s1") });
    bar.style.width = `calc(${Math.max(0.015, r.value / max).toFixed(4)} * (100% - 60px))`;
    const track = el(r.href ? "a" : "div", r.href ? { class: "hb-track", href: r.href } : { class: "hb-track" }, [bar, el("span", { class: "hb-v", text: fmtv(r.value) })]);
    hover(track, (e) => tip(e, r.tipTitle || r.label, r.tip || [[fmtv(r.value), ""]]));
    box.append(el("div", { class: "hb-row" }, [lab, track]));
  }
  return box;
}

// Donat: satu keseluruhan dibagi ≤ 4 bagian, persen di dalam cincin, angka total di tengah.
function donut(parts, total, center, sub, fmtv) {
  const S = 200, R = 80, W = 34, c = 2 * Math.PI * R;
  const s = svg("svg", { viewBox: `0 0 ${S} ${S}`, class: "donut", role: "img", "aria-label": parts.map((p) => `${p.label} ${pct1(p.value / total)}`).join(", ") });
  s.append(svg("circle", { class: "dn-bg", cx: S / 2, cy: S / 2, r: R, "stroke-width": W }));
  let off = 0;
  for (const p of parts) {
    const f = p.value / total, len = Math.max(0, f * c - 3);
    const g = svg("g", { class: "dn-seg" });
    g.append(svg("circle", { class: "dn " + p.s, cx: S / 2, cy: S / 2, r: R, "stroke-width": W, "stroke-dasharray": `${len} ${c - len}`, "stroke-dashoffset": -off, transform: `rotate(-90 ${S / 2} ${S / 2})` }));
    if (f >= 0.06) {
      const a = ((off + (f * c) / 2) / c) * 2 * Math.PI - Math.PI / 2;
      const t = svg("text", { class: "dn-v", x: S / 2 + Math.cos(a) * R, y: S / 2 + Math.sin(a) * R + 5, "text-anchor": "middle" }); t.textContent = pct0(f); g.append(t);
    }
    hover(g, (e) => tip(e, p.label, [[fmtv(p.value), p.unit || ""], [pct1(f), "dari total"]]));
    s.append(g); off += f * c;
  }
  const t1 = svg("text", { class: "dn-c", x: S / 2, y: S / 2 + 2, "text-anchor": "middle" }); t1.textContent = center;
  const t2 = svg("text", { class: "dn-cs", x: S / 2, y: S / 2 + 22, "text-anchor": "middle" }); t2.textContent = sub;
  s.append(t1, t2);
  return s;
}
function legend(items) {
  return el("div", { class: "dleg" }, items.map((it) => el("span", {}, [el("i", { class: "sw " + it.s }), document.createTextNode(it.label)])));
}

// Kolom vertikal (SVG). cols: {label, value, cls?, tip}
function columns(cols, opts) {
  const W = opts.w || 640, H = opts.h || 220, PL = 40, PR = 8, PT = 18, PB = 30;
  const max = opts.max || niceMax(Math.max(...cols.map((c) => c.value)));
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "dchart", role: "img", "aria-label": opts.aria });
  const iw = W - PL - PR, ih = H - PT - PB, band = iw / cols.length, bw = Math.min(24, band * 0.62);
  const y = (v) => PT + ih - (v / max) * ih;
  for (const t of ticks(max)) {
    s.append(svg("line", { class: "grid", x1: PL, x2: W - PR, y1: y(t), y2: y(t) }));
    const tx = svg("text", { class: "tick", x: PL - 8, y: y(t) + 4, "text-anchor": "end" }); tx.textContent = opts.fmtTick ? opts.fmtTick(t) : compact(t); s.append(tx);
  }
  s.append(svg("line", { class: "axis", x1: PL, x2: W - PR, y1: y(0), y2: y(0) }));
  cols.forEach((c, i) => {
    const cx = PL + band * i + band / 2, top = y(c.value), hgt = Math.max(0, y(0) - top);
    const g = svg("g", { class: "col" });
    g.append(svg("rect", { class: "hit", x: cx - band / 2, y: PT, width: band, height: ih }));
    g.append(svg("path", { class: "bar " + (c.cls || "s1"), d: roundTop(cx - bw / 2, top, bw, hgt, Math.min(4, hgt)) }));
    if (opts.labelIf ? opts.labelIf(c, i) : false) {
      const tv = svg("text", { class: "val", x: cx, y: top - 6, "text-anchor": "middle" }); tv.textContent = opts.fmt(c.value); g.append(tv);
    }
    if (!opts.xEvery || i % opts.xEvery === 0 || i === cols.length - 1) {
      const tl = svg("text", { class: "tick", x: cx, y: H - 10, "text-anchor": "middle" }); tl.textContent = c.label; g.append(tl);
    }
    hover(g, (e) => tip(e, c.tipTitle || c.label, c.tip));
    s.append(g);
  });
  return s;
}
const roundTop = (x, y, w, h, r) => (h <= 0 ? "" : `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`);
function niceMax(v) { const p = 10 ** Math.floor(Math.log10(v)); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p; return 10 * p; }
function ticks(max) { const st = niceMax(max / 4); return [0, st, st * 2, st * 3, st * 4].filter((t) => t <= max + 1e-9); }

// Kurva cakupan: sumbu x logaritmik (1 … semua kata dasar), crosshair + tooltip.
function coverageChart(cum, LV) {
  const narrow = innerWidth < 600;
  const N = cum.length, W = narrow ? 380 : 640, H = narrow ? 240 : 260, PL = 40, PR = 14, PT = 16, PB = 34;
  const lx = (n) => PL + (Math.log10(n) / Math.log10(N)) * (W - PL - PR), y = (v) => PT + (1 - v) * (H - PT - PB);
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "dchart", role: "img", "aria-label": "Kurva cakupan: persentase kata Al-Qur'an yang tercakup oleh N kata dasar teratas" });
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    s.append(svg("line", { class: "grid", x1: PL, x2: W - PR, y1: y(t), y2: y(t) }));
    const tx = svg("text", { class: "tick", x: PL - 8, y: y(t) + 4, "text-anchor": "end" }); tx.textContent = Math.round(t * 100) + "%"; s.append(tx);
  }
  s.append(svg("line", { class: "axis", x1: PL, x2: W - PR, y1: y(0), y2: y(0) }));
  for (const n of [1, 10, 100, 1000, N]) {
    const tx = svg("text", { class: "tick", x: lx(n), y: H - 12, "text-anchor": n === N ? "end" : "middle" }); tx.textContent = n === N ? C.fmt(N) : C.fmt(n); s.append(tx);
  }
  let d = "";
  for (let n = 1; n <= N; n = n < 50 ? n + 1 : Math.ceil(n * 1.04)) d += `${d ? "L" : "M"}${lx(n).toFixed(1)},${y(cum[n - 1]).toFixed(1)}`;
  d += `L${lx(N).toFixed(1)},${y(1).toFixed(1)}`;
  s.append(svg("path", { class: "area s1", d: `${d}L${lx(N)},${y(0)}L${lx(1)},${y(0)}Z` }));
  s.append(svg("path", { class: "line s1", d }));
  // titik level jalur belajar (70+, 80+, 90+, 95+): total kata kumulatif → cakupan
  for (const lv of LV.filter((l) => !/Bonus/.test(l.nama))) {
    const cx = lx(lv.tot), cy = y(lv.cum), last = lv === LV[LV.length - 1];
    s.append(svg("circle", { class: "dot s1", cx, cy, r: 4.5 }));
    const t = svg("text", { class: "val", x: cx + (last ? -8 : -6), y: cy - 10, "text-anchor": "end" });
    t.textContent = `${lv.label} · ${C.fmt(lv.tot)}`; s.append(t);
  }
  const xh = svg("line", { class: "xhair", y1: PT, y2: y(0), x1: 0, x2: 0, visibility: "hidden" }), hd = svg("circle", { class: "dot s1", r: 5, visibility: "hidden" });
  const hit = svg("rect", { class: "hit", x: PL, y: PT, width: W - PL - PR, height: H - PT - PB, tabindex: "0" });
  s.append(xh, hd, hit);
  const at = (n) => {
    n = Math.max(1, Math.min(N, Math.round(n)));
    xh.setAttribute("x1", lx(n)); xh.setAttribute("x2", lx(n)); hd.setAttribute("cx", lx(n)); hd.setAttribute("cy", y(cum[n - 1]));
    xh.setAttribute("visibility", "visible"); hd.setAttribute("visibility", "visible");
    return n;
  };
  let kn = 160;
  const show = (e, n) => tip(e, `Hafal ${C.fmt(n)} kata`, [[pct0(cum[n - 1]), "kata Al-Qur'an dikenali"], [C.fmt(C.LEMMAS[n - 1].n) + "×", `kata ke-${C.fmt(n)} (${C.LEMMAS[n - 1].ar}) muncul`]]);
  hit.addEventListener("pointermove", (e) => {
    const r = s.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
    kn = at(10 ** (((px - PL) / (W - PL - PR)) * Math.log10(N))); show(e, kn);
  });
  hit.addEventListener("focus", (e) => { at(kn); show(e, kn); });
  hit.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); kn = at(e.key === "ArrowRight" ? kn * 1.15 + 1 : kn / 1.15); show(e, kn); }
  });
  const off = () => { untip(); xh.setAttribute("visibility", "hidden"); hd.setAttribute("visibility", "hidden"); };
  hit.addEventListener("pointerleave", off); hit.addEventListener("blur", off);
  return s;
}

export async function renderDashboard(root, ctx) {
  C = ctx;
  const L = C.LEMMAS, T = C.TOTAL_WORDS;
  const [ST, R, MD, OCC, CH] = await Promise.all([C.getJSON("data/stats.json"), C.roots(), C.getJSON("data/modul.json"), C.getJSON("data/occ.json"), C.getJSON("data/chapters.json")]);
  const LV = freqLevels(L, T, MD).levels;
  const cum = []; let acc = 0;
  for (const x of L) { acc += x.n; cum.push(acc / T); }
  const hapax = L.filter((x) => x.n === 1).length;

  // Ringkasan + angka utama
  const head = el("div", { class: "dhead" }, [
    el("div", { class: "kpis" }, [
      ["Kata (kemunculan)", C.fmt(C.WORDS), `+ ${C.fmt(T - C.WORDS)} huruf menempel · ${C.fmt(ST.verses)} ayat`],
      ["Bentuk kata berbeda", C.fmt(ST.forms), "dengan imbuhan & i'rab"],
      ["Kata dasar", C.fmt(L.length), `${C.fmt(R.length)} akar kata`],
      ["Muncul sekali saja", C.fmt(hapax), `${pct0(hapax / L.length)} dari kata dasar (hapax)`],
    ].map(([k, v, s]) => el("div", { class: "kpi" }, [el("div", { class: "kpi-k", text: k }), el("div", { class: "kpi-v", text: v }), el("div", { class: "kpi-s", text: s })]))),
  ]);

  // 1. Kurva cakupan
  const covRows = LV.map((l, i) => [`Level ${i + 1} · ${l.nama}`, C.fmt(l.tot), l.label]);
  const c1 = card("Berapa kata yang perlu dihafal?",
    `Kabar baiknya: <b>tidak perlu menghafal semua kata</b>. Ada kata-kata yang muncul berulang-ulang di hampir setiap halaman, jadi hafalan di awal langsung terasa manfaatnya. Cukup <b>${C.fmt(LV[0].tot)} kata</b>, kamu sudah mengenali <b>70%+</b> kata Al-Qur'an. Setelah itu tinggal menambah sedikit demi sedikit sampai 95%+. Garis di bawah menunjukkan perjalanannya: naik cepat di awal, lalu makin landai. <b>Langkah pertama adalah yang paling berharga, ayo mulai!</b>`,
    coverageChart(cum, LV), { head: ["Level", "Total kata", "Kata Al-Qur'an dikenali"], rows: covRows }, true);

  // 2. Kelompok frekuensi (ordinal): banyaknya kata dasar vs porsi kemunculan
  const bands = [[1, 1, "1×"], [2, 4, "2–4"], [5, 9, "5–9"], [10, 49, "10–49"], [50, 99, "50–99"], [100, 1e9, "≥100"]];
  const bd = bands.map(([a, b, lab], i) => {
    const xs = L.filter((x) => x.n >= a && x.n <= b);
    return { label: lab, lem: xs.length, tok: xs.reduce((t, x) => t + x.n, 0), q: "q" + [1, 2, 3, 3, 4, 5][i] };
  });
  const twin = el("div", { class: "twin" }, [
    el("div", {}, [el("div", { class: "twin-h", text: "Banyaknya kata dasar" }),
      columns(bd.map((b) => ({ label: b.label, value: b.lem, cls: b.q, tip: [[C.fmt(b.lem), "kata dasar"], [pct1(b.lem / L.length), "dari semua kata dasar"]] })),
        { aria: "Banyaknya kata dasar per kelompok frekuensi", fmt: C.fmt, labelIf: () => true, w: 380, h: 250 })]),
    el("div", {}, [el("div", { class: "twin-h", text: "Porsi kemunculan dalam Al-Qur'an" }),
      columns(bd.map((b) => ({ label: b.label, value: b.tok / T, cls: b.q, tip: [[pct1(b.tok / T), "kata Al-Qur'an"], [C.fmt(b.tok), "kemunculan"]] })),
        { aria: "Porsi kemunculan per kelompok frekuensi", fmt: pct0, fmtTick: (t) => pct0(t), max: 0.7, labelIf: () => true, w: 380, h: 250 })]),
  ]);
  const big = bd[bd.length - 1].lem, bigTok = bd[bd.length - 1].tok;
  const c2 = card("Sedikit kata, sangat sering muncul",
    `Kata dasar dikelompokkan menurut frekuensinya. Hanya <b>${C.fmt(big)}</b> kata dasar yang muncul ≥ 100 kali, tetapi semuanya menyumbang <b>${pct0(bigTok / T)}</b> kata Al-Qur'an. Sebaliknya, <b>${C.fmt(bd[0].lem)}</b> kata dasar hanya muncul sekali.`,
    twin, { head: ["Frekuensi", "Kata dasar", "% kata dasar", "Kemunculan", "% kata Al-Qur'an"], rows: bd.map((b) => [b.label, C.fmt(b.lem), pct1(b.lem / L.length), C.fmt(b.tok), pct1(b.tok / T)]) }, true);

  // 3. Isim / fi'il / harf: dua batang tersegmen
  const kel = KELAS.map((k) => {
    const xs = L.filter((x) => x.k === k.k);
    return { ...k, label: `${k.lat} (${k.id})`, lem: xs.length, tok: xs.reduce((t, x) => t + x.n, 0) };
  });
  const harf = kel[2];
  const c3 = card("Isim, fi'il, dan harf",
    `Harf hanya <b>${C.fmt(harf.lem)}</b> kata dasar (${pct1(harf.lem / L.length)}), tetapi mengisi <b>${pct0(harf.tok / T)}</b> teks Al-Qur'an. Menguasai harf dan dhamir yang sedikit itu membuka banyak ayat.`,
    el("div", {}, [
      el("div", { class: "donuts" }, [
        el("figure", {}, [donut(kel.map((x) => ({ ...x, value: x.lem, unit: "kata dasar" })), L.length, C.fmt(L.length), "kata dasar", C.fmt), el("figcaption", { text: "Menurut jumlah kata dasar" })]),
        el("figure", {}, [donut(kel.map((x) => ({ ...x, value: x.tok, unit: "kemunculan" })), T, compact(T), "kemunculan", C.fmt), el("figcaption", { text: "Menurut kemunculan di Al-Qur'an" })]),
      ]),
      legend(kel.map((x) => ({ s: x.s, label: `${x.lat} · ${x.id}` }))),
    ]), { head: ["Kelas", "Kata dasar", "%", "Kemunculan", "%"], rows: kel.map((x) => [x.lat, C.fmt(x.lem), pct1(x.lem / L.length), C.fmt(x.tok), pct1(x.tok / T)]) }, true);

  // 8. Kata dasar baru per juz
  const jz = ST.juz;
  const after10 = jz.slice(10).reduce((t, x) => t + x.new, 0) / 20;
  const c8 = card("Kata dasar baru per juz",
    `Kalau belajar urut mushaf: juz 1 memperkenalkan <b>${C.fmt(jz[0].new)}</b> kata dasar baru, juz 2 <b>${C.fmt(jz[1].new)}</b>. Setelah juz 10 rata-rata hanya <b>${Math.round(after10)}</b> per juz. Beban terberat ada di awal.`,
    columns(jz.map((x) => ({ label: String(x.j), value: x.new, cls: "s1", tipTitle: `Juz ${x.j}`, tip: [[C.fmt(x.new), "kata dasar baru"], [C.fmt(x.lem), "kata dasar di juz ini"], [C.fmt(x.tok), "kata"]] })),
      { aria: "Jumlah kata dasar baru per juz", fmt: C.fmt, labelIf: (c, i) => i < 2 || i === 29, xEvery: innerWidth < 600 ? 5 : 1, w: innerWidth < 600 ? 380 : 640, h: 240 }),
    { head: ["Juz", "Kata dasar baru", "Kata dasar di juz", "Kata"], rows: jz.map((x) => [String(x.j), C.fmt(x.new), C.fmt(x.lem), C.fmt(x.tok)]) }, true);


  // 9. Surat pendek yang langsung terbuka dengan 160 kata inti 70% Plus
  const byBw = new Map(L.map((x) => [x.bw, x.id]));
  const inti = new Set(MD.level[0].kata.map(([b]) => byBw.get(b)));
  const SUR = [1, 103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
  const sTot = {}, sCov = {};
  OCC.forEach((locs, id) => { for (const l of locs) { const sn = +l.slice(0, l.indexOf(":")); if (!SUR.includes(sn)) continue; sTot[sn] = (sTot[sn] || 0) + 1; if (inti.has(id)) sCov[sn] = (sCov[sn] || 0) + 1; } });
  const sr = SUR.map((n) => ({ n, name: CH[n - 1].name, ar: CH[n - 1].ar, f: (sCov[n] || 0) / sTot[n], tot: sTot[n], cov: sCov[n] || 0 })).sort((a, b) => b.f - a.f);
  const c9 = card("Surat yang langsung terbuka",
    `Dengan <b>160 kata inti 70% Plus</b> saja, sebagian besar kata di surat-surat yang biasa dibaca saat salat sudah kamu kenali. Contohnya <b>${sr[0].name}</b>: ${pct0(sr[0].f)} katanya sudah tercakup.`,
    hbars(sr.map((x) => ({ label: x.name, labelAr: x.ar, value: x.f, href: `#/surah/${x.n}`, tipTitle: `${x.n}. ${x.name}`, tip: [[pct0(x.f), "kata dikenali dengan 160 kata"], [`${C.fmt(x.cov)} dari ${C.fmt(x.tot)}`, "kata"]] })), pct0, { cls: "s3" }),
    { head: ["Surat", "Kata dikenali", "Total kata", "%"], rows: sr.map((x) => [`${x.n}. ${x.name}`, C.fmt(x.cov), C.fmt(x.tot), pct1(x.f)]) }, true);

  // 10–11. Sifat Allah & nabi paling sering disebut (dari kelompok modul 70% Plus)
  const grp = (re) => MD.level.flatMap((lv) => lv.kata).filter(([, g]) => re.test(g)).map(([b]) => L[byBw.get(b)]).filter(Boolean).sort((a, b) => b.n - a.n).slice(0, 10);
  const asma = grp(/Sifat-sifat Allah/), nabi = [...grp(/nabi/), L[byBw.get("muwsaY`")]].filter(Boolean).sort((a, b) => b.n - a.n).slice(0, 10);
  const rowsOf = (xs) => xs.map((x) => ({ label: x.mean[0] || "", labelAr: x.ar, value: x.n, href: `#/kata/${x.id}`, tipTitle: `${x.ar} · ${x.mean[0] || ""}`, tip: [[C.fmt(x.n) + "×", "disebut"]] }));
  const c10 = card("Sifat Allah paling sering disebut",
    `Bagian dari Asmaul Husna yang paling sering menutup ayat. <b>${asma[0].mean[0]}</b> (<span class="ar">${asma[0].ar}</span>) disebut ${C.fmt(asma[0].n)} kali.`,
    hbars(rowsOf(asma), C.fmt, { ar: true, cls: "s1" }),
    { head: ["Sifat", "Arti", "Disebut"], rows: asma.map((x) => [x.ar, x.mean[0] || "", C.fmt(x.n)]) });
  const c11 = card("Nabi paling sering disebut",
    `Nabi <b>${nabi[0].mean[0]}</b> paling banyak disebut namanya: ${C.fmt(nabi[0].n)} kali. Kisah-kisah mereka menjadi pelajaran sepanjang Al-Qur'an.`,
    hbars(rowsOf(nabi), C.fmt, { ar: true, cls: "s2" }),
    { head: ["Nabi", "Nama", "Disebut"], rows: nabi.map((x) => [x.ar, x.mean[0] || "", C.fmt(x.n)]) });
  // Beranda: kurva cakupan sebagai "bukti angka" di atas; sisanya sebagai fakta menarik.
  if (C.proof) C.proof.replaceChildren(c1);
  root.replaceChildren(head, el("div", { class: "dgrid" }, [c9, c10, c11, c8, c2, c3]));
}
