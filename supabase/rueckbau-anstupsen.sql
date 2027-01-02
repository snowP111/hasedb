-- Purrpose – Rückweg: macht umbau-anstupsen.sql rückgängig. Weg sind danach nur die Anstupser und der Schalter dafür, sonst nichts.
-- App und Funktion „erinnerung“ müssen nicht zurückgedreht werden: Ohne die Tabelle fehlt in der App der Knopf. Mehrfaches Ausführen schadet nicht.
begin;
set local lock_timeout = '15s';
do $$
declare f record;
begin
  if to_regclass('public.bande_mitglieder') is not null then drop trigger if exists anstupser_austritt on public.bande_mitglieder; end if;
  for f in select p.oid::regprocedure as was from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'anstupsen', 'anstupser_laden', 'anstupser_gesehen', 'geraet_schalter', 'anstupser_portion', 'anstupser_wartend', 'anstupser_nach_austritt') loop
    execute format('drop function %s', f.was);
  end loop;
  if exists (select 1 from cron.job where jobname = 'purrpose-anstupser-aufraeumen') then perform cron.unschedule('purrpose-anstupser-aufraeumen'); end if;
  -- Nur für Anstupser angemeldet: Diese Geräte bekämen nichts mehr, und die App zeigte trotzdem „an“
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'anstupser') then
    execute 'delete from public.geraete g where g.anstupser and not g.erinnerung and not g.challenges';
  end if;
end $$;
drop table if exists public.anstupser;
alter table public.geraete drop column if exists anstupser;
commit;   -- erinnerung_laeufe bleibt: Sie fragt selbst, ob es Anstupser gibt
notify pgrst, 'reload schema';
