-- =====================================================================
--  סבב מילואים · Supabase schema
--  Run once in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Types ----------
do $$ begin
  create type entry_type as enum ('home', 'base', 'special', 'medical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type approval_status as enum ('approved', 'pending', 'rejected');
exception when duplicate_object then null; end $$;

-- ---------- Soldiers ----------
create table if not exists public.soldiers (
  id          text primary key default gen_random_uuid()::text,
  name        text not null,
  role        text not null default '',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- Entries (שיבוצים / בקשות / אירועים) ----------
create table if not exists public.entries (
  id              uuid primary key default gen_random_uuid(),
  soldier_id      text not null references public.soldiers(id) on delete cascade,
  type            entry_type not null,
  start_date      date not null,
  end_date        date not null,
  title           text not null default '',
  note            text not null default '',
  status          approval_status not null default 'pending',
  commander_note  text not null default '',
  created_by      text not null default '',          -- soldier id or 'commander'
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint entries_range_chk check (end_date >= start_date)
);

create index if not exists entries_soldier_idx on public.entries (soldier_id, start_date);
create index if not exists entries_status_idx  on public.entries (status);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists entries_touch on public.entries;
create trigger entries_touch before update on public.entries
  for each row execute function public.touch_updated_at();

-- ---------- Settings (single row) ----------
create table if not exists public.app_settings (
  id           int primary key default 1 check (id = 1),
  unit_name    text not null default 'מחלקה 2 · פלוגה ב׳',
  cycle_start  date not null default '2027-02-07',
  cycle_end    date not null default '2027-04-06'
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ---------- Commander PIN (never readable by the client) ----------
create table if not exists public.commander_secret (
  id        int primary key default 1 check (id = 1),
  pin_hash  text not null
);
insert into public.commander_secret (id, pin_hash)
values (1, extensions.crypt('1234', extensions.gen_salt('bf')))
on conflict (id) do nothing;

create or replace function public.verify_commander_pin(p_pin text) returns boolean
language sql security definer set search_path = public, extensions as $$
  select exists (select 1 from public.commander_secret where id = 1 and pin_hash = extensions.crypt(p_pin, pin_hash));
$$;

create or replace function public.change_commander_pin(p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_new !~ '^\d{4}$' then return false; end if;
  update public.commander_secret
     set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf'))
   where id = 1 and pin_hash = extensions.crypt(p_old, pin_hash);
  return found;
end $$;

revoke all on function public.verify_commander_pin(text) from public;
revoke all on function public.change_commander_pin(text, text) from public;
grant execute on function public.verify_commander_pin(text) to anon, authenticated;
grant execute on function public.change_commander_pin(text, text) to anon, authenticated;

-- ---------- Row Level Security ----------
-- The app has no logins (soldiers pick their name; the commander uses a PIN), so the anon role
-- may read/write the schedule. The PIN table has RLS with NO policies → unreachable from the client.
alter table public.soldiers         enable row level security;
alter table public.entries          enable row level security;
alter table public.app_settings     enable row level security;
alter table public.commander_secret enable row level security;

drop policy if exists soldiers_all on public.soldiers;
create policy soldiers_all on public.soldiers for all to anon, authenticated using (true) with check (true);

drop policy if exists entries_all on public.entries;
create policy entries_all on public.entries for all to anon, authenticated using (true) with check (true);

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to anon, authenticated using (true);
drop policy if exists settings_update on public.app_settings;
create policy settings_update on public.app_settings for update to anon, authenticated using (true) with check (true);

-- ---------- Realtime (live sync between phones) ----------
do $$ begin
  alter publication supabase_realtime add table public.entries, public.soldiers, public.app_settings;
exception when duplicate_object then null; end $$;

-- ---------- Seed: 6 soldiers (edit names later from the app's settings) ----------
insert into public.soldiers (id, name, role, sort_order) values
  ('s1', 'יונתן לוי',   'סמל מחלקה', 1),
  ('s2', 'עומר כהן',    'קשר',       2),
  ('s3', 'איתי מזרחי',  'נגביסט',    3),
  ('s4', 'נועם אברהם',  'חובש',      4),
  ('s5', 'דניאל פרץ',   'לוחם',      5),
  ('s6', 'רועי ביטון',  'צלף',       6)
on conflict (id) do nothing;

-- ---------- Optional seed: base rotation (2 soldiers close each weekend, rotating pairs) ----------
-- Remove this block if you prefer to build the schedule by hand in the app.
do $$
declare
  c_start date := '2027-02-07';
  c_end   date := '2027-04-06';
  sun     date := c_start;           -- 07/02/2027 is a Sunday
  wi      int  := 0;
  sid     text;
  closers text[];
begin
  if exists (select 1 from public.entries) then return; end if;
  while sun <= c_end loop
    if sun + 5 > c_end then
      insert into public.entries (soldier_id, type, start_date, end_date, title, status, created_by)
      select id, 'base', sun, c_end, 'שבוע סיום · זיכוי ציוד ושחרור', 'approved', 'commander' from public.soldiers;
    else
      closers := case wi % 3 when 0 then array['s1','s2'] when 1 then array['s3','s4'] else array['s5','s6'] end;
      foreach sid in array array['s1','s2','s3','s4','s5','s6'] loop
        if sid = any (closers) then
          insert into public.entries (soldier_id, type, start_date, end_date, title, status, created_by)
          values (sid, 'base', sun, sun + 6, 'סוגר שבת', 'approved', 'commander');
          if sun + 8 <= c_end then
            insert into public.entries (soldier_id, type, start_date, end_date, title, status, created_by)
            values (sid, 'home', sun + 7, sun + 8, 'יציאת פיצוי אחרי סגירה', 'approved', 'commander');
          end if;
        else
          insert into public.entries (soldier_id, type, start_date, end_date, title, status, created_by)
          values (sid, 'base', sun, sun + 3, 'שגרת פעילות', 'approved', 'commander'),
                 (sid, 'home', sun + 4, sun + 6, 'יציאה הביתה לסופ״ש', 'approved', 'commander');
        end if;
      end loop;
    end if;
    sun := sun + 7;
    wi  := wi + 1;
  end loop;
end $$;
