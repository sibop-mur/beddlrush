-- BeddlRush 2.1: die neuen Figuren Chriesi und Brokkoli in den Ranglisten erlauben.
-- In Supabase unter "SQL Editor" einfügen und auf "Run" klicken.
-- Das Skript ändert nur die Liste der erlaubten Figuren, keine Einträge,
-- und kann gefahrlos mehrmals ausgeführt werden.

-- Rangliste Bandgumper
alter table public.scores drop constraint if exists scores_c_check;
alter table public.scores add constraint scores_c_check
  check (c in ('nuss','mand','baum','zitr','rueb','chri','brok'));

-- Rangliste Wägelirase (nur falls die Tabelle schon angelegt ist)
do $$
begin
  if to_regclass('public.scores_wagen') is not null then
    alter table public.scores_wagen drop constraint if exists scores_wagen_c_check;
    alter table public.scores_wagen add constraint scores_wagen_c_check
      check (c in ('nuss','mand','baum','zitr','rueb','chri','brok'));
  end if;
end $$;
