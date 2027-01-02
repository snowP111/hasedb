-- Purrpose – Preise sieht nur noch die Person selbst (01.01.2027)
-- ERST AUSFÜHREN, WENN ALLE AUF VERSION 38 SIND (steht in der App unter „Ich“ ganz unten). Davor zeigte Version 37 nur noch Gras:
-- Sie fragt die Preise aller direkt ab und bekäme dann gar keine Antwort. Kaputt geht dabei nichts, nach dem Neuöffnen ist alles wieder da.
-- Nach umbau-banden.sql. Mehrfaches Ausführen schadet nicht. Eintragen und Ändern des eigenen Preises geht weiter.
--
-- Zurück:        grant select on table public.gewohnheiten to authenticated;
-- Ist sie aktiv? select not has_column_privilege('authenticated', 'public.gewohnheiten', 'preis', 'select') as preise_gesperrt;   -- „true“ heißt ja

begin;
do $$ begin
  if to_regprocedure('public.meine_preise()') is null then raise exception 'Bitte zuerst supabase/umbau-banden.sql ausführen. Es wurde nichts geändert.'; end if;
end $$;
revoke select on table public.gewohnheiten from authenticated;
grant select (user_id, art, verfolgt) on table public.gewohnheiten to authenticated;   -- den eigenen Preis liest stand_laden über meine_preise und schreibt preis_setzen
commit;
notify pgrst, 'reload schema';
