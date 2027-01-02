-- Purrpose – Sicherung vor umbau-banden.sql: legt von jeder Tabelle eine Kopie in den Ordner (Schema) „sicherung_banden“. Ändert an den Daten nichts.
-- Die App und andere Konten kommen an die Kopien nicht heran. Mehrfaches Ausführen schadet nicht: Was schon kopiert ist, bleibt, wie es beim ersten Mal war.
-- Unten steht danach je Tabelle eine Zeile. „fehlt“ = Zeilen aus der Sicherung, die es in der App nicht mehr genauso gibt. Direkt nach dem Umbau muss überall 0 stehen.
-- Später, wenn die App wieder benutzt wurde, darf dort mehr stehen: Geänderte Einträge zählen dann mit.
--
-- Aufräumen, wenn nach ein, zwei Wochen alles stimmt (löscht nur die Kopien):   drop schema sicherung_banden cascade;

create schema if not exists sicherung_banden;
revoke all on schema sicherung_banden from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['profile', 'hases', 'reviews', 'rauchtage', 'zaehltage', 'gewohnheiten', 'ziele', 'orte', 'challenges', 'challenge_teilnahme', 'geraete'] loop
    if to_regclass('sicherung_banden.' || t) is null and to_regclass('public.' || t) is not null then
      execute format('create table sicherung_banden.%I as table public.%I', t, t);
      execute format('revoke all on sicherung_banden.%I from public, anon, authenticated', t);
    end if;
  end loop;
end $$;

-- Vergleich. Spalten, die der Umbau neu anlegt, zählen nicht mit
create or replace function sicherung_banden.vergleich() returns table (tabelle text, gesichert bigint, jetzt bigint, fehlt bigint)
language plpgsql stable set search_path = '' as $$
declare spalten text;
begin
  for tabelle in select c.table_name from information_schema.tables c where c.table_schema = 'sicherung_banden' order by c.table_name loop
    select string_agg(format('%I', a.column_name), ', ' order by a.ordinal_position) into spalten from information_schema.columns a where a.table_schema = 'sicherung_banden' and a.table_name = tabelle;
    execute format('select (select count(*) from sicherung_banden.%1$I), (select count(*) from public.%1$I), (select count(*) from (select %2$s from sicherung_banden.%1$I except all select %2$s from public.%1$I) x)', tabelle, spalten) into gesichert, jetzt, fehlt;
    return next;
  end loop;
end $$;
select * from sicherung_banden.vergleich();
