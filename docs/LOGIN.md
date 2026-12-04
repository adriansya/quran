# Masuk & sinkron progres (email + PIN, Supabase)

Aplikasi tetap bisa dipakai tanpa masuk (progres hanya di browser). Dengan masuk memakai **email + PIN
4 angka**, progres disimpan di Supabase sehingga bisa dilanjutkan di perangkat lain. Kodenya ada di
`web/sync.js`; aktif begitu `web/config.js` berisi alamat project dan kunci publishable.

## Pemasangan (sekali)

1. Supabase → **SQL Editor → New query**, tempel seluruh isi [`login-pin.sql`](login-pin.sql), lalu **Run**.
   Isinya: tabel `akun` (PIN disimpan tersandi bcrypt), `sesi`, `progres`, `progres_riwayat`, dan
   fungsi `masuk`, `ambil_progres`, `simpan_progres`, `keluar`, `ganti_pin`.
   Tabel tidak bisa dibaca langsung dari web; semua lewat fungsi itu.
2. Tidak perlu pengaturan email, SMTP, maupun Google.

## Cara kerja

- Email belum terdaftar → web menawarkan membuat akun dengan PIN yang diketik.
- PIN salah 5 kali berturut-turut → email itu dikunci 15 menit.
- Sesi tersimpan di browser (token), jadi tidak perlu masuk ulang. **Ganti PIN** mengeluarkan
  perangkat lain.
- Progres dikirim ±2,5 detik setelah berubah, saat tab ditutup, dan saat kembali online. Di server
  disimpan juga cadangan otomatis (maks. 1 per jam, 30 terakhir) di `progres_riwayat`.
- Masuk pertama kali di browser yang sudah punya progres: ditanya apakah progres itu digabung.
- Pengguna login lama (tautan email): saat membuat akun dengan email yang sama, progres lama dari
  tabel `progress` otomatis dipindahkan.

## Bantuan admin (SQL Editor)

```sql
-- lupa PIN: setel PIN sementara (mis. 1234), beri tahu pengguna, lalu minta dia menggantinya lewat menu Ganti PIN
update public.akun set pin_hash = extensions.crypt('1234', extensions.gen_salt('bf')), gagal = 0, kunci_sampai = null
  where email = 'nama@email.com';
-- buka kunci
update public.akun set gagal = 0, kunci_sampai = null where email = 'nama@email.com';
-- kembalikan progres dari cadangan terakhir sebelum waktu tertentu
update public.progres set state = (select state from public.progres_riwayat
  where email = 'nama@email.com' and disimpan < '2026-12-01 08:00+07' order by disimpan desc limit 1)
  where email = 'nama@email.com';
```

## Nama & nomor HP

Jalankan [`profil.sql`](profil.sql) di SQL Editor (sekali). Setelah itu pendaftaran baru wajib mengisi **nama, email,
nomor HP, dan PIN**; masuk tetap cukup email + PIN. Akun lama yang belum punya nama/HP diajak melengkapinya sekali
setelah masuk (bisa "Nanti saja"), dan bisa diubah kapan saja lewat menu akun → **Ubah data diri**.
Nomor HP disimpan rapi (hanya angka, +62 menjadi 0).

## Halaman admin

1. Supabase → **SQL Editor → New query**, tempel isi [`admin.sql`](admin.sql), ganti `EMAIL_ADMIN` di baris terakhir
   dengan email admin, lalu **Run**.
2. Masuk di web dengan email itu (email + PIN). Menu **Admin** muncul di bilah atas (`#/admin`).

Isinya: total pendaftar, pendaftar baru, pengguna aktif, grafik pendaftar per hari, tabel semua pengguna
(bisa dicari dan diurutkan), dan detail progres per pengguna. Data diambil lewat fungsi `admin_ringkas` dan
`admin_detail` yang hanya menjawab bila sesi milik email di tabel `admin`.

```sql
-- tambah admin lain
insert into public.admin (email) values ('email@lain.com') on conflict do nothing;
-- hapus admin
delete from public.admin where email = 'email@lain.com';
```

## Koreksi arti kata dasar (admin)

1. Supabase → **SQL Editor** → **New query** → salin seluruh isi `docs/koreksi.sql` → **Run** (sekali saja; aman diulang).
2. Buka web → masuk dengan email admin → menu **Admin** → tab **✏️ Koreksi arti**.
3. Cari kata (tulisan Arab, latin, atau arti) → **Ubah** → isi arti (satu arti per baris; baris pertama dipakai sebagai
   jawaban latihan) dan catatan bila perlu → **Simpan**. Tombol **Kembalikan ke asli** menghapus koreksi.

Catatan:
- Koreksi langsung berlaku untuk semua pengguna saat web dibuka (tanpa online-kan ulang), di Kosakata, halaman kata,
  Latihan, dan Mushaf. Hanya arti kata dasar; terjemah per kata di ayat tidak berubah.
- Progres pengguna tidak terpengaruh: progres hanya menyimpan nomor kata dan jadwal hafalan.
- Koreksi disimpan per kunci kata (bukan nomor urut), jadi tetap cocok walau data kata dibangun ulang.
  Semua perubahan juga tercatat di tabel `koreksi_riwayat`.
- Sesekali koreksi bisa "dibekukan" ke data web (`scripts/mean_fix.py`) supaya materi PDF/MD ikut benar.
