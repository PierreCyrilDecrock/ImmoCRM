-- 0037_tableau_de_bord_transformation_revenu
-- Tableau de bord, volets Transformation et Revenu (étape 3.3) : « est-ce que je transforme
-- bien, combien vais-je encaisser ? ».
--   1. Fonction « pilotage_dossiers » : les dossiers sous une forme allégée, une ligne par
--      dossier, avec seulement ce qu'il faut pour calculer les indicateurs et lister les
--      dossiers qui composent chaque chiffre (le titre du bien, le nom de la personne, les
--      dates, les montants, l'état et le motif de perte). L'application calcule les taux sur
--      la période choisie : changer de période ne relit pas la base.
--      Elle s'exécute avec les droits du compte connecté : les règles d'accès par ligne s'y
--      appliquent. Les fiches archivées sont écartées.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.
--
-- Les genres de ligne :
--   - « projet_vendeur » : un projet de vente. « le » : création du projet ; « estime_le » :
--     jour de l'estimation (sinon de la remise de l'avis de valeur), vide tant qu'il n'y en a
--     pas eu ; « etat » : actif, a_recontacter, perdu ou gagne (mandat signé) ; « motif » :
--     motif de perte ; « etat_le » : jour du dernier changement d'étape ;
--   - « mandat » : un mandat. « le » : signature ; « type » : simple, exclusif ou
--     semi_exclusif ; « etat » : actif, expire, resilie ou vendu ; « etat_le » : jour du
--     changement d'état ; « honoraires » : montant des honoraires (calculé depuis le
--     pourcentage s'il n'est pas saisi) ; « prevu_le » : fin du mandat ; « vendu » : une vente
--     non annulée existe sur ce mandat ;
--   - « vente » : une vente (transaction). « le » : offre acceptée ; « etat » : en_cours,
--     vendue ou annulee ; « etat_le » : jour de l'annulation ; « motif » : motif
--     d'annulation ; « honoraires » et « part » : honoraires de la vente et part du
--     mandataire ; « prevu_le » : acte prévu ; « fin_le » : acte signé ; « encaisse_le » :
--     honoraires encaissés ; « compromis_le » : compromis signé ; « mandat_le » : signature
--     du mandat ;
--   - « offre » : une offre d'achat. « le » : jour de l'offre ; « etat » : en_cours, acceptee,
--     refusee ou contre_proposition ; « personne » : l'acquéreur ;
--   - « visites » : les visites d'un bien un même jour (activités « Visite » du journal).
--     « le » : jour ; « nombre » : nombre de visites. Seules les visites depuis
--     « p_visites_depuis » sont renvoyées (13 mois par défaut).

create or replace function public.pilotage_dossiers(p_visites_depuis date default null)
returns table (
  genre text,
  id uuid,
  bien_id uuid,
  titre text,
  personne text,
  le date,
  estime_le date,
  type text,
  etat text,
  etat_le date,
  motif text,
  honoraires integer,
  part integer,
  prevu_le date,
  fin_le date,
  encaisse_le date,
  compromis_le date,
  mandat_le date,
  vendu boolean,
  nombre integer
)
language sql
stable
set search_path = ''
as $$
  with
  noms as (
    select
      c.id,
      case when c.type = 'societe' then c.raison_sociale
           else btrim(c.prenom || ' ' || c.nom) end as nom
    from public.contacts c
  ),
  titres as (
    select
      b.id,
      btrim(b.adresse || case when b.ville <> '' then ', ' || b.ville else '' end) as titre
    from public.biens b
  )
  -- Projets de vente
  select
    'projet_vendeur', pv.id, pv.bien_id, t.titre, n.nom,
    (pv.created_at at time zone 'Europe/Paris')::date,
    coalesce(pv.estimation_le, pv.avis_remis_le),
    pv.mandat_type, pv.etat, pv.etape_le, pv.motif_perte,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, null::integer
  from public.projets_vendeurs pv
  left join titres t on t.id = pv.bien_id
  left join noms n on n.id = pv.contact_id
  where pv.archived_at is null

  union all

  -- Mandats
  select
    'mandat', m.id, m.bien_id, t.titre, n.nom,
    m.date_signature, null::date,
    m.type, m.etat, m.etat_le, null::text,
    coalesce(
      m.honoraires_montant,
      case when m.honoraires_pourcentage is not null
           then round(m.prix_vente * m.honoraires_pourcentage / 100)::integer end
    ),
    null::integer, m.date_fin, null::date, null::date, null::date, null::date,
    exists (
      select 1 from public.transactions tr
      where tr.mandat_id = m.id and tr.archived_at is null and tr.etat <> 'annulee'
    ),
    null::integer
  from public.mandats m
  left join titres t on t.id = m.bien_id
  left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
  left join noms n on n.id = pv.contact_id
  where m.archived_at is null

  union all

  -- Ventes
  select
    'vente', tr.id, tr.bien_id, t.titre, n.nom,
    tr.offre_acceptee_le, null::date,
    null::text, tr.etat, tr.annulee_le, tr.motif_annulation,
    tr.honoraires_prevus, tr.honoraires_part,
    tr.acte_prevu_le, tr.acte_le, tr.honoraires_encaisses_le, tr.compromis_le,
    m.date_signature,
    null::boolean, null::integer
  from public.transactions tr
  left join titres t on t.id = tr.bien_id
  left join public.mandats m on m.id = tr.mandat_id
  left join public.projets_vendeurs pv on pv.id = coalesce(tr.projet_vendeur_id, m.projet_vendeur_id)
  left join noms n on n.id = pv.contact_id
  where tr.archived_at is null

  union all

  -- Offres
  select
    'offre', o.id, o.bien_id, t.titre, n.nom,
    o.offre_le, null::date,
    null::text, o.etat, o.reponse_le, null::text,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, null::integer
  from public.offres o
  left join titres t on t.id = o.bien_id
  left join public.projets_acquereurs pa on pa.id = o.projet_acquereur_id
  left join noms n on n.id = pa.contact_id
  where o.archived_at is null

  union all

  -- Visites, regroupées par bien et par jour
  select
    'visites', null::uuid, a.bien_id, t.titre, null::text,
    a.date_activite, null::date,
    null::text, null::text, null::date, null::text,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, count(*)::integer
  from public.activites a
  left join titres t on t.id = a.bien_id
  where a.archived_at is null
    and a.type = 'visite'
    and a.bien_id is not null
    and a.date_activite >= coalesce(
      p_visites_depuis,
      ((now() at time zone 'Europe/Paris')::date - interval '13 months')::date
    )
  group by a.bien_id, t.titre, a.date_activite;
$$;

comment on function public.pilotage_dossiers(date) is
  'Dossiers sous forme allégée (projets de vente, mandats, ventes, offres, visites par bien et par jour), pour les volets Transformation et Revenu du tableau de bord.';

revoke all on function public.pilotage_dossiers(date) from public, anon;
grant execute on function public.pilotage_dossiers(date) to authenticated;
