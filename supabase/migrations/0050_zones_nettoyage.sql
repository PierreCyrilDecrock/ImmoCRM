-- Étape I.7 : nettoyage de la phase I (zones dessinées).
-- Les zones n'ont plus que deux types : « zone » (dessinée, avec un contour) et « rue » (née
-- des adresses). L'arbre secteur, quartier, rue disparaît : la colonne « parent_id », ses
-- contraintes, son index et les règles d'arbre du déclencheur « zones_verifier » sont retirés,
-- et « zones_synthese » ne garde que les deux types.
--
-- Secteurs et quartiers qui existent encore (écartés à la reprise par « Ne pas reprendre », donc
-- archivés) :
--   - s'ils ne sont référencés par rien (campagne, pige, activité, bien) : supprimés ;
--   - sinon : gardés, archivés, convertis en zone « à valider » (sans contour) pour ne perdre
--     aucun lien.
-- Un secteur ou un quartier encore actif arrête la migration : il faut le reprendre d'abord.

-- 1. Les règles d'arbre quittent le déclencheur, puis la colonne et ses contraintes.
alter table public.zones drop constraint zones_zone_sans_parent;
alter table public.zones drop constraint zones_pas_sa_propre_parente;
alter table public.zones drop constraint zones_parent_fk;
drop index if exists public.zones_parent_idx;

create or replace function public.zones_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  erreur text;
begin
  new.nom := btrim(regexp_replace(new.nom, '\s+', ' ', 'g'));
  new.commune := btrim(regexp_replace(new.commune, '\s+', ' ', 'g'));
  new.cle := public.cle_voie(new.nom) || '|' || public.normaliser_recherche(new.commune);

  if tg_op = 'UPDATE' then
    if old.type = 'zone' and new.type <> 'zone' then
      raise exception 'Une zone dessinée garde son type.' using errcode = '22023';
    end if;
    if old.type = 'rue' and new.type = 'zone' then
      raise exception 'Une rue ne devient pas une zone.' using errcode = '22023';
    end if;
  end if;

  if new.type = 'rue' and new.contour is not null then
    raise exception 'Une rue n''a pas de contour.' using errcode = '22023';
  end if;
  if new.type = 'zone' and new.contour is null and not new.contour_a_valider then
    raise exception 'Une zone dessinée a besoin d''un contour.' using errcode = '22023';
  end if;
  if new.contour is not null and (tg_op = 'INSERT' or new.contour is distinct from old.contour) then
    erreur := public.contour_valide(new.contour);
    if erreur is not null then
      raise exception '%', erreur using errcode = '22023';
    end if;
  end if;

  if tg_op = 'UPDATE' and new.archived_at is not null and old.archived_at is null
     and new.type = 'rue' then
    if exists (
      select 1 from public.biens b
      where b.zone_id = new.id and b.user_id = new.user_id and b.archived_at is null
    ) then
      raise exception 'Cette rue a des biens : elle ne peut pas être retirée.'
        using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

comment on function public.zones_verifier() is
  'Déclencheur : calcule la clé d''une zone, contrôle le contour (zone dessinée) et empêche d''archiver une rue qui a des biens.';

-- 2. Les secteurs et quartiers restants.
do $nettoyage$
declare
  actifs integer;
begin
  select count(*) into actifs
  from public.zones z
  where z.type in ('secteur', 'quartier') and z.archived_at is null;
  if actifs > 0 then
    raise exception 'Il reste % secteur(s) ou quartier(s) actif(s) : reprenez-les d''abord (étape I.3).', actifs
      using errcode = '22023';
  end if;
end
$nettoyage$;

-- Référencés : convertis en zone archivée « à valider ».
update public.zones z
set type = 'zone', contour_a_valider = true
where z.type in ('secteur', 'quartier')
  and (
    exists (select 1 from public.campagnes c where c.user_id = z.user_id and c.zone_id = z.id)
    or exists (select 1 from public.annonces_pige p where p.user_id = z.user_id and p.zone_id = z.id)
    or exists (select 1 from public.activites a where a.user_id = z.user_id and a.zone_id = z.id)
    or exists (select 1 from public.biens b where b.user_id = z.user_id and b.zone_id = z.id)
  );

-- Non référencés : supprimés.
delete from public.zones z where z.type in ('secteur', 'quartier');

-- 3. Types réduits et colonne retirée.
alter table public.zones drop constraint zones_type_connu;
alter table public.zones add constraint zones_type_connu check (type in ('rue', 'zone'));
alter table public.zones drop column parent_id;

comment on column public.zones.type is
  'rue (née des adresses) ou zone (zone dessinée, avec un contour).';

-- 4. Synthèse : deux types seulement, plus de sous-zones.
create or replace function public.zones_synthese()
returns table (
  zone_id uuid,
  biens integer,
  par_statut jsonb,
  contacts integer,
  derniere_action_le date,
  derniere_action_type text,
  mandats integer,
  ventes integer
)
language sql
stable
set search_path = ''
as $$
  with
  -- Les biens d'une rue : par la rue du bien. Ceux d'une zone dessinée : par « zone_biens »
  -- (le contour fait foi).
  biens_zone as (
    select z.id as ancetre, b.id as bien_id, b.statut
    from public.zones z
    join public.biens b on b.zone_id = z.id and b.archived_at is null
    where z.type = 'rue' and z.archived_at is null
    union all
    select zb.zone_id, b.id, b.statut
    from public.zone_biens zb
    join public.zones z on z.id = zb.zone_id and z.type = 'zone' and z.archived_at is null
    join public.biens b on b.id = zb.bien_id and b.archived_at is null
  ),
  statuts as (
    select s.ancetre, jsonb_object_agg(s.statut, s.nombre) as par_statut, sum(s.nombre)::integer as biens
    from (
      select bz.ancetre, bz.statut, count(*)::integer as nombre
      from biens_zone bz group by 1, 2
    ) s
    group by 1
  ),
  proprietaires as (
    select bz.ancetre, bz.bien_id, bp.contact_id
    from biens_zone bz
    join public.biens_proprietaires bp on bp.bien_id = bz.bien_id and bp.archived_at is null
  ),
  personnes as (
    select p.ancetre, p.contact_id from proprietaires p
    union
    select bz.ancetre, pv.contact_id
    from biens_zone bz
    join public.projets_vendeurs pv on pv.bien_id = bz.bien_id and pv.archived_at is null
    union
    select bz.ancetre, ac.contact_id
    from biens_zone bz
    join public.activites ac on ac.bien_id = bz.bien_id and ac.archived_at is null
    where ac.contact_id is not null
  ),
  liees as (
    select pe.ancetre, count(*)::integer as nombre
    from personnes pe
    join public.contacts c on c.id = pe.contact_id and c.archived_at is null
    group by 1
  ),
  actions as (
    select distinct on (x.ancetre) x.ancetre, x.date_activite, x.type
    from (
      select bz.ancetre, ac.date_activite, ac.heure, ac.type
      from biens_zone bz
      join public.activites ac on ac.bien_id = bz.bien_id and ac.archived_at is null
      union all
      select p.ancetre, ac.date_activite, ac.heure, ac.type
      from proprietaires p
      join public.activites ac on ac.contact_id = p.contact_id and ac.archived_at is null
    ) x
    order by x.ancetre, x.date_activite desc, x.heure desc
  ),
  signes as (
    select bz.ancetre, count(*)::integer as nombre
    from biens_zone bz
    join public.mandats m on m.bien_id = bz.bien_id and m.archived_at is null
    group by 1
  ),
  vendus as (
    select bz.ancetre, count(*)::integer as nombre
    from biens_zone bz
    join public.transactions t
      on t.bien_id = bz.bien_id and t.archived_at is null and t.etat <> 'annulee'
    group by 1
  )
  select
    z.id,
    coalesce(s.biens, 0),
    coalesce(s.par_statut, '{}'::jsonb),
    coalesce(l.nombre, 0),
    ac.date_activite,
    ac.type,
    coalesce(si.nombre, 0),
    coalesce(v.nombre, 0)
  from public.zones z
  left join statuts s on s.ancetre = z.id
  left join liees l on l.ancetre = z.id
  left join actions ac on ac.ancetre = z.id
  left join signes si on si.ancetre = z.id
  left join vendus v on v.ancetre = z.id
  where z.archived_at is null;
$$;

comment on function public.zones_synthese() is
  'Zones de prospection : pour chaque rue ou zone dessinée, biens par statut, contacts liés, dernière action, mandats et ventes.';

revoke all on function public.zones_synthese() from public, anon, authenticated;
grant execute on function public.zones_synthese() to authenticated;
