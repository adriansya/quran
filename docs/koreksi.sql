-- Makna Qur'an: koreksi arti kata dasar oleh admin (jalankan sekali di Supabase → SQL Editor → New query → Run).
-- Aman dijalankan ulang. Membutuhkan docs/login-pin.sql dan docs/admin.sql yang sudah terpasang.
-- Koreksi disimpan per kunci kata (Buckwalter), jadi tetap cocok walau nomor urut kata bergeser.
-- Progres pengguna tidak tersentuh: progres hanya menyimpan nomor kata dan jadwal hafalan.

create table if not exists public.koreksi (
  bw text primary key,          -- kunci kata dasar, mis. 'qalob'
  mean jsonb,                   -- daftar arti baru, mis. ["hati"]; null = arti asli
  catatan text,                 -- catatan baru; null = catatan asli
  oleh text,                    -- email admin yang terakhir mengubah
  diubah timestamptz not null default now()
);
alter table public.koreksi enable row level security;
revoke all on public.koreksi from anon, authenticated;

-- Riwayat semua perubahan (untuk melacak / mengembalikan bila salah ubah).
create table if not exists public.koreksi_riwayat (
  id bigserial primary key,
  bw text not null,
  mean jsonb,
  catatan text,
  hapus boolean not null default false,
  oleh text,
  waktu timestamptz not null default now()
);
alter table public.koreksi_riwayat enable row level security;
revoke all on public.koreksi_riwayat from anon, authenticated;

-- Semua koreksi untuk web (boleh dibaca siapa saja): {bw: {m: [...], c: "..."}}
create or replace function public.koreksi_ambil()
returns json language sql security definer set search_path = public stable as $$
  select coalesce(json_object_agg(bw, json_build_object('m', mean, 'c', catatan)), '{}'::json) from public.koreksi;
$$;

-- Daftar koreksi lengkap untuk halaman admin.
create or replace function public.admin_koreksi_daftar(p_token uuid)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  if public.admin_email(p_token) is null then return json_build_object('ok', false, 'err', 'bukan_admin'); end if;
  return json_build_object('ok', true, 'list', (
    select coalesce(json_agg(json_build_object('bw', bw, 'm', mean, 'c', catatan, 'oleh', oleh, 'diubah', diubah) order by diubah desc), '[]'::json)
    from public.koreksi));
end $$;

-- Simpan koreksi. p_mean: array teks (null = pakai arti asli); p_catatan: teks (null = pakai catatan asli).
-- Bila keduanya null, koreksi kata itu dihapus (kembali ke asli).
create or replace function public.admin_koreksi_simpan(p_token uuid, p_bw text, p_mean jsonb, p_catatan text)
returns json language plpgsql security definer set search_path = public as $$
declare e text := public.admin_email(p_token); v_c text := nullif(trim(p_catatan), '');
begin
  if e is null then return json_build_object('ok', false, 'err', 'bukan_admin'); end if;
  if p_bw is null or length(p_bw) = 0 or length(p_bw) > 60 then return json_build_object('ok', false, 'err', 'kata'); end if;
  if p_mean is not null and (jsonb_typeof(p_mean) <> 'array' or jsonb_array_length(p_mean) = 0 or jsonb_array_length(p_mean) > 8
      or exists (select 1 from jsonb_array_elements(p_mean) x where jsonb_typeof(x) <> 'string' or length(x #>> '{}') = 0 or length(x #>> '{}') > 120)) then
    return json_build_object('ok', false, 'err', 'arti');
  end if;
  if v_c is not null and length(v_c) > 1000 then return json_build_object('ok', false, 'err', 'catatan'); end if;
  if p_mean is null and v_c is null then
    delete from public.koreksi where bw = p_bw;
    insert into public.koreksi_riwayat (bw, hapus, oleh) values (p_bw, true, e);
  else
    insert into public.koreksi (bw, mean, catatan, oleh, diubah) values (p_bw, p_mean, v_c, e, now())
      on conflict (bw) do update set mean = excluded.mean, catatan = excluded.catatan, oleh = excluded.oleh, diubah = now();
    insert into public.koreksi_riwayat (bw, mean, catatan, oleh) values (p_bw, p_mean, v_c, e);
  end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.koreksi_ambil(), public.admin_koreksi_daftar(uuid), public.admin_koreksi_simpan(uuid, text, jsonb, text) from public;
grant execute on function public.koreksi_ambil(), public.admin_koreksi_daftar(uuid), public.admin_koreksi_simpan(uuid, text, jsonb, text) to anon, authenticated;
