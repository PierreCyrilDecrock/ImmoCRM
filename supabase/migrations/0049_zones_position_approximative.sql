-- 0049_zones_position_approximative
-- Zones dessinées (étape I.1, décision D11) : un bien placé « au centre de la commune » n'a pas
-- d'adresse précise ; sa position est approximative (source « commune ») et le fait entrer dans
-- une zone par hasard. Il n'est donc dans aucune zone, comme un bien sans position.
--   1. « recalculer_zone », « recalculer_bien » et « zone_apercu » écartent les biens dont la
--      position vient de la commune.
--   2. Les déclencheurs de modification des biens suivent aussi « position_source » (un bien
--      qui passe de « commune » à « manuelle » entre dans les zones, et inversement).
--   3. « carte_biens » ajoute à chaque point un neuvième élément : vrai si la position est
--      approximative. L'application ne s'en sert pas encore (étape I.2).
--   4. Les lignes de « zone_biens » déjà écrites pour de tels biens sont retirées.
-- Aucune autre donnée n'est modifiée. Conventions : voir docs/donnees.md.

create or replace function public.recalculer_zone(p_zone uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  z public.zones;
  min_lon double precision;
  max_lon double precision;
  min_lat double precision;
  max_lat double precision;
begin
  delete from public.zone_biens zb where zb.zone_id = p_zone;

  select * into z from public.zones where id = p_zone;
  if not found or z.type <> 'zone' or z.archived_at is not null
     or z.contour_a_valider or z.contour is null then
    return;
  end if;

  select min((e ->> 0)::double precision), max((e ->> 0)::double precision),
         min((e ->> 1)::double precision), max((e ->> 1)::double precision)
    into min_lon, max_lon, min_lat, max_lat
  from jsonb_array_elements(z.contour #> '{coordinates,0}') e;

  insert into public.zone_biens (user_id, zone_id, bien_id)
  select z.user_id, z.id, b.id
  from public.biens b
  where b.user_id = z.user_id
    and b.archived_at is null
    and b.position_source is distinct from 'commune'
    and b.latitude between min_lat and max_lat
    and b.longitude between min_lon and max_lon
    and public.point_dans_contour(b.latitude, b.longitude, z.contour);
end;
$$;

comment on function public.recalculer_zone(uuid) is
  'Recalcule les biens d''une zone dessinée (zone_biens). Appelée par les déclencheurs seulement. Les biens à position approximative (commune) sont écartés.';

revoke all on function public.recalculer_zone(uuid) from public, anon, authenticated;

create or replace function public.recalculer_bien(p_bien uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.biens;
begin
  delete from public.zone_biens zb where zb.bien_id = p_bien;

  select * into b from public.biens where id = p_bien;
  if not found or b.archived_at is not null or b.latitude is null or b.longitude is null
     or b.position_source = 'commune' then
    return;
  end if;

  insert into public.zone_biens (user_id, zone_id, bien_id)
  select b.user_id, z.id, b.id
  from public.zones z
  where z.user_id = b.user_id
    and z.type = 'zone'
    and z.archived_at is null
    and not z.contour_a_valider
    and z.contour is not null
    and public.point_dans_contour(b.latitude, b.longitude, z.contour);
end;
$$;

revoke all on function public.recalculer_bien(uuid) from public, anon, authenticated;

create or replace function public.zone_apercu(p_contour jsonb)
returns table (
  biens integer,
  rues integer,
  contacts integer,
  mandats integer,
  chevauchements jsonb
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  erreur text;
  min_lon double precision;
  max_lon double precision;
  min_lat double precision;
  max_lat double precision;
begin
  if p_contour is null then
    raise exception 'Posez au moins trois points.' using errcode = '22023';
  end if;
  erreur := public.contour_valide(p_contour);
  if erreur is not null then
    raise exception '%', erreur using errcode = '22023';
  end if;

  select min((e ->> 0)::double precision), max((e ->> 0)::double precision),
         min((e ->> 1)::double precision), max((e ->> 1)::double precision)
    into min_lon, max_lon, min_lat, max_lat
  from jsonb_array_elements(p_contour #> '{coordinates,0}') e;

  return query
  with dedans as (
    select b.id as bien_id, b.zone_id as rue_id
    from public.biens b
    where b.archived_at is null
      and b.position_source is distinct from 'commune'
      and b.latitude between min_lat and max_lat
      and b.longitude between min_lon and max_lon
      and public.point_dans_contour(b.latitude, b.longitude, p_contour)
  ),
  personnes as (
    select bp.contact_id
    from dedans d
    join public.biens_proprietaires bp on bp.bien_id = d.bien_id and bp.archived_at is null
    union
    select pv.contact_id
    from dedans d
    join public.projets_vendeurs pv on pv.bien_id = d.bien_id and pv.archived_at is null
    union
    select ac.contact_id
    from dedans d
    join public.activites ac on ac.bien_id = d.bien_id and ac.archived_at is null
    where ac.contact_id is not null
  ),
  chevauche as (
    select z.id as zone_id, z.nom, count(*)::integer as communs
    from dedans d
    join public.zone_biens zb on zb.bien_id = d.bien_id
    join public.zones z on z.id = zb.zone_id and z.archived_at is null
    group by z.id, z.nom
  )
  select
    (select count(*) from dedans)::integer,
    (select count(distinct d.rue_id) from dedans d where d.rue_id is not null)::integer,
    (select count(*) from personnes pe
      join public.contacts c on c.id = pe.contact_id and c.archived_at is null)::integer,
    (select count(*) from dedans d
      join public.mandats m on m.bien_id = d.bien_id and m.archived_at is null)::integer,
    coalesce(
      (select jsonb_agg(
         jsonb_build_object('zone_id', ch.zone_id, 'nom', ch.nom, 'biens_communs', ch.communs)
         order by ch.communs desc, ch.nom)
       from chevauche ch),
      '[]'::jsonb
    );
end;
$$;

revoke all on function public.zone_apercu(jsonb) from public, anon, authenticated;
grant execute on function public.zone_apercu(jsonb) to authenticated;

drop trigger biens_recalculer_zones_modification on public.biens;
create trigger biens_recalculer_zones_modification
  after update on public.biens
  for each row
  when (
    old.latitude is distinct from new.latitude
    or old.longitude is distinct from new.longitude
    or old.position_source is distinct from new.position_source
    or (old.archived_at is null) is distinct from (new.archived_at is null)
  )
  execute function public.biens_recalculer_zones();

delete from public.zone_biens zb
using public.biens b
where b.id = zb.bien_id and b.position_source = 'commune';

-- Pour chaque bien actif placé : [identifiant, latitude, longitude, statut, type, rue,
-- dernier échange, propriétaire en veille, position approximative]. Le reste est inchangé.
create or replace function public.carte_biens()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with actifs as (
    select b.id, b.latitude, b.longitude, b.statut, b.type, b.zone_id,
      b.adresse_numero, b.adresse_suffixe, b.position_source
    from public.biens b
    where b.archived_at is null
  ),
  -- Biens dont un propriétaire actif est en température « veille ».
  en_veille as (
    select distinct bp.bien_id
    from public.biens_proprietaires bp
    join public.contacts c
      on c.id = bp.contact_id and c.archived_at is null and c.temperature = 'veille'
    where bp.archived_at is null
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
        e.jour,
        v.bien_id is not null,
        a.position_source = 'commune'
      ))
      from actifs a
      left join echanges e on e.bien_id = a.id
      left join en_veille v on v.bien_id = a.id
      where a.latitude is not null
    ), '[]'::jsonb),
    'a_placer', (select count(*) from actifs a where a.latitude is null)
  );
$$;

comment on function public.carte_biens() is
  'Carte du secteur : les biens actifs placés (identifiant, position, statut, type, rue, dernier échange, propriétaire en veille, position approximative) et le nombre de biens à placer.';

revoke all on function public.carte_biens() from public, anon, authenticated;
grant execute on function public.carte_biens() to authenticated;
