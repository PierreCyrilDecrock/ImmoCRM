-- Historique des biens et des projets (étape J.2 ; lignes 5, 6, 9 à 19 et 50 à 52 de
-- docs/historique.md).
--
-- Le déclencheur commun de la migration 0060, noter_historique, est branché sur les biens, les
-- projets de vente, les projets d'achat et les biens proposés. Rien n'est ajouté pour les
-- fiches déjà présentes : leur historique commence à leur prochain changement. Aucune donnée
-- existante n'est modifiée.
--
-- Les colonnes de texte libre suivies ici (motif_perte_detail, motif_vente, agences_consultees,
-- raison_refus) sont déjà dans prive.historique_sans_texte : l'anonymisation les efface.

-- ---------------------------------------------------------------------------
-- 1. Les biens
-- ---------------------------------------------------------------------------
-- Sans personne : l'histoire d'un bien reste quand son propriétaire est supprimé. Le prix a déjà
-- son historique (biens_prix) : il n'est pas noté ici.
create trigger a_historique
  after insert or update on public.biens
  for each row execute function public.noter_historique(
    '', 'creation',
    'evenement:statut',
    'evenement:archived_at',
    'valeur:dpe:dpe_classe,dpe_valeur,dpe_date',
    'valeur:ges:ges_classe,ges_valeur,ges_date'
  );

-- ---------------------------------------------------------------------------
-- 2. Les projets de vente
-- ---------------------------------------------------------------------------
-- « sortie » garde d'un bloc l'état, le motif, la date de rappel et l'étape atteinte, à la
-- sortie comme à la reprise.
create trigger a_historique
  after insert or update on public.projets_vendeurs
  for each row execute function public.noter_historique(
    'contact_id', 'creation',
    'evenement:etape',
    'evenement:sortie:etat,motif_perte,motif_perte_detail,recontacter_le:etape',
    'evenement:archived_at',
    'valeur:estimation:estimation_basse,estimation_haute,estimation_le',
    'valeur:avis_remis_le',
    'valeur:prix_espere',
    'valeur:motif_vente',
    'valeur:echeance_souhaitee',
    'valeur:agences_consultees',
    'valeur:mandat_ailleurs:mandat_ailleurs,mandat_ailleurs_fin'
  );

-- ---------------------------------------------------------------------------
-- 3. Les projets d'achat et les biens proposés
-- ---------------------------------------------------------------------------
create trigger a_historique
  after insert or update on public.projets_acquereurs
  for each row execute function public.noter_historique(
    'contact_id', 'creation',
    'evenement:etape',
    'evenement:sortie:etat,motif_perte,motif_perte_detail,recontacter_le,offre_bien_id,offre_le:etape',
    'evenement:archived_at',
    'valeur:budget:budget_min,budget_max',
    'valeur:secteurs',
    'valeur:types_biens',
    'valeur:categories_biens',
    'valeur:surface_min',
    'valeur:pieces_min',
    'valeur:urgence',
    'valeur:financement',
    'valeur:accord_principe',
    'valeur:apport',
    'valeur:bien_a_vendre'
  );

create trigger a_historique
  after insert or update on public.biens_proposes
  for each row execute function public.noter_historique(
    'projet_acquereur_id>projets_acquereurs', 'creation',
    'evenement:reaction:reaction,raison_refus',
    'evenement:proposition:propose_le,prix_propose'
  );

-- ---------------------------------------------------------------------------
-- 4. L'origine des changements faits par la base
-- ---------------------------------------------------------------------------
-- Ce qu'un déclencheur change (bien « en mandat » ou « sous offre », vente annulée, mandat
-- clos) est déjà reconnu par noter_historique. Restent deux fonctions qui changent elles-mêmes
-- le projet : elles se déclarent, pour ces lignes seulement. ATTENTION : toute migration qui les
-- recrée doit reprendre leurs lignes « set_config('immocrm… ».

-- Signature d'un mandat (texte de la migration 0020).
create or replace function public.signer_mandat(
  p_projet uuid,
  p_type text,
  p_date_signature date,
  p_prix_vente integer,
  p_numero text default '',
  p_date_debut date default null,
  p_duree_mois smallint default null,
  p_date_fin date default null,
  p_reconduction boolean default false,
  p_honoraires_montant integer default null,
  p_honoraires_pourcentage numeric default null,
  p_honoraires_charge text default 'vendeur',
  p_hors_etablissement boolean default false,
  p_demande_expresse boolean default false,
  p_notes text default ''
)
returns setof public.mandats
language plpgsql
set search_path = ''
as $$
declare
  p public.projets_vendeurs;
begin
  select * into p
  from public.projets_vendeurs
  where id = p_projet and archived_at is null
  for update;
  if not found then
    raise exception 'Projet introuvable.' using errcode = 'P0002';
  end if;
  if p.etat not in ('actif', 'gagne') then
    raise exception 'Ce projet n''est plus dans le pipeline : remettez-le dans le pipeline avant de signer le mandat.'
      using errcode = '23514';
  end if;

  -- L'historique : ce passage vient de la signature, pas de la fiche du projet.
  perform set_config('immocrm.origine', 'automatisation', true);
  update public.projets_vendeurs
  set etape = 'mandat_signe', etat = 'gagne', mandat_type = p_type, mandat_le = p_date_signature
  where id = p.id;
  perform set_config('immocrm.origine', '', true);

  return query
  insert into public.mandats (
    projet_vendeur_id, bien_id, type, numero, date_signature, date_debut, duree_mois,
    date_fin, reconduction, prix_vente, honoraires_montant, honoraires_pourcentage,
    honoraires_charge, hors_etablissement, demande_expresse, demande_expresse_le, notes
  ) values (
    p.id, p.bien_id, p_type, btrim(coalesce(p_numero, '')), p_date_signature, p_date_debut,
    p_duree_mois, p_date_fin, coalesce(p_reconduction, false), p_prix_vente,
    p_honoraires_montant, p_honoraires_pourcentage, coalesce(p_honoraires_charge, 'vendeur'),
    coalesce(p_hors_etablissement, false), coalesce(p_demande_expresse, false),
    case when coalesce(p_demande_expresse, false)
      then (now() at time zone 'Europe/Paris')::date end,
    coalesce(p_notes, '')
  )
  returning *;
end;
$$;

-- Offre acceptée (texte de la migration 0054).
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

  -- L'historique : la suite vient de l'acceptation, pas de la fiche du projet.
  perform set_config('immocrm.origine', 'automatisation', true);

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
  perform set_config('immocrm.origine', '', true);

  return next t;
end;
$$;
