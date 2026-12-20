-- BeddlRush: Tabelle für die gemeinsame Rangliste.
-- In Supabase unter "SQL Editor" einfügen und auf "Run" klicken.

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  player text not null check (char_length(player) between 6 and 64),
  n text not null check (char_length(n) between 1 and 12),
  s integer not null check (s between 1 and 1000000),
  b integer not null default 0 check (b between 0 and 100000),
  c text not null default 'nuss' check (c in ('nuss','mand','baum','zitr','rueb')),
  created_at timestamptz not null default now()
);

create index if not exists scores_s_idx on public.scores (s desc);

-- Zugriffsregeln: alle dürfen lesen und neue Scores eintragen,
-- aber niemand darf fremde Einträge ändern oder löschen (ausser dir im Supabase-Dashboard).
alter table public.scores enable row level security;

drop policy if exists "alle lesen" on public.scores;
create policy "alle lesen" on public.scores for select to anon using (true);

drop policy if exists "alle eintragen" on public.scores;
create policy "alle eintragen" on public.scores for insert to anon with check (true);
