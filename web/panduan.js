// Halaman Panduan: cara memakai web + glosarium jenis kata, pola fi'il, dan istilah sharaf/nahwu.
// Contoh kata & angka glosarium diambil langsung dari data (lemmas.json), jadi selalu sesuai isi aplikasi.

// Penjelasan tiap jenis kata (kunci = L.jk). Urutan di sini = urutan tampil.
const JENIS = {
  i: [
    ["isim", "Kata benda umum: benda, orang, makhluk, atau hal.", ""],
    ["alam", "Nama diri: nama Allah, nabi, orang, tempat, atau kitab.", ""],
    ["dhamir", "Kata ganti orang. Ada yang terpisah (هُوَ dia, نَحْنُ kami) dan yang menempel di akhir kata (ـهُ -nya, ـكُمْ kalian).", ""],
    ["isyarah", "Kata tunjuk: ini (dekat) dan itu (jauh), berubah menurut laki-laki/perempuan dan tunggal/jamak.", ""],
    ["maushul", "Kata penghubung \"yang\": menyambung kata benda dengan keterangan sesudahnya.", ""],
    ["masdar", "Kata dasar perbuatan, yaitu nama dari perbuatannya.", "عِلْمٌ (ilmu/pengetahuan) dari عَلِمَ"],
    ["masdar_mimi", "Masdar yang diawali huruf مَ.", "مَرْجِعٌ (tempat/hal kembali)"],
    ["fail", "Pelaku perbuatan. Pola dasarnya فَاعِلٌ; pada fi'il berimbuhan berawalan مُـ dengan kasrah sebelum huruf akhir.", "كَافِرٌ، مُؤْمِنٌ"],
    ["maful", "Yang dikenai perbuatan. Pola dasarnya مَفْعُولٌ; pada fi'il berimbuhan berawalan مُـ dengan fathah sebelum huruf akhir.", "مَعْلُومٌ، مُرْسَلٌ"],
    ["musyabbahah", "Kata sifat yang melekat tetap pada sesuatu, mis. pola فَعِيلٌ dan فَعْلٌ.", ""],
    ["mubalaghah", "Sifat yang sangat atau terus-menerus. Banyak dipakai untuk sifat Allah (Maha …), pola فَعِيلٌ، فَعُولٌ، فَعَّالٌ.", "غَفُورٌ، رَحِيمٌ، غَفَّارٌ"],
    ["tafdhil", "Bentuk lebih/paling, pola أَفْعَلُ.", "أَكْبَرُ (lebih/paling besar)"],
    ["makan", "Kata benda tempat, pola مَفْعَلٌ / مَفْعِلٌ.", "مَسْجِدٌ (tempat sujud)"],
    ["zaman", "Kata benda waktu, polanya sama dengan isim makan.", "مَوْعِدٌ (waktu yang dijanjikan)"],
    ["alat", "Nama alat, pola مِفْعَالٌ / مِفْعَلٌ.", "مِيزَانٌ (timbangan)"],
    ["nisbah", "Kata sifat penisbatan, berakhiran ـِيٌّ.", "عَرَبِيٌّ (berbahasa Arab)"],
    ["tasghir", "Bentuk pengecilan, pola فُعَيْلٌ.", ""],
    ["jamak", "Kata benda yang maknanya jamak tanpa bentuk tunggal yang sepadan.", ""],
    ["zharaf_zaman", "Keterangan waktu: kapan sesuatu terjadi.", ""],
    ["zharaf_makan", "Keterangan tempat: di mana sesuatu berada.", ""],
    ["istifham_isim", "Kata tanya yang berupa isim: siapa, apa, bagaimana, di mana, kapan.", ""],
    ["syarth_isim", "Kata syarat yang berupa isim: apa saja yang, di mana pun.", ""],
    ["fil_isim", "Isim yang bermakna perintah/seruan.", "هَيْهَاتَ (jauh sekali), أُفٍّ (ah!)"],
    ["adad", "Kata bilangan: satu, dua, tiga, …", ""],
  ],
  f: [
    ["f_mujarrad", "Kata kerja tiga huruf asli tanpa tambahan huruf. Pola mudhari'-nya bermacam-macam (يَفْعُلُ، يَفْعِلُ، يَفْعَلُ), jadi perlu dihafal.", ""],
    ["f_mazid", "Kata kerja tiga huruf yang diberi huruf tambahan. Tambahan itu mengubah makna dengan pola yang teratur, lihat tabel Pola fi'il.", ""],
    ["f_rubai", "Kata kerja dengan empat huruf asli.", "زَلْزَلَ (mengguncang)"],
    ["f_naqish", "Kāna dan saudara-saudaranya: kata kerja \"bantu\" yang masuk ke kalimat nominal. Isimnya marfu', khabarnya manshub.", "كَانَ اللّٰهُ عَلِيمًا"],
    ["f_jamid", "Kata kerja yang tidak berubah bentuk (tidak punya tashrif lengkap).", "نِعْمَ (sebaik-baik), بِئْسَ (seburuk-buruk), عَسَى (semoga)"],
  ],
  h: [
    ["jar", "Kata depan. Isim sesudahnya menjadi majrur (berakhiran kasrah).", "مِنْ (dari), فِي (di), إِلَى (ke)"],
    ["athf", "Kata sambung: dan, lalu, atau, kemudian.", ""],
    ["nashb", "Inna dan saudara-saudaranya: isim sesudahnya manshub (berakhiran fathah).", "إِنَّ (sesungguhnya), لَعَلَّ (semoga)"],
    ["mashdari", "Huruf yang bersama fi'il sesudahnya bermakna masdar.", "أَنْ تَصُومُوا = puasa kalian"],
    ["nafy", "Kata pengingkar: tidak, bukan, belum.", "لَا، مَا، لَمْ، لَنْ"],
    ["nahy", "Larangan: لَا + fi'il mudhari' majzum = jangan.", "لَا تَحْزَنْ (jangan bersedih)"],
    ["jazm", "Lam amr: لِـ + fi'il mudhari' majzum = hendaklah.", "لِيُنْفِقْ (hendaklah ia berinfak)"],
    ["syarth", "Kata syarat: jika, seandainya.", "إِنْ، لَوْ"],
    ["istifham", "Kata tanya berupa huruf: apakah.", "هَلْ، أَ"],
    ["istitsna", "Pengecualian: kecuali, selain.", "إِلَّا"],
    ["tahqiq", "Penegas: قَدْ + madhi = sungguh telah.", "قَدْ أَفْلَحَ"],
    ["istiqbal", "Penanda masa depan: akan.", "سَـ، سَوْفَ"],
    ["taukid", "Penegas: sungguh, benar-benar.", "لَقَدْ، لَيَقُولُنَّ"],
    ["nida", "Panggilan: wahai.", "يَا أَيُّهَا"],
    ["istiftah", "Pembuka untuk menarik perhatian: ingatlah.", "أَلَا"],
    ["tanbih", "Penarik perhatian: nah, ingatlah.", "هَا أَنْتُمْ"],
    ["jawab", "Kata jawaban: ya, benar.", "نَعَمْ، بَلَى"],
    ["istidrak", "Akan tetapi.", "لٰكِنْ"],
    ["idhrab", "Bahkan, melainkan (membantah atau berpindah ke hal lain).", "بَلْ"],
    ["tafshil", "Adapun (memerinci).", "أَمَّا"],
    ["tahdhidh", "Dorongan atau celaan: mengapa tidak.", "لَوْلَا، هَلَّا"],
    ["fujaah", "Tiba-tiba.", "فَإِذَا هِيَ حَيَّةٌ"],
    ["tafsir", "Yaitu (menjelaskan).", ""],
    ["rad", "Sekali-kali tidak.", "كَلَّا"],
    ["zaid", "Huruf tambahan untuk penguat makna, tidak diterjemahkan tersendiri.", ""],
    ["kaffah", "مَا pencegah: membuat إِنَّ dan sejenisnya tidak beramal; إِنَّمَا = hanyalah.", "إِنَّمَا"],
    ["muqathaah", "Huruf-huruf di awal sebagian surah; maknanya hanya Allah yang tahu.", "الٓمٓ، يسٓ"],
    ["harf", "Huruf lain yang tidak masuk kelompok di atas.", ""],
  ],
};

// Pola fi'il tsulatsi (bentuk I–X) dan ruba'i
const POLA = [
  ["I", "فَعَلَ / فَعِلَ / فَعُلَ", "يَفْعُلُ / يَفْعِلُ / يَفْعَلُ", "اُفْعُلْ / اِفْعِلْ / اِفْعَلْ", "Makna dasar dari akarnya. Harakat mudhari' perlu dihafal per kata."],
  ["II", "فَعَّلَ", "يُفَعِّلُ", "فَعِّلْ", "Menjadikan (kausatif) atau melakukan dengan sungguh-sungguh/berulang. عَلِمَ tahu → عَلَّمَ mengajarkan."],
  ["III", "فَاعَلَ", "يُفَاعِلُ", "فَاعِلْ", "Melakukan terhadap/bersama pihak lain. قَتَلَ membunuh → قَاتَلَ memerangi."],
  ["IV", "أَفْعَلَ", "يُفْعِلُ", "أَفْعِلْ", "Menjadikan (kausatif). نَزَلَ turun → أَنْزَلَ menurunkan."],
  ["V", "تَفَعَّلَ", "يَتَفَعَّلُ", "تَفَعَّلْ", "Akibat/refleksif dari bentuk II. عَلَّمَ mengajarkan → تَعَلَّمَ belajar."],
  ["VI", "تَفَاعَلَ", "يَتَفَاعَلُ", "تَفَاعَلْ", "Saling (timbal balik) atau berpura-pura. تَسَاءَلَ saling bertanya."],
  ["VII", "اِنْفَعَلَ", "يَنْفَعِلُ", "اِنْفَعِلْ", "Terjadi dengan sendirinya / pasif. اِنْشَقَّ terbelah."],
  ["VIII", "اِفْتَعَلَ", "يَفْتَعِلُ", "اِفْتَعِلْ", "Melakukan untuk diri sendiri / dengan usaha. تَبِعَ → اِتَّبَعَ mengikuti."],
  ["IX", "اِفْعَلَّ", "يَفْعَلُّ", "اِفْعَلِلْ", "Menjadi berwarna / bercacat. اِسْوَدَّ menjadi hitam (jarang)."],
  ["X", "اِسْتَفْعَلَ", "يَسْتَفْعِلُ", "اِسْتَفْعِلْ", "Meminta atau menganggap. غَفَرَ mengampuni → اِسْتَغْفَرَ memohon ampun."],
  ["Ruba'i", "فَعْلَلَ", "يُفَعْلِلُ", "فَعْلِلْ", "Empat huruf asli. وَسْوَسَ membisikkan."],
];

const ISTILAH = [
  ["Kata dasar (lemma)", "", "Satu kartu di web ini = satu kata dasar. Semua bentuk turunannya (berawalan, berakhiran, jamak, madhi/mudhari'/amr) dihitung sebagai kata yang sama. Contoh: قَالَ mencakup قَالُوا، يَقُولُ، قُلْ."],
  ["Akar kata", "جِذْرٌ", "Biasanya tiga huruf konsonan yang membawa makna inti. ع ل م (tahu) menurunkan عَلِمَ، عِلْمٌ، عَالِمٌ، عَلِيمٌ، مَعْلُومٌ."],
  ["Wazan", "وَزْنٌ", "Pola/cetakan kata, ditulis dengan huruf ف ع ل. كَاتِبٌ berwazan فَاعِلٌ."],
  ["Tashrif", "تَصْرِيفٌ", "Perubahan bentuk kata. Tashrif istilahi fi'il yang ditampilkan di web: madhi – mudhari' – amr, dibaca dari kanan ke kiri."],
  ["Madhi", "مَاضٍ", "Kata kerja lampau: كَتَبَ (telah menulis)."],
  ["Mudhari'", "مُضَارِعٌ", "Kata kerja sekarang/akan datang, diawali salah satu huruf أ ن ي ت: يَكْتُبُ (sedang/akan menulis)."],
  ["Amr", "أَمْرٌ", "Kata kerja perintah: اُكْتُبْ (tulislah!). Hamzah washal (اُ / اِ) dibaca bila amr di awal ucapan."],
  ["Mufrad · Mutsanna · Jamak", "مُفْرَدٌ · مُثَنًّى · جَمْعٌ", "Tunggal · dua (berakhiran ـَانِ / ـَيْنِ) · banyak (tiga ke atas)."],
  ["Jamak mudzakkar salim", "جَمْعُ مُذَكَّرٍ سَالِمٌ", "Jamak laki-laki beraturan: ـُونَ / ـِينَ. مُؤْمِنُونَ."],
  ["Jamak muannats salim", "جَمْعُ مُؤَنَّثٍ سَالِمٌ", "Jamak perempuan beraturan: ـَاتٌ. مُؤْمِنَاتٌ."],
  ["Jamak taksir", "جَمْعُ تَكْسِيرٍ", "Jamak tak beraturan: bentuk katanya berubah. رَسُولٌ → رُسُلٌ. Di web ini jamak taksir yang sering punya kartu sendiri."],
  ["Mudzakkar · Muannats", "مُذَكَّرٌ · مُؤَنَّثٌ", "Laki-laki · perempuan. Penanda muannats yang paling umum: ta' marbuthah (ـَةٌ)."],
  ["Ma'rifah · Nakirah", "مَعْرِفَةٌ · نَكِرَةٌ", "Tertentu (mis. diawali اَلْ: الْكِتَابُ, buku itu) · tidak tertentu (bertanwin: كِتَابٌ, sebuah buku)."],
  ["I'rab: marfu' · manshub · majrur", "مَرْفُوعٌ · مَنْصُوبٌ · مَجْرُورٌ", "Perubahan akhir kata menurut kedudukannya: umumnya dhammah · fathah · kasrah."],
  ["Majzum", "مَجْزُومٌ", "Fi'il mudhari' yang akhirnya sukun (atau huruf 'illatnya dibuang), mis. setelah لَمْ dan لَا larangan."],
  ["Mu'rab · Mabni", "مُعْرَبٌ · مَبْنِيٌّ", "Akhirnya berubah menurut kedudukan · akhirnya tetap (mis. kata ganti, kata tunjuk, huruf)."],
  ["Ghairu munsharif", "مَمْنُوعٌ مِنَ الصَّرْفِ", "Isim yang tidak menerima tanwin dan majrurnya dengan fathah: إِبْرَاهِيمَ، مَسَاجِدَ."],
  ["Homograf", "", "Kata berbeda yang tulisannya sama. Di halaman kata ada peringatan dan tautan ke kata kembarannya."],
  ["Huruf menempel", "", "Huruf satu-hurufan yang ditulis bersambung dengan kata sesudahnya: وَ، فَ، بِ، لِ، كَ، سَـ. Di web ini masing-masing dihitung sebagai kata tersendiri."],
  ["Rasm (tulisan mushaf)", "رَسْمٌ", "Ejaan khas mushaf Utsmani yang kadang berbeda dari ejaan biasa, mis. الصَّلٰوةَ ditulis dengan و. Ditampilkan sebagai \"Di mushaf\"."],
];

const FAQ = [
  ["Berapa lama sampai paham 70%?", "Level 1 berisi 170 kata. Dengan 10 kata baru sehari, sekitar 17 hari; dengan 20 kata sehari, sekitar 9 hari. Ulangan harian tetap perlu agar hafalannya awet."],
  ["Kenapa kata yang sudah benar muncul lagi?", "Itu disengaja (pengulangan berjarak). Setiap kali kamu ingat, jaraknya makin panjang: 10 menit, 1 hari, beberapa hari, lalu berminggu-minggu. Cara ini terbukti membuat hafalan bertahan lama."],
  ["Bagaimana kalau saya lupa atau bolos beberapa hari?", "Tidak apa-apa. Kata yang jatuh tempo akan menunggu di antrean ulangan. Kata yang terlupa (dinilai Lagi) dipelajari ulang sebentar dan jaraknya dipendekkan."],
  ["Apakah progres saya hilang kalau ganti HP?", "Tanpa masuk, progres hanya tersimpan di browser ini. Masuk (gratis) agar progres tersimpan di akun dan bisa dipakai di HP/laptop lain."],
  ["Kenapa arti di kartu berbeda dengan terjemah per kata di ayat?", "Kartu memuat arti kata dasar yang paling umum. Terjemah per kata di ayat mengikuti konteks dan bentuknya (mis. berawalan atau berakhiran kata ganti), jadi bisa lebih spesifik."],
  ["Kenapa وَ, فَ, بِ dihitung sebagai kata?", "Karena huruf-huruf ini sangat sering dan punya arti sendiri (dan, maka, dengan). Menghafalnya membuat banyak kata di mushaf langsung terbaca."],
  ["Apa bedanya \"lulus\" dan \"dikuasai\"?", "Lulus: kata sudah melewati tahap belajar dan dijadwalkan ulang minimal 1 hari lagi. Dikuasai: jarak ulangnya sudah 21 hari atau lebih."],
  ["Dari mana data dan artinya?", "Kata per kata & terjemah Kemenag RI via Quran.com, morfologi (akar, jenis kata, bentuk) dari Quranic Arabic Corpus, teks dari Tanzil. Arti kata dasar disusun dan ditinjau ulang oleh tim Makna Qur'an."],
];

export function pagePanduan(C) {
  const { app, LEMMAS, fmt, esc } = C;
  const byJk = {};
  for (const L of LEMMAS) (byJk[L.jk] ||= []).push(L);
  const nTok = (xs) => xs.reduce((a, x) => a + x.n, 0);
  const ex = (xs, k = 4) => xs.slice(0, k).map((L) => `<a class="pd-ex" href="#/kata/${L.id}"><span class="ar">${L.ar}</span><small>${esc(L.mean[0] || "")}</small></a>`).join("");
  const KELAS = { i: ["Isim", "اسْمٌ", "kata benda", "Kata yang menunjukkan benda, orang, sifat, tempat, waktu, atau hal; tidak terikat waktu."],
    f: ["Fi'il", "فِعْلٌ", "kata kerja", "Kata yang menunjukkan perbuatan yang terikat waktu: lampau (madhi), sekarang/akan (mudhari'), atau perintah (amr)."],
    h: ["Harf", "حَرْفٌ", "kata tugas", "Kata yang maknanya baru sempurna bila bersama kata lain: kata depan, sambung, tanya, pengingkar, dan sebagainya."] };

  const glos = ["i", "f", "h"].map((k) => {
    const all = LEMMAS.filter((L) => L.k === k);
    const items = JENIS[k].filter(([jk]) => byJk[jk]?.length).map(([jk, desc, contoh]) => {
      const xs = byJk[jk], [lat, ar, id] = xs[0].jenis;
      return `<div class="pd-g" data-q="${esc((lat + " " + id + " " + desc).toLowerCase())}">
        <div class="pd-g-h"><b>${esc(lat)}</b> <span class="ar">${ar}</span> <span class="muted">· ${esc(id)}</span><span class="pd-g-n">${fmt(xs.length)} kata · ${fmt(nTok(xs))}×</span></div>
        <p>${arBidi(esc(desc))}${contoh ? ` <span class="pd-c">Contoh: ${arBidi(esc(contoh))}</span>` : ""}</p>
        <div class="pd-exs">${ex(xs)}</div></div>`;
    }).join("");
    const [lat, ar, id, desc] = KELAS[k];
    return `<details class="pd-kls"><summary><span class="pd-kls-t">${lat} <span class="ar">${ar}</span> <span class="muted">· ${id}</span></span>
      <span class="pd-g-n">${fmt(all.length)} kata · ${fmt(nTok(all))}×</span></summary><p class="pd-lead">${esc(desc)}</p>${items}</details>`;
  }).join("");

  const vEx = (form) => {
    const xs = LEMMAS.filter((L) => L.k === "f" && (form === "Ruba'i" ? L.jk === "f_rubai" : L.vform === form && L.jk !== "f_rubai" && L.mudhari));
    return xs.slice(0, 3).map((L) => `<a class="pd-ex" href="#/kata/${L.id}"><span class="ar">${L.ar}</span><small>${esc(L.mean[0] || "")}</small></a>`).join("") || "—";
  };
  const pola = `<div class="dscroll"><table class="pd-t"><thead><tr><th>Bentuk</th><th>Madhi</th><th>Mudhari'</th><th>Amr</th><th>Makna tambahan</th><th>Contoh di Al-Qur'an</th></tr></thead><tbody>${
    POLA.map(([f, m, u, a, mk]) => `<tr><td><b>${f}</b></td>${[m, u, a].map((x) => `<td class="ar">${x.split(" / ").join("<br>")}</td>`).join("")}<td>${arBidi(esc(mk))}</td><td><div class="pd-exs">${vEx(f)}</div></td></tr>`).join("")}</tbody></table></div>`;

  const SEC = [
    ["mulai", "🚀", "Mulai di sini"], ["latihan", "🎯", "Latihan & hafalan"], ["jalur", "🗺️", "Jalur belajar & level"],
    ["kata", "📖", "Halaman kata"], ["baca", "🕌", "Surah, Mushaf & Kosakata"], ["capaian", "🏅", "Poin & capaian"],
    ["jenis", "🔤", "Glosarium jenis kata"], ["pola", "🧩", "Pola fi'il (wazan)"], ["istilah", "📚", "Istilah sharaf & nahwu"], ["faq", "❓", "Tanya jawab"],
  ];
  const card = (id, ic, t, body) => `<section class="lp-card pd-sec" id="pd-${id}"><h2 class="lp-h"><span aria-hidden="true">${ic}</span> ${t}</h2>${body}</section>`;
  const steps = (xs) => `<ol class="pd-steps">${xs.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join("")}</ol>`;

  app.innerHTML = `
  <div class="pd">
  <header class="pd-hero"><h1>Panduan</h1>
    <p>Cara memakai Makna Qur'an dan kamus istilah bahasa Arab yang dipakai di web ini. Ketuk topik untuk langsung menuju bagiannya.</p>
    <nav class="pd-toc" aria-label="Daftar isi">${SEC.map(([id, ic, t]) => `<button type="button" data-go="pd-${id}"><span aria-hidden="true">${ic}</span>${t}</button>`).join("")}</nav>
  </header>

  ${card("mulai", "🚀", "Mulai di sini", `
    <p>Al-Qur'an memuat sekitar 77 ribu kata, tetapi banyak kata yang berulang. Cukup dengan <b>170 kata dasar</b>, kamu sudah mengenali <b>70%</b> kata yang kamu baca. Web ini membantumu menghafal kata-kata itu, mulai dari yang paling sering muncul, lalu langsung mengenalinya di mushaf.</p>
    ${steps([["Hafalkan kata baru", "Buka <a href=\"#/latihan\">Latihan</a>. Kuis pilihan ganda singkat, 10 kata baru per hari (bisa diubah)."],
      ["Ulangi setiap hari", "Kata yang sudah dipelajari muncul lagi tepat sebelum terlupa. Cukup 5–15 menit sehari."],
      ["Kenali di mushaf", "Buka <a href=\"#/surah\">Surah</a> atau <a href=\"#/mushaf\">Mushaf</a> dan lihat berapa banyak kata yang sudah kamu kenal."]])}
    <p class="pd-tip">💡 <b>Saran untuk pemula:</b> pilih jalur <b>Paling sering</b> dan 10 kata sehari. <b>Masuk</b> (gratis) agar progres tersimpan dan bisa dipakai di perangkat lain.</p>`)}

  ${card("latihan", "🎯", "Latihan & hafalan", `
    ${steps([["Pilih arti yang benar", "Tiap soal menampilkan satu kata Arab dan empat pilihan arti (A–D). Tidak yakin? Tekan <b>\"Saya belum tahu\"</b>; itu lebih baik daripada menebak."],
      ["Nilai dirimu sendiri", "Kalau benar, pilih seberapa mudah kamu mengingatnya. Jarak ulangan berikutnya tertulis di tiap tombol."],
      ["Kata muncul lagi sesuai jadwal", "Kata baru diulang setelah 1 menit dan 10 menit, lalu besok. Setiap kali ingat, jaraknya makin panjang (pengulangan berjarak)."]])}
    <div class="pd-rate">
      <div><b>Lagi</b><span>salah, lupa, atau menebak. Diulang sebentar lagi.</span></div>
      <div><b>Sulit</b><span>ingat, tapi lama berpikir. Jarak bertambah sedikit.</span></div>
      <div><b>Baik</b><span>ingat. Jarak bertambah normal.</span></div>
      <div><b>Mudah</b><span>langsung tahu. Jarak bertambah jauh.</span></div>
    </div>
    <dl class="pd-dl">
      <dt>🆕 baru · ✏️ belajar · 🔁 ulang</dt><dd>Jumlah kata baru yang tersisa hari ini · kata yang sedang dalam tahap belajar (menit) · kata lama yang jatuh tempo hari ini.</dd>
      <dt>🔥 hari</dt><dd>Hari beruntun kamu berlatih. Latihan sekali sehari sudah cukup untuk menjaganya.</dd>
      <dt>Lulus · Dikuasai</dt><dd>Lulus = selesai tahap belajar (diulang ≥ 1 hari lagi). Dikuasai = jarak ulangnya sudah ≥ 21 hari.</dd>
      <dt>Kata baru per hari</dt><dd>5, 10, 20, atau 30, diatur di panel samping halaman Latihan.</dd>
      <dt>Jenis kata</dt><dd>Batasi kata baru hanya isim, fi'il, atau harf bila ingin fokus.</dd>
      <dt>Kuis cepat & kata lemah</dt><dd>Setelah selesai, kamu bisa latihan tambahan 10 soal acak atau mengulang kata yang sering salah. Ini tidak mengubah jadwal.</dd>
      <dt>Keyboard</dt><dd><kbd>A</kbd>–<kbd>D</kbd> atau <kbd>1</kbd>–<kbd>4</kbd> memilih jawaban; lalu <kbd>1</kbd>–<kbd>4</kbd> menilai; <kbd>Spasi</kbd>/<kbd>Enter</kbd> = Baik.</dd>
    </dl>`)}

  ${card("jalur", "🗺️", "Jalur belajar & level", `
    <div class="pd-two">
      <div class="pd-box"><h3>⭐ Paling sering <small>(disarankan)</small></h3><p>Mulai dari kata yang paling sering muncul, jadi cakupan naik paling cepat.</p>
        <ul><li><b>Level 1 · 70%+ Inti</b>: 170 kata kunci, urut materi kelas 70% Plus</li><li><b>Level 2 · 70%+ Bonus</b>: 100 kata (sifat Allah, nabi, nama, alam)</li>
        <li><b>Level 3–5</b>: menuju 80%+, 90%+, dan 95%+</li></ul></div>
      <div class="pd-box"><h3>📖 Urut mushaf</h3><p>Kata baru diambil sesuai urutan pertama kali muncul di mushaf. <b>Satu level = satu juz</b> (30 level). Cocok untuk yang ingin menamatkan bacaan sambil paham.</p>
        <p>Kamu juga bisa memilih <b>juz atau halaman tertentu</b>, mis. surah yang sedang dihafal.</p></div>
    </div>
    <p class="pd-tip">🔒 Tanpa masuk: Level 1–2 jalur Paling sering dan Juz 1 jalur Urut mushaf. <b>Masuk gratis</b> untuk membuka semua level, juz, dan menyimpan progres di akun.</p>
    <p>Peta petualangan di Beranda menunjukkan posisimu: ikon bertambah dari 🌱 sampai 🏆 seiring naik level.</p>`)}

  ${card("kata", "📖", "Halaman kata", `
    <p>Ketuk kata di mana saja (latihan, kosakata, surah, mushaf) untuk membuka halaman lengkapnya.</p>
    <dl class="pd-dl">
      <dt>Panel kata Arab</dt><dd>Bentuk kamus (dasar) kata itu, ejaan di mushaf bila berbeda, dan bentuk yang paling sering muncul beserta cara bacanya.</dd>
      <dt>Jenis kata</dt><dd>Label hijau, mis. <i>Fi'il tsulatsi mujarrad</i>. Penjelasannya ada di <a href="#" data-go="pd-jenis">Glosarium</a>.</dd>
      <dt>Statistik</dt><dd>Berapa kali muncul (semua bentuknya), peringkat (No. 1 = paling sering), dan akar kata. Bilah hijau menunjukkan cakupan bila kamu hafal semua kata sampai peringkat ini.</dd>
      <dt>Wazan</dt><dd>Pola kata. Lihat <a href="#" data-go="pd-pola">Pola fi'il</a>.</dd>
      <dt>Tashrif</dt><dd>Untuk fi'il: madhi – mudhari' – amr (kanan ke kiri) dengan jumlah kemunculan masing-masing. <span class="pd-red">Merah</span> = bentuk itu tidak ada di Al-Qur'an (disusun dari kaidah).</dd>
      <dt>Jamak, muannats, i'rab, catatan</dt><dd>Bentuk jamak dan perempuan, sifat i'rab (mabni, ghairu munsharif), dan catatan penting, mis. fungsi-fungsi مَا.</dd>
      <dt>Satu akar kata</dt><dd>Kata-kata lain dari akar yang sama, cara cepat menambah kosakata.</dd>
      <dt>Contoh dalam ayat</dt><dd>Semua ayat tempat kata itu muncul, dengan kata yang disorot dan terjemah Kemenag.</dd>
    </dl>`)}

  ${card("baca", "🕌", "Surah, Mushaf & Kosakata", `
    <dl class="pd-dl">
      <dt><a href="#/surah">Surah</a></dt><dd>Baca per surah, kata per kata dengan arti dan transliterasi. Warna kata: <b>hitam</b> isim, <span style="color:var(--k-f)"><b>warna fi'il</b></span>, <span style="color:var(--k-h)"><b>warna harf</b></span>; kata bergaris bawah = sudah lulus.</dd>
      <dt>Mode 70%</dt><dd>Tombol \"Lihat kata 70% Plus\": kata <b class="pd-green">hijau</b> termasuk 170 kata inti, <b class="pd-red">merah</b> kata baru. Persentase di atas menunjukkan berapa banyak kata surah itu yang sudah tercakup.</dd>
      <dt><a href="#/mushaf">Mushaf</a></dt><dd>Latihan mandiri per halaman mushaf. Kata <b class="pd-red">merah</b> = pertama kali muncul di Al-Qur'an; tebak artinya, lalu ketuk kata untuk mengecek. Daftar kata baru ada di bawah halaman.</dd>
      <dt><a href="#/kosakata">Kosakata</a></dt><dd>Semua kata dasar urut paling sering. Saring dengan tombol Isim/Fi'il/Harf, jenis kata, status hafalan, atau cari dengan Arab/latin/arti. <a href="#/kosakata?m=70">170 kata kunci</a> punya daftar sendiri.</dd>
      <dt><a href="#/akar">Akar kata</a></dt><dd>Daftar akar kata beserta semua turunannya.</dd>
    </dl>`)}

  ${card("capaian", "🏅", "Poin & capaian", `
    <dl class="pd-dl">
      <dt>⭐ Poin</dt><dd>10 poin untuk setiap jawaban benar. Jawaban benar beruntun memberi combo.</dd>
      <dt>🎯 Target hari ini</dt><dd>Selesaikan ulangan yang jatuh tempo dan kata baru harianmu.</dd>
      <dt>🏅 Lencana</dt><dd>Didapat saat mencapai jumlah kata, cakupan (50%–95%), hari beruntun, menyelesaikan level, atau memahami 90% kata satu juz.</dd>
      <dt><a href="#/capaian">Capaian</a></dt><dd>Perkembangan belajarmu: kata yang sudah lulus, level, aktivitas harian, dan lencana (perlu masuk).</dd>
    </dl>`)}

  ${card("jenis", "🔤", "Glosarium jenis kata", `
    <p>Dalam bahasa Arab setiap kata termasuk salah satu dari tiga kelas: <b>isim</b>, <b>fi'il</b>, atau <b>harf</b>. Berikut jenis-jenisnya, dengan jumlah kata dasar dan kemunculannya di Al-Qur'an serta contoh yang paling sering (ketuk untuk membuka).</p>
    <input id="pdq" class="pd-q" type="search" placeholder="Cari istilah… (mis. maushul, kata depan, pelaku)" autocomplete="off">
    ${glos}<p class="muted small" id="pdq0" hidden>Tidak ada istilah yang cocok.</p>`)}

  ${card("pola", "🧩", "Pola fi'il (wazan)", `
    <p>Fi'il dibentuk dari akar (biasanya tiga huruf) yang dimasukkan ke pola. Huruf <span class="ar">ف ع ل</span> mewakili huruf-huruf akar. Kenali polanya, maka arti banyak kata baru bisa ditebak dari akarnya.</p>
    ${pola}
    <p class="muted small">Bentuk tanpa contoh jarang atau tidak ada di Al-Qur'an. Kata kerja yang hurufnya lemah (و ي ء) atau ganda bisa sedikit menyimpang dari pola; tashrif tiap kata ada di halaman katanya.</p>`)}

  ${card("istilah", "📚", "Istilah sharaf & nahwu", `<dl class="pd-dl pd-ist">${ISTILAH.map(([t, ar, d]) => `<dt>${t}${ar ? ` <span class="ar">${ar}</span>` : ""}</dt><dd>${arBidi(esc(d))}</dd>`).join("")}</dl>`)}

  ${card("faq", "❓", "Tanya jawab", FAQ.map(([q, a]) => `<details class="pd-faq"><summary>${q}</summary><p>${a}</p></details>`).join(""))}
  </div>`;

  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  app.querySelectorAll("[data-go]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }));
  const q = document.getElementById("pdq");
  q.oninput = () => {
    const s = q.value.trim().toLowerCase();
    let any = 0;
    app.querySelectorAll(".pd-g").forEach((g) => { const ok = !s || g.dataset.q.includes(s); g.hidden = !ok; any += ok; });
    app.querySelectorAll(".pd-kls").forEach((d) => { d.open = !!s; d.hidden = ![...d.querySelectorAll(".pd-g")].some((g) => !g.hidden); });
    document.getElementById("pdq0").hidden = !!any;
  };
}

// Potongan Arab di dalam kalimat Latin dibungkus <bdi> supaya urutannya tidak tertukar.
const AR_RUN = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+(?:[ /…،]+[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+)*/g;
function arBidi(html) { return html.replace(AR_RUN, (m) => `<bdi class="ar" dir="rtl">${m}</bdi>`); }
