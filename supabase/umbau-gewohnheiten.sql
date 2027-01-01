-- HaseBau – Zigaretten, Bier und weitere Arten neben Gras (01.01.2027)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen. Mehrfaches Ausführen schadet nicht: Einträge und Ziele bleiben erhalten.
-- Reihenfolge egal: vor oder nach dem Übernehmen der App-Version 33. Läuft die App schon, danach einmal neu öffnen.
--
--   zaehltage    – ein Eintrag je Person, Tag und Art (0 = frei). Gras steht weiter in rauchtage, diese Tabelle bleibt unberührt.
--   gewohnheiten – je Person und Art: verfolgt ja oder nein, Preis je Stück (freiwillig). Ohne Zeile gilt: nur Gras.
--   ziele        – je Person und Art ab einem Tag: „aufhoeren“, „hoechstens“ mit Grenze oder „keins“. Ein neues Ziel ist eine neue Zeile,
--                  die alten bleiben stehen. Darum wirkt es nicht rückwirkend.
--
-- Alle Angemeldeten lesen alles, jeder ändert nur seine Zeilen, ohne Anmeldung geht nichts.
-- Eine weitere Art braucht hier keine Änderung, nur einen Eintrag in arten.js (Name aus 2 bis 20 Kleinbuchstaben).

begin;

-- ---------------------------------------------------------------- Tabellen
create table if not exists public.zaehltage (
  user_id uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  datum   date    not null,
  art     text    not null,
  anzahl  integer not null,
  primary key (user_id, datum, art),
  constraint zaehltage_art    check (art ~ '^[a-z]{2,20}$' and art <> 'gras'),   -- Gras zählt nur in rauchtage, sonst gäbe es zwei Wahrheiten
  constraint zaehltage_anzahl check (anzahl between 0 and 200)
);

create table if not exists public.gewohnheiten (
  user_id  uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  art      text    not null,
  verfolgt boolean not null default true,
  preis    numeric(6, 2),
  primary key (user_id, art),
  constraint gewohnheiten_art   check (art ~ '^[a-z]{2,20}$'),
  constraint gewohnheiten_preis check (preis between 0 and 1000)
);

create table if not exists public.ziele (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  art     text not null,
  ab      date not null,
  ziel    text not null,
  grenze  integer,
  primary key (user_id, art, ab),
  constraint ziele_art    check (art ~ '^[a-z]{2,20}$'),
  constraint ziele_ziel   check (ziel in ('aufhoeren', 'hoechstens', 'keins')),
  constraint ziele_grenze check (case when ziel = 'hoechstens' then grenze is not null and grenze between 1 and 200 else grenze is null end)
);

-- ---------------------------------------------------------------- Wer darf welche Zeilen
alter table public.zaehltage    enable row level security;
alter table public.gewohnheiten enable row level security;
alter table public.ziele        enable row level security;

drop policy if exists "zaehltage: alle lesen"     on public.zaehltage;
drop policy if exists "zaehltage: eigene anlegen" on public.zaehltage;
drop policy if exists "zaehltage: eigene ändern"  on public.zaehltage;
drop policy if exists "zaehltage: eigene löschen" on public.zaehltage;
create policy "zaehltage: alle lesen"     on public.zaehltage for select to authenticated using (true);
create policy "zaehltage: eigene anlegen" on public.zaehltage for insert to authenticated with check (auth.uid() = user_id);
create policy "zaehltage: eigene ändern"  on public.zaehltage for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "zaehltage: eigene löschen" on public.zaehltage for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "gewohnheiten: alle lesen"     on public.gewohnheiten;
drop policy if exists "gewohnheiten: eigene anlegen" on public.gewohnheiten;
drop policy if exists "gewohnheiten: eigene ändern"  on public.gewohnheiten;
create policy "gewohnheiten: alle lesen"     on public.gewohnheiten for select to authenticated using (true);
create policy "gewohnheiten: eigene anlegen" on public.gewohnheiten for insert to authenticated with check (auth.uid() = user_id);
create policy "gewohnheiten: eigene ändern"  on public.gewohnheiten for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Ein Ziel gilt ab heute (Berliner Zeit, ein Tag Spielraum für Geräte in anderen Zeitzonen). Ältere Zeilen ändert niemand mehr
drop policy if exists "ziele: alle lesen"     on public.ziele;
drop policy if exists "ziele: eigene anlegen" on public.ziele;
drop policy if exists "ziele: eigene ändern"  on public.ziele;
create policy "ziele: alle lesen"     on public.ziele for select to authenticated using (true);
create policy "ziele: eigene anlegen" on public.ziele for insert to authenticated
  with check (auth.uid() = user_id and ab between (now() at time zone 'Europe/Berlin')::date - 1 and (now() at time zone 'Europe/Berlin')::date + 1);
create policy "ziele: eigene ändern"  on public.ziele for update to authenticated
  using      (auth.uid() = user_id and ab between (now() at time zone 'Europe/Berlin')::date - 1 and (now() at time zone 'Europe/Berlin')::date + 1)
  with check (auth.uid() = user_id and ab between (now() at time zone 'Europe/Berlin')::date - 1 and (now() at time zone 'Europe/Berlin')::date + 1);

-- ---------------------------------------------------------------- Rechte: nur angemeldet, nie anonym, und nur was die App braucht
-- Sind die Preise schon gesperrt (sperre-preise.sql), bleiben sie es
do $$ begin
  perform set_config('purrpose.preise_zu', case when has_column_privilege('authenticated', 'public.gewohnheiten', 'verfolgt', 'select') and not has_column_privilege('authenticated', 'public.gewohnheiten', 'preis', 'select') then 'ja' else 'nein' end, true);
end $$;
revoke all on table public.zaehltage, public.gewohnheiten, public.ziele from public, anon, authenticated;
grant select, insert, update, delete on table public.zaehltage    to authenticated;
grant select, insert, update         on table public.gewohnheiten to authenticated;
do $$ begin
  if current_setting('purrpose.preise_zu') = 'ja' then revoke select on table public.gewohnheiten from authenticated; grant select (user_id, art, verfolgt) on table public.gewohnheiten to authenticated; end if;
end $$;
grant select, insert, update         on table public.ziele        to authenticated;

commit;

-- Die Schnittstelle soll die neuen Tabellen sofort kennen
notify pgrst, 'reload schema';
