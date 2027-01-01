-- HaseBau – Rauchfreie Challenge (29.12.2026)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen. Mehrfaches Ausführen schadet nicht:
-- Laufende Challenges bleiben erhalten, bestehende Tabellen und Regeln werden nicht angefasst.
--
--   challenges          – alle sehen alle; anlegen nur über challenge_starten; löschen nur, wer sie angelegt hat, bis zur Auswertung
--   challenge_teilnahme – alle sehen alle; jeder trägt nur sich selbst ein (bis zum Ende des Starttags) und aus (bis zur Auswertung)
--
-- Der Stand wird nicht gespeichert, die App rechnet ihn aus rauchtage. „Heute“ ist hier immer Europe/Berlin.

begin;

-- ---------------------------------------------------------------- Tabellen
create table if not exists public.challenges (
  id         uuid primary key default gen_random_uuid(),
  ersteller  uuid references auth.users (id) on delete set null,   -- Konto gelöscht: die Challenge läuft für die anderen weiter
  beginn     date not null,
  dauer      integer not null,
  erstellt   timestamptz not null default now(),
  -- 12:00 am Tag nach dem letzten Tag: bis dahin lässt sich nachtragen, danach steht das Ergebnis
  auswertung timestamptz not null generated always as (((beginn + dauer)::timestamp + interval '12 hours') at time zone 'Europe/Berlin') stored,
  constraint challenges_dauer check (dauer between 1 and 100),
  -- Höchstens eine geplante oder laufende: Jede Challenge belegt die Zeit vom Anlegen bis zur Auswertung, und belegte
  -- Zeiten dürfen sich nicht überschneiden. Tippen zwei gleichzeitig, wartet die zweite auf die erste und scheitert dann.
  constraint challenges_hoechstens_eine exclude using gist (tstzrange(erstellt, auswertung) with &&)
);

create table if not exists public.challenge_teilnahme (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  primary key (challenge_id, user_id)
);
create index if not exists challenge_teilnahme_user on public.challenge_teilnahme (user_id);

-- ---------------------------------------------------------------- Regeln
alter table public.challenges enable row level security;
drop policy if exists "challenges: alle lesen"     on public.challenges;
drop policy if exists "challenges: eigene löschen" on public.challenges;
create policy "challenges: alle lesen" on public.challenges for select to authenticated using (true);
create policy "challenges: eigene löschen" on public.challenges for delete to authenticated
  using ((select auth.uid()) = ersteller and now() < auswertung);

alter table public.challenge_teilnahme enable row level security;
drop policy if exists "teilnahme: alle lesen"        on public.challenge_teilnahme;
drop policy if exists "teilnahme: selbst mitmachen"  on public.challenge_teilnahme;
drop policy if exists "teilnahme: selbst verlassen"  on public.challenge_teilnahme;
create policy "teilnahme: alle lesen" on public.challenge_teilnahme for select to authenticated using (true);
create policy "teilnahme: selbst mitmachen" on public.challenge_teilnahme for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.challenges c where c.id = challenge_id and (now() at time zone 'Europe/Berlin')::date <= c.beginn));
create policy "teilnahme: selbst verlassen" on public.challenge_teilnahme for delete to authenticated
  using ((select auth.uid()) = user_id and exists (
    select 1 from public.challenges c where c.id = challenge_id and now() < c.auswertung));

-- Supabase vergibt neuen Tabellen oft automatisch Rechte: erst alles weg, dann gezielt.
-- In challenges darf niemand direkt schreiben, geändert wird in keiner der beiden Tabellen etwas.
revoke all on table public.challenges, public.challenge_teilnahme from public, anon, authenticated;
grant select, delete         on table public.challenges          to authenticated;
grant select, insert, delete on table public.challenge_teilnahme to authenticated;

-- ---------------------------------------------------------------- Challenge starten (App)
-- Der einzige Weg, eine anzulegen. Ersteller, Anlegezeit und Auswertung setzt die Datenbank, wer startet, macht automatisch mit.
-- umbau-alle-arten.sql hat eine neuere Fassung. Ist sie da, bleibt sie: Diese Datei dreht sie nicht zurück.
do $wenn$ begin
  if to_regprocedure('public.challenge_starten(date,integer,text)') is not null then return; end if;
  execute $alt$
create or replace function public.challenge_starten(p_beginn date, p_dauer integer) returns uuid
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
  perform pg_advisory_xact_lock(hashtext('hasebau_challenge'));   -- gleichzeitige Starts nacheinander, sonst droht ein Deadlock
  begin
    insert into public.challenges (ersteller, beginn, dauer) values (ich, p_beginn, p_dauer) returning id into neu;
  exception when exclusion_violation then
    raise exception 'Es gibt schon eine Challenge.' using errcode = '23P01';
  end;
  insert into public.challenge_teilnahme (challenge_id, user_id) values (neu, ich);
  return neu;
end $$;
revoke all on function public.challenge_starten(date, integer) from public, anon, authenticated;
grant execute on function public.challenge_starten(date, integer) to authenticated;
  $alt$;
end $wenn$;

commit;

-- PostgREST soll Tabellen und Funktion sofort kennen
notify pgrst, 'reload schema';
