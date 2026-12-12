-- 0035_objectifs
-- Objectifs (étape 3.1, début de la version 3). Le calcul part de l'objectif annuel
-- d'honoraires et remonte le pipeline : ventes, mandats, estimations, nouveaux contacts.
--   1. Table « objectifs » : une ligne par compte et par année. Honoraires visés, honoraire
--      moyen par vente, trois taux de transformation saisis à la main (en pour cent) et les
--      objectifs hebdomadaires d'effort (appels de prospection, portes frappées, nouveaux
--      contacts, estimations). Le calcul lui-même est fait par l'application.
--   2. Fonction « objectifs_donnees_reelles » : ce que le CRM a vu passer sur les douze
--      derniers mois (nouveaux contacts, estimations, mandats signés, ventes), pour proposer
--      les taux réels. Elle ne renvoie que des nombres, jamais une fiche, et s'exécute avec les
--      droits du compte connecté : les règles d'accès par ligne s'y appliquent.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Table « objectifs »
-- ---------------------------------------------------------------------------
-- Une ligne par compte et par année, qui ne s'archive pas (comme « reglages ») : pas de
-- colonne « archived_at ». On la modifie, on ne la supprime pas.
create table public.objectifs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  annee smallint not null
    constraint objectifs_annee_plausible check (annee between 2000 and 2100),

  -- L'objectif, en euros sans centimes
  honoraires_vises integer not null
    constraint objectifs_honoraires_plausibles check (honoraires_vises between 1 and 100000000),
  honoraire_moyen integer not null
    constraint objectifs_honoraire_moyen_plausible check (honoraire_moyen between 1 and 10000000),

  -- Taux de transformation, en pour cent (une décimale) : 10,0 = 10 %
  taux_contacts_estimations numeric(4, 1) not null
    constraint objectifs_taux_contacts_estimations_plausible
      check (taux_contacts_estimations > 0 and taux_contacts_estimations <= 100),
  taux_estimations_mandats numeric(4, 1) not null
    constraint objectifs_taux_estimations_mandats_plausible
      check (taux_estimations_mandats > 0 and taux_estimations_mandats <= 100),
  taux_mandats_ventes numeric(4, 1) not null
    constraint objectifs_taux_mandats_ventes_plausible
      check (taux_mandats_ventes > 0 and taux_mandats_ventes <= 100),

  -- Objectifs d'effort par semaine. Vide : pas d'objectif fixé (pour les nouveaux contacts
  -- et les estimations, l'application reprend alors le chiffre du calcul).
  effort_appels smallint
    constraint objectifs_effort_appels_plausible check (effort_appels between 0 and 1000),
  effort_portes smallint
    constraint objectifs_effort_portes_plausible check (effort_portes between 0 and 1000),
  effort_contacts smallint
    constraint objectifs_effort_contacts_plausible check (effort_contacts between 0 and 1000),
  effort_estimations smallint
    constraint objectifs_effort_estimations_plausible check (effort_estimations between 0 and 1000),

  constraint objectifs_une_ligne_par_annee unique (user_id, annee)
);

comment on table public.objectifs is
  'Objectifs annuels : honoraires visés, honoraire moyen, taux de transformation et effort hebdomadaire. Une ligne par compte et par année.';
comment on column public.objectifs.honoraires_vises is
  'Honoraires visés sur l''année, en euros.';
comment on column public.objectifs.honoraire_moyen is
  'Honoraire moyen par vente, en euros.';
comment on column public.objectifs.taux_contacts_estimations is
  'Part des nouveaux contacts qui mènent à une estimation, en pour cent.';
comment on column public.objectifs.taux_estimations_mandats is
  'Part des estimations qui mènent à un mandat, en pour cent.';
comment on column public.objectifs.taux_mandats_ventes is
  'Part des mandats qui mènent à une vente, en pour cent.';
comment on column public.objectifs.effort_appels is
  'Objectif d''appels de prospection par semaine. Vide : pas d''objectif.';
comment on column public.objectifs.effort_portes is
  'Objectif de portes frappées par semaine. Vide : pas d''objectif.';
comment on column public.objectifs.effort_contacts is
  'Objectif de nouveaux contacts par semaine. Vide : celui du calcul.';
comment on column public.objectifs.effort_estimations is
  'Objectif d''estimations par semaine. Vide : celui du calcul.';

-- L'index unique (user_id, annee) sert aussi aux lectures par compte.

create trigger objectifs_maj_updated_at
  before update on public.objectifs
  for each row execute function public.maj_updated_at();

revoke all on table public.objectifs from public, anon, authenticated;
grant select, insert, update on table public.objectifs to authenticated;

alter table public.objectifs enable row level security;

create policy objectifs_lecture_proprietaire on public.objectifs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy objectifs_creation_proprietaire on public.objectifs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy objectifs_modification_proprietaire on public.objectifs
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Ce que le CRM a vu passer : de quoi calculer les taux réels
-- ---------------------------------------------------------------------------
-- La période va du plus tardif de ces deux jours : il y a douze mois, ou la création de la
-- première fiche contact ; jusqu'à aujourd'hui (jour de Paris). On compte, sur cette période :
--   - les nouveaux contacts : fiches créées, archivées comprises, hors fiches absorbées par
--     une fusion (la personne était déjà comptée) ;
--   - les estimations : activités « Estimation » du journal (non retirées) ;
--   - les mandats : mandats signés (non archivés) ;
--   - les ventes : ventes dont l'offre a été acceptée, sauf celles qui ont été annulées.
-- « premiere_donnee » est vide tant qu'aucune fiche contact n'existe.
create or replace function public.objectifs_donnees_reelles()
returns table (
  premiere_donnee date,
  debut date,
  fin date,
  contacts integer,
  estimations integer,
  mandats integer,
  ventes integer
)
language sql
stable
set search_path = ''
as $$
  with bornes as (
    select
      (min(c.created_at) at time zone 'Europe/Paris')::date as premiere,
      (now() at time zone 'Europe/Paris')::date as aujourdhui
    from public.contacts c
  ),
  periode as (
    select
      b.premiere,
      greatest(b.premiere, (b.aujourdhui - interval '12 months')::date) as debut,
      b.aujourdhui as fin
    from bornes b
  )
  select
    p.premiere,
    p.debut,
    p.fin,
    (select count(*)::integer from public.contacts c
      where c.fusionne_dans_id is null
        and (c.created_at at time zone 'Europe/Paris')::date between p.debut and p.fin),
    (select count(*)::integer from public.activites a
      where a.type = 'estimation' and a.archived_at is null
        and a.date_activite between p.debut and p.fin),
    (select count(*)::integer from public.mandats m
      where m.archived_at is null
        and m.date_signature between p.debut and p.fin),
    (select count(*)::integer from public.transactions t
      where t.archived_at is null and t.etat <> 'annulee'
        and t.offre_acceptee_le between p.debut and p.fin)
  from periode p;
$$;

comment on function public.objectifs_donnees_reelles() is
  'Nouveaux contacts, estimations, mandats et ventes des douze derniers mois (ou depuis la première fiche), pour les taux réels des objectifs.';

revoke all on function public.objectifs_donnees_reelles() from public, anon;
grant execute on function public.objectifs_donnees_reelles() to authenticated;
