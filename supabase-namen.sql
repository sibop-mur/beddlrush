-- BeddlRush 4.0: Namen prüfen und ändern.
-- In Supabase unter "SQL Editor" einfügen und auf "Run" klicken.
-- Voraussetzung: supabase.sql, supabase-konten.sql und supabase-duell.sql wurden schon einmal ausgeführt.
-- Das Skript kann gefahrlos mehrmals ausgeführt werden. Bestehende Einträge bleiben erhalten.
--
-- Das Spiel prüft Namen schon selbst (js/rangliste/namen.js). Hier prüft sie auch die Datenbank,
-- damit niemand die Prüfung umgehen kann. Die Wortlisten sollen an beiden Orten gleich sein.

begin;

-- 0) Fehlt eine Rangliste, hier abbrechen, ohne etwas zu ändern
do $$
begin
  if to_regclass('public.scores_duell') is null
     or to_regprocedure('public.save_score(text,text,text,integer,integer,text)') is null then
    raise exception 'Bitte zuerst supabase.sql, supabase-konten.sql und supabase-duell.sql ausführen';
  end if;
end $$;

-- 1) Ist der Name erlaubt?
create or replace function public.name_ok(p_n text) returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  -- kommt eines davon irgendwo im Namen vor, ist er tabu
  parts constant text := '
     hurensohn hurens huresohn hueresohn hitler siegheil goebbels holocaust auschwitz arschloch
     arschgeige arschfick ficken ficker fickdi fickt fotze schlampe nutte wichser wixer missgeburt
     schwuchtel spast pimmel titten scheiss scheisse schafseckel kinderfick fuck motherf bitch nigger
     nigga faggot whore asshole pussy penis vagina porno cumshot blowjob siktir sikerim aminakoy
     orospu yarrak yarak amcik pezevenk gotveren kahpe vaffanculo stronzo puttana minchia putain
     connard encule hijodeputa pendejo kurwa pizda jebem jebote qifsha';
  -- nur als ganzes Wort
  words constant text := '
     hure huren huere arsch arsche fick neger nazi nazis sex sexy anal anus kacke pisse piss shit
     cunt cock dildo porn slut rape kkk spasti mongo kanake muschi schwanz bastard sik sikim amk pic
     ibne puta puto merde cazzo rapist culo picka kurva kurve pidhi';
  -- auch in die Länge gezogen: aus "abc def" wird a+b+c+|d+e+f+. Alles ausser Buchstaben trennt nur,
  -- denn beim Kopieren können andere Zeilenumbrüche hineingeraten
  parts_re constant text := regexp_replace(replace(btrim(regexp_replace(parts, '[^a-z]+', ' ', 'g')), ' ', '|'), '([a-z])', '\1+', 'g');
  words_re constant text := regexp_replace(replace(btrim(regexp_replace(words, '[^a-z]+', ' ', 'g')), ' ', '|'), '([a-z])', '\1+', 'g');
  n text;
  one text;
begin
  if p_n ~ '1488' or char_length(btrim(p_n)) < 2 then
    return false;
  end if;
  foreach one in array array['i', 'l'] loop
    -- nur Buchstaben, ohne Akzente; die 1 kann ein i oder ein l sein
    n := lower(normalize(p_n, nfkd));
    n := regexp_replace(replace(n, 'ß', 'ss'), '[1!|]', one, 'g');
    n := translate(n, '034578@$€', 'oeastbase');
    n := regexp_replace(n, '[-._,:;''*+/&~=]', ' ', 'g'); -- trennt Wörter
    n := regexp_replace(n, '[^a-z ]', '', 'g');
    if replace(n, ' ', '') = any (array['admin', 'administrator', 'moderator', 'support', 'system', 'beddlrush', 'anonym', 'gegenuber']) then
      return false;
    end if;
    if replace(n, ' ', '') ~ parts_re
       -- zusammengesetzt, falls der Name zerstückelt ist (s e x). Ein Vorname mit Initiale wie Anna L ist in Ordnung
       or (n !~ '[a-z]{3} +[a-z] *$' and replace(n, ' ', '') ~ ('^(' || words_re || ')$'))
       or n ~ ('(^| )(' || words_re || ')( |$)') then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- 2) Jeder neue oder geänderte Name wird geprüft, in allen drei Ranglisten
create or replace function public.name_guard() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not public.name_ok(new.n) then
    raise exception 'Name nicht erlaubt' using errcode = 'BR001';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['scores', 'scores_wagen', 'scores_duell'] loop
    execute format('drop trigger if exists name_guard on public.%I', t);
    execute format('create trigger name_guard before insert or update of n on public.%I
                    for each row execute function public.name_guard()', t);
  end loop;
end $$;

-- 3) Eigenen Namen ändern: nur mit Konto und nur in den eigenen Einträgen
create or replace function public.rename_player(p_n text) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  u uuid := auth.uid();
  t text;
begin
  if u is null then
    raise exception 'Nicht angemeldet';
  end if;
  foreach t in array array['scores', 'scores_wagen', 'scores_duell'] loop
    execute format('update public.%I set n = $1 where uid = $2 and n <> $1', t) using btrim(p_n), u;
  end loop;
end;
$$;

revoke all on function public.name_ok(text) from public, anon, authenticated;
revoke all on function public.name_guard() from public, anon, authenticated;
revoke all on function public.rename_player(text) from public, anon;
grant execute on function public.rename_player(text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- 4) Kontrolle: bei "bereit" muss true stehen
select public.name_ok('Murat')
       and not public.name_ok('4rsch')
       and has_function_privilege('authenticated', 'public.rename_player(text)', 'execute')
       and not has_function_privilege('anon', 'public.rename_player(text)', 'execute')
       and (select count(*) from pg_trigger where tgname = 'name_guard') = 3 as bereit;
