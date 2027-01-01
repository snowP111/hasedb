-- Purrpose – Erinnerung und Challenge für Gras, Zigaretten und Bier (01.01.2027)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen, NACH umbau-erinnerung.sql, umbau-challenge.sql,
-- umbau-challenge-mitteilungen.sql und umbau-gewohnheiten.sql. Mehrfaches Ausführen schadet nicht. Hier ist nichts einzusetzen.
-- Geräte, Uhrzeiten, Schalter, der Tag der letzten Erinnerung, Einträge und Challenges bleiben, wie sie sind.
--
--   challenges.art    – worum es geht. Was es schon gibt, bleibt Gras.
--   challenge_starten – nimmt die Art an. Ohne Angabe Gras, so starten Browser mit v34 weiter.
--   geraete_belegen   – erinnert, wenn heute bei mindestens einer verfolgten Art etwas fehlt (die Uhrzeiten regelt inzwischen umbau-boris.sql)
--
-- Die älteren Dateien im Repo erkennen diesen Stand und lassen die beiden Funktionen in Ruhe. Alte Kopien, die noch im
-- SQL Editor gespeichert sind, tun das nicht: Bitte nicht mehr ausführen. Ist es doch passiert, diese Datei noch einmal ausführen.
--
-- Ist der neue Stand aktiv? Liest nur, dreimal „true“ heißt ja:
--   select to_regprocedure('public.challenge_starten(date,integer,text)') is not null as challenge_mit_art,
--          to_regprocedure('public.challenge_starten(date,integer)') is null          as alte_fassung_weg,
--          coalesce(pg_get_functiondef(to_regprocedure('public.geraete_belegen(timestamptz)')) like '%gewohnheiten%', false) as erinnerung_je_art;

begin;

do $$ begin
  if to_regclass('public.geraete') is null then
    raise exception 'Bitte zuerst supabase/umbau-erinnerung.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.challenges') is null or to_regclass('public.challenge_teilnahme') is null then
    raise exception 'Bitte zuerst supabase/umbau-challenge.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.challenge_mitteilungen') is null then
    raise exception 'Bitte zuerst supabase/umbau-challenge-mitteilungen.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.zaehltage') is null or to_regclass('public.gewohnheiten') is null then
    raise exception 'Bitte zuerst supabase/umbau-gewohnheiten.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- ---------------------------------------------------------------- Art der Challenge
alter table public.challenges add column if not exists art text not null default 'gras';
alter table public.challenges drop constraint if exists challenges_art;
alter table public.challenges add constraint challenges_art check (art ~ '^[a-z]{2,20}$');   -- wie in gewohnheiten, eine weitere Art braucht hier nichts

-- ---------------------------------------------------------------- Challenge starten (App)
-- Eine Fassung, nicht zwei: Gibt es den Namen doppelt, weiß die Schnittstelle bei alten Browsern nicht, welche gemeint ist.
-- Weiter der einzige Weg, eine anzulegen, und weiter höchstens eine zur gleichen Zeit, egal für welche Art.
drop function if exists public.challenge_starten(date, integer);
-- umbau-banden.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if to_regclass('public.banden') is not null then return; end if;
  execute $alt$
create or replace function public.challenge_starten(p_beginn date, p_dauer integer, p_art text default 'gras') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  ich uuid := auth.uid();
  heute date := (now() at time zone 'Europe/Berlin')::date;
  neu uuid;
begin
  if ich is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  if p_beginn is null or p_beginn < heute or p_beginn > heute + 30 then
    raise exception 'Der Start muss zwischen heute und in 30 Tagen liegen.' using errcode = '22023';
  end if;
  if p_dauer is null or p_dauer < 1 or p_dauer > 100 then
    raise exception 'Die Dauer muss zwischen 1 und 100 Tagen liegen.' using errcode = '22023';
  end if;
  if p_art is null or p_art !~ '^[a-z]{2,20}$' then
    raise exception 'Diese Art gibt es nicht.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('hasebau_challenge'));   -- gleichzeitige Starts nacheinander, sonst droht ein Deadlock
  begin
    insert into public.challenges (ersteller, beginn, dauer, art) values (ich, p_beginn, p_dauer, p_art) returning id into neu;
  exception when exclusion_violation then
    raise exception 'Es gibt schon eine Challenge.' using errcode = '23P01';
  end;
  insert into public.challenge_teilnahme (challenge_id, user_id) values (neu, ich);
  return neu;
end $$;
revoke all on function public.challenge_starten(date, integer, text) from public, anon, authenticated;
grant execute on function public.challenge_starten(date, integer, text) to authenticated;
  $alt$;
end $wenn$;

-- ---------------------------------------------------------------- Fällige Geräte belegen (nur die Funktion „erinnerung“)
-- Wie bisher ein einziger Befehl: Überschneiden sich zwei Läufe, wartet der zweite auf die Zeile, prüft sie neu und lässt sie aus.
-- zuletzt_erinnert bleibt die Sperre, darum kommt auch am Tag des Umbaus höchstens eine Erinnerung je Gerät.
-- Was jemand verfolgt, steht in gewohnheiten und gilt wie in arten.js: ohne Zeile nur Gras, und ist gar nichts an, auch Gras.
-- umbau-boris.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'zuletzt_zeit') then return; end if;
  execute $alt$
create or replace function public.geraete_belegen(p_jetzt timestamptz default now())
returns table (id uuid, adresse text, p256dh text, auth text, rest_sekunden integer)
language sql volatile security definer set search_path = '' as $$
  with uhr as (
    select (p_jetzt at time zone 'Europe/Berlin')::date as heute, (p_jetzt at time zone 'Europe/Berlin')::time as zeit
  )
  update public.geraete g set zuletzt_erinnert = u.heute
  from uhr u
  where u.zeit >= case when extract(isodow from u.heute) in (6, 7) then g.zeit_ende else g.zeit_woche end
    and (g.zuletzt_erinnert is null or g.zuletzt_erinnert < u.heute)
    and g.erinnerung
    and (
      -- Gras: steht in rauchtage
      (coalesce((select w.verfolgt from public.gewohnheiten w where w.user_id = g.user_id and w.art = 'gras'), true)
          or not exists (select 1 from public.gewohnheiten w where w.user_id = g.user_id and w.verfolgt))
        and not exists (select 1 from public.rauchtage r where r.user_id = g.user_id and r.datum = u.heute)
      -- alles andere: steht in zaehltage
      or exists (select 1 from public.gewohnheiten w where w.user_id = g.user_id and w.verfolgt and w.art <> 'gras'
        and not exists (select 1 from public.zaehltage z where z.user_id = g.user_id and z.datum = u.heute and z.art = w.art))
    )
  returning g.id, g.adresse, g.p256dh, g.auth,
    floor(extract(epoch from ((u.heute + 1)::timestamp at time zone 'Europe/Berlin') - p_jetzt))::integer
$$;
revoke all on function public.geraete_belegen(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.geraete_belegen(timestamptz) to service_role;
  $alt$;
end $wenn$;

commit;

-- PostgREST soll Spalte und Funktion sofort kennen
notify pgrst, 'reload schema';
