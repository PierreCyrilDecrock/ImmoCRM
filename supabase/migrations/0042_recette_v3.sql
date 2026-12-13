-- 0042_recette_v3
-- Recette de la version 3 (étape 3.8) : un écart corrigé sur la carte du secteur.
--   La carte doit montrer les « propriétaires en veille » (cadrage, Suivi de prospection). La
--   température « Veille » est portée par la fiche contact (propriétaire du secteur sans projet
--   déclaré), pas seulement par le statut du bien. Jusqu'ici, un bien simplement repéré dont le
--   propriétaire est en veille apparaissait « jamais contacté » ou « déjà contacté ».
--   « carte_biens » ajoute à chaque point un huitième élément : vrai si l'un de ses
--   propriétaires actifs est en température « veille ». L'application colore alors le bien
--   repéré en « Propriétaire en veille ».
-- Aucune donnée n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- Pour chaque bien actif placé : [identifiant, latitude, longitude, statut, type, rue,
-- dernier échange (AAAA-MM-JJ ou null), propriétaire en veille (vrai ou faux)]. Le reste est
-- inchangé depuis la migration 0041.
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
        v.bien_id is not null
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
  'Carte du secteur : les biens actifs placés (identifiant, position, statut, type, rue, dernier échange, propriétaire en veille) et le nombre de biens à placer.';

revoke all on function public.carte_biens() from public, anon, authenticated;
grant execute on function public.carte_biens() to authenticated;
