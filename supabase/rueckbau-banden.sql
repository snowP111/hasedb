-- Purrpose – Rückweg: macht umbau-banden.sql rückgängig. Danach sehen wieder ALLE Konten alles, auch die Preise.
-- Nur ausführen, wenn nach dem Umbau etwas nicht stimmt. Einträge, Ziele, Reviews, Orte und Challenges bleiben alle erhalten.
-- Weg sind danach nur Name, Zeichen, Code und gemeinsame Ziele der Bande. App und Funktion „erinnerung“ müssen nicht zurückgedreht werden.
-- Bricht ab, wenn dadurch jemand mehr sähe als vor dem Umbau: bei einer zweiten Bande, bei Konten ohne Bande oder mit Challenges, die jemand allein begonnen hat.
-- Die drei Funktionen am Ende stehen wortgleich in umbau-alle-arten.sql, umbau-challenge-mitteilungen.sql und umbau-boris.sql (ein Test prüft das).

begin;
set local lock_timeout = '15s';
do $$ begin
  if to_regclass('public.banden') is null then raise exception 'umbau-banden.sql ist nicht aktiv. Es wurde nichts geändert.'; end if;
  if to_regclass('public.anstupser') is not null then raise exception 'Bitte zuerst supabase/rueckbau-anstupsen.sql ausführen. Es wurde nichts geändert.'; end if;
  lock table public.banden, public.bande_mitglieder, public.challenges in share row exclusive mode;
  if (select count(*) from public.banden) <> 1 or exists (select 1 from auth.users u where not exists (select 1 from public.bande_mitglieder m where m.user_id = u.id)) then
    raise exception 'Abgebrochen: Es gibt mehrere Banden oder Konten ohne Bande. Danach sähen alle wieder alles. Es wurde nichts geändert.';
  end if;
  if exists (select 1 from public.challenges c where c.bande is null) then
    raise exception 'Abgebrochen: Jemand hat allein eine Challenge begonnen, die sähen danach alle. Es wurde nichts geändert.';
  end if;
end $$;

-- ---------------------------------------------------------------- Regeln wie vorher
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies where schemaname = 'public' and tablename in ('rauchtage', 'zaehltage', 'gewohnheiten', 'ziele', 'profile', 'orte', 'reviews', 'challenges', 'challenge_teilnahme')
      and (permissive = 'RESTRICTIVE' or policyname like '%: Bande lesen' or policyname like '%: Gruppe lesen' or policyname like '%: alle lesen' or policyname in ('orte: Gruppe und geteilte lesen', 'reviews: eigene Gruppe lesen')) loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
create policy "rauchtage: alle lesen"    on public.rauchtage           for select to authenticated using (true);
create policy "zaehltage: alle lesen"    on public.zaehltage           for select to authenticated using (true);
create policy "gewohnheiten: alle lesen" on public.gewohnheiten        for select to authenticated using (true);
create policy "ziele: alle lesen"        on public.ziele               for select to authenticated using (true);
create policy "profile: alle lesen"      on public.profile             for select to authenticated using (true);
create policy "challenges: alle lesen"   on public.challenges          for select to authenticated using (true);
create policy "teilnahme: alle lesen"    on public.challenge_teilnahme for select to authenticated using (true);
grant execute on function public.gruppe_von(uuid) to authenticated;
create policy "orte: Gruppe und geteilte lesen" on public.orte for select to authenticated
  using (geteilt or auth.uid() = user_id or public.gruppe_von(user_id) = public.meine_gruppe());
create policy "reviews: eigene Gruppe lesen" on public.reviews for select to authenticated
  using (exists (select 1 from public.hases h where h.id = hase_id and h.gruppe = public.meine_gruppe()));
grant select on table public.gewohnheiten to authenticated;   -- falls sperre-preise.sql gelaufen ist

-- ---------------------------------------------------------------- Banden weg, Challenges bleiben
alter table public.challenges drop constraint if exists challenges_hoechstens_eine;
alter table public.challenges drop column if exists raum, drop column if exists bande;
alter table public.challenges add constraint challenges_hoechstens_eine exclude using gist (tstzrange(erstellt, auswertung) with &&);
drop table public.bande_ziele, public.bande_codes, public.bande_mitglieder, public.beitritt_versuche, public.banden;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as was from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'stand_laden', 'meine_banden', 'meine_leute', 'meine_gruppe_leute', 'meine_sorten', 'meine_challenges', 'meine_preise', 'preis_setzen',
      'bande_gruenden', 'bande_ansehen', 'bande_beitreten', 'bande_verlassen', 'bande_entfernen', 'bande_leitung_abgeben', 'bande_aendern', 'bande_code_neu', 'bande_ziel_setzen',
      'bande_zufallscode', 'bande_sperren', 'bande_aus_code', 'bande_nach_austritt',
      'geraete_portion', 'challenge_portion', 'erinnerung_offen', 'erinnerung_fenster', 'challenge_faellig', 'erinnerung_laeufe') loop
    execute format('drop function %s', f.was);
  end loop;
end $$;

-- ---------------------------------------------------------------- Zeitplan wieder alle 15 Minuten, das Geheimnis bleibt gespeichert
do $wann$ begin
  if not exists (select 1 from cron.job where jobname = 'hasebau-erinnerung') then return; end if;
  perform cron.schedule('hasebau-erinnerung', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://chszrsvyjjshpluljlzt.supabase.co/functions/v1/erinnerung',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-zeitplan-geheimnis', (select decrypted_secret from vault.decrypted_secrets where name = 'hasebau_zeitplan')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
$$);
end $wann$;

-- ---------------------------------------------------------------- Funktionen wie vorher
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

commit;
notify pgrst, 'reload schema';
