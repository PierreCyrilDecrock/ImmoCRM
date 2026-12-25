-- Accepter une offre ne demande plus une recherche d'acquéreur complète.
--
-- Une offre s'accepte avec une visite consignée et une offre, comme l'annonce la fiche de
-- l'acquéreur. Avant ce correctif, l'acceptation échouait si le budget, les types de biens, les
-- secteurs ou le financement n'étaient pas notés.
--   1. Les critères d'étape ne s'exigent plus d'un projet gagné.
--   2. Accepter une offre : financement inconnu = achat avec prêt ; le bien de l'offre rejoint
--      la sélection s'il n'y est pas.
--   3. Vente annulée : le projet revient dans le pipeline, à l'étape que ses critères permettent.

-- ---------------------------------------------------------------------------
-- 1. Critères d'étape.
-- ---------------------------------------------------------------------------
alter table public.projets_acquereurs
  drop constraint projets_acquereurs_critere_demande,
  drop constraint projets_acquereurs_critere_qualification;

alter table public.projets_acquereurs
  add constraint projets_acquereurs_critere_demande
    check (etat = 'gagne' or etape = 'demande'
           or (origine is not null and budget_max is not null)),
  add constraint projets_acquereurs_critere_qualification
    check (etat = 'gagne' or etape in ('demande', 'qualification')
           or (cardinality(types_biens) > 0 and cardinality(secteurs) > 0
               and financement is not null));

-- ---------------------------------------------------------------------------
-- 2. Accepter une offre (même signature qu'en 0022).
-- ---------------------------------------------------------------------------
create or replace function public.accepter_offre(
  p_offre uuid,
  p_accepte_le date,
  p_honoraires_prevus integer default null,
  p_honoraires_part integer default null,
  p_notaire_vendeur uuid default null,
  p_notaire_acquereur uuid default null,
  p_compromis_prevu_le date default null
)
returns setof public.transactions
language plpgsql
set search_path = ''
as $$
declare
  o public.offres;
  m public.mandats;
  pa public.projets_acquereurs;
  prix integer;
  t public.transactions;
begin
  select * into o from public.offres where id = p_offre and archived_at is null for update;
  if not found then
    raise exception 'Offre introuvable.' using errcode = 'P0002';
  end if;
  if o.etat not in ('en_cours', 'contre_proposition') then
    raise exception 'Cette offre a déjà sa réponse : saisissez une nouvelle offre.'
      using errcode = '23514';
  end if;
  if p_accepte_le is null or p_accepte_le < o.offre_le
     or p_accepte_le > (now() at time zone 'Europe/Paris')::date then
    raise exception 'La date d''acceptation tombe entre le jour de l''offre et aujourd''hui.'
      using errcode = '22023';
  end if;

  select * into pa from public.projets_acquereurs
  where id = o.projet_acquereur_id and archived_at is null for update;
  if not found or pa.etat <> 'actif' then
    raise exception 'Ce projet d''achat n''est plus dans le pipeline : remettez-le dans le pipeline avant d''accepter l''offre.'
      using errcode = '23514';
  end if;

  select * into m from public.mandats
  where user_id = o.user_id and bien_id = o.bien_id and etat = 'actif' and archived_at is null
  limit 1;
  if not found then
    raise exception 'Ce bien n''a pas de mandat actif : une vente ne s''ouvre que sur un bien en mandat.'
      using errcode = '23514';
  end if;

  prix := case when o.etat = 'contre_proposition' then o.contre_montant else o.montant end;

  insert into public.transactions (
    mandat_id, bien_id, projet_vendeur_id, projet_acquereur_id, offre_id, prix_vente,
    honoraires_prevus, honoraires_part, notaire_vendeur_id, notaire_acquereur_id,
    offre_acceptee_le, compromis_prevu_le, sans_pret
  ) values (
    m.id, o.bien_id, m.projet_vendeur_id, pa.id, o.id, prix,
    coalesce(
      p_honoraires_prevus,
      case when m.honoraires_pourcentage is not null
        then round(prix * m.honoraires_pourcentage / 100)::integer
        else m.honoraires_montant end
    ),
    p_honoraires_part, p_notaire_vendeur, p_notaire_acquereur, p_accepte_le,
    p_compromis_prevu_le, coalesce(pa.financement = 'comptant', false)
  )
  returning * into t;

  update public.offres set etat = 'acceptee', reponse_le = p_accepte_le where id = o.id;

  -- L'offre porte sur ce bien : il fait partie de la sélection de l'acquéreur.
  insert into public.biens_proposes (user_id, projet_acquereur_id, bien_id, reaction)
  select o.user_id, pa.id, o.bien_id, 'interesse'
  where not exists (
    select 1 from public.biens_proposes
    where projet_acquereur_id = pa.id and bien_id = o.bien_id and archived_at is null
  );

  -- Le projet acquéreur quitte son pipeline : l'offre est acceptée.
  update public.projets_acquereurs
  set etape = 'visites', etat = 'gagne', offre_bien_id = o.bien_id, offre_le = p_accepte_le
  where id = pa.id;

  return next t;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Suivi de la vente (même déclencheur qu'en 0022 ; seule l'étape au retour change).
-- ---------------------------------------------------------------------------
create or replace function public.transactions_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.etat = 'en_cours' and new.archived_at is null then
      update public.biens set statut = 'sous_offre'
      where id = new.bien_id and user_id = new.user_id and statut = 'en_mandat';
    end if;
    return null;
  end if;

  if new.acte_le is not null and old.acte_le is null then
    update public.mandats set etat = 'vendu', etat_le = new.acte_le
    where id = new.mandat_id and user_id = new.user_id and etat = 'actif';
  end if;

  if new.etat = 'annulee' and old.etat = 'en_cours' then
    update public.biens
    set statut = case
          when exists (
            select 1 from public.mandats
            where id = new.mandat_id and etat = 'actif' and archived_at is null
          ) then 'en_mandat'
          else 'en_veille'
        end
    where id = new.bien_id and user_id = new.user_id and statut = 'sous_offre';

    update public.projets_acquereurs pa
    set etat = 'actif',
        etape = case
          when pa.origine is null or pa.budget_max is null then 'demande'
          when cardinality(pa.types_biens) = 0 or cardinality(pa.secteurs) = 0
               or pa.financement is null then 'qualification'
          when exists (
            select 1 from public.biens_proposes bp
            where bp.projet_acquereur_id = pa.id and bp.archived_at is null
          ) then 'visites'
          else 'selection'
        end,
        offre_bien_id = null,
        offre_le = null
    where pa.id = new.projet_acquereur_id and pa.user_id = new.user_id and pa.etat = 'gagne';
  end if;
  return null;
end;
$$;
