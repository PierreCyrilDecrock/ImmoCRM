-- 0066_effacement_complet
-- Vie privée (recette J.12) : rien du nom ni des textes d'une personne ne reste après son effacement.
--   1. « effacer_textes_contact » vide les textes libres de ses dossiers : ceux que
--      « anonymiser_contact » vidait déjà, plus trois oublis : les tâches et les échanges reliés
--      seulement à l'un de ses projets, les conditions suspensives, et les lignes ajoutées à la
--      main dans une checklist de mise en vente ou de pièces.
--   2. « anonymiser_contact » l'appelle (règles et refus inchangés, texte de la migration 0064).
--   3. « supprimer_contact_definitivement » l'appelle aussi, avant de supprimer la fiche : les
--      mandats, avenants, comptes rendus, échéances, pièces, prix et annonces restent avec le bien,
--      et gardaient jusqu'ici leurs textes (règles et refus inchangés, texte de la migration 0053).
-- Cette migration ne modifie ni ne supprime aucune donnée. Les fonctions agissent avec les droits
-- du compte connecté : les règles d'accès par ligne s'appliquent.
-- Test : supabase/tests/vie-privee.sql.

-- ---------------------------------------------------------------------------
-- 1. Les textes des dossiers d'une personne
-- ---------------------------------------------------------------------------
create function public.effacer_textes_contact(p_fiches uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  ventes_vendeur uuid[];
  projets_achat uuid[];
  mandats_vendeur uuid[];
  ventes uuid[];
  v_libelles text[];
  v_details text[];
begin
  select coalesce(array_agg(id), '{}') into ventes_vendeur
    from public.projets_vendeurs where contact_id = any (p_fiches);
  select coalesce(array_agg(id), '{}') into projets_achat
    from public.projets_acquereurs where contact_id = any (p_fiches);
  select coalesce(array_agg(id), '{}') into mandats_vendeur
    from public.mandats where projet_vendeur_id = any (ventes_vendeur);
  select coalesce(array_agg(id), '{}') into ventes
    from public.transactions
    where projet_vendeur_id = any (ventes_vendeur) or projet_acquereur_id = any (projets_achat);

  -- Les lignes des checklists venues d'un modèle (le vôtre ou le conseillé) ne disent rien de
  -- la personne : elles se reconnaissent à leur texte.
  select array_agg(m.libelle), array_agg(m.detail) || array[''] into v_libelles, v_details
    from (
      select c.libelle, c.detail from public.checklists_modeles c
      union
      select c.libelle, c.detail from public.modele_checklist_conseille('mise_en_vente') c
      union
      select c.libelle, c.detail from public.modele_checklist_conseille('pieces_vente') c
    ) m;

  -- Ce qui s'y rattache : textes libres effacés, dates, types et montants gardés. Les tâches
  -- viennent en dernier : modifier une échéance ou une ligne de mise en vente retouche la sienne.
  update public.activites
    set compte_rendu = '', visite_points_positifs = '', visite_points_negatifs = '',
        porte_numero = ''
    where contact_id = any (p_fiches)
       or projet_vendeur_id = any (ventes_vendeur)
       or projet_acquereur_id = any (projets_achat);

  update public.appels_sans_accord
    set telephone = '', detail = case when motif = 'autre' then 'Anonymisé.' else '' end
    where contact_id = any (p_fiches);

  -- Le motif de la vente s'efface en entier, choix compris. La base en demande un à partir de
  -- l'étape Estimation : « Autre », sans précision.
  update public.projets_vendeurs
    set notes = '', motif_perte_detail = '', agences_consultees = '',
        motif_vente = '',
        motif_vente_choix = case
          when etape in ('premier_contact', 'decouverte') then null
          else 'autre'
        end
    where contact_id = any (p_fiches);
  update public.projets_acquereurs
    set notes = '', motif_perte_detail = '', criteres_indispensables = '',
        criteres_souhaites = ''
    where contact_id = any (p_fiches);
  update public.biens_proposes
    set raison_refus = ''
    where projet_acquereur_id = any (projets_achat) and raison_refus <> '';
  update public.offres
    set details = '', conditions = ''
    where projet_acquereur_id = any (projets_achat);
  update public.offres_tours
    set details = '', conditions = ''
    where offre_id in (
      select id from public.offres where projet_acquereur_id = any (projets_achat)
    ) and (details <> '' or conditions <> '');
  update public.mandats
    set notes = ''
    where id = any (mandats_vendeur) and notes <> '';
  update public.mandats_avenants
    set details = case when nature = 'autre' then 'Anonymisé.' else '' end
    where mandat_id = any (mandats_vendeur) and details <> '';
  -- La précision d'un changement de prix (celle d'un avenant y est recopiée).
  update public.biens_prix
    set motif_detail = ''
    where motif_detail <> '' and bien_id in (
      select bien_id from public.projets_vendeurs where id = any (ventes_vendeur)
      union
      select bien_id from public.biens_proprietaires where contact_id = any (p_fiches)
    );
  -- Une ligne ajoutée ou renommée à la main est un texte libre ; celles des modèles restent.
  update public.mandats_checklist l
    set note = '',
        libelle = case when l.libelle = any (v_libelles) then l.libelle else 'Ligne effacée' end,
        detail = case when l.detail = any (v_details) then l.detail else '' end
    where l.mandat_id = any (mandats_vendeur)
      and (l.note <> '' or l.libelle <> all (v_libelles) or l.detail <> all (v_details));
  update public.mandats_comptes_rendus
    set texte = 'Compte rendu effacé (fiche anonymisée).'
    where mandat_id = any (mandats_vendeur);
  update public.transactions
    set notes = '', motif_annulation_detail = '', vigilance_fonds_note = ''
    where id = any (ventes);
  update public.transactions_echeances
    set note = '',
        libelle = case nature
          when 'retractation' then 'Fin du délai de rétractation de l''acquéreur'
          when 'depot_pret' then 'Dépôt de la demande de prêt'
          when 'obtention_pret' then 'Obtention du prêt'
          when 'acte' then 'Signature de l''acte'
          else 'Condition suspensive'
        end
    where transaction_id = any (ventes);
  update public.transactions_pieces p
    set note = '',
        libelle = case when p.libelle = any (v_libelles) then p.libelle else 'Pièce effacée' end,
        detail = case when p.detail = any (v_details) then p.detail else '' end
    where p.transaction_id = any (ventes)
      and (p.note <> '' or p.libelle <> all (v_libelles) or p.detail <> all (v_details));

  -- Une annonce garde une adresse ou un secteur (contrainte annonces_pige_ou).
  update public.annonces_pige
    set notes = '', lien = '',
        adresse = case when zone_id is null then 'Adresse effacée' else '' end
    where contact_id = any (p_fiches);
  update public.trajets
    set motif = 'Trajet d’une fiche anonymisée'
    where tache_id in (
      select id from public.taches
      where contact_id = any (p_fiches)
         or projet_vendeur_id = any (ventes_vendeur)
         or projet_acquereur_id = any (projets_achat)
    );

  update public.taches
    set titre = 'Tâche d''une fiche anonymisée', motif = '', lieu = ''
    where contact_id = any (p_fiches)
       or projet_vendeur_id = any (ventes_vendeur)
       or projet_acquereur_id = any (projets_achat);
  update public.taches
    set etat = 'annulee', cloturee_le = now()
    where etat = 'a_faire'
      and (contact_id = any (p_fiches)
           or projet_vendeur_id = any (ventes_vendeur)
           or projet_acquereur_id = any (projets_achat));
end;
$$;

comment on function public.effacer_textes_contact(uuid[]) is
  'Vide les textes libres des dossiers de ces fiches (dates, types et montants gardés). Appelée par anonymiser_contact et supprimer_contact_definitivement.';
revoke all on function public.effacer_textes_contact(uuid[]) from public, anon;
grant execute on function public.effacer_textes_contact(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Anonymiser (texte de la migration 0064, l'effacement des textes est passé au-dessus)
-- ---------------------------------------------------------------------------
create or replace function public.anonymiser_contact(p_id uuid)
returns public.contacts
language plpgsql
set search_path = ''
as $$
declare
  v record;
  fiches uuid[];
  resultat public.contacts;
begin
  perform set_config('immocrm.historique', 'suspendu', true);
  if not exists (select 1 from public.contacts where id = p_id and fusionne_dans_id is null) then
    raise exception 'Fiche introuvable.' using errcode = 'P0002';
  end if;

  select * into v from public.contact_ventes(p_id);
  if v.en_cours then
    raise exception 'Cette fiche a une vente en cours : elle ne peut pas être anonymisée.'
      using errcode = '22023';
  end if;
  if v.nombre > 0 and v.derniere_le > (now() at time zone 'Europe/Paris')::date - interval '5 years' then
    raise exception 'Cette fiche a une vente de moins de 5 ans : elle doit être conservée jusqu''au %.',
      to_char(v.derniere_le + interval '5 years', 'DD/MM/YYYY')
      using errcode = '22023';
  end if;

  -- La fiche et celles qui ont été fusionnées dans elle.
  with recursive liees as (
    select c.id from public.contacts c where c.id = p_id
    union
    select c.id from public.contacts c join liees l on c.fusionne_dans_id = l.id
  )
  select array_agg(id) into fiches from liees;

  perform public.effacer_textes_contact(fiches);

  -- Le lien de propriété d'un bien n'a plus lieu d'être : il est archivé (rien ne se
  -- supprime dans cette table) et ne désigne plus qu'une fiche anonyme.
  update public.biens_proprietaires
    set archived_at = coalesce(archived_at, now())
    where contact_id = any (fiches);

  -- La fiche elle-même.
  update public.contacts
    set civilite = null,
        prenom = '',
        nom = case when type = 'personne' then 'Fiche anonymisée' else '' end,
        raison_sociale = case when type = 'societe' then 'Fiche anonymisée' else '' end,
        telephones = '{}',
        courriels = '{}',
        adresse = '',
        code_postal = '',
        ville = '',
        notes = '',
        etiquettes = '{}',
        source_detail = '',
        recommande_par_id = null,
        collecte_origine = '',
        accord_appel = 'inconnu',
        accord_appel_date = null,
        accord_appel_preuve = '',
        sans_prochaine_action_le = null,
        archived_at = coalesce(archived_at, now()),
        anonymise_le = now()
    where id = any (fiches);

  select * into resultat from public.contacts where id = p_id;
  perform set_config('immocrm.historique', '', true);
  return resultat;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Supprimer définitivement (texte de la migration 0053, plus l'effacement des textes)
-- ---------------------------------------------------------------------------
create or replace function public.supprimer_contact_definitivement(p_id uuid)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  fiches uuid[];
  nb integer;
begin
  -- La fiche et celles qui ont été fusionnées dans elle.
  with recursive liees as (
    select c.id from public.contacts c where c.id = p_id
    union
    select c.id from public.contacts c join liees l on c.fusionne_dans_id = l.id
  )
  select coalesce(array_agg(id), '{}') into fiches from liees;

  if exists (
    select 1
    from unnest(fiches) as f (id)
    cross join lateral public.contact_ventes(f.id) v
    where v.nombre > 0
  ) then
    raise exception 'Cette fiche a pris part à une vente : elle ne peut pas être supprimée.'
      using errcode = '22023';
  end if;

  -- Ce qui reste avec le bien ou la vente annulée ne doit plus rien dire d'elle. L'historique est
  -- suspendu le temps de vider ces textes, puis repris : la suppression efface le sien.
  perform set_config('immocrm.historique', 'suspendu', true);
  perform public.effacer_textes_contact(fiches);
  perform set_config('immocrm.historique', '', true);

  delete from public.contacts where id = any (fiches);
  get diagnostics nb = row_count;
  return nb;
end;
$$;
