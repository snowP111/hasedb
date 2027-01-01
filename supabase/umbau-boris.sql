-- Purrpose – Boris fragt um 14:30 und 21:00 Uhr (01.01.2027)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen, NACH umbau-alle-arten.sql. Mehrfaches Ausführen schadet nicht.
-- Hier ist nichts einzusetzen. Zeitplan (alle 15 Minuten), Geheimnis, Geräte, Schalter, Einträge und Challenges bleiben, wie sie sind.
--
--   geraete_belegen      – zwei feste Zeiten, Berliner Zeit, jeden Tag gleich. Jede gilt nur eine halbe Stunde, danach kommt sie nicht mehr nach.
--                          Nur, wenn heute bei mindestens einer verfolgten Art etwas fehlt. Je Gerät und Zeit höchstens einmal.
--   geraete.zuletzt_zeit – welche der beiden Zeiten das Gerät zuletzt bekommen hat (Beginn des Fensters)
--   geraete.seit         – seit wann es die Zeile in dieser Form gibt (Anmeldung oder dieser Umbau)
--   zeit_woche, zeit_ende bleiben stehen, wirken aber nicht mehr: Offene Browser mit v35 schreiben sie noch.
--
-- Inzwischen regelt umbau-banden.sql die Erinnerung. Ist es gelaufen, lässt diese Datei dessen Stand in Ruhe, der Zeitplan läuft dann jede Minute.
-- umbau-alle-arten.sql und die älteren Dateien im Repo lassen diesen Stand in Ruhe. Alte Kopien, die noch im SQL Editor
-- gespeichert sind, tun das nicht: Bitte nicht mehr ausführen. Ist es doch passiert, diese Datei noch einmal ausführen.
--
-- Ist der neue Stand aktiv? Liest nur, dreimal „true“ heißt ja:
--   select (select count(*) = 2 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name in ('zuletzt_zeit', 'seit')) as spalten_da,
--          coalesce(pg_get_functiondef(to_regprocedure('public.geraete_belegen(timestamptz)')) like '%zuletzt_zeit%', false) as zwei_feste_zeiten,
--          exists (select 1 from cron.job where jobname = 'hasebau-erinnerung' and schedule in ('*/15 * * * *', '* * * * *')) as zeitplan_da;

begin;

do $$ begin
  if to_regclass('public.geraete') is null or to_regclass('public.gewohnheiten') is null or to_regclass('public.zaehltage') is null
      or to_regprocedure('public.challenge_starten(date,integer,text)') is null then
    raise exception 'Bitte zuerst supabase/umbau-alle-arten.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

alter table public.geraete add column if not exists zuletzt_zeit timestamptz;
-- Was es schon gibt, zählt ab diesem Umbau. Schreiben darf beide Spalten nur die Datenbank selbst: authenticated hat nur die Uhrzeiten.
alter table public.geraete add column if not exists seit timestamptz not null default now();

-- ---------------------------------------------------------------- Fällige Geräte belegen (nur die Funktion „erinnerung“)
-- Ein einziger Befehl: Überschneiden sich zwei Läufe, wartet der zweite auf die Zeile, prüft sie neu und lässt sie aus.
-- zuletzt_erinnert (nur der Tag) wird weiter geschrieben, das Gerät merkt ihn sich beim Ausschalten. Kommt eine Zeile erst im laufenden
-- Fenster dazu und wurde heute schon erinnert, ist nicht zu sehen, ob es dieses Fenster war. Dann lieber keine als zwei.
-- rest_sekunden: Die erste verfällt um 21:00, wenn die zweite kommt, die zweite um Mitternacht. Was jemand verfolgt, gilt wie in umbau-alle-arten.sql.
-- umbau-banden.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if to_regclass('public.banden') is not null then return; end if;
  execute $alt$
create or replace function public.geraete_belegen(p_jetzt timestamptz default now())
returns table (id uuid, adresse text, p256dh text, auth text, rest_sekunden integer)
language sql volatile security definer set search_path = '' as $$
  with tag as (
    select (p_jetzt at time zone 'Europe/Berlin')::date as heute
  ), uhr as (
    select t.heute, (t.heute + f.von) at time zone 'Europe/Berlin' as beginn, (t.heute + f.verfall) at time zone 'Europe/Berlin' as verfall
    from tag t, (values (interval '14:30', interval '21:00'), (interval '21:00', interval '24:00')) f (von, verfall)
  )
  update public.geraete g set zuletzt_erinnert = u.heute, zuletzt_zeit = u.beginn
  from uhr u
  where p_jetzt >= u.beginn and p_jetzt < u.beginn + interval '30 minutes'
    and (g.zuletzt_zeit is null or g.zuletzt_zeit < u.beginn)
    and (g.zuletzt_erinnert is null or g.zuletzt_erinnert < u.heute or g.seit < u.beginn)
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
  returning g.id, g.adresse, g.p256dh, g.auth, floor(extract(epoch from (u.verfall - p_jetzt)))::integer
$$;
revoke all on function public.geraete_belegen(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.geraete_belegen(timestamptz) to service_role;
  $alt$;
end $wenn$;

commit;

-- PostgREST soll die Spalten sofort kennen
notify pgrst, 'reload schema';
