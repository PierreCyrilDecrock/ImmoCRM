-- Recette de la version 2 (étape 2.11) : écarts relevés en déroulant un dossier complet,
-- du premier contact vendeur à la veille client. Aucune table ni colonne nouvelle.
--
-- 1. Une fois le compromis signé, l'alerte « Mandats qui arrivent à échéance » se tait :
--    renégocier le prix n'a plus de sens, et l'échéancier de la vente prend le relais.
--    Avant le compromis (offre acceptée seulement), elle reste : le mandat doit tenir
--    jusqu'à la signature.
-- 2. Dès qu'une offre est acceptée, l'alerte « Mises en vente en retard » se tait : le bien
--    n'est plus à diffuser. Si la vente est annulée, l'alerte revient d'elle-même.
-- 3. Le mandat signé annule les tâches de suivi d'estimation encore à faire (envoi de l'avis
--    de valeur, rappel du vendeur) : elles préparaient ce mandat.
-- 4. L'offre acceptée annule les tâches de suivi de visite encore à faire de ce projet
--    d'achat (rappel de l'acquéreur, compte rendu) : l'échéancier de la vente prend le relais.
--
-- Les tâches annulées restent visibles dans l'historique des tâches (état « annulée »).

-- ---------------------------------------------------------------------------
-- 1. Mandats à échéance : sans les mandats dont la vente a son compromis signé.
-- ---------------------------------------------------------------------------
create or replace function public.mandats_a_echeance(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_limite integer default 10
)
returns table (
  mandat_id uuid,
  bien_id uuid,
  projet_vendeur_id uuid,
  contact_id uuid,
  date_fin date,
  jours integer,
  palier integer,
  premier boolean,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with reglage as (
    select
      public.automatisation_active((select auth.uid()), 'alertes_mandat') as active,
      public.automatisation_delai((select auth.uid()), 'alertes_mandat', 'premiere', 30) as p1,
      public.automatisation_delai((select auth.uid()), 'alertes_mandat', 'seconde', 15) as p2
  ),
  proches as (
    select m.id, m.bien_id, m.projet_vendeur_id, m.date_fin,
      (m.date_fin - p_aujourdhui) as jours, r.p1, least(r.p2, r.p1) as p2
    from public.mandats m
    cross join reglage r
    where r.active and m.etat = 'actif' and m.archived_at is null and m.date_fin is not null
      and m.date_fin <= p_aujourdhui + r.p1
      and not exists (
        select 1 from public.transactions t
        where t.mandat_id = m.id and t.user_id = m.user_id
          and t.etat = 'en_cours' and t.archived_at is null and t.compromis_le is not null
      )
  ),
  paliers as (
    select pr.*,
      case when pr.jours < 0 then 0 when pr.jours <= pr.p2 then pr.p2 else pr.p1 end as palier
    from proches pr
  ),
  a_signaler as (
    select pa.*
    from paliers pa
    where pa.palier = 0
       or not exists (
         select 1 from public.mandats_avenants av
         where av.mandat_id = pa.id and av.archived_at is null
           and av.date_avenant >= pa.date_fin - pa.palier
       )
  )
  select s.id, s.bien_id, s.projet_vendeur_id, pv.contact_id, s.date_fin, s.jours, s.palier,
         (s.jours > s.p2), count(*) over ()
  from a_signaler s
  left join public.projets_vendeurs pv on pv.id = s.projet_vendeur_id
  order by s.date_fin, s.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.mandats_a_echeance(date, integer) is
  'Écran Aujourd''hui : mandats actifs proches de leur fin, aux deux paliers réglés (30 et 15 jours conseillés) puis échus, sauf avenant signé depuis le début du palier ou compromis signé. Rien si la règle est désactivée.';

revoke all on function public.mandats_a_echeance(date, integer) from public, anon, authenticated;
grant execute on function public.mandats_a_echeance(date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Mises en vente en retard : sans les mandats dont une vente est en cours.
-- ---------------------------------------------------------------------------
create or replace function public.mandats_checklist_en_retard(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_limite integer default 10
)
returns table (
  mandat_id uuid,
  bien_id uuid,
  contact_id uuid,
  premiere_echeance date,
  nombre integer,
  libelles text[],
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with retards as (
    select c.mandat_id, min(c.echeance_le) as premiere, count(*)::integer as nombre,
      array_agg(c.libelle order by c.echeance_le, c.rang) as libelles
    from public.mandats_checklist c
    where c.faite_le is null and c.archived_at is null
      and c.echeance_le is not null and c.echeance_le < p_aujourdhui
    group by c.mandat_id
  )
  select m.id, m.bien_id, pv.contact_id, r.premiere, r.nombre, r.libelles, count(*) over ()
  from retards r
  join public.mandats m on m.id = r.mandat_id
  left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
  where m.etat = 'actif' and m.archived_at is null
    and not exists (
      select 1 from public.transactions t
      where t.mandat_id = m.id and t.user_id = m.user_id
        and t.etat = 'en_cours' and t.archived_at is null
    )
  order by r.premiere, m.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.mandats_checklist_en_retard(date, integer) is
  'Écran Aujourd''hui : mandats actifs, sans vente en cours, dont une étape datée de la mise en vente est en retard.';

revoke all on function public.mandats_checklist_en_retard(date, integer)
  from public, anon, authenticated;
grant execute on function public.mandats_checklist_en_retard(date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Mandat signé : les tâches de suivi d'estimation du projet n'ont plus d'objet.
-- ---------------------------------------------------------------------------
create or replace function public.mandats_annuler_suivi_estimation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.projet_vendeur_id is not null and new.etat = 'actif' and new.archived_at is null then
    update public.taches
    set etat = 'annulee', cloturee_le = now()
    where user_id = new.user_id and projet_vendeur_id = new.projet_vendeur_id
      and automatisation = 'estimation_realisee'
      and etat = 'a_faire' and archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.mandats_annuler_suivi_estimation() is
  'Déclencheur : un mandat signé annule les tâches de suivi d''estimation encore à faire de son projet de vente.';

revoke all on function public.mandats_annuler_suivi_estimation() from public, anon, authenticated;

create trigger mandats_annuler_suivi_estimation
  after insert on public.mandats
  for each row execute function public.mandats_annuler_suivi_estimation();

-- ---------------------------------------------------------------------------
-- 4. Offre acceptée : les tâches de suivi de visite du projet d'achat n'ont plus d'objet.
-- ---------------------------------------------------------------------------
create or replace function public.transactions_annuler_suivi_visite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.projet_acquereur_id is not null and new.etat = 'en_cours' then
    update public.taches
    set etat = 'annulee', cloturee_le = now()
    where user_id = new.user_id and projet_acquereur_id = new.projet_acquereur_id
      and automatisation = 'visite_terminee'
      and etat = 'a_faire' and archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.transactions_annuler_suivi_visite() is
  'Déclencheur : une offre acceptée (transaction ouverte) annule les tâches de suivi de visite encore à faire de son projet d''achat.';

revoke all on function public.transactions_annuler_suivi_visite() from public, anon, authenticated;

create trigger transactions_annuler_suivi_visite
  after insert on public.transactions
  for each row execute function public.transactions_annuler_suivi_visite();
