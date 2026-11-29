-- Makna Qur'an: login email + PIN 4 angka (jalankan sekali di Supabase → SQL Editor → New query → Run).
-- Aman dijalankan ulang. Tabel hanya bisa diakses lewat fungsi di bawah (tidak langsung dari web).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.akun (
  email text primary key,
  pin_hash text not null,                 -- PIN disimpan tersandi (bcrypt), bukan angka aslinya
  gagal int not null default 0,           -- jumlah PIN salah berturut-turut
  kunci_sampai timestamptz,               -- dikunci sementara setelah 5x salah
  dibuat timestamptz not null default now()
);
create table if not exists public.sesi (
  token uuid primary key default gen_random_uuid(),
  email text not null references public.akun(email) on delete cascade,
  dibuat timestamptz not null default now()
);
create table if not exists public.progres (
  email text primary key references public.akun(email) on delete cascade,
  state jsonb not null,
  diubah timestamptz not null default now()
);
create table if not exists public.progres_riwayat (   -- cadangan otomatis (maks. 1 per jam, 30 terakhir)
  id bigserial primary key,
  email text not null references public.akun(email) on delete cascade,
  state jsonb not null,
  disimpan timestamptz not null default now()
);
create index if not exists progres_riwayat_email on public.progres_riwayat (email, disimpan desc);

alter table public.akun enable row level security;
alter table public.sesi enable row level security;
alter table public.progres enable row level security;
alter table public.progres_riwayat enable row level security;
revoke all on public.akun, public.sesi, public.progres, public.progres_riwayat from anon, authenticated;

-- Masuk (atau daftar bila p_daftar = true dan email belum terdaftar). Mengembalikan token sesi.
create or replace function public.masuk(p_email text, p_pin text, p_daftar boolean default false)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  e text := lower(trim(p_email));
  a public.akun;
  t uuid;
  lama jsonb;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then return json_build_object('ok', false, 'err', 'email'); end if;
  if p_pin !~ '^[0-9]{4}$' then return json_build_object('ok', false, 'err', 'pin'); end if;
  select * into a from public.akun where email = e for update;
  if not found then
    if not p_daftar then return json_build_object('ok', false, 'err', 'baru'); end if;
    insert into public.akun (email, pin_hash) values (e, crypt(p_pin, gen_salt('bf')));
    -- pindahkan progres dari login lama (tautan email) bila ada
    begin
      select p.state into lama from public.progress p join auth.users u on u.id = p.user_id where lower(u.email) = e;
      if lama is not null then insert into public.progres (email, state) values (e, lama) on conflict do nothing; end if;
    exception when others then null;
    end;
  else
    if a.kunci_sampai is not null and a.kunci_sampai > now() then
      return json_build_object('ok', false, 'err', 'kunci', 'sampai', a.kunci_sampai);
    end if;
    if a.pin_hash <> crypt(p_pin, a.pin_hash) then
      update public.akun set
        gagal = case when gagal + 1 >= 5 then 0 else gagal + 1 end,
        kunci_sampai = case when gagal + 1 >= 5 then now() + interval '15 minutes' else null end
      where email = e;
      return json_build_object('ok', false, 'err', 'salah', 'sisa', greatest(0, 4 - a.gagal));
    end if;
    update public.akun set gagal = 0, kunci_sampai = null where email = e;
  end if;
  delete from public.sesi where email = e and dibuat < now() - interval '365 days';
  insert into public.sesi (email) values (e) returning token into t;
  return json_build_object('ok', true, 'token', t, 'email', e, 'baru', a.email is null);
end $$;

create or replace function public.ambil_progres(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare e text;
begin
  select email into e from public.sesi where token = p_token;
  if e is null then return json_build_object('ok', false, 'err', 'sesi'); end if;
  return json_build_object('ok', true, 'email', e, 'state', (select state from public.progres where email = e));
end $$;

create or replace function public.simpan_progres(p_token uuid, p_state jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare e text; terakhir timestamptz;
begin
  select email into e from public.sesi where token = p_token;
  if e is null then return json_build_object('ok', false, 'err', 'sesi'); end if;
  if pg_column_size(p_state) > 3000000 then return json_build_object('ok', false, 'err', 'besar'); end if;
  insert into public.progres (email, state, diubah) values (e, p_state, now())
    on conflict (email) do update set state = excluded.state, diubah = now();
  select max(disimpan) into terakhir from public.progres_riwayat where email = e;
  if terakhir is null or terakhir < now() - interval '1 hour' then
    insert into public.progres_riwayat (email, state) values (e, p_state);
    delete from public.progres_riwayat where email = e and id not in
      (select id from public.progres_riwayat where email = e order by disimpan desc limit 30);
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.keluar(p_token uuid)
returns json language sql security definer set search_path = public as $$
  delete from public.sesi where token = p_token returning json_build_object('ok', true);
$$;

create or replace function public.ganti_pin(p_token uuid, p_lama text, p_baru text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare e text; a public.akun;
begin
  select email into e from public.sesi where token = p_token;
  if e is null then return json_build_object('ok', false, 'err', 'sesi'); end if;
  if p_baru !~ '^[0-9]{4}$' then return json_build_object('ok', false, 'err', 'pin'); end if;
  select * into a from public.akun where email = e;
  if a.pin_hash <> crypt(p_lama, a.pin_hash) then return json_build_object('ok', false, 'err', 'salah'); end if;
  update public.akun set pin_hash = crypt(p_baru, gen_salt('bf')) where email = e;
  delete from public.sesi where email = e and token <> p_token;   -- keluarkan perangkat lain
  return json_build_object('ok', true);
end $$;

revoke all on function public.masuk(text, text, boolean), public.ambil_progres(uuid), public.simpan_progres(uuid, jsonb),
  public.keluar(uuid), public.ganti_pin(uuid, text, text) from public;
grant execute on function public.masuk(text, text, boolean), public.ambil_progres(uuid), public.simpan_progres(uuid, jsonb),
  public.keluar(uuid), public.ganti_pin(uuid, text, text) to anon, authenticated;
