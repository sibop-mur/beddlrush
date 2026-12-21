-- BeddlRush 3.0: gemeinsame Rangliste für das Priis-Duell und Freigabe der neuen Figuren.
-- In Supabase unter "SQL Editor" einfügen und auf "Run" klicken.
-- Voraussetzung: supabase.sql und supabase-konten.sql wurden schon einmal ausgeführt.
-- Das Skript kann gefahrlos mehrmals ausgeführt werden. Bestehende Einträge bleiben erhalten.

begin;

-- 0) Fehlen die Spielerkonten, hier abbrechen, ohne etwas zu ändern
do $$
begin
  if to_regprocedure('public.save_score(text,text,text,integer,integer,text)') is null then
    raise exception 'Bitte zuerst supabase.sql und supabase-konten.sql ausführen';
  end if;
end $$;

-- 1) Tabelle (b = richtige Antworten, s = Punkte, uid = anonymes Konto des Spielers)
create table if not exists public.scores_duell (
  id bigint generated always as identity primary key,
  player text not null check (player ~ '^[A-Za-z0-9-]{6,64}$'),
  n text not null check (char_length(n) between 1 and 12),
  s integer not null check (s between 1 and 50000),
  b integer not null check (b between 1 and 1000),
  c text not null default 'nuss',
  created_at timestamptz not null default now(),
  uid uuid,
  -- Pro richtige Antwort 10 bis 15 Punkte, ab der 5. in Folge doppelt, ab der 10. dreifach
  constraint scores_duell_plausibel
    check (s >= b * 10 and s <= b * 15 + greatest(b - 4, 0) * 15 + greatest(b - 9, 0) * 15)
);

create index if not exists scores_duell_s_idx on public.scores_duell (s desc);
create index if not exists scores_duell_player_idx on public.scores_duell (player, created_at desc);
create index if not exists scores_duell_created_idx on public.scores_duell (created_at desc);
create unique index if not exists scores_duell_uid_key on public.scores_duell (uid);

-- 2) Rechte: alle dürfen lesen (ohne die Konto-Spalte), geschrieben wird nur über save_score()
alter table public.scores_duell enable row level security;
revoke all on public.scores_duell from anon, authenticated;
grant select (id, player, n, s, b, c, created_at) on public.scores_duell to anon, authenticated;

drop policy if exists "alle lesen" on public.scores_duell;
create policy "alle lesen" on public.scores_duell for select to anon, authenticated using (true);

-- 3) Schutz vor Spam, gleich wie bei den anderen Ranglisten: Zeitstempel setzt die Datenbank selbst,
--    pro Spieler höchstens 1 Eintrag alle 30 Sekunden,
--    insgesamt höchstens 30 Einträge pro Minute und 50'000 Einträge total.
create or replace function public.scores_duell_guard() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.n := btrim(new.n);
  if new.n = '' then
    raise exception 'Name fehlt';
  end if;
  if exists (select 1 from public.scores_duell
             where player = new.player and created_at > now() - interval '30 seconds') then
    raise exception 'Bitte kurz warten';
  end if;
  if (select count(*) from public.scores_duell where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Gerade zu viele Einträge';
  end if;
  if (select count(*) from public.scores_duell) >= 50000 then
    raise exception 'Rangliste ist voll';
  end if;
  return new;
end;
$$;

drop trigger if exists scores_duell_guard on public.scores_duell;
create trigger scores_duell_guard before insert on public.scores_duell
  for each row execute function public.scores_duell_guard();

-- 4) Figuren: statt einer festen Liste gilt neu "3 bis 6 Kleinbuchstaben".
--    So braucht es für künftige Figuren kein Skript mehr. Unbekannte Kürzel zeigt das Spiel als Erdnüssli.
do $$
declare
  t text;
  r record;
begin
  foreach t in array array['scores', 'scores_wagen', 'scores_duell'] loop
    -- alle bisherigen Prüfregeln, die nur die Spalte c betreffen, durch die neue ersetzen
    for r in
      select k.conname
      from pg_constraint k
      join pg_attribute a on a.attrelid = k.conrelid and a.attname = 'c'
      where k.conrelid = format('public.%I', t)::regclass and k.contype = 'c' and k.conkey = array[a.attnum]
    loop
      execute format('alter table public.%I drop constraint %I', t, r.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (c ~ ''^[a-z]{3,6}$'')', t, t || '_c_check');
  end loop;
end $$;

-- 5) Rekord speichern: wie bisher, neu auch für scores_duell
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

notify pgrst, 'reload schema';

commit;

-- 6) Kontrolle: in allen drei Zeilen muss bei "bereit" true stehen
select t.tabelle,
       to_regclass('public.' || t.tabelle) is not null
         and has_column_privilege('anon', 'public.' || t.tabelle, 's', 'select')
         and not has_any_column_privilege('anon', 'public.' || t.tabelle, 'insert')
         and exists (select 1 from pg_constraint
                     where conrelid = ('public.' || t.tabelle)::regclass and conname = t.tabelle || '_c_check')
         as bereit
from (values ('scores'), ('scores_wagen'), ('scores_duell')) as t(tabelle);
