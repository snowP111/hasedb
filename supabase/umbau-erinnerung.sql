-- HaseBau – Erinnerung „Heute noch nicht eingetragen.“ (29.12.2026)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen. Mehrfaches Ausführen schadet nicht:
-- Geräte und Uhrzeiten bleiben erhalten, bestehende Tabellen und Regeln werden nicht angefasst.
-- geraet_anmelden und geraete_belegen stehen wortgleich in umbau-challenge-mitteilungen.sql: immer beide Dateien ändern.
--
-- VORHER unten im Abschnitt „Geheimnis“ den Platzhalter HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN ersetzen.
-- Den ausgefüllten Text nur im SQL Editor verwenden, nie in diese Datei speichern (das Repo ist öffentlich).
-- Bei späteren Läufen darf der Platzhalter stehen bleiben, dann gilt das schon gespeicherte Geheimnis weiter.
--
-- Zeitplan alle 15 Minuten ausschalten:  select cron.unschedule('hasebau-erinnerung');
-- Letzte Antworten der Funktion ansehen: select created, status_code, content from net._http_response order by created desc limit 5;

create extension if not exists pg_cron;
create extension if not exists pg_net;

begin;

-- ---------------------------------------------------------------- Geräte
create table if not exists public.geraete (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  adresse          text not null unique,               -- Push-Adresse des Browsers
  p256dh           text not null,                      -- öffentlicher Schlüssel des Browsers
  auth             text not null,                      -- gemeinsames Geheimnis des Browsers
  zeit_woche       time not null default '18:00',      -- Mo–Fr
  zeit_ende        time not null default '14:00',      -- Sa, So
  zuletzt_erinnert date,
  erstellt         timestamptz not null default now(),
  constraint geraete_viertelstunden check (
    extract(minute from zeit_woche) in (0, 15, 30, 45) and extract(second from zeit_woche) = 0 and zeit_woche < '24:00' and
    extract(minute from zeit_ende)  in (0, 15, 30, 45) and extract(second from zeit_ende)  = 0 and zeit_ende  < '24:00'),
  constraint geraete_adresse check (length(adresse) <= 2000 and
    adresse ~ '^https://(([a-z0-9-]+\.)+push\.apple\.com|fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com)/'),
  constraint geraete_schluessel check (p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth ~ '^[A-Za-z0-9_-]{22}$')
);
create index if not exists geraete_user on public.geraete (user_id);

alter table public.geraete enable row level security;
drop policy if exists "geraete: eigene lesen"   on public.geraete;
drop policy if exists "geraete: eigene ändern"  on public.geraete;
drop policy if exists "geraete: eigene löschen" on public.geraete;
create policy "geraete: eigene lesen"   on public.geraete for select to authenticated using ((select auth.uid()) = user_id);
create policy "geraete: eigene ändern"  on public.geraete for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "geraete: eigene löschen" on public.geraete for delete to authenticated using ((select auth.uid()) = user_id);

-- Supabase vergibt neuen Tabellen oft automatisch Rechte: erst alles weg, dann gezielt.
-- Anlegen geht nur über geraet_anmelden, direkt ändern lassen sich nur die beiden Uhrzeiten.
revoke all on table public.geraete from public, anon, authenticated, service_role;
grant select, delete on table public.geraete to authenticated, service_role;
grant update (zeit_woche, zeit_ende) on table public.geraete to authenticated;

-- ---------------------------------------------------------------- Gerät anmelden oder erneuern (App)
-- War die Adresse bei jemand anderem angemeldet, geht sie auf die angemeldete Person über.
-- p_alt = bisherige eigene Adresse nach einem Wechsel. p_zuletzt = Tag der letzten Erinnerung, den das Gerät
-- sich beim Ausschalten merkt. Beides sorgt dafür, dass es bei einer Erinnerung je Gerät und Tag bleibt.
create or replace function public.geraet_anmelden(
  p_adresse text, p_p256dh text, p_auth text, p_zeit_woche time, p_zeit_ende time,
  p_alt text default null, p_zuletzt date default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ich uuid := auth.uid();
  heute date := (now() at time zone 'Europe/Berlin')::date;
  zuletzt date;
begin
  if ich is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  select max(g.zuletzt_erinnert) into zuletzt from public.geraete g
    where g.adresse = p_adresse or (g.adresse = p_alt and g.user_id = ich);
  -- least() übergeht leere Werte, darum die Abfrage: sonst gälte jedes neue Gerät als heute schon erinnert
  if p_zuletzt is not null then zuletzt := greatest(zuletzt, least(p_zuletzt, heute)); end if;
  -- Eine eigene Zeile zieht mit um, statt neu zu entstehen: So bleiben auch Schalter erhalten, die diese Funktion nicht kennt.
  -- Die Zeile einer anderen Person geht dagegen weg, ihre Schalter sollen nicht für die neue Person gelten.
  delete from public.geraete g where g.adresse = p_adresse and g.user_id <> ich;
  if p_alt <> p_adresse then
    if exists (select 1 from public.geraete g where g.adresse = p_adresse) then
      delete from public.geraete g where g.adresse = p_alt and g.user_id = ich;
    else
      update public.geraete g set adresse = p_adresse where g.adresse = p_alt and g.user_id = ich;
    end if;
  end if;
  insert into public.geraete as g (user_id, adresse, p256dh, auth, zeit_woche, zeit_ende, zuletzt_erinnert)
    values (ich, p_adresse, p_p256dh, p_auth, p_zeit_woche, p_zeit_ende, zuletzt)
    on conflict (adresse) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      zeit_woche = excluded.zeit_woche, zeit_ende = excluded.zeit_ende,
      zuletzt_erinnert = greatest(g.zuletzt_erinnert, excluded.zuletzt_erinnert);
end $$;
revoke all on function public.geraet_anmelden(text, text, text, time, time, text, date) from public, anon, authenticated, service_role;
grant execute on function public.geraet_anmelden(text, text, text, time, time, text, date) to authenticated;

-- ---------------------------------------------------------------- Fällige Geräte belegen (nur die Funktion „erinnerung“)
-- Belegen und Auswählen ist ein einziger Befehl: Überschneiden sich zwei Läufe, wartet der zweite auf die Zeile,
-- prüft sie neu und lässt sie aus. rest_sekunden = Zeit bis Mitternacht, danach soll nichts mehr ankommen.
-- umbau-alle-arten.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if to_regprocedure('public.challenge_starten(date,integer,text)') is not null then return; end if;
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
    and coalesce((to_jsonb(g) ->> 'erinnerung')::boolean, true)   -- Schalter; die Spalte gibt es erst mit umbau-challenge-mitteilungen.sql
    and not exists (select 1 from public.rauchtage r where r.user_id = g.user_id and r.datum = u.heute)
  returning g.id, g.adresse, g.p256dh, g.auth,
    floor(extract(epoch from ((u.heute + 1)::timestamp at time zone 'Europe/Berlin') - p_jetzt))::integer
$$;
revoke all on function public.geraete_belegen(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.geraete_belegen(timestamptz) to service_role;
  $alt$;
end $wenn$;

-- ---------------------------------------------------------------- Geheimnis (Supabase Vault)
do $$
declare
  geheimnis text := 'HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN';
  vorhanden uuid := (select s.id from vault.secrets s where s.name = 'hasebau_zeitplan');
begin
  if geheimnis like 'HIER-%' then
    if vorhanden is null then
      raise exception 'Bitte zuerst im Abschnitt „Geheimnis“ den Platzhalter durch dein ZEITPLAN_GEHEIMNIS ersetzen. Es wurde nichts geändert.';
    end if;
  elsif vorhanden is null then
    perform vault.create_secret(geheimnis, 'hasebau_zeitplan', 'HaseBau: Schlüssel für die Funktion erinnerung');
  else
    perform vault.update_secret(vorhanden, geheimnis);
  end if;
end $$;

-- ---------------------------------------------------------------- Zeitplan: jede Viertelstunde (gleicher Name = wird ersetzt)
-- umbau-banden.sql lässt ihn jede Minute nachsehen. Ist es gelaufen, bleibt das so.
select cron.schedule('hasebau-erinnerung', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://chszrsvyjjshpluljlzt.supabase.co/functions/v1/erinnerung',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-zeitplan-geheimnis', (select decrypted_secret from vault.decrypted_secrets where name = 'hasebau_zeitplan')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
$$)
where to_regclass('public.banden') is null or not exists (select 1 from cron.job where jobname = 'hasebau-erinnerung');

commit;

-- PostgREST soll Tabelle und Funktionen sofort kennen
notify pgrst, 'reload schema';
