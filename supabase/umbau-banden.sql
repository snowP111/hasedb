-- Purrpose – Banden: Jede Person sieht nur sich selbst und die eigene Bande (01.01.2027)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen, NACH umbau-boris.sql. Mehrfaches Ausführen schadet nicht.
-- Hier ist nichts einzusetzen, auch das Geheimnis des Zeitplans bleibt, wie es ist. Anleitung mit Sichern und Rückweg: supabase/ANLEITUNG-BANDEN.md
-- Entweder läuft alles durch oder es ändert sich nichts. Kein Eintrag, kein Ziel, kein Review und kein Ort wird geändert oder gelöscht.
--
--   banden, bande_mitglieder, bande_codes, bande_ziele – wer zusammengehört. Hat nichts mit profile.gruppe zu tun (gemeinsame Sortenliste).
--   beitritt_versuche – falsche Codes, höchstens 10 je Konto und Stunde
--   challenges.bande  – zu welcher Bande eine Challenge gehört. Leer = jemand ohne Bande, nur für sich
--   stand_laden       – alles, was die App zum Anzeigen braucht, in einer Anfrage
--   geraete_portion, challenge_portion, erinnerung_laeufe – Mitteilungen in Portionen. Der Zeitplan läuft jede Minute, ruft aber nur, wenn etwas fällig ist
--
-- Beim ersten Lauf kommen alle vorhandenen Konten zusammen in eine Bande, Leitung hat das älteste. Spätere Konten beginnen ohne Bande.
--
-- Warum zwei Leseregeln je Tabelle: Die Regel „nur die Bande“ ist einschränkend (restrictive). Führt jemand eine ältere Datei noch einmal aus,
-- kommt deren „alle lesen“ zwar zurück, wirkt aber nicht mehr.
--
-- Ist der neue Stand aktiv? Liest nur, fünfmal „true“ heißt ja:
--   select (select count(*) = 5 from information_schema.tables where table_schema = 'public' and table_name in ('banden', 'bande_mitglieder', 'bande_codes', 'bande_ziele', 'beitritt_versuche')) as tabellen_da,
--          (select count(*) = 9 from pg_policies where schemaname = 'public' and permissive = 'RESTRICTIVE' and policyname like '%: nur %') as sperren_da,
--          coalesce(pg_get_functiondef(to_regprocedure('public.challenge_starten(date,integer,text)')) like '%bande_sperren%', false) as challenge_je_bande,
--          to_regprocedure('public.stand_laden(jsonb,date,text[])') is not null as laden_da,
--          (select count(*) = 1 from cron.job where jobname = 'hasebau-erinnerung' and schedule = '* * * * *' and command like '%erinnerung_laeufe%') as zeitplan_da;

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;   -- „höchstens eine Challenge“ je Bande braucht Gleichheit und Zeitraum in einer Regel

begin;
set local lock_timeout = '15s';   -- hält gerade jemand eine Tabelle fest, lieber abbrechen als alle warten lassen

do $$ begin
  if to_regclass('public.hases') is null or to_regclass('public.reviews') is null or to_regclass('public.orte') is null or to_regprocedure('public.meine_gruppe()') is null then
    raise exception 'Bitte zuerst supabase/umbau-gruppen.sql ausführen. Es wurde nichts geändert.';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profile' and column_name = 'snoop') then
    raise exception 'Bitte zuerst supabase/umbau-snoop.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.geraete') is null or to_regclass('public.challenge_mitteilungen') is null or to_regclass('public.zaehltage') is null
      or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'zuletzt_zeit') then
    raise exception 'Bitte zuerst supabase/umbau-boris.sql ausführen. Es wurde nichts geändert.';
  end if;
  if to_regclass('public.banden') is null and (select count(*) from auth.users) > 50 then
    raise exception 'Es gibt mehr als 50 Konten, so viele passen nicht in eine Bande. Es wurde nichts geändert.';
  end if;
  -- Nur beim allerersten Lauf kommen alle in eine Bande, sonst holte ein zweiter Lauf Ausgetretene zurück
  perform set_config('purrpose.erster_lauf', case when to_regclass('public.banden') is null then 'ja' else 'nein' end, true);
end $$;

-- ================================================================ Tabellen
create table if not exists public.banden (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  zeichen  text not null default 'pfote',
  leitung  uuid references auth.users (id) on delete set null,   -- wird sofort neu besetzt, siehe bande_nach_austritt
  erstellt timestamptz not null default now(),
  constraint banden_name check (char_length(btrim(name)) between 1 and 40 and name !~ '[[:cntrl:]]')
);
-- Feste Liste der Motive, dieselbe wie in bande.js
alter table public.banden drop constraint if exists banden_zeichen;
alter table public.banden add constraint banden_zeichen check (zeichen in ('pfote', 'mond', 'stern', 'haus', 'laterne', 'fisch', 'wolle', 'blatt', 'blitz', 'krone', 'anker', 'herz'));

create table if not exists public.bande_mitglieder (
  bande   uuid not null references public.banden (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seit    timestamptz not null default now(),
  primary key (bande, user_id),
  constraint bande_mitglieder_hoechstens_eine unique (user_id)   -- dürfen es später mehrere sein, fällt nur diese Zeile weg
);
create table if not exists public.bande_codes (
  bande uuid primary key references public.banden (id) on delete cascade,
  code  text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{10}$'),
  seit  timestamptz not null default now()
);
create table if not exists public.bande_ziele (
  bande uuid    not null references public.banden (id) on delete cascade,
  art   text    not null check (art ~ '^[a-z]{2,20}$'),
  monat date    not null check (extract(day from monat) = 1),
  tage  integer not null check (tage between 1 and 1550),          -- zusammen so viele freie Tage, höchstens 50 Personen × 31
  primary key (bande, art, monat)
);
create table if not exists public.beitritt_versuche (
  user_id uuid not null references auth.users (id) on delete cascade,
  zeit    timestamptz not null default now()
);
create index if not exists beitritt_versuche_user on public.beitritt_versuche (user_id, zeit);

-- ---------------------------------------------------------------- Challenges gehören zu einer Bande
alter table public.challenges add column if not exists bande uuid references public.banden (id) on delete cascade;
-- raum = wofür „höchstens eine zur gleichen Zeit“ gilt: die Bande, ohne Bande die Person
alter table public.challenges add column if not exists raum uuid generated always as (coalesce(bande, ersteller, id)) stored;

-- ================================================================ Indexe. Einträge einer Person liegen schon über den Primärschlüssel beieinander (user_id, datum)
create index if not exists profile_gruppe_idx      on public.profile (gruppe);
create index if not exists challenges_bande_idx     on public.challenges (bande, erstellt desc);
create index if not exists challenges_ersteller_idx on public.challenges (ersteller);
create index if not exists challenges_beginn_idx    on public.challenges (beginn);
create index if not exists challenges_ende_idx      on public.challenges (auswertung);
create index if not exists banden_leitung_idx       on public.banden (leitung);

-- ================================================================ Wer bin ich, wen sehe ich. Alle ohne Angabe: Die Person kommt nur aus der Anmeldung
create or replace function public.meine_banden() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array(select m.bande from public.bande_mitglieder m where m.user_id = auth.uid())
$$;
/** ich und alle aus meiner Bande */
create or replace function public.meine_leute() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array(
    select auth.uid() where auth.uid() is not null
    union
    select b.user_id from public.bande_mitglieder a join public.bande_mitglieder b on b.bande = a.bande where a.user_id = auth.uid())
$$;
/** ich und alle mit derselben Sortenliste (profile.gruppe). Ergibt dasselbe wie gruppe_von(x) = meine_gruppe() */
create or replace function public.meine_gruppe_leute() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array(
    select auth.uid() where auth.uid() is not null
    union
    select p.user_id from public.profile p where auth.uid() is not null and p.gruppe = public.meine_gruppe()
    union
    select g.id from (select public.meine_gruppe() as id) g where auth.uid() is not null and not exists (select 1 from public.profile p where p.user_id = g.id))
$$;
create or replace function public.meine_sorten() returns bigint[]
language sql stable security definer set search_path = '' as $$
  select array(select h.id::bigint from public.hases h where auth.uid() is not null and h.gruppe = public.meine_gruppe())
$$;
/** Mit Bande deren Challenges, ohne Bande die eigenen, die zu keiner gehören */
create or replace function public.meine_challenges() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array(
    select c.id from public.challenges c where c.bande = any (public.meine_banden())
    union all
    select c.id from public.challenges c where c.bande is null and c.ersteller = auth.uid() and public.meine_banden() = '{}')
$$;
/** Preise sieht nur die Person selbst. Eigene Funktion, damit das auch nach sperre-preise.sql geht */
create or replace function public.meine_preise() returns table (art text, preis numeric)
language sql stable security definer set search_path = '' as $$
  select g.art, g.preis from public.gewohnheiten g where g.user_id = auth.uid()
$$;
/** Eigenen Preis speichern. Der direkte Weg (upsert) müsste die Spalte lesen dürfen und scheitert nach sperre-preise.sql */
create or replace function public.preis_setzen(p_art text, p_preis numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  insert into public.gewohnheiten (user_id, art, preis) values (auth.uid(), p_art, p_preis) on conflict (user_id, art) do update set preis = excluded.preis;
end $$;

-- ================================================================ Leserechte
-- (select …) um die Funktion heißt: einmal je Abfrage, nicht je Zeile. = any(…) auf einer Liste nutzt den Index.
do $$
declare
  t record;
  leute    constant text := 'user_id = any ((select public.meine_leute())::uuid[])';
  orte     constant text := 'user_id = any ((select public.meine_gruppe_leute())::uuid[]) or (geteilt and user_id = any ((select public.meine_leute())::uuid[]))';
  sorten   constant text := 'hase_id = any ((select public.meine_sorten())::bigint[])';
  spiele   constant text := 'id = any ((select public.meine_challenges())::uuid[])';
  teil     constant text := 'challenge_id = any ((select public.meine_challenges())::uuid[]) and user_id = any ((select public.meine_leute())::uuid[])';
begin
  for t in select * from (values
    ('rauchtage',    'rauchtage',           'alle lesen',                  'Bande lesen',  'nur die Bande',        'select', leute),
    ('zaehltage',    'zaehltage',           'alle lesen',                  'Bande lesen',  'nur die Bande',        'select', leute),
    ('gewohnheiten', 'gewohnheiten',        'alle lesen',                  'Bande lesen',  'nur die Bande',        'select', leute),
    ('ziele',        'ziele',               'alle lesen',                  'Bande lesen',  'nur die Bande',        'select', leute),
    ('profile',      'profile',             'alle lesen',                  'Bande lesen',  'nur die Bande',        'select', leute),
    ('orte',         'orte',                'Gruppe und geteilte lesen',   'Bande lesen',  'nur Bande und Gruppe', 'select', orte),
    ('reviews',      'reviews',             'eigene Gruppe lesen',         'Gruppe lesen', 'nur eigene Gruppe',    'select', sorten),
    ('challenges',   'challenges',          'alle lesen',                  'Bande lesen',  'nur die Bande',        'all',    spiele),
    ('teilnahme',    'challenge_teilnahme', 'alle lesen',                  'Bande lesen',  'nur die Bande',        'all',    teil)
  ) x (vor, tabelle, alt, neu, sperre, fuer, regel) loop
    execute format('drop policy if exists %I on public.%I', t.vor || ': ' || t.alt, t.tabelle);
    execute format('drop policy if exists %I on public.%I', t.vor || ': ' || t.neu, t.tabelle);
    execute format('drop policy if exists %I on public.%I', t.vor || ': ' || t.sperre, t.tabelle);
    execute format('create policy %I on public.%I for select to authenticated using (%s)', t.vor || ': ' || t.neu, t.tabelle, t.regel);
    execute format('create policy %I on public.%I as restrictive for %s to authenticated using (%s)', t.vor || ': ' || t.sperre, t.tabelle, t.fuer, t.regel);
  end loop;
end $$;
drop policy if exists "orte: eigene und geteilte lesen" on public.orte;
drop policy if exists "reviews: alle lesen" on public.reviews;

alter table public.banden            enable row level security;
alter table public.bande_mitglieder  enable row level security;
alter table public.bande_codes       enable row level security;
alter table public.bande_ziele       enable row level security;
alter table public.beitritt_versuche enable row level security;   -- ohne Regel: über die Schnittstelle kommt niemand heran
drop policy if exists "banden: eigene lesen"           on public.banden;
drop policy if exists "bande_mitglieder: eigene lesen" on public.bande_mitglieder;
drop policy if exists "bande_codes: eigene lesen"      on public.bande_codes;
drop policy if exists "bande_ziele: eigene lesen"      on public.bande_ziele;
create policy "banden: eigene lesen"           on public.banden           for select to authenticated using (id    = any ((select public.meine_banden())::uuid[]));
create policy "bande_mitglieder: eigene lesen" on public.bande_mitglieder for select to authenticated using (bande = any ((select public.meine_banden())::uuid[]));
create policy "bande_codes: eigene lesen"      on public.bande_codes      for select to authenticated using (bande = any ((select public.meine_banden())::uuid[]));
create policy "bande_ziele: eigene lesen"      on public.bande_ziele      for select to authenticated using (bande = any ((select public.meine_banden())::uuid[]));
revoke all on table public.banden, public.bande_mitglieder, public.bande_codes, public.bande_ziele, public.beitritt_versuche from public, anon, authenticated, service_role;
grant select on table public.banden, public.bande_mitglieder, public.bande_codes, public.bande_ziele to authenticated;   -- schreiben nur über die Funktionen unten

-- ================================================================ Hilfen, nur für die Datenbank selbst
/** 10 Zeichen aus 32 (ohne 0, O, 1, I), rund 10^15 Möglichkeiten. Die Zufallsbytes kommen aus gen_random_uuid, davon nur die ganz zufälligen ersten fünf */
create or replace function public.bande_zufallscode() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare b bytea := substr(uuid_send(gen_random_uuid()), 1, 5) || substr(uuid_send(gen_random_uuid()), 1, 5); c text := '';
begin
  for i in 0..9 loop c := c || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(b, i) & 31) + 1, 1); end loop;
  return c;
end $$;

/** Wer angemeldet ist und in welcher Bande (leer = keine). Hält beides bis zum Ende fest: Dieselbe Person ändert nur eins nach dem anderen, dieselbe Bande auch */
create or replace function public.bande_sperren(out ich uuid, out bande uuid, out leitung boolean)
language plpgsql volatile security definer set search_path = '' as $$
begin
  ich := auth.uid(); leitung := false;
  if ich is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('purrpose_person_' || ich, 0));
  select m.bande into bande from public.bande_mitglieder m where m.user_id = ich;
  if bande is not null then
    perform 1 from public.banden b where b.id = bande_sperren.bande for update;
    -- Inzwischen entfernt oder aufgelöst? Nach dem Warten neu nachsehen
    bande := null; select m.bande, b.leitung = ich into bande, leitung from public.bande_mitglieder m join public.banden b on b.id = m.bande where m.user_id = ich;
    leitung := coalesce(leitung, false);
  end if;
end $$;

/** Prüft den Code. Falsche zählen: höchstens 10 je Stunde. Kein Fehler als Antwort, sonst würde der Zähler mit zurückgenommen */
create or replace function public.bande_aus_code(p_code text, out bande uuid, out status text)
language plpgsql volatile security definer set search_path = '' as $$
declare ich uuid := auth.uid();
begin
  if (select count(*) from public.beitritt_versuche v where v.user_id = ich and v.zeit > now() - interval '1 hour') >= 10 then status := 'zu_viele'; return; end if;
  select c.bande into bande from public.bande_codes c where c.code = regexp_replace(upper(left(coalesce(p_code, ''), 60)), '[^A-Z0-9]', '', 'g');
  if bande is null then
    delete from public.beitritt_versuche v where v.user_id = ich and v.zeit < now() - interval '1 day';
    insert into public.beitritt_versuche (user_id) values (ich);
    status := 'falsch'; return;
  end if;
  status := 'ok';
end $$;

/** Wer geht (verlassen, entfernt, Konto gelöscht), verschwindet aus allem, was noch läuft. Leitung geht an das älteste Mitglied, die letzte Person löst auf */
create or replace function public.bande_nach_austritt() returns trigger
language plpgsql security definer set search_path = '' as $$
declare wer uuid; rest uuid;
begin
  select b.leitung into wer from public.banden b where b.id = old.bande for update;
  if not found then return null; end if;                                    -- die Bande wird gerade selbst gelöscht
  select m.user_id into rest from public.bande_mitglieder m where m.bande = old.bande order by m.seit, m.user_id limit 1;
  if rest is null then delete from public.banden b where b.id = old.bande; return null; end if;
  if wer is null or wer = old.user_id then update public.banden b set leitung = rest where b.id = old.bande; end if;
  delete from public.challenge_teilnahme t using public.challenges c
    where c.id = t.challenge_id and c.bande = old.bande and t.user_id = old.user_id and now() < c.auswertung;
  -- Macht bei einer eigenen Challenge sonst niemand mit, fällt sie weg. Sonst könnte die Bande bis zu ihrem Ende keine neue starten
  delete from public.challenges c where c.bande = old.bande and c.ersteller = old.user_id and now() < c.auswertung
    and not exists (select 1 from public.challenge_teilnahme t where t.challenge_id = c.id);
  update public.challenges c set ersteller = null where c.bande = old.bande and c.ersteller = old.user_id;
  return null;
end $$;
drop trigger if exists bande_austritt on public.bande_mitglieder;
create trigger bande_austritt after delete on public.bande_mitglieder for each row execute function public.bande_nach_austritt();

-- ================================================================ Funktionen für die App. Wer handelt, steht nur in der Anmeldung
create or replace function public.bande_gruenden(p_name text, p_zeichen text default 'pfote') returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare s record; neu uuid;
begin
  select * into s from public.bande_sperren();
  if s.bande is not null then raise exception 'Du bist schon in einer Bande.' using errcode = '23505'; end if;
  insert into public.banden (name, zeichen, leitung) values (btrim(p_name), p_zeichen, s.ich) returning id into neu;
  insert into public.bande_codes (bande, code) values (neu, public.bande_zufallscode());
  insert into public.bande_mitglieder (bande, user_id) values (neu, s.ich);
  update public.challenges c set bande = neu where c.bande is null and c.ersteller = s.ich;   -- was man allein begonnen hat, kommt mit
  return neu;
end $$;

/** Vor dem Beitritt: Name, Zeichen und wie viele. Keine Namen von Personen */
create or replace function public.bande_ansehen(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s record; c record;
begin
  select * into s from public.bande_sperren();
  select * into c from public.bande_aus_code(p_code);
  if c.status <> 'ok' then return jsonb_build_object('status', c.status); end if;
  return (select jsonb_build_object('status', case when s.bande = b.id then 'dabei' when s.bande is not null then 'schon' when n.n >= 50 then 'voll' else 'ok' end,
      'name', b.name, 'zeichen', b.zeichen, 'mitglieder', n.n)
    from public.banden b, lateral (select count(*) as n from public.bande_mitglieder m where m.bande = b.id) n where b.id = c.bande);
end $$;

create or replace function public.bande_beitreten(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s record; c record;
begin
  select * into s from public.bande_sperren();
  select * into c from public.bande_aus_code(p_code);
  if c.status <> 'ok' then return jsonb_build_object('status', c.status); end if;
  if s.bande is not null then return jsonb_build_object('status', case when s.bande = c.bande then 'dabei' else 'schon' end); end if;
  -- Ab hier wartet jeder weitere Beitritt. Erst dann zählen, sonst bekämen zwei den letzten Platz
  perform 1 from public.banden b where b.id = c.bande for update;
  if not exists (select 1 from public.bande_codes k where k.bande = c.bande and k.code = regexp_replace(upper(left(p_code, 60)), '[^A-Z0-9]', '', 'g')) then return jsonb_build_object('status', 'falsch'); end if;
  if (select count(*) from public.bande_mitglieder m where m.bande = c.bande) >= 50 then return jsonb_build_object('status', 'voll'); end if;
  insert into public.bande_mitglieder (bande, user_id, seit) values (c.bande, s.ich, clock_timestamp());
  return jsonb_build_object('status', 'ok');
end $$;

create or replace function public.bande_verlassen() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.bande_sperren();
  if s.bande is null then raise exception 'Du bist in keiner Bande.' using errcode = 'P0002'; end if;
  delete from public.bande_mitglieder m where m.bande = s.bande and m.user_id = s.ich;
end $$;

/** Nur die Leitung. Der Code wird dabei neu, sonst käme die Person gleich zurück */
create or replace function public.bande_entfernen(p_mitglied uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.bande_sperren();
  if not s.leitung then raise exception 'Das kann nur die Leitung.' using errcode = '42501'; end if;
  if p_mitglied = s.ich then raise exception 'Dich selbst entfernst du mit „Verlassen“.' using errcode = '22023'; end if;
  delete from public.bande_mitglieder m where m.bande = s.bande and m.user_id = p_mitglied;
  if not found then raise exception 'Diese Person ist nicht mehr in der Bande.' using errcode = 'P0002'; end if;
  update public.bande_codes c set code = public.bande_zufallscode(), seit = now() where c.bande = s.bande;
end $$;

create or replace function public.bande_leitung_abgeben(p_mitglied uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.bande_sperren();
  if not s.leitung then raise exception 'Das kann nur die Leitung.' using errcode = '42501'; end if;
  if not exists (select 1 from public.bande_mitglieder m where m.bande = s.bande and m.user_id = p_mitglied) then
    raise exception 'Diese Person ist nicht mehr in der Bande.' using errcode = 'P0002';
  end if;
  update public.banden b set leitung = p_mitglied where b.id = s.bande;
end $$;

create or replace function public.bande_aendern(p_name text, p_zeichen text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.bande_sperren();
  if not s.leitung then raise exception 'Das kann nur die Leitung.' using errcode = '42501'; end if;
  update public.banden b set name = btrim(p_name), zeichen = p_zeichen where b.id = s.bande;
end $$;

create or replace function public.bande_code_neu() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare s record; neu text;
begin
  select * into s from public.bande_sperren();
  if not s.leitung then raise exception 'Das kann nur die Leitung.' using errcode = '42501'; end if;
  update public.bande_codes c set code = public.bande_zufallscode(), seit = now() where c.bande = s.bande returning c.code into neu;
  return neu;
end $$;

/** Gemeinsames Ziel je Art und Monat: zusammen so viele freie Tage. p_tage leer = kein Ziel mehr */
create or replace function public.bande_ziel_setzen(p_art text, p_monat date, p_tage integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.bande_sperren();
  if not s.leitung then raise exception 'Das kann nur die Leitung.' using errcode = '42501'; end if;
  if p_tage is null then delete from public.bande_ziele z where z.bande = s.bande and z.art = p_art and z.monat = date_trunc('month', p_monat)::date; return; end if;
  insert into public.bande_ziele (bande, art, monat, tage) values (s.bande, p_art, date_trunc('month', p_monat)::date, p_tage)
    on conflict (bande, art, monat) do update set tage = excluded.tage;
end $$;

-- ================================================================ Erste Bande: alle heutigen Konten
do $$
declare neu uuid;
begin
  if current_setting('purrpose.erster_lauf') <> 'ja' or not exists (select 1 from auth.users) then return; end if;
  insert into public.banden (name, zeichen, leitung) values ('Unsere Bande', 'pfote', (select u.id from auth.users u order by u.created_at, u.id limit 1)) returning id into neu;
  insert into public.bande_codes (bande, code) values (neu, public.bande_zufallscode());
  insert into public.bande_mitglieder (bande, user_id, seit) select neu, u.id, coalesce(u.created_at, now()) from auth.users u;
  update public.challenges set bande = neu where bande is null;
end $$;
alter table public.challenges drop constraint if exists challenges_hoechstens_eine;
alter table public.challenges add constraint challenges_hoechstens_eine exclude using gist (raum with =, tstzrange(erstellt, auswertung) with &&);

-- ================================================================ Challenge starten: wie in umbau-alle-arten.sql, aber für die eigene Bande
create or replace function public.challenge_starten(p_beginn date, p_dauer integer, p_art text default 'gras') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  heute date := (now() at time zone 'Europe/Berlin')::date;
  neu uuid;
begin
  select * into s from public.bande_sperren();   -- gleichzeitige Starts derselben Bande laufen dadurch nacheinander
  if p_beginn is null or p_beginn < heute or p_beginn > heute + 30 then
    raise exception 'Der Start muss zwischen heute und in 30 Tagen liegen.' using errcode = '22023';
  end if;
  if p_dauer is null or p_dauer < 1 or p_dauer > 100 then
    raise exception 'Die Dauer muss zwischen 1 und 100 Tagen liegen.' using errcode = '22023';
  end if;
  if p_art is null or p_art !~ '^[a-z]{2,20}$' then
    raise exception 'Diese Art gibt es nicht.' using errcode = '22023';
  end if;
  begin
    insert into public.challenges (ersteller, beginn, dauer, art, bande) values (s.ich, p_beginn, p_dauer, p_art, s.bande) returning id into neu;
  exception when exclusion_violation then
    raise exception 'Es gibt schon eine Challenge.' using errcode = '23P01';
  end;
  insert into public.challenge_teilnahme (challenge_id, user_id) values (neu, s.ich);
  return neu;
end $$;

-- ================================================================ Laden: alles in einer Anfrage, mit den Rechten der Person (security invoker)
-- p_kennt  – { Konto: Marke, sorten: Marke } vom letzten Laden. Was noch gleich ist, kommt nur als Marke zurück. Die Marke ist ein Fingerabdruck des
--            Inhalts: Sie merkt jede Änderung und Löschung, ohne dass beim Eintragen etwas mitgeschrieben werden muss.
-- p_heute  – Kalendertag des Geräts, höchstens einen Tag neben dem Berliner
-- p_arten  – alle Arten in der Reihenfolge von arten.js, sie entscheidet beim Kater den Gleichstand
-- Von den anderen kommen die letzten 90 Tage. Was davor war, steht zusammengefasst in „vor“, logik.js rechnet von dort weiter und kommt zum selben
-- Ergebnis wie mit allen Einträgen:  vor[Art] = { bis, serie (endet am Tag bis), rekord, woche (Summen Mo–So) },  praegt = { bis, art } (siehe aussehen)
create or replace function public.stand_laden(p_kennt jsonb default '{}', p_heute date default null, p_arten text[] default array['gras', 'zigaretten', 'bier'])
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  ich     uuid := auth.uid();
  berlin  date := (now() at time zone 'Europe/Berlin')::date;
  heute   date := greatest(berlin - 1, least(berlin + 1, coalesce(p_heute, berlin)));
  von     date := heute - 89;
  stichtag date := von + 29;                        -- ab hier kennt das Gerät zu jedem Tag die 30 Tage davor
  leute   uuid[] := public.meine_leute();
  andere  uuid[] := array_remove(leute, ich);
  praegt  jsonb := '{}';
  personen jsonb; sorten jsonb; spiele jsonb; marke text;
  offen uuid[]; rest uuid[] := '{}'; kat record; w integer[]; n integer; k integer; nr integer; x integer;
  sicher boolean; klar boolean; vorn integer; erster integer; mit integer; zahl integer[]; schlecht integer[]; anteil float8[];
begin
  if ich is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;

  -- Welche Art prägte den Kater der anderen am Stichtag? Dieselbe Regel wie aussehen() in logik.js, Tag für Tag. Nur nötig mit zwei Arten und älteren Einträgen.
  -- Erst ein kurzer Rückblick: Meist gibt es dort einen Tag, an dem nur eine Antwort möglich ist, ab da steht alles fest. Sonst weiter zurück, zuletzt bis zum ersten Eintrag
  -- Eine Abfrage je Runde für alle zusammen: je Person eine Liste [Tag][Art] mit 1 = nicht geschafft, 0 = geschafft, leer = kein Eintrag.
  for runde in 1..3 loop
    offen := case runde when 1 then andere else rest end; rest := '{}'; exit when offen = '{}';
    for kat in
      with v as materialized (
        select l.user_id, c.art, c.nr from unnest(offen) l (user_id) cross join unnest(p_arten) with ordinality c (art, nr)
        left join public.gewohnheiten g on g.user_id = l.user_id and g.art = c.art where coalesce(g.verfolgt, c.art = 'gras')
      ), a as materialized (
        select b.user_id, b.arten, b.anfang, greatest(b.anfang, case when b.anfang >= stichtag - 45 then b.anfang when runde = 1 then stichtag - 15 when runde = 2 then stichtag - 90 else b.anfang end) as los from (
          select v.user_id, array_agg(v.art order by v.nr) as arten, min(case v.art when 'gras' then (select min(r.datum) from public.rauchtage r where r.user_id = v.user_id)
            else (select min(t.datum) from public.zaehltage t where t.user_id = v.user_id and t.art = v.art) end) as anfang
          from v group by v.user_id having count(*) > 1) b where b.anfang < von
      ), grenzen as materialized (
        select y.user_id, y.art, y.ab, lead(y.ab) over (partition by y.user_id, y.art order by y.ab) as bis, case y.ziel when 'hoechstens' then y.grenze else 0 end as grenze
        from public.ziele y where y.user_id = any (offen)
      ), wert as materialized (
        select e.user_id, e.art, e.datum, e.anzahl
        from a join (select r.user_id, 'gras' as art, r.datum, r.anzahl from public.rauchtage r where r.user_id = any (offen) and r.datum between (select min(a.los) - 29 from a) and stichtag
          union all select t.user_id, t.art, t.datum, t.anzahl from public.zaehltage t where t.user_id = any (offen) and t.datum between (select min(a.los) - 29 from a) and stichtag) e on e.user_id = a.user_id and e.datum >= a.los - 29
      )
      -- Die Ziele erst hier dazu: Oben schätzt PostgreSQL eine Zeile und ginge sie für jeden Eintrag neu durch
      select a.user_id, a.arten, a.anfang, a.los, r.w from a join (
        select a.user_id, array_agg((w.anzahl > coalesce(y.grenze, 0))::integer order by t.tag, c.nr) as w
        from a cross join lateral generate_series(0, stichtag - a.los + 29) t (tag) cross join lateral unnest(a.arten) with ordinality c (art, nr)
        left join wert w on w.user_id = a.user_id and w.art = c.art and w.datum = a.los - 29 + t.tag
        left join grenzen y on y.user_id = a.user_id and y.art = c.art and y.ab <= a.los - 29 + t.tag and (y.bis is null or y.bis > a.los - 29 + t.tag)
        group by a.user_id) r on r.user_id = a.user_id
    loop
      w := kat.w; k := cardinality(kat.arten); n := cardinality(w) / k; vorn := null;
      sicher := kat.los = kat.anfang;               -- vom ersten Eintrag an ist der Anfang bekannt, sonst suchen wir einen Tag, an dem nur eine Antwort möglich ist
      zahl := array_fill(0, array[k]); schlecht := zahl; anteil := array_fill(null::float8, array[k]);
      for tag in 0..n - 1 loop
        erster := null; mit := 0;
        for a in 1..k loop
          x := w[tag * k + a]; if x is not null then zahl[a] := zahl[a] + 1; schlecht[a] := schlecht[a] + x; end if;
          continue when tag < 29;                   -- noch keine 30 Tage beisammen
          if tag >= 30 then x := w[(tag - 30) * k + a]; if x is not null then zahl[a] := zahl[a] - 1; schlecht[a] := schlecht[a] - x; end if; end if;
          nr := zahl[a];
          if nr < 7 then anteil[a] := null; else
            anteil[a] := least(schlecht[a]::float8 / nr, case nr when 7 then 0.0499 when 8 then 0.1249 when 9 then 0.2499 when 10 then 0.4999 when 11 then 0.7499 else 1 end);
            mit := mit + 1; if erster is null or anteil[a] > anteil[erster] then erster := a; end if;
          end if;
        end loop;
        continue when tag < 29;
        if mit < 2 then vorn := erster; sicher := true;
        elsif not sicher then
          klar := true;
          for a in 1..k loop if a <> erster and anteil[a] is not null and (anteil[erster] - anteil[a]) * least(zahl[erster], zahl[a]) < 2 - 1e-9 then klar := false; end if; end loop;
          if klar then vorn := erster; sicher := true; end if;
        elsif vorn is null or anteil[vorn] is null then vorn := erster;
        elsif (anteil[erster] - anteil[vorn]) * least(zahl[erster], zahl[vorn]) >= 2 - 1e-9 then vorn := erster;
        end if;
      end loop;
      if sicher then praegt := praegt || jsonb_build_object(kat.user_id::text, jsonb_build_object('bis', to_char(stichtag, 'YYYY-MM-DD'), 'art', kat.arten[vorn])); else rest := rest || kat.user_id; end if;
    end loop;
  end loop;

  with e as materialized (
    select r.user_id, 'gras'::text as art, r.datum, r.anzahl from public.rauchtage r where r.user_id = ich
    union all select z.user_id, z.art, z.datum, z.anzahl from public.zaehltage z where z.user_id = ich
    union all select r.user_id, 'gras', r.datum, r.anzahl from public.rauchtage r where r.user_id = any (andere)
    union all select z.user_id, z.art, z.datum, z.anzahl from public.zaehltage z where z.user_id = any (andere)
  ), tage as (
    select t.user_id, jsonb_object_agg(t.art, t.t) as tage from (
      select e.user_id, e.art, jsonb_object_agg(to_char(e.datum, 'YYYY-MM-DD'), e.anzahl) as t from e where e.user_id = ich or e.datum >= von group by e.user_id, e.art) t group by t.user_id
  ), frei as (
    select f.user_id, f.art, max(f.n) as rekord, max(f.n) filter (where f.bis = von - 1) as serie from (
      select i.user_id, i.art, count(*) as n, max(i.datum) as bis from (
        select e.user_id, e.art, e.datum, e.datum - (row_number() over (partition by e.user_id, e.art order by e.datum))::integer as insel
        from e where e.user_id <> ich and e.datum < von and e.anzahl = 0) i group by i.user_id, i.art, i.insel) f group by f.user_id, f.art
  ), woche as (
    select w.user_id, w.art, array(select coalesce(sum(x.s), 0) from generate_series(0, 6) t (tag) left join unnest(w.tage, w.summen) x (tag, s) on x.tag = t.tag group by t.tag order by t.tag) as woche from (
      select g.user_id, g.art, array_agg(g.tag) as tage, array_agg(g.summe) as summen from (
        select e.user_id, e.art, ((e.datum - date '2000-01-03') % 7 + 7) % 7 as tag, sum(e.anzahl) as summe          -- der 3.1.2000 war ein Montag
        from e where e.user_id <> ich and e.datum < von group by 1, 2, 3) g group by g.user_id, g.art) w
  ), vor as (
    select w.user_id, jsonb_object_agg(w.art, jsonb_build_object('bis', to_char(von - 1, 'YYYY-MM-DD'), 'serie', coalesce(f.serie, 0), 'rekord', coalesce(f.rekord, 0), 'woche', w.woche)) as vor
    from woche w left join frei f on f.user_id = w.user_id and f.art = w.art group by w.user_id
  ), wahl as (
    select g.user_id, jsonb_object_agg(g.art, jsonb_build_object('verfolgt', g.verfolgt, 'preis', m.preis)) as wahl
    from public.gewohnheiten g left join public.meine_preise() m on g.user_id = ich and m.art = g.art where g.user_id = any (leute) group by g.user_id
  ), ziel as (
    select z.user_id, jsonb_object_agg(z.art, z.z) as ziele from (
      select y.user_id, y.art, jsonb_agg(jsonb_build_object('ab', to_char(y.ab, 'YYYY-MM-DD'), 'ziel', y.ziel, 'grenze', y.grenze) order by y.ab) as z
      from public.ziele y where y.user_id = any (leute) group by y.user_id, y.art) z group by z.user_id
  ), alles as (
    select l.user_id, jsonb_build_object('name', p.name, 'gruppe', p.gruppe, 'snoop', p.snoop, 'tage', t.tage, 'gewohnheiten', w.wahl, 'ziele', z.ziele, 'vor', v.vor, 'praegt', praegt -> l.user_id::text) as inhalt
    from unnest(leute) l (user_id)
    left join public.profile p on p.user_id = l.user_id
    left join tage t on t.user_id = l.user_id left join wahl w on w.user_id = l.user_id left join ziel z on z.user_id = l.user_id left join vor v on v.user_id = l.user_id
  ), mit_marke as (select a.user_id, a.inhalt, md5(a.inhalt::text) as marke from alles a)
  select jsonb_object_agg(m.user_id, case when p_kennt ->> m.user_id::text = m.marke then '{}' else m.inhalt end || jsonb_build_object('marke', m.marke)) into personen from mit_marke m;

  sorten := jsonb_build_object(
    'hases', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'thc', h.thc, 'terpene', h.terpene, 'bestrahlt', h.bestrahlt) order by h.id) from public.hases h), '[]'),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('hase_id', r.hase_id, 'user_id', r.user_id, 'text', r.text, 'geaendert', r.geaendert) order by r.hase_id, r.user_id) from public.reviews r), '[]'));
  marke := md5(sorten::text);
  sorten := case when p_kennt ->> 'sorten' = marke then '{}' else sorten end || jsonb_build_object('marke', marke);

  -- Die zwei neuesten genügen: höchstens eine geplante oder laufende und das letzte Ergebnis. tage = was dafür von den anderen vor den 90 Tagen liegt
  select jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'challenge_teilnahme', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id) order by t.user_id) from public.challenge_teilnahme t where t.challenge_id = c.id), '[]'),
      'tage', (select jsonb_object_agg(q.user_id, q.t) from (
        select e.user_id, jsonb_object_agg(to_char(e.datum, 'YYYY-MM-DD'), e.anzahl) as t from public.challenge_teilnahme t
        join (select r.user_id, 'gras' as art, r.datum, r.anzahl from public.rauchtage r union all select z.user_id, z.art, z.datum, z.anzahl from public.zaehltage z) e
          on e.user_id = t.user_id and e.art = c.art and e.datum >= c.beginn and e.datum < least(von, c.beginn + c.dauer)
        where t.challenge_id = c.id and t.user_id <> ich group by e.user_id) q)) order by c.erstellt desc) into spiele
  from (select * from public.challenges order by erstellt desc limit 2) c;

  return jsonb_build_object('heute', to_char(heute, 'YYYY-MM-DD'), 'personen', personen, 'sorten', sorten, 'challenges', coalesce(spiele, '[]'), 'gruppe', to_jsonb(public.meine_gruppe_leute()),
    'bande', (select to_jsonb(b) || jsonb_build_object('code', (select c.code from public.bande_codes c where c.bande = b.id),
        'mitglieder', (select jsonb_agg(m.user_id order by m.seit, m.user_id) from public.bande_mitglieder m where m.bande = b.id),
        'ziele', coalesce((select jsonb_agg(jsonb_build_object('art', z.art, 'monat', to_char(z.monat, 'YYYY-MM-DD'), 'tage', z.tage) order by z.monat, z.art) from public.bande_ziele z where z.bande = b.id), '[]'))
      from public.banden b limit 1));
end $$;

-- ================================================================ Mitteilungen in Portionen (nur die Funktion „erinnerung“)
-- Erst belegen, dann senden. Bricht ein Lauf mittendrin ab, fehlt höchstens seine letzte Portion: „nie doppelt“ geht vor.
-- skip locked: Zwei Läufe zugleich nehmen sich verschiedene Geräte. Die Schnittstelle liefert höchstens 1000 Zeilen, mehr wären belegt und nie gesendet.
/** Fehlt heute bei mindestens einer verfolgten Art etwas? Regel wie in umbau-boris.sql */
create or replace function public.erinnerung_offen(p_user uuid, p_heute date) returns boolean
language sql stable as $$
  select (coalesce((select w.verfolgt from public.gewohnheiten w where w.user_id = p_user and w.art = 'gras'), true)
        or not exists (select 1 from public.gewohnheiten w where w.user_id = p_user and w.verfolgt))
      and not exists (select 1 from public.rauchtage r where r.user_id = p_user and r.datum = p_heute)
    or exists (select 1 from public.gewohnheiten w where w.user_id = p_user and w.verfolgt and w.art <> 'gras'
      and not exists (select 1 from public.zaehltage z where z.user_id = p_user and z.datum = p_heute and z.art = w.art))
$$;
/** Das laufende Fenster: 14:30 (verfällt um 21:00) oder 21:00 (verfällt um Mitternacht), je 30 Minuten. Sonst keine Zeile */
create or replace function public.erinnerung_fenster(p_jetzt timestamptz) returns table (heute date, beginn timestamptz, verfall timestamptz)
language sql stable as $$
  select t.heute, (t.heute + f.von) at time zone 'Europe/Berlin', (t.heute + f.verfall) at time zone 'Europe/Berlin'
  from (select (p_jetzt at time zone 'Europe/Berlin')::date as heute) t, (values (interval '14:30', interval '21:00'), (interval '21:00', interval '24:00')) f (von, verfall)
  where p_jetzt >= (t.heute + f.von) at time zone 'Europe/Berlin' and p_jetzt < ((t.heute + f.von) at time zone 'Europe/Berlin') + interval '30 minutes'
$$;
/** p_nach = letzte id der vorigen Portion, so geht ein Lauf nur einmal durch alle Geräte. Weniger Zeilen als p_menge = nichts mehr fällig */
create or replace function public.geraete_portion(p_menge integer default 100, p_nach uuid default null, p_jetzt timestamptz default now())
returns table (id uuid, adresse text, p256dh text, auth text, rest_sekunden integer)
language plpgsql volatile security definer set search_path = '' as $$
declare f record;
begin
  select * into f from public.erinnerung_fenster(p_jetzt); if not found then return; end if;
  return query
  with faellig as materialized (
    select g.id from public.geraete g
    where (p_nach is null or g.id > p_nach) and g.erinnerung and (g.zuletzt_zeit is null or g.zuletzt_zeit < f.beginn)
      and (g.zuletzt_erinnert is null or g.zuletzt_erinnert < f.heute or g.seit < f.beginn)
      and public.erinnerung_offen(g.user_id, f.heute)
    order by g.id limit least(greatest(coalesce(p_menge, 100), 1), 1000) for update of g skip locked
  )
  update public.geraete g set zuletzt_erinnert = f.heute, zuletzt_zeit = f.beginn from faellig x where g.id = x.id
  returning g.id, g.adresse, g.p256dh, g.auth, floor(extract(epoch from (f.verfall - p_jetzt)))::integer;
end $$;
/** Für die Funktion „erinnerung“ von vor diesem Umbau. Was über 1000 hinausgeht, nimmt der nächste Lauf */
create or replace function public.geraete_belegen(p_jetzt timestamptz default now())
returns table (id uuid, adresse text, p256dh text, auth text, rest_sekunden integer)
language sql volatile security definer set search_path = '' as $$
  -- Regeln (zuletzt_zeit, gewohnheiten) stehen in geraete_portion und erinnerung_offen
  select * from public.geraete_portion(1000, null, p_jetzt)
$$;

/** Challenges, zu denen noch eine Mitteilung fehlt. Zeiten wie in umbau-challenge-mitteilungen.sql */
create or replace function public.challenge_faellig(p_jetzt timestamptz) returns table (id uuid, art text, bis timestamptz, heute date)
language sql stable as $$
  with uhr as (select (p_jetzt at time zone 'Europe/Berlin')::date as heute, (p_jetzt at time zone 'Europe/Berlin')::time as zeit)
  select c.id, 'neu', (u.heute + time '22:00') at time zone 'Europe/Berlin', u.heute from uhr u join public.challenges c on c.beginn >= u.heute
    where u.zeit >= '08:00' and u.zeit < '22:00' and not exists (select 1 from public.challenge_mitteilungen m where m.challenge_id = c.id and m.art = 'neu')
  union all
  select c.id, 'ende', (u.heute + 1)::timestamp at time zone 'Europe/Berlin', u.heute from uhr u
    join public.challenges c on c.auswertung <= p_jetzt and c.auswertung >= u.heute::timestamp at time zone 'Europe/Berlin'
    where not exists (select 1 from public.challenge_mitteilungen m where m.challenge_id = c.id and m.art = 'ende')
$$;
/** Eine Zeile je Gerät, nur an die Bande. p_menge = so viele Challenges auf einmal (höchstens 50 Personen je Challenge). Keine Zeile = nichts mehr fällig */
create or replace function public.challenge_portion(p_menge integer default 3, p_jetzt timestamptz default now())
returns table (art text, id uuid, adresse text, p256dh text, auth text, name text, beginn date, dauer integer, ab_heute boolean, rest_sekunden integer)
language plpgsql volatile security definer set search_path = '' as $$
declare f record; n integer := 0; da boolean := false; neu boolean;
begin
  for f in select x.*, c.bande, c.ersteller, c.beginn, c.dauer from public.challenge_faellig(p_jetzt) x join public.challenges c on c.id = x.id order by x.id, x.art loop
    perform 1 from public.challenges c where c.id = f.id for key share; continue when not found;    -- gerade gelöscht
    insert into public.challenge_mitteilungen (challenge_id, art) values (f.id, f.art) on conflict do nothing;
    get diagnostics n = row_count; continue when n = 0;                                              -- ein anderer Lauf war schneller
    return query select f.art, g.id, g.adresse, g.p256dh, g.auth, p.name, f.beginn, f.dauer, f.beginn = f.heute, floor(extract(epoch from f.bis - p_jetzt))::integer
      from public.geraete g left join public.profile p on p.user_id = f.ersteller
      where g.challenges
        and case when f.bande is null then g.user_id = f.ersteller and not exists (select 1 from public.bande_mitglieder m where m.user_id = g.user_id)
          else g.user_id in (select m.user_id from public.bande_mitglieder m where m.bande = f.bande) end
        and (f.art = 'neu') = (g.user_id is distinct from f.ersteller and not exists (select 1 from public.challenge_teilnahme t where t.challenge_id = f.id and t.user_id = g.user_id))
        and (f.art = 'neu' or exists (select 1 from public.challenge_teilnahme t where t.challenge_id = f.id and t.user_id = g.user_id));
    if found then da := true; p_menge := p_menge - 1; exit when p_menge <= 0; end if;
  end loop;
end $$;
create or replace function public.challenge_belegen(p_jetzt timestamptz default now())
returns table (art text, id uuid, adresse text, p256dh text, auth text, name text, beginn date, dauer integer, ab_heute boolean, rest_sekunden integer)
language sql volatile security definer set search_path = '' as $$ select * from public.challenge_portion(3, p_jetzt) $$;

/** Wie oft der Zeitplan die Funktion „erinnerung“ jetzt rufen soll: 0 = nichts fällig. Ein Lauf schafft etwa 400 Geräte, höchstens 20 Läufe je Minute */
create or replace function public.erinnerung_laeufe(p_jetzt timestamptz default now()) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare f record; n integer := 0; a integer := 0;
begin
  select * into f from public.erinnerung_fenster(p_jetzt);
  if found then
    select count(*) into n from (select 1 from public.geraete g where g.erinnerung and (g.zuletzt_zeit is null or g.zuletzt_zeit < f.beginn)
      and (g.zuletzt_erinnert is null or g.zuletzt_erinnert < f.heute or g.seit < f.beginn) and public.erinnerung_offen(g.user_id, f.heute) limit 8000) x;
  end if;
  -- Anstupser gibt es erst mit umbau-anstupsen.sql. Mehr als ein Lauf bringt dort nichts, sie warten aufeinander
  if to_regprocedure('public.anstupser_wartend(timestamptz)') is not null then execute 'select count(*) from (select 1 from public.anstupser_wartend($1) limit 1) x' into a using p_jetzt; end if;
  return least(20, greatest(ceil(n / 400.0)::integer, a, (select ceil(count(*) / 30.0)::integer from public.challenge_faellig(p_jetzt))));
end $$;

-- ================================================================ Wer darf was aufrufen. Ohne Anmeldung nichts
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as was, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'meine_banden', 'meine_leute', 'meine_gruppe_leute', 'meine_sorten', 'meine_challenges', 'meine_preise', 'preis_setzen', 'stand_laden', 'challenge_starten',
      'bande_gruenden', 'bande_ansehen', 'bande_beitreten', 'bande_verlassen', 'bande_entfernen', 'bande_leitung_abgeben', 'bande_aendern', 'bande_code_neu', 'bande_ziel_setzen',
      'geraete_portion', 'geraete_belegen', 'challenge_portion', 'challenge_belegen',
      'bande_zufallscode', 'bande_sperren', 'bande_aus_code', 'bande_nach_austritt', 'erinnerung_offen', 'erinnerung_fenster', 'challenge_faellig', 'erinnerung_laeufe') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.was);
    if f.name in ('geraete_portion', 'geraete_belegen', 'challenge_portion', 'challenge_belegen') then execute format('grant execute on function %s to service_role', f.was);
    elsif f.name not in ('bande_zufallscode', 'bande_sperren', 'bande_aus_code', 'bande_nach_austritt', 'erinnerung_offen', 'erinnerung_fenster', 'challenge_faellig', 'erinnerung_laeufe') then execute format('grant execute on function %s to authenticated', f.was);
    end if;
  end loop;
end $$;
revoke execute on function public.gruppe_von(uuid) from authenticated;   -- verriet zu jedem Konto die Gruppe. Die Regeln brauchen sie nicht mehr

-- ================================================================ Zeitplan: jede Minute nachsehen, aber nur rufen, wenn etwas fällig ist
-- Adresse und Geheimnis bleiben: Das Geheimnis liest der Zeitplan wie bisher selbst aus dem Vault. Wer ihn ausgeschaltet hat, behält ihn aus.
do $wann$ begin
  if not exists (select 1 from cron.job where jobname = 'hasebau-erinnerung') then raise notice 'Zeitplan hasebau-erinnerung ist aus und bleibt aus.'; return; end if;
  perform cron.schedule('hasebau-erinnerung', '* * * * *', $$
  select net.http_post(
    url := 'https://chszrsvyjjshpluljlzt.supabase.co/functions/v1/erinnerung',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-zeitplan-geheimnis', (select decrypted_secret from vault.decrypted_secrets where name = 'hasebau_zeitplan')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
  from generate_series(1, public.erinnerung_laeufe())
$$);
end $wann$;

commit;

-- Die Schnittstelle soll Tabellen und Funktionen sofort kennen
notify pgrst, 'reload schema';
