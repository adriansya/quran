-- Makna Qur'an: halaman admin (jalankan sekali di Supabase → SQL Editor → New query → Run).
-- Aman dijalankan ulang. Membutuhkan docs/login-pin.sql yang sudah terpasang.
-- Ganti EMAIL_ADMIN di baris paling bawah dengan email admin (huruf kecil), lalu jalankan.

alter table public.akun add column if not exists nama text;
alter table public.akun add column if not exists hp text;

create table if not exists public.admin (email text primary key);
alter table public.admin enable row level security;
revoke all on public.admin from anon, authenticated;

-- email pemilik sesi bila ia admin, selain itu null
create or replace function public.admin_email(p_token uuid)
returns text language sql security definer set search_path = public stable as $$
  select s.email from public.sesi s join public.admin a on a.email = s.email where s.token = p_token;
$$;

create or replace function public.admin_cek(p_token uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select public.admin_email(p_token) is not null;
$$;

-- Ringkasan semua pendaftar: angka-angka progres dihitung dari isi progres (tanpa mengirim seluruh kartu).
create or replace function public.admin_ringkas(p_token uuid)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  if public.admin_email(p_token) is null then return json_build_object('ok', false, 'err', 'bukan_admin'); end if;
  return json_build_object('ok', true, 'users', (
    select coalesce(json_agg(u order by u.diubah desc nulls last), '[]'::json) from (
      select a.email, a.nama, a.hp, a.dibuat, p.diubah,
        (select count(*) from jsonb_object_keys(coalesce(p.state->'cards', '{}'::jsonb))) as kartu,
        (select coalesce(json_agg(c.key::int), '[]'::json) from jsonb_each(coalesce(p.state->'cards', '{}'::jsonb)) c
           where (c.value->>'q')::int = 1) as lulus,
        (select count(*) from jsonb_each(coalesce(p.state->'cards', '{}'::jsonb)) c
           where (c.value->>'q')::int = 1 and (c.value->>'iv')::numeric >= 21) as dikuasai,
        (select count(*) from jsonb_object_keys(coalesce(p.state->'days', '{}'::jsonb))) as hari,
        (select coalesce(sum((d.value->>'ok')::int), 0) * 10 from jsonb_each(coalesce(p.state->'days', '{}'::jsonb)) d) as poin,
        p.state->'sk' as sk
      from public.akun a left join public.progres p on p.email = a.email
    ) u));
end $$;

-- Detail satu pengguna: seluruh isi progresnya.
create or replace function public.admin_detail(p_token uuid, p_email text)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  if public.admin_email(p_token) is null then return json_build_object('ok', false, 'err', 'bukan_admin'); end if;
  return json_build_object('ok', true, 'state', (select state from public.progres where email = lower(trim(p_email))));
end $$;

revoke all on function public.admin_email(uuid), public.admin_cek(uuid), public.admin_ringkas(uuid), public.admin_detail(uuid, text) from public;
grant execute on function public.admin_cek(uuid), public.admin_ringkas(uuid), public.admin_detail(uuid, text) to anon, authenticated;

insert into public.admin (email) values ('EMAIL_ADMIN') on conflict do nothing;
