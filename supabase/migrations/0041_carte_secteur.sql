-- 0041_carte_secteur
-- Carte du secteur (étape 3.7).
--   1. Position des biens : colonnes « latitude », « longitude » et « position_source ». La
--      position est trouvée par l'application à partir de l'adresse (service public d'adresses
--      françaises, Base Adresse Nationale), enregistrée une fois sur le bien, et corrigeable à
--      la main (« manuelle »). La base ne contacte aucun service extérieur.
--   2. Déclencheur : quand l'adresse d'un bien change sans que sa position change avec elle,
--      l'ancienne position est effacée (le bien est « à placer »), car elle ne vaut plus.
--   3. Fonction « carte_biens » : les biens actifs placés, en lignes compactes (identifiant,
--      position, statut, type, rue, dernier échange), et le nombre de biens à placer. Le
--      résultat est un seul document : il n'est pas coupé à 1 000 lignes comme une liste.
--   4. Index des biens à placer.
-- Aucune donnée existante n'est modifiée ni supprimée : les colonnes ajoutées sont vides.
-- Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Position des biens
-- ---------------------------------------------------------------------------
alter table public.biens
  add column latitude double precision,
  add column longitude double precision,
  add column position_source text,
  add constraint biens_latitude_plausible check (latitude between -90 and 90),
  add constraint biens_longitude_plausible check (longitude between -180 and 180),
  add constraint biens_position_source_connue
    check (position_source in ('numero', 'rue', 'commune', 'manuelle')),
  -- Une position a toujours ses deux coordonnées et sa source, ou rien du tout.
  add constraint biens_position_complete check (
    (latitude is null and longitude is null and position_source is null)
    or (latitude is not null and longitude is not null and position_source is not null)
  );

comment on column public.biens.latitude is
  'Latitude du bien (degrés, WGS 84). Vide : bien pas encore placé sur la carte.';
comment on column public.biens.longitude is 'Longitude du bien (degrés, WGS 84).';
comment on column public.biens.position_source is
  'Origine de la position : numero (adresse trouvée au numéro), rue (au milieu de la rue), commune (au centre de la commune), manuelle (placée à la main).';

-- ---------------------------------------------------------------------------
-- 2. Une adresse changée efface l'ancienne position
-- ---------------------------------------------------------------------------
create or replace function public.biens_position_adresse()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.adresse, new.code_postal, new.ville) is distinct from (old.adresse, old.code_postal, old.ville)
     and new.latitude is not distinct from old.latitude
     and new.longitude is not distinct from old.longitude then
    new.latitude := null;
    new.longitude := null;
    new.position_source := null;
  end if;
  return new;
end;
$$;

comment on function public.biens_position_adresse() is
  'Déclencheur : efface la position d''un bien dont l''adresse change sans nouvelle position.';

revoke all on function public.biens_position_adresse() from public, anon, authenticated;

create trigger biens_position_adresse
  before update on public.biens
  for each row execute function public.biens_position_adresse();

-- ---------------------------------------------------------------------------
-- 3. Les points de la carte
-- ---------------------------------------------------------------------------
-- Pour chaque bien actif placé : [identifiant, latitude, longitude, statut, type, rue,
-- dernier échange (AAAA-MM-JJ ou null)]. Le dernier échange est le plus récent noté sur le
-- bien ou avec l'un de ses propriétaires, notes exclues, ou une porte frappée au numéro du
-- bien dans sa rue où quelqu'un a répondu (pas « absent »). Un bien sans aucun échange est
-- « jamais contacté ». S'exécute avec les droits du compte connecté : les règles d'accès par
-- ligne s'appliquent.
create or replace function public.carte_biens()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with actifs as (
    select b.id, b.latitude, b.longitude, b.statut, b.type, b.zone_id,
      b.adresse_numero, b.adresse_suffixe
    from public.biens b
    where b.archived_at is null
  ),
  echanges as (
    select x.bien_id, max(x.jour) as jour
    from (
      select ac.bien_id, max(ac.date_activite) as jour
      from public.activites ac
      where ac.archived_at is null and ac.bien_id is not null and ac.type <> 'note'
      group by ac.bien_id
      union all
      select bp.bien_id, max(ac.date_activite)
      from public.biens_proprietaires bp
      join public.activites ac
        on ac.contact_id = bp.contact_id and ac.archived_at is null and ac.type <> 'note'
      where bp.archived_at is null
      group by bp.bien_id
      union all
      select a.id, max(ac.date_activite)
      from actifs a
      join public.activites ac
        on ac.zone_id = a.zone_id
        and ac.archived_at is null
        and ac.type = 'porte_a_porte'
        and coalesce(ac.porte_resultat, '') <> 'absent'
        and lower(replace(ac.porte_numero, ' ', '')) = a.adresse_numero::text || a.adresse_suffixe
      where a.adresse_numero is not null
      group by a.id
    ) x
    group by x.bien_id
  )
  select jsonb_build_object(
    'points', coalesce((
      select jsonb_agg(jsonb_build_array(
        a.id,
        round(a.latitude::numeric, 6),
        round(a.longitude::numeric, 6),
        a.statut,
        a.type,
        a.zone_id,
        e.jour
      ))
      from actifs a
      left join echanges e on e.bien_id = a.id
      where a.latitude is not null
    ), '[]'::jsonb),
    'a_placer', (select count(*) from actifs a where a.latitude is null)
  );
$$;

comment on function public.carte_biens() is
  'Carte du secteur : les biens actifs placés (identifiant, position, statut, type, rue, dernier échange) et le nombre de biens à placer.';

revoke all on function public.carte_biens() from public, anon, authenticated;
grant execute on function public.carte_biens() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Index
-- ---------------------------------------------------------------------------
create index if not exists biens_a_placer_idx
  on public.biens (user_id, created_at)
  where latitude is null and archived_at is null;
