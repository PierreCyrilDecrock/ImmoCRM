-- 0051_corrections_relecture
-- Corrections issues de la relecture du code.
--   1. Une tâche faite puis rouverte défait ce que la clôture avait déclenché : échéance de
--      vente ou ligne de mise en vente cochée, compte rendu au vendeur suivant, tâches
--      automatiques d'une visite ou d'une estimation.
--   2. La signature ou la notification du compromis corrigée recalcule la fin du délai de
--      rétractation.
--   3. La base proroge ce délai au premier jour ouvrable, comme l'application.
--   4. L'anonymisation efface aussi les textes libres qui restaient (annonces de pige, raisons
--      de refus, notes de mandat et de vente, motifs de trajet…).
--   5. Rapprochement : « route de Lyon » n'est pas le secteur « Lyon ».
--   6. Arriver à « Mandat signé » passe le bien « En mandat » dans la même opération.
--   7. Deux index sur les liens vers les zones.
-- Aucune donnée existante n'est modifiée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Tâche rouverte (bouton « Annuler » ou « Rouvrir »).
-- ---------------------------------------------------------------------------
create or replace function public.taches_rouverte_defaire()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  jour date := (old.cloturee_le at time zone 'Europe/Paris')::date;
begin
  -- Seulement ce que cette clôture avait coché : une date notée un autre jour reste.
  if old.etat = 'faite' and new.transaction_echeance_id is not null then
    update public.transactions_echeances set faite_le = null
    where id = new.transaction_echeance_id and user_id = new.user_id and faite_le = jour;
  end if;
  if old.etat = 'faite' and new.mandat_checklist_id is not null then
    update public.mandats_checklist set faite_le = null
    where id = new.mandat_checklist_id and user_id = new.user_id and faite_le = jour;
  end if;

  -- La tâche rouverte redevient le compte rendu à faire : la suivante est retirée.
  if new.compte_rendu_mandat_id is not null then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where compte_rendu_mandat_id = new.compte_rendu_mandat_id and user_id = new.user_id
      and id <> new.id and etat = 'a_faire' and archived_at is null;
  end if;

  -- Tâches automatiques nées de la clôture et encore à faire. Leur clé est libérée pour
  -- qu'elles soient recréées si la tâche est cochée à nouveau.
  if old.etat = 'faite' then
    update public.taches
    set etat = 'annulee', cloturee_le = now(), automatisation_cle = null
    where user_id = new.user_id and etat = 'a_faire' and archived_at is null
      and (automatisation_cle like 'visite_terminee:' || new.id || ':%'
           or (new.categorie = 'estimation' and automatisation = 'estimation_realisee'
               and created_at = old.cloturee_le));
  end if;
  return null;
end;
$$;

comment on function public.taches_rouverte_defaire() is
  'Déclencheur : une tâche close qui redevient à faire défait ce que sa clôture avait déclenché.';

revoke all on function public.taches_rouverte_defaire() from public, anon, authenticated;

create trigger taches_rouverte_defaire
  after update of etat on public.taches
  for each row
  when (old.etat <> 'a_faire' and new.etat = 'a_faire' and old.cloturee_le is not null)
  execute function public.taches_rouverte_defaire();

-- ---------------------------------------------------------------------------
-- 2. et 3. Dates du compromis et délai de rétractation.
-- ---------------------------------------------------------------------------
create or replace function public.transactions_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  fin_retractation date;
begin
  if tg_op = 'UPDATE' then
    -- (Un lien vidé par la suppression de l'offre ou du projet reste permis.)
    if new.mandat_id <> old.mandat_id or new.bien_id <> old.bien_id
       or (new.offre_id is distinct from old.offre_id and new.offre_id is not null)
       or (new.projet_acquereur_id is distinct from old.projet_acquereur_id
           and new.projet_acquereur_id is not null) then
      raise exception 'Une transaction ne change ni de bien, ni de mandat, ni d''acquéreur.'
        using errcode = '23514';
    end if;
    if old.etat <> 'en_cours' and (new.etat <> old.etat or new.etape <> old.etape
       or new.acte_le is distinct from old.acte_le) then
      raise exception 'Cette transaction est terminée : elle ne change plus d''étape ni d''état.'
        using errcode = '23514';
    end if;
    if old.acte_le is not null and new.acte_le is distinct from old.acte_le then
      raise exception 'L''acte est signé : sa date ne se retire plus.' using errcode = '23514';
    end if;
    if new.etape is distinct from old.etape then
      new.etape_le := aujourdhui;
    else
      new.etape_le := old.etape_le;
    end if;
  else
    new.etape_le := aujourdhui;
    -- Le mandat et la transaction portent sur le même bien.
    if not exists (
      select 1 from public.mandats where id = new.mandat_id and bien_id = new.bien_id
    ) then
      raise exception 'La transaction et son mandat doivent porter sur le même bien.'
        using errcode = '23514';
    end if;
  end if;

  if new.etape in ('financement', 'acte', 'honoraires')
     and (tg_op = 'INSERT' or old.etape in ('offre_acceptee', 'compromis')) then
    -- Prorogé au premier jour ouvrable, comme l'échéancier et l'application.
    fin_retractation := public.jour_ouvrable(coalesce(new.notification_le, new.compromis_le) + 10);
    if aujourdhui <= fin_retractation then
      raise exception 'Le délai de rétractation de l''acquéreur court jusqu''au % inclus : attendez sa fin pour passer au financement.',
        to_char(fin_retractation, 'DD/MM/YYYY') using errcode = '23514';
    end if;
  end if;

  if new.etat = 'en_cours' and new.archived_at is null
     and (tg_op = 'INSERT' or old.etat <> 'en_cours' or old.archived_at is not null)
     and exists (
       select 1 from public.transactions
       where user_id = new.user_id and bien_id = new.bien_id and id <> new.id
         and etat = 'en_cours' and archived_at is null
     ) then
    raise exception 'Ce bien a déjà une vente en cours : annulez-la avant d''en ouvrir une autre.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.transactions_echeancier_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if tg_op = 'INSERT' then
    perform public.generer_pieces_transaction(new.id);
    perform public.generer_echeancier_transaction(new.id);
    return null;
  end if;

  if new.compromis_le is not null and old.compromis_le is null then
    perform public.generer_echeancier_transaction(new.id);
  end if;

  -- Signature ou notification corrigée : la fin du délai de rétractation suit.
  if old.compromis_le is not null and new.compromis_le is not null
     and (new.compromis_le, new.notification_le)
       is distinct from (old.compromis_le, old.notification_le) then
    update public.transactions_echeances
    set echeance_le = public.jour_ouvrable(coalesce(new.notification_le, new.compromis_le) + 10)
    where transaction_id = new.id and user_id = new.user_id and nature = 'retractation'
      and faite_le is null and archived_at is null;
  end if;

  -- Dates modifiées sur la vente : l'échéance non tenue suit.
  if new.pret_limite_le is not null and new.pret_limite_le is distinct from old.pret_limite_le then
    update public.transactions_echeances set echeance_le = new.pret_limite_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null and echeance_le <> new.pret_limite_le;
  end if;
  if new.acte_prevu_le is not null and new.acte_prevu_le is distinct from old.acte_prevu_le then
    update public.transactions_echeances set echeance_le = new.acte_prevu_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null and echeance_le <> new.acte_prevu_le;
  end if;

  -- Ce qui est fait sur la vente coche l'échéance.
  if new.etape in ('financement', 'acte', 'honoraires')
     and old.etape in ('offre_acceptee', 'compromis') then
    update public.transactions_echeances set faite_le = aujourdhui
    where transaction_id = new.id and user_id = new.user_id and nature = 'retractation'
      and faite_le is null and archived_at is null;
  end if;
  if new.accord_pret_le is not null and old.accord_pret_le is null then
    update public.transactions_echeances set faite_le = new.accord_pret_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null;
  end if;
  if new.sans_pret and not old.sans_pret then
    update public.transactions_echeances set archived_at = now()
    where transaction_id = new.id and user_id = new.user_id
      and nature in ('depot_pret', 'obtention_pret') and faite_le is null and archived_at is null;
  end if;
  if new.acte_le is not null and old.acte_le is null then
    update public.transactions_echeances set faite_le = new.acte_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null;
  end if;

  -- Vente terminée ou archivée : les tâches des échéances restantes sont annulées.
  if (new.etat <> 'en_cours' or new.archived_at is not null)
     and old.etat = 'en_cours' and old.archived_at is null then
    update public.taches ta set etat = 'annulee', cloturee_le = now()
    from public.transactions_echeances e
    where e.transaction_id = new.id and e.user_id = new.user_id
      and ta.transaction_echeance_id = e.id and ta.user_id = new.user_id
      and ta.etat = 'a_faire' and ta.archived_at is null;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Anonymisation.
-- ---------------------------------------------------------------------------
create or replace function public.anonymiser_contact(p_id uuid)
returns public.contacts
language plpgsql
set search_path = ''
as $$
declare
  v record;
  fiches uuid[];
  ventes_vendeur uuid[];
  projets_achat uuid[];
  mandats_vendeur uuid[];
  ventes uuid[];
  resultat public.contacts;
begin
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

  select coalesce(array_agg(id), '{}') into ventes_vendeur
    from public.projets_vendeurs where contact_id = any (fiches);
  select coalesce(array_agg(id), '{}') into projets_achat
    from public.projets_acquereurs where contact_id = any (fiches);
  select coalesce(array_agg(id), '{}') into mandats_vendeur
    from public.mandats where projet_vendeur_id = any (ventes_vendeur);
  select coalesce(array_agg(id), '{}') into ventes
    from public.transactions
    where projet_vendeur_id = any (ventes_vendeur) or projet_acquereur_id = any (projets_achat);

  -- Ce qui s'y rattache : textes libres effacés, dates, types et montants gardés. Les tâches
  -- viennent en dernier : modifier une échéance ou une ligne de mise en vente retouche la sienne.
  update public.activites
    set compte_rendu = '', visite_points_positifs = '', visite_points_negatifs = '',
        porte_numero = ''
    where contact_id = any (fiches);

  update public.appels_sans_accord
    set telephone = '', detail = case when motif = 'autre' then 'Anonymisé.' else '' end
    where contact_id = any (fiches);

  update public.projets_vendeurs
    set notes = '', motif_perte_detail = ''
    where contact_id = any (fiches);
  update public.projets_acquereurs
    set notes = '', motif_perte_detail = ''
    where contact_id = any (fiches);
  update public.biens_proposes
    set raison_refus = ''
    where projet_acquereur_id = any (projets_achat) and raison_refus <> '';
  update public.offres
    set details = '', conditions = ''
    where projet_acquereur_id = any (projets_achat);
  update public.mandats
    set notes = ''
    where id = any (mandats_vendeur) and notes <> '';
  update public.mandats_avenants
    set details = case when nature = 'autre' then 'Anonymisé.' else '' end
    where mandat_id = any (mandats_vendeur) and details <> '';
  update public.mandats_checklist
    set note = ''
    where mandat_id = any (mandats_vendeur) and note <> '';
  update public.mandats_comptes_rendus
    set texte = 'Compte rendu effacé (fiche anonymisée).'
    where mandat_id = any (mandats_vendeur);
  update public.transactions
    set notes = '', motif_annulation_detail = '', vigilance_fonds_note = ''
    where id = any (ventes);
  update public.transactions_echeances
    set note = ''
    where transaction_id = any (ventes) and note <> '';
  update public.transactions_pieces
    set note = ''
    where transaction_id = any (ventes) and note <> '';

  -- Une annonce garde une adresse ou un secteur (contrainte annonces_pige_ou).
  update public.annonces_pige
    set notes = '', lien = '',
        adresse = case when zone_id is null then 'Adresse effacée' else '' end
    where contact_id = any (fiches);
  update public.trajets
    set motif = 'Trajet d’une fiche anonymisée'
    where tache_id in (
      select id from public.taches
      where contact_id = any (fiches)
         or (contact_id is null and (projet_vendeur_id = any (ventes_vendeur)
                                     or projet_acquereur_id = any (projets_achat)))
    );

  update public.taches
    set titre = 'Tâche d''une fiche anonymisée', motif = '', lieu = ''
    where contact_id = any (fiches);
  update public.taches
    set etat = 'annulee', cloturee_le = now()
    where contact_id = any (fiches) and etat = 'a_faire';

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
  return resultat;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Rapprochement : secteur.
-- ---------------------------------------------------------------------------
create or replace function public.rapprochement_score(
  b public.biens,
  p public.projets_acquereurs,
  p_marge integer
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  criteres jsonb := '[]'::jsonb;
  etat text;
  type_ok boolean;
  categorie text;
  lieu text;
  lieu_sans_directions text;
  types_voie constant text :=
    '(rue|route|avenue|chemin|boulevard|cours|chaussee|allee|impasse|voie|passage)';
  ville text;
  secteur text;
  surface numeric;
  items text[] := '{}';
  item text;
  texte text;
  gagne numeric := 0;
  total numeric := 0;
  c jsonb;
begin
  -- Type et type secondaire (un terrain n'a pas de type secondaire).
  type_ok := cardinality(p.types_biens) = 0 or b.type = any (p.types_biens);
  categorie := case
    when cardinality(p.categories_biens) = 0 or b.type = 'terrain' then 'ok'
    when b.categorie is null then 'inconnu'
    when b.categorie = any (p.categories_biens) then 'ok'
    else 'non'
  end;
  etat := case
    when cardinality(p.types_biens) = 0 and cardinality(p.categories_biens) = 0 then 'indifferent'
    when not type_ok or categorie = 'non' then 'non_rempli'
    when categorie = 'inconnu' then 'inconnu'
    else 'rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'type', 'etat', etat, 'poids', 20);

  -- Secteur : un secteur cité dans la commune, le code postal ou l'adresse (début de mot) ;
  -- la commune du bien citée dans le secteur (« Oullins centre ») : proche.
  if cardinality(p.secteurs) = 0 then
    etat := 'indifferent';
  else
    etat := 'non_rempli';
    lieu := ' ' || public.normaliser_recherche(concat_ws(' ', b.ville, b.code_postal, b.adresse));
    -- « Route de Lyon » mène à Lyon, elle n'y est pas : ce qui suit « route de », « rue d' »…
    -- est marqué pour ne plus passer pour la commune du bien.
    lieu_sans_directions := ' ' || public.normaliser_recherche(concat_ws(' ', b.ville,
      b.code_postal, regexp_replace(' ' || public.normaliser_recherche(b.adresse),
        ' ' || types_voie || ' (de|d) ', ' \1 \2 #', 'g')));
    ville := public.normaliser_recherche(b.ville);
    foreach secteur in array p.secteurs loop
      secteur := public.normaliser_recherche(secteur);
      continue when secteur = '';
      -- Un secteur qui nomme lui-même une voie se cherche dans l'adresse entière.
      if position(' ' || secteur in
           case when secteur ~ ('^' || types_voie || '( |$)') then lieu
                else lieu_sans_directions end) > 0 then
        etat := 'rempli';
        exit;
      elsif ville <> '' and position(' ' || ville in ' ' || secteur) > 0 then
        etat := 'proche';
      end if;
    end loop;
  end if;
  criteres := criteres || jsonb_build_object('cle', 'secteur', 'etat', etat, 'poids', 20);

  -- Budget, avec la marge de négociation.
  etat := case
    when p.budget_max is null then 'indifferent'
    when b.prix is null then 'inconnu'
    when b.prix <= p.budget_max then
      case when p.budget_min is not null and b.prix < p.budget_min then 'proche' else 'rempli' end
    when b.prix <= p.budget_max * (1 + greatest(coalesce(p_marge, 0), 0) / 100.0) then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'budget', 'etat', etat, 'poids', 30);

  -- Surface (celle du terrain pour un terrain) : 10 % de moins reste proche.
  surface := case when b.type = 'terrain' then b.surface_terrain else b.surface end;
  etat := case
    when p.surface_min is null then 'indifferent'
    when surface is null then 'inconnu'
    when surface >= p.surface_min then 'rempli'
    when surface >= p.surface_min * 0.9 then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'surface', 'etat', etat, 'poids', 10);

  -- Pièces (sans objet pour un terrain) : une de moins reste proche.
  etat := case
    when p.pieces_min is null or b.type = 'terrain' then 'indifferent'
    when b.pieces is null then 'inconnu'
    when b.pieces >= p.pieces_min then 'rempli'
    when b.pieces = p.pieces_min - 1 then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'pieces', 'etat', etat, 'poids', 10);

  -- Critères indispensables : une ligne par critère (séparés par une virgule, un point-virgule,
  -- un « + », un « / » ou un retour à la ligne ; 10 au plus). Trouvé dans la description du
  -- bien : rempli ; sinon : à vérifier (inconnu). Jamais éliminatoire.
  foreach item in array regexp_split_to_array(p.criteres_indispensables, '[\n,;+/]+') loop
    item := btrim(item);
    continue when char_length(item) < 2;
    items := items || item;
    exit when cardinality(items) = 10;
  end loop;
  if cardinality(items) > 0 then
    texte := ' ' || public.normaliser_recherche(b.description);
    foreach item in array items loop
      criteres := criteres || jsonb_build_object(
        'cle', 'indispensable',
        'texte', item,
        'etat', case
          when position(' ' || public.normaliser_recherche(item) in texte) > 0 then 'rempli'
          else 'inconnu'
        end,
        'poids', 10.0 / cardinality(items)
      );
    end loop;
  end if;

  for c in select * from jsonb_array_elements(criteres) loop
    continue when c ->> 'etat' = 'indifferent';
    total := total + (c ->> 'poids')::numeric;
    gagne := gagne + (c ->> 'poids')::numeric * case c ->> 'etat'
      when 'rempli' then 1 when 'non_rempli' then 0 else 0.5 end;
  end loop;

  return jsonb_build_object(
    'score', case when total = 0 then 100 else round(100 * gagne / total)::integer end,
    'retenu', not jsonb_path_exists(criteres, '$[*] ? (@.etat == "non_rempli")'),
    'criteres', criteres
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Mandat signé : le bien suit dans la même opération.
-- ---------------------------------------------------------------------------
create or replace function public.projets_vendeurs_bien_en_mandat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.biens set statut = 'en_mandat'
  where id = new.bien_id and user_id = new.user_id
    and statut in ('repere', 'en_veille', 'en_estimation');
  return null;
end;
$$;

comment on function public.projets_vendeurs_bien_en_mandat() is
  'Déclencheur : un projet qui arrive à « Mandat signé » passe son bien « En mandat ».';

revoke all on function public.projets_vendeurs_bien_en_mandat() from public, anon, authenticated;

create trigger projets_vendeurs_bien_en_mandat
  after update of etape on public.projets_vendeurs
  for each row
  when (new.etape = 'mandat_signe' and old.etape <> 'mandat_signe')
  execute function public.projets_vendeurs_bien_en_mandat();

-- ---------------------------------------------------------------------------
-- 7. Index des liens vers les zones.
-- ---------------------------------------------------------------------------
create index if not exists activites_zone_idx on public.activites (user_id, zone_id);
create index if not exists annonces_pige_zone_idx on public.annonces_pige (user_id, zone_id);
