-- HaseBau – Mitteilungen zur Challenge (29.12.2026)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen, NACH umbau-erinnerung.sql und umbau-challenge.sql.
-- Mehrfaches Ausführen schadet nicht, auch nicht abwechselnd mit den beiden anderen Dateien: Geräte, Uhrzeiten und
-- Schalter bleiben, wie sie sind. Der Zeitplan und das Geheimnis kommen aus umbau-erinnerung.sql, hier ist nichts einzusetzen.
--
--   geraete.erinnerung, geraete.challenges – die beiden Schalter im Profil, je Gerät
--   challenge_mitteilungen                 – was schon verschickt ist: je Challenge höchstens einmal „neu“ und einmal „ende“

begin;

do $$ begin
  if to_regclass('public.geraete') is null then
    raise exception 'Bitte zuerst supabase/umbau-erinnerung.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.challenges') is null or to_regclass('public.challenge_teilnahme') is null then
    raise exception 'Bitte zuerst supabase/umbau-challenge.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- ---------------------------------------------------------------- Schalter
alter table public.geraete add column if not exists erinnerung boolean not null default true;
-- Nur beim ersten Lauf: Wer schon ein Gerät angemeldet hat, bekommt Challenges an. Danach ist die Vorgabe aus, damit
-- neue Geräte sie nicht ungefragt bekommen, auch nicht über geraet_anmelden (App bis v26).
do $$ begin
  if not exists (select 1 from pg_attribute where attrelid = 'public.geraete'::regclass and attname = 'challenges' and not attisdropped) then
    alter table public.geraete add column challenges boolean not null default true;
  end if;
  alter table public.geraete alter column challenges set default false;
end $$;

-- ---------------------------------------------------------------- Gerät anmelden (App bis v26, kennt die Schalter nicht)
-- Wortgleich mit umbau-erinnerung.sql, damit die Reihenfolge der Dateien egal ist.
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

-- ---------------------------------------------------------------- Gerät anmelden oder Schalter ändern (App ab v27)
-- Alles in einem Schritt, sonst gälte ein Gerät nur für Challenges kurz auch für die Erinnerung. Sind beide aus, löscht die App die Zeile.
create or replace function public.geraet_eintragen(
  p_adresse text, p_p256dh text, p_auth text, p_zeit_woche time, p_zeit_ende time, p_erinnerung boolean, p_challenges boolean,
  p_alt text default null, p_zuletzt date default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (p_erinnerung or p_challenges) is not true then
    raise exception 'Mindestens ein Schalter muss an sein.' using errcode = '22023';
  end if;
  perform public.geraet_anmelden(p_adresse, p_p256dh, p_auth, p_zeit_woche, p_zeit_ende, p_alt, p_zuletzt);
  update public.geraete g set erinnerung = coalesce(p_erinnerung, false), challenges = coalesce(p_challenges, false)
    where g.adresse = p_adresse and g.user_id = auth.uid();
end $$;
revoke all on function public.geraet_eintragen(text, text, text, time, time, boolean, boolean, text, date) from public, anon, authenticated, service_role;
grant execute on function public.geraet_eintragen(text, text, text, time, time, boolean, boolean, text, date) to authenticated;

-- ---------------------------------------------------------------- Fällige Erinnerungen belegen (nur die Funktion „erinnerung“)
-- Wortgleich mit umbau-erinnerung.sql, damit die Reihenfolge der Dateien egal ist.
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

-- ---------------------------------------------------------------- Was schon verschickt ist
create table if not exists public.challenge_mitteilungen (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  art          text not null check (art in ('neu', 'ende')),
  belegt       timestamptz not null default now(),
  primary key (challenge_id, art)
);
alter table public.challenge_mitteilungen enable row level security;   -- ohne Regel: über die Schnittstelle kommt niemand heran
revoke all on table public.challenge_mitteilungen from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- Fällige Challenge-Mitteilungen belegen (nur die Funktion „erinnerung“)
-- Erst belegen, dann senden, in einem Befehl: Überschneiden sich zwei Läufe, wartet der zweite am Primärschlüssel und bekommt nichts.
-- Belegt wird auch ohne Empfänger. Eine Zeile je Gerät. rest_sekunden = so lange darf der Push-Dienst es noch zustellen.
--   neu:  8:00 bis 22:00, solange man noch mitmachen kann (bis zum Ende des Starttags). Nicht an Ersteller und Teilnehmer.
--   ende: am Tag nach dem letzten Tag ab der Auswertung (12:00) bis Mitternacht. Nur an Teilnehmer.
-- umbau-banden.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if to_regclass('public.banden') is not null then return; end if;
  execute $alt$
create or replace function public.challenge_belegen(p_jetzt timestamptz default now())
returns table (art text, id uuid, adresse text, p256dh text, auth text, name text, beginn date, dauer integer, ab_heute boolean, rest_sekunden integer)
language sql volatile security definer set search_path = '' as $$
  with uhr as (
    select (p_jetzt at time zone 'Europe/Berlin')::date as heute, (p_jetzt at time zone 'Europe/Berlin')::time as zeit
  ), c as materialized (
    select x.id, x.ersteller, x.beginn, x.dauer, x.auswertung from public.challenges x for key share   -- wird sie gerade gelöscht, erst abwarten
  ), faellig as (
    select c.id, 'neu' as art, (u.heute + time '22:00') at time zone 'Europe/Berlin' as bis from c, uhr u
      where u.zeit >= '08:00' and u.zeit < '22:00' and u.heute <= c.beginn
    union all
    select c.id, 'ende', (u.heute + 1)::timestamp at time zone 'Europe/Berlin' from c, uhr u
      where u.heute = c.beginn + c.dauer and p_jetzt >= c.auswertung
  ), belegt as (
    insert into public.challenge_mitteilungen (challenge_id, art) select f.id, f.art from faellig f
    on conflict do nothing returning challenge_id, art
  )
  select f.art, g.id, g.adresse, g.p256dh, g.auth, p.name, c.beginn, c.dauer, c.beginn = u.heute,
    floor(extract(epoch from f.bis - p_jetzt))::integer
  from belegt b
  join faellig f on f.id = b.challenge_id and f.art = b.art
  join c on c.id = f.id
  cross join uhr u
  join public.geraete g on g.challenges
  left join public.profile p on p.user_id = c.ersteller
  where case f.art
    when 'neu' then g.user_id is distinct from c.ersteller
      and not exists (select 1 from public.challenge_teilnahme t where t.challenge_id = c.id and t.user_id = g.user_id)
    else exists (select 1 from public.challenge_teilnahme t where t.challenge_id = c.id and t.user_id = g.user_id) end
$$;
revoke all on function public.challenge_belegen(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.challenge_belegen(timestamptz) to service_role;
  $alt$;
end $wenn$;

commit;

-- PostgREST soll Spalten und Funktionen sofort kennen
notify pgrst, 'reload schema';
