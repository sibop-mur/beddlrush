-- BeddlRush: Tabelle und Schutzregeln für die gemeinsame Rangliste.
-- In Supabase unter "SQL Editor" einfügen und auf "Run" klicken.
-- Das Skript kann gefahrlos mehrmals ausgeführt werden.

-- 1) Tabelle
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  player text not null check (player ~ '^[A-Za-z0-9-]{6,64}$'),
  n text not null check (char_length(n) between 1 and 12),
  s integer not null check (s between 1 and 1000000),
  b integer not null check (b between 1 and 100000),
  c text not null default 'nuss' check (c in ('nuss','mand','baum','zitr','rueb','chri','brok')),
  created_at timestamptz not null default now(),
  -- mehr als 25 Punkte pro Band sind im Spiel nicht möglich
  constraint scores_plausibel check (s <= b * 25 + 50)
);

create index if not exists scores_s_idx on public.scores (s desc);
create index if not exists scores_player_idx on public.scores (player, created_at desc);
create index if not exists scores_created_idx on public.scores (created_at desc);

-- 2) Rechte: Besucher (anon) dürfen nur lesen und neue Einträge anlegen.
--    Ändern und Löschen ist niemandem ausser dir im Supabase-Dashboard erlaubt.
revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon;
grant insert (player, n, s, b, c) on public.scores to anon;

alter table public.scores enable row level security;

drop policy if exists "alle lesen" on public.scores;
create policy "alle lesen" on public.scores for select to anon using (true);

drop policy if exists "alle eintragen" on public.scores;
create policy "alle eintragen" on public.scores for insert to anon with check (true);

-- 3) Schutz vor Spam: Zeitstempel setzt die Datenbank selbst,
--    pro Gerät höchstens 1 Eintrag alle 30 Sekunden,
--    insgesamt höchstens 30 Einträge pro Minute und 50'000 Einträge total.
create or replace function public.scores_guard() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.n := btrim(new.n);
  if new.n = '' then
    raise exception 'Name fehlt';
  end if;
  if exists (select 1 from public.scores
             where player = new.player and created_at > now() - interval '30 seconds') then
    raise exception 'Bitte kurz warten';
  end if;
  if (select count(*) from public.scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Gerade zu viele Einträge';
  end if;
  if (select count(*) from public.scores) >= 50000 then
    raise exception 'Rangliste ist voll';
  end if;
  return new;
end;
$$;

drop trigger if exists scores_guard on public.scores;
create trigger scores_guard before insert on public.scores
  for each row execute function public.scores_guard();
