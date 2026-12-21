-- BeddlRush 2.2: anonyme Spielerkonten für die gemeinsamen Ranglisten.
-- Jedes Gerät bekommt beim ersten Rekord unsichtbar ein anonymes Konto (ohne Name, E-Mail oder Passwort).
-- Danach gilt: pro Spieler genau ein Eintrag, und nur der Besitzer kann ihn verbessern, nur mit einem höheren Score.
--
-- VORHER in Supabase einschalten: Authentication → Sign In / Providers → "Allow anonymous sign-ins".
-- Dann dieses Skript im "SQL Editor" einfügen und auf "Run" klicken.
-- Das Skript kann gefahrlos mehrmals ausgeführt werden. Bestehende Einträge bleiben erhalten.

-- 1) Rangliste Wägelirase anlegen, falls sie noch fehlt (gleich wie supabase-wagen.sql)
-- 1a) Tabelle (b = gefahrene Meter, s = Punkte = Meter + 5 pro Rappen)
create table if not exists public.scores_wagen (
  id bigint generated always as identity primary key,
  player text not null check (player ~ '^[A-Za-z0-9-]{6,64}$'),
  n text not null check (char_length(n) between 1 and 12),
  s integer not null check (s between 1 and 2000000),
  b integer not null check (b between 1 and 500000),
  c text not null default 'nuss' check (c in ('nuss','mand','baum','zitr','rueb','chri','brok')),
  created_at timestamptz not null default now(),
  -- Punkte sind mindestens die Meter und höchstens etwa 5-mal so viel
  constraint scores_wagen_plausibel check (s >= b and s <= b * 5 + 50)
);

create index if not exists scores_wagen_s_idx on public.scores_wagen (s desc);
create index if not exists scores_wagen_player_idx on public.scores_wagen (player, created_at desc);
create index if not exists scores_wagen_created_idx on public.scores_wagen (created_at desc);

-- 1b) Rechte: Besucher (anon) dürfen nur lesen und neue Einträge anlegen.
--    Ändern und Löschen ist niemandem ausser dir im Supabase-Dashboard erlaubt.
revoke all on public.scores_wagen from anon, authenticated;
grant select on public.scores_wagen to anon;
grant insert (player, n, s, b, c) on public.scores_wagen to anon;

alter table public.scores_wagen enable row level security;

drop policy if exists "alle lesen" on public.scores_wagen;
create policy "alle lesen" on public.scores_wagen for select to anon using (true);

drop policy if exists "alle eintragen" on public.scores_wagen;
create policy "alle eintragen" on public.scores_wagen for insert to anon with check (true);

-- 1c) Schutz vor Spam: Zeitstempel setzt die Datenbank selbst,
--    pro Gerät höchstens 1 Eintrag alle 30 Sekunden,
--    insgesamt höchstens 30 Einträge pro Minute und 50'000 Einträge total.
create or replace function public.scores_wagen_guard() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.n := btrim(new.n);
  if new.n = '' then
    raise exception 'Name fehlt';
  end if;
  if exists (select 1 from public.scores_wagen
             where player = new.player and created_at > now() - interval '30 seconds') then
    raise exception 'Bitte kurz warten';
  end if;
  if (select count(*) from public.scores_wagen where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Gerade zu viele Einträge';
  end if;
  if (select count(*) from public.scores_wagen) >= 50000 then
    raise exception 'Rangliste ist voll';
  end if;
  return new;
end;
$$;

drop trigger if exists scores_wagen_guard on public.scores_wagen;
create trigger scores_wagen_guard before insert on public.scores_wagen
  for each row execute function public.scores_wagen_guard();

-- 2) Beide Ranglisten auf Spielerkonten umstellen
do $$
declare t text;
begin
  foreach t in array array['scores','scores_wagen'] loop
    -- uid = anonymes Konto des Spielers; alte Einträge behalten uid = null
    execute format('alter table public.%I add column if not exists uid uuid', t);
    execute format('create unique index if not exists %I on public.%I (uid)', t || '_uid_key', t);
    -- Besucher dürfen nur noch lesen (ohne die Konto-Spalte). Schreiben geht nur über save_score().
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select (id, player, n, s, b, c, created_at) on public.%I to anon, authenticated', t);
    execute format('drop policy if exists "alle eintragen" on public.%I', t);
    execute format('drop policy if exists "alle lesen" on public.%I', t);
    execute format('create policy "alle lesen" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

-- 3) Rekord speichern: nur mit Konto, nur der eigene Eintrag, nur wenn der Score höher ist.
--    Die Schutzregeln von oben (Name, 30 Sekunden, Plausibilität, Obergrenzen) gelten weiterhin.
create or replace function public.save_score(p_table text, p_player text, p_n text, p_s integer, p_b integer, p_c text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  u uuid := auth.uid();
  pl text := p_player;
  taken boolean;
  best integer;
begin
  if u is null then
    raise exception 'Nicht angemeldet';
  end if;
  if p_table not in ('scores', 'scores_wagen', 'scores_duell') then
    raise exception 'Unbekannte Rangliste';
  end if;
  -- Geräte-Kennung ungültig oder schon von einem anderen Konto benutzt: dann die Konto-Kennung nehmen
  if pl is null or pl !~ '^[A-Za-z0-9-]{6,64}$' then
    pl := u::text;
  end if;
  execute format('select exists (select 1 from public.%I where player = $1 and uid is not null and uid <> $2)', p_table)
    into taken using pl, u;
  if taken then
    pl := u::text;
  end if;
  execute format(
    'insert into public.%I as t (uid, player, n, s, b, c) values ($1, $2, $3, $4, $5, $6)
     on conflict (uid) do update set n = excluded.n, s = excluded.s, b = excluded.b, c = excluded.c, created_at = now()
     where t.s < excluded.s', p_table)
    using u, pl, p_n, p_s, p_b, p_c;
  execute format('select s from public.%I where uid = $1', p_table) into best using u;
  return best;
end;
$$;

revoke all on function public.save_score(text, text, text, integer, integer, text) from public, anon;
grant execute on function public.save_score(text, text, text, integer, integer, text) to authenticated;
