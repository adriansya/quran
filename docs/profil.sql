-- Makna Qur'an: nama & nomor HP saat daftar (jalankan sekali di Supabase → SQL Editor → New query → Run).
-- Aman dijalankan ulang. Membutuhkan login-pin.sql dan admin.sql yang sudah terpasang.

alter table public.akun add column if not exists nama text;
alter table public.akun add column if not exists hp text;

-- Nomor HP dirapikan: hanya angka; +62/62 di depan menjadi 0. Hasil null bila tidak sah.
create or replace function public._norm_hp(p text)
returns text language plpgsql immutable as $$
declare h text := regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g');
begin
  if h like '+62%' then h := '0' || substr(h, 4); elsif h like '62%' then h := '0' || substr(h, 3); end if;
  if h ~ '^0[0-9]{8,14}$' or h ~ '^\+[0-9]{8,15}$' then return h; end if;
  return null;
end $$;

-- Masuk / daftar. Daftar baru wajib mengisi nama dan nomor HP.
drop function if exists public.masuk(text, text, boolean);
create or replace function public.masuk(p_email text, p_pin text, p_daftar boolean default false, p_nama text default null, p_hp text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  e text := lower(trim(p_email));
  v_nm text := nullif(trim(regexp_replace(coalesce(p_nama, ''), '\s+', ' ', 'g')), '');
  v_hp text := public._norm_hp(p_hp);
  a public.akun;
  t uuid;
  lama jsonb;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then return json_build_object('ok', false, 'err', 'email'); end if;
  if p_pin !~ '^[0-9]{4}$' then return json_build_object('ok', false, 'err', 'pin'); end if;
  select * into a from public.akun where email = e for update;
  if not found then
    if not p_daftar then return json_build_object('ok', false, 'err', 'baru'); end if;
    if v_nm is null or length(v_nm) < 2 or length(v_nm) > 80 then return json_build_object('ok', false, 'err', 'nama'); end if;
    if v_hp is null then return json_build_object('ok', false, 'err', 'hp'); end if;
    insert into public.akun (email, pin_hash, nama, hp) values (e, crypt(p_pin, gen_salt('bf')), v_nm, v_hp) returning * into a;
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
  return json_build_object('ok', true, 'token', t, 'email', e, 'nama', a.nama, 'lengkap', a.nama is not null and a.hp is not null);
end $$;

-- Ambil progres, sekaligus nama & kelengkapan data.
create or replace function public.ambil_progres(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare e text; a public.akun;
begin
  select email into e from public.sesi where token = p_token;
  if e is null then return json_build_object('ok', false, 'err', 'sesi'); end if;
  select * into a from public.akun where email = e;
  return json_build_object('ok', true, 'email', e, 'nama', a.nama, 'lengkap', a.nama is not null and a.hp is not null,
    'state', (select state from public.progres where email = e));
end $$;

-- Lengkapi / ubah nama & nomor HP (untuk akun lama yang belum mengisi).
create or replace function public.ubah_profil(p_token uuid, p_nama text, p_hp text)
returns json language plpgsql security definer set search_path = public as $$
declare e text; v_nm text := nullif(trim(regexp_replace(coalesce(p_nama, ''), '\s+', ' ', 'g')), ''); v_hp text := public._norm_hp(p_hp);
begin
  select email into e from public.sesi where token = p_token;
  if e is null then return json_build_object('ok', false, 'err', 'sesi'); end if;
  if v_nm is null or length(v_nm) < 2 or length(v_nm) > 80 then return json_build_object('ok', false, 'err', 'nama'); end if;
  if v_hp is null then return json_build_object('ok', false, 'err', 'hp'); end if;
  update public.akun set nama = v_nm, hp = v_hp where email = e;
  return json_build_object('ok', true, 'nama', v_nm);
end $$;

-- Admin: ringkasan pendaftar kini memuat nama & nomor HP.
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

revoke all on function public.masuk(text, text, boolean, text, text), public.ambil_progres(uuid), public.ubah_profil(uuid, text, text), public._norm_hp(text) from public;
grant execute on function public.masuk(text, text, boolean, text, text), public.ambil_progres(uuid), public.ubah_profil(uuid, text, text) to anon, authenticated;
