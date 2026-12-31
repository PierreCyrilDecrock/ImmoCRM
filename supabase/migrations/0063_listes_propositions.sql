-- Listes de propositions (étape J.4 ; lignes 7 et 56 et les trois listes de docs/historique.md).
--
-- Quatre textes libres deviennent des choix, chacun avec une précision facultative :
--   1. motif de la vente (projets_vendeurs), un choix ;
--   2. points négatifs d'une visite (activites), plusieurs choix ;
--   3. raison du refus d'un bien (biens_proposes), la même liste ;
--   4. motif d'un changement de prix (mandats_avenants et biens_prix), un choix. biens_prix garde
--      aussi l'origine du prix. Une « Correction d'une erreur » n'est jamais une baisse.
-- La précision reste dans les colonnes de texte actuelles. Le prix effacé d'un bien est noté
-- dans l'historique.
--
-- Textes existants : un texte identique à une proposition devient ce choix ; tout autre texte
-- devient « Autre » et reste en précision. Aucun texte n'est perdu.
--
-- L'ancienne version du site n'envoie que le texte : trois déclencheurs en déduisent le choix,
-- avec la même règle. Elle continue donc d'enregistrer.
--
-- Trois réglages de plus, limités à une opération comme ceux de 0060 : immocrm.prix_origine,
-- immocrm.prix_motif et immocrm.prix_detail. ATTENTION : toute migration qui recrée
-- mandats_avenants_appliquer ou changer_prix_bien doit reprendre leurs lignes « set_config ».

-- ---------------------------------------------------------------------------
-- 1. Les colonnes, bornées par la base
-- ---------------------------------------------------------------------------
alter table public.projets_vendeurs
  add column motif_vente_choix text
    constraint projets_vendeurs_motif_choix_connu check (motif_vente_choix in (
      'mutation', 'agrandissement', 'achat_autre_bien', 'separation', 'succession', 'retraite',
      'investissement', 'logement_trop_grand', 'raison_financiere', 'charges_travaux', 'autre'
    ));
comment on column public.projets_vendeurs.motif_vente_choix is 'Motif de la vente, choisi dans la liste.';
comment on column public.projets_vendeurs.motif_vente is 'Précision sur le motif de la vente, facultative.';

-- Une visite et un refus partagent la même liste.
alter table public.activites
  add column visite_points_negatifs_choix text[] not null default '{}'
    constraint activites_visite_negatifs_choix_connus check (
      cardinality(visite_points_negatifs_choix) <= 16
      and visite_points_negatifs_choix <@ array[
        'prix_trop_eleve', 'charges_taxe', 'travaux', 'trop_petit', 'agencement',
        'manque_lumiere', 'performance_energetique', 'pas_exterieur', 'pas_stationnement',
        'etage_ascenseur', 'copropriete', 'bruit', 'vis_a_vis', 'quartier', 'trop_loin', 'autre'
      ]),
  add constraint activites_visite_negatifs_choix_visite
    check (type = 'visite' or visite_points_negatifs_choix = '{}');
comment on column public.activites.visite_points_negatifs_choix is
  'Visite : ce qui a déplu, choisi dans la liste.';
comment on column public.activites.visite_points_negatifs is
  'Visite : précision sur ce qui a déplu, facultative.';

alter table public.biens_proposes
  add column raison_refus_choix text[] not null default '{}'
    constraint biens_proposes_raison_choix_connus check (
      cardinality(raison_refus_choix) <= 16
      and raison_refus_choix <@ array[
        'prix_trop_eleve', 'charges_taxe', 'travaux', 'trop_petit', 'agencement',
        'manque_lumiere', 'performance_energetique', 'pas_exterieur', 'pas_stationnement',
        'etage_ascenseur', 'copropriete', 'bruit', 'vis_a_vis', 'quartier', 'trop_loin', 'autre'
      ]),
  add constraint biens_proposes_raison_choix_si_refus
    check (raison_refus_choix = '{}' or reaction = 'refuse');
comment on column public.biens_proposes.raison_refus_choix is
  'Pourquoi le bien est refusé, choisi dans la même liste que les points négatifs d''une visite.';
comment on column public.biens_proposes.raison_refus is 'Précision sur le refus, facultative.';

alter table public.mandats_avenants
  add column motif_prix text
    constraint mandats_avenants_motif_prix_connu check (motif_prix in (
      'retours_visites', 'sans_offre', 'nouvelle_estimation', 'demande_vendeur',
      'correction_erreur', 'autre'
    )),
  add constraint mandats_avenants_motif_prix_coherent
    check (motif_prix is null or nature = 'prix');
comment on column public.mandats_avenants.motif_prix is
  'Avenant de prix : motif du changement, facultatif. Sa précision est dans details.';

alter table public.biens_prix
  add column origine text
    constraint biens_prix_origine_connue check (origine in ('bien', 'mandat', 'avenant')),
  add column motif text
    constraint biens_prix_motif_connu check (motif in (
      'retours_visites', 'sans_offre', 'nouvelle_estimation', 'demande_vendeur',
      'correction_erreur', 'autre'
    )),
  add column motif_detail text not null default ''
    constraint biens_prix_motif_detail_longueur check (char_length(motif_detail) <= 1000);
comment on column public.biens_prix.origine is
  'D''où vient le prix : bien, mandat, avenant. Vide pour un prix noté avant la migration 0063.';
comment on column public.biens_prix.motif is 'Motif du changement de prix, facultatif.';
comment on column public.biens_prix.motif_detail is 'Précision sur le motif, facultative.';

-- À partir de l'étape Estimation, le motif est connu : par le choix, ou par l'ancien texte.
alter table public.projets_vendeurs drop constraint projets_vendeurs_critere_decouverte;
alter table public.projets_vendeurs add constraint projets_vendeurs_critere_decouverte
  check (etape in ('premier_contact', 'decouverte')
         or ((motif_vente_choix is not null or btrim(motif_vente) <> '')
             and echeance_souhaitee is not null));

-- ---------------------------------------------------------------------------
-- 2. Du texte au choix : une seule règle, pour la reprise et pour l'ancienne version du site
-- ---------------------------------------------------------------------------
-- La proposition dont le libellé est exactement ce texte (majuscules et forme de l'apostrophe
-- mises à part) ; NULL sinon. Les libellés affichés sont dans src/lib/propositions.ts.
create function prive.proposition_du_texte(p_liste text, p_texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select l.code
  from (values
    ('motif_vente', 'mutation', 'Mutation'),
    ('motif_vente', 'agrandissement', 'Agrandissement'),
    ('motif_vente', 'achat_autre_bien', 'Achat d''un autre bien'),
    ('motif_vente', 'separation', 'Séparation'),
    ('motif_vente', 'succession', 'Succession'),
    ('motif_vente', 'retraite', 'Retraite'),
    ('motif_vente', 'investissement', 'Investissement'),
    ('motif_vente', 'logement_trop_grand', 'Logement trop grand'),
    ('motif_vente', 'raison_financiere', 'Raison financière'),
    ('motif_vente', 'charges_travaux', 'Charges ou travaux trop lourds'),
    ('motif_vente', 'autre', 'Autre'),
    ('point_negatif', 'prix_trop_eleve', 'Prix trop élevé'),
    ('point_negatif', 'charges_taxe', 'Charges ou taxe foncière'),
    ('point_negatif', 'travaux', 'Travaux à prévoir'),
    ('point_negatif', 'trop_petit', 'Trop petit'),
    ('point_negatif', 'agencement', 'Agencement'),
    ('point_negatif', 'manque_lumiere', 'Manque de lumière'),
    ('point_negatif', 'performance_energetique', 'Performance énergétique'),
    ('point_negatif', 'pas_exterieur', 'Pas d''extérieur'),
    ('point_negatif', 'pas_stationnement', 'Pas de stationnement'),
    ('point_negatif', 'etage_ascenseur', 'Étage ou ascenseur'),
    ('point_negatif', 'copropriete', 'Copropriété'),
    ('point_negatif', 'bruit', 'Bruit'),
    ('point_negatif', 'vis_a_vis', 'Vis-à-vis'),
    ('point_negatif', 'quartier', 'Quartier'),
    ('point_negatif', 'trop_loin', 'Trop loin'),
    ('point_negatif', 'autre', 'Autre')
  ) as l (liste, code, libelle)
  where l.liste = p_liste
    and lower(l.libelle) = lower(replace(btrim(p_texte), '’', ''''));
$$;
revoke all on function prive.proposition_du_texte(text, text) from public, anon, authenticated;

-- Les fiches déjà présentes. Déclencheurs suspendus : ce n'est pas un changement de votre part,
-- donc ni ligne d'historique, ni date de modification, ni réaction en chaîne.
alter table public.projets_vendeurs disable trigger user;
alter table public.activites disable trigger user;
alter table public.biens_proposes disable trigger user;

-- « Effacé (fiche anonymisée) » est la mention laissée par l'anonymisation jusqu'ici.
update public.projets_vendeurs
  set motif_vente_choix = coalesce(prive.proposition_du_texte('motif_vente', motif_vente), 'autre'),
      motif_vente = case
        when prive.proposition_du_texte('motif_vente', motif_vente) is not null
          or motif_vente = 'Effacé (fiche anonymisée)' then ''
        else motif_vente
      end
  where btrim(motif_vente) <> '';
update public.activites
  set visite_points_negatifs_choix =
        array[coalesce(prive.proposition_du_texte('point_negatif', visite_points_negatifs), 'autre')],
      visite_points_negatifs = case
        when prive.proposition_du_texte('point_negatif', visite_points_negatifs) is not null then ''
        else visite_points_negatifs
      end
  where btrim(visite_points_negatifs) <> '';
update public.biens_proposes
  set raison_refus_choix =
        array[coalesce(prive.proposition_du_texte('point_negatif', raison_refus), 'autre')],
      raison_refus = case
        when prive.proposition_du_texte('point_negatif', raison_refus) is not null then ''
        else raison_refus
      end
  where btrim(raison_refus) <> '';

alter table public.projets_vendeurs enable trigger user;
alter table public.activites enable trigger user;
alter table public.biens_proposes enable trigger user;

-- Un texte envoyé sans choix : l'ancienne version du site, ou une précision seule. Le choix en
-- est déduit. Un choix que la situation ne permet plus (visite devenue un appel, refus levé)
-- s'efface, car l'ancienne version ne l'efface pas elle-même.
create function public.projets_vendeurs_motif_du_texte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_choix text;
begin
  if btrim(new.motif_vente) = '' then
    return new;
  end if;
  if new.motif_vente_choix is null or (
    tg_op = 'UPDATE' and new.motif_vente is distinct from old.motif_vente
    and new.motif_vente_choix is not distinct from old.motif_vente_choix
  ) then
    v_choix := prive.proposition_du_texte('motif_vente', new.motif_vente);
    if v_choix is not null then
      new.motif_vente := '';
    end if;
    new.motif_vente_choix := coalesce(v_choix, new.motif_vente_choix, 'autre');
  end if;
  return new;
end;
$$;

create function public.activites_points_negatifs_du_texte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_choix text;
begin
  if new.type <> 'visite' then
    new.visite_points_negatifs_choix := '{}';
  elsif new.visite_points_negatifs_choix = '{}' and btrim(new.visite_points_negatifs) <> '' then
    v_choix := prive.proposition_du_texte('point_negatif', new.visite_points_negatifs);
    if v_choix is not null then
      new.visite_points_negatifs := '';
    end if;
    new.visite_points_negatifs_choix := array[coalesce(v_choix, 'autre')];
  end if;
  return new;
end;
$$;

create function public.biens_proposes_raison_du_texte()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_choix text;
begin
  if new.reaction is distinct from 'refuse' then
    new.raison_refus_choix := '{}';
  elsif new.raison_refus_choix = '{}' and btrim(new.raison_refus) <> '' then
    v_choix := prive.proposition_du_texte('point_negatif', new.raison_refus);
    if v_choix is not null then
      new.raison_refus := '';
    end if;
    new.raison_refus_choix := array[coalesce(v_choix, 'autre')];
  end if;
  return new;
end;
$$;

comment on function public.projets_vendeurs_motif_du_texte() is
  'Déclencheur : un motif de vente envoyé en texte seul prend le choix qui lui correspond.';
comment on function public.activites_points_negatifs_du_texte() is
  'Déclencheur : des points négatifs envoyés en texte seul prennent le choix qui leur correspond.';
comment on function public.biens_proposes_raison_du_texte() is
  'Déclencheur : une raison de refus envoyée en texte seul prend le choix qui lui correspond.';
revoke all on function public.projets_vendeurs_motif_du_texte() from public, anon, authenticated;
revoke all on function public.activites_points_negatifs_du_texte() from public, anon, authenticated;
revoke all on function public.biens_proposes_raison_du_texte() from public, anon, authenticated;

create trigger projets_vendeurs_motif_du_texte
  before insert or update on public.projets_vendeurs
  for each row execute function public.projets_vendeurs_motif_du_texte();
create trigger activites_points_negatifs_du_texte
  before insert or update on public.activites
  for each row execute function public.activites_points_negatifs_du_texte();
create trigger biens_proposes_raison_du_texte
  before insert or update on public.biens_proposes
  for each row execute function public.biens_proposes_raison_du_texte();

-- ---------------------------------------------------------------------------
-- 3. L'historique suit les nouveaux choix (déclencheurs de la migration 0061)
-- ---------------------------------------------------------------------------
-- Déjà gardé ailleurs (texte de la migration 0062) : le prix d'un bien s'y ajoute.
create or replace function prive.historique_deja_note(
  p_objet text, p_champ text, p_avant jsonb, p_apres jsonb, p_profondeur integer
)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_objet = 'biens' and p_champ = 'prix' then
    -- Chaque prix est dans biens_prix ; seul l'effacement n'y laisse rien.
    return p_avant ->> 'prix' is null or p_apres ->> 'prix' is not null;
  end if;

  if p_objet = 'mandats' then
    return p_avant is not null and p_profondeur > 1 and p_champ in ('dates', 'honoraires');
  end if;

  if p_objet = 'transactions' and p_champ in ('pret_limite_le', 'acte_prevu_le') then
    -- Une échéance déjà tenue ne suit plus la vente : la date est alors notée ici. Une date
    -- effacée aussi, car l'échéancier ne dit pas qu'elle l'a été.
    return p_apres ->> p_champ is not null and exists (
      select 1 from public.transactions_echeances e
      where e.user_id = (p_apres ->> 'user_id')::uuid
        and e.transaction_id = (p_apres ->> 'id')::uuid
        and e.nature = case p_champ when 'acte_prevu_le' then 'acte' else 'obtention_pret' end
        and e.archived_at is null
        and (e.faite_le is null or e.echeance_le = (p_apres ->> p_champ)::date)
    );
  end if;

  if p_objet = 'transactions_echeances' and p_champ = 'echeance_le' and p_avant is null then
    -- Échéance créée avec la date déjà notée sur la vente.
    return exists (
      select 1 from public.transactions t
      where t.id = (p_apres ->> 'transaction_id')::uuid
        and (p_apres ->> 'echeance_le')::date = case p_apres ->> 'nature'
          when 'acte' then t.acte_prevu_le
          when 'obtention_pret' then t.pret_limite_le
        end
    );
  end if;
  return false;
end;
$$;

-- Textes à effacer (texte de la migration 0060) : le motif de la vente part avec son choix.
create or replace function prive.historique_sans_texte(p_champ text, p_valeur jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with textes (noms) as (
    values (array[
      'accord_appel_preuve', 'etiquettes', 'source_detail', 'recommande_par_id',
      'motif_perte_detail', 'motif_vente', 'motif_vente_choix', 'agences_consultees', 'raison_refus'
    ])
  )
  select case
    when jsonb_typeof(p_valeur) = 'object' then (
      select jsonb_object_agg(e.key, case
        when e.key <> all (t.noms) then e.value
        when jsonb_typeof(e.value) = 'array' then '[]'
        when e.key in ('recommande_par_id', 'motif_vente_choix') then 'null'
        else '""'
      end)
      from jsonb_each(p_valeur) e
    )
    when p_valeur is null or p_champ <> all (t.noms) then p_valeur
    when jsonb_typeof(p_valeur) = 'array' then '[]'
    when p_champ = 'recommande_par_id' then 'null'
    else '""'
  end
  from textes t;
$$;

-- « prix » n'est noté que lorsqu'il s'efface (ligne 56).
drop trigger a_historique on public.biens;
create trigger a_historique
  after insert or update on public.biens
  for each row execute function public.noter_historique(
    '', 'creation',
    'evenement:statut',
    'evenement:archived_at',
    'evenement:prix',
    'valeur:dpe:dpe_classe,dpe_valeur,dpe_date',
    'valeur:ges:ges_classe,ges_valeur,ges_date'
  );

drop trigger a_historique on public.projets_vendeurs;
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
    'valeur:motif_vente:motif_vente_choix,motif_vente',
    'valeur:echeance_souhaitee',
    'valeur:agences_consultees',
    'valeur:mandat_ailleurs:mandat_ailleurs,mandat_ailleurs_fin'
  );

drop trigger a_historique on public.biens_proposes;
create trigger a_historique
  after insert or update on public.biens_proposes
  for each row execute function public.noter_historique(
    'projet_acquereur_id>projets_acquereurs', 'creation',
    'evenement:reaction:reaction,raison_refus_choix,raison_refus',
    'evenement:proposition:propose_le,prix_propose'
  );

-- ---------------------------------------------------------------------------
-- 4. Le motif et l'origine d'un prix
-- ---------------------------------------------------------------------------
-- Texte de la migration 0007, complété. Le mandat change le prix du bien par un déclencheur.
create or replace function public.biens_noter_prix()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_motif text := nullif(current_setting('immocrm.prix_motif', true), '');
  v_suspendu text := coalesce(current_setting('immocrm.historique', true), '');
begin
  if new.prix is not null and (tg_op = 'INSERT' or new.prix is distinct from old.prix) then
    insert into public.biens_prix (user_id, bien_id, prix, origine, motif, motif_detail)
    values (
      new.user_id, new.id, new.prix,
      coalesce(
        nullif(current_setting('immocrm.prix_origine', true), ''),
        case when pg_trigger_depth() > 1 then 'mandat' else 'bien' end
      ),
      v_motif, coalesce(current_setting('immocrm.prix_detail', true), '')
    );
    -- Erreur corrigée : les acquéreurs à qui le bien a été proposé à ce prix ne verront pas une
    -- baisse. Leur proposition n'a pas changé, l'historique n'en garde donc rien.
    if tg_op = 'UPDATE' and v_motif = 'correction_erreur' then
      perform set_config('immocrm.historique', 'suspendu', true);
      update public.biens_proposes
        set prix_propose = new.prix
        where user_id = new.user_id and bien_id = new.id and prix_propose = old.prix
          and archived_at is null;
      perform set_config('immocrm.historique', v_suspendu, true);
    end if;
  end if;
  return null;
end;
$$;

-- Avenants (textes de la migration 0055).
create or replace function public.mandats_avenants_preparer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
begin
  if tg_op = 'UPDATE' then
    if new.mandat_id <> old.mandat_id
       or new.nature <> old.nature
       or new.nouveau_prix is distinct from old.nouveau_prix
       or new.nouvelle_date_fin is distinct from old.nouvelle_date_fin
       or new.motif_prix is distinct from old.motif_prix
       or new.ancien_prix is distinct from old.ancien_prix
       or new.ancienne_date_fin is distinct from old.ancienne_date_fin
       or new.archived_at is distinct from old.archived_at then
      raise exception 'Un avenant enregistré ne se modifie pas : ajoutez-en un nouveau.'
        using errcode = '23514';
    end if;
    return new;
  end if;

  select * into m
  from public.mandats
  where id = new.mandat_id and user_id = new.user_id and archived_at is null
  for update;
  if not found then
    raise exception 'Mandat introuvable.' using errcode = 'P0002';
  end if;
  if m.etat <> 'actif' then
    raise exception 'Un avenant ne s''ajoute qu''à un mandat actif.' using errcode = '23514';
  end if;
  if new.nouvelle_date_fin is not null
     and new.nouvelle_date_fin <= coalesce(m.date_debut, m.date_signature) then
    raise exception 'La nouvelle date de fin doit tomber après le début du mandat.'
      using errcode = '23514';
  end if;
  if new.nouveau_prix is not null and new.nouveau_prix < m.honoraires_montant then
    raise exception 'Le nouveau prix est inférieur aux honoraires du mandat (% €) : modifiez d''abord les honoraires.',
      replace(to_char(m.honoraires_montant, 'FM999,999,999,999'), ',', ' ')
      using errcode = '23514';
  end if;
  new.ancien_prix := m.prix_vente;
  new.ancienne_date_fin := m.date_fin;
  return new;
end;
$$;

create or replace function public.mandats_avenants_appliquer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Le prix du bien suit celui du mandat : son historique garde l'avenant et son motif.
  perform set_config('immocrm.prix_origine', 'avenant', true);
  perform set_config('immocrm.prix_motif', coalesce(new.motif_prix, ''), true);
  perform set_config('immocrm.prix_detail', new.details, true);
  update public.mandats
  set prix_vente = coalesce(new.nouveau_prix, prix_vente),
      date_fin = coalesce(new.nouvelle_date_fin, date_fin),
      honoraires_pourcentage = case
        when new.nouveau_prix > 0 and honoraires_montant is not null
          then round(honoraires_montant * 100.0 / new.nouveau_prix, 2)
        else honoraires_pourcentage
      end
  where id = new.mandat_id and user_id = new.user_id
    and (new.nouveau_prix is not null or new.nouvelle_date_fin is not null);
  perform set_config('immocrm.prix_origine', '', true);
  perform set_config('immocrm.prix_motif', '', true);
  perform set_config('immocrm.prix_detail', '', true);
  return null;
end;
$$;

-- Le prix changé sur la fiche du bien, avec son motif, en une opération. Sans motif,
-- l'application modifie la fiche comme avant.
create function public.changer_prix_bien(
  p_id uuid,
  p_prix integer,
  p_motif text default null,
  p_motif_detail text default ''
)
returns public.biens
language plpgsql
set search_path = ''
as $$
declare
  resultat public.biens;
begin
  perform set_config('immocrm.prix_origine', 'bien', true);
  perform set_config('immocrm.prix_motif', coalesce(p_motif, ''), true);
  perform set_config('immocrm.prix_detail', btrim(coalesce(p_motif_detail, '')), true);
  update public.biens set prix = p_prix where id = p_id returning * into resultat;
  if not found then
    raise exception 'Bien introuvable.' using errcode = 'P0002';
  end if;
  perform set_config('immocrm.prix_origine', '', true);
  perform set_config('immocrm.prix_motif', '', true);
  perform set_config('immocrm.prix_detail', '', true);
  return resultat;
end;
$$;

comment on function public.changer_prix_bien(uuid, integer, text, text) is
  'Prix d''un bien changé depuis sa fiche, avec le motif et sa précision gardés dans biens_prix.';
revoke all on function public.changer_prix_bien(uuid, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.changer_prix_bien(uuid, integer, text, text) to authenticated;

-- Nouveautés d'Aujourd'hui (texte de la migration 0027) : une correction n'est pas une baisse.
create or replace function public.rapprochements_nouveaux(
  p_aujourdhui date,
  p_limite integer default 30
)
returns table (
  bien_id uuid,
  evenement text,
  evenement_le date,
  ancien_prix integer,
  projet_acquereur_id uuid,
  contact_id uuid,
  score integer,
  prix_propose integer,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with reglage as (
    select (select auth.uid()) as uid,
           p_aujourdhui - public.automatisation_delai(
             (select auth.uid()), 'rapprochement', 'jours', 14
           ) as depuis
    where public.automatisation_active((select auth.uid()), 'rapprochement')
  ),
  -- Entrée en mandat : la signature d'un mandat actif.
  mandats as (
    select m.bien_id, 'mandat'::text as evenement, m.date_signature as le, null::integer as ancien
    from public.mandats m, reglage r
    where m.etat = 'actif' and m.archived_at is null and m.date_signature >= r.depuis
  ),
  -- Baisse de prix : un prix noté sous le précédent. Une « Correction d'une erreur » n'en est
  -- jamais une, et le prix qu'elle corrige n'a jamais compté.
  notes as (
    select h.bien_id, h.prix, h.created_at, h.motif,
           lead(h.motif) over (partition by h.bien_id order by h.created_at) as motif_suivant
    from public.biens_prix h, reglage r
    where h.created_at >= (r.depuis - 400)::timestamp
  ),
  prix as (
    select n.bien_id, n.prix, n.created_at, n.motif,
           lag(n.prix) over (partition by n.bien_id order by n.created_at) as precedent
    from notes n
    where n.motif_suivant is distinct from 'correction_erreur'
  ),
  baisses as (
    select distinct on (x.bien_id)
           x.bien_id, 'baisse'::text, (x.created_at at time zone 'Europe/Paris')::date, x.precedent
    from prix x, reglage r
    where x.precedent is not null and x.prix < x.precedent
      and x.motif is distinct from 'correction_erreur'
      and (x.created_at at time zone 'Europe/Paris')::date >= r.depuis
    order by x.bien_id, x.created_at desc
  ),
  -- Un événement par bien : le plus récent.
  evenements as (
    select distinct on (e.bien_id) e.*
    from (select * from mandats union all select * from baisses) e
    join public.biens b on b.id = e.bien_id and b.statut = 'en_mandat' and b.archived_at is null
    order by e.bien_id, e.le desc, e.evenement
  ),
  lignes as (
    select e.bien_id, e.evenement, e.le, e.ancien, c.projet_acquereur_id, c.contact_id,
           c.score, c.prix_propose
    from evenements e
    cross join lateral public.acquereurs_correspondants(e.bien_id, 200) c
  )
  select bien_id, evenement, le, ancien, projet_acquereur_id, contact_id, score, prix_propose,
         count(*) over ()
  from lignes
  order by le desc, bien_id, score desc, projet_acquereur_id
  limit least(greatest(coalesce(p_limite, 30), 1), 200);
$$;

-- ---------------------------------------------------------------------------
-- 5. Visites : la boucle de relance et la demande de compte rendu
-- ---------------------------------------------------------------------------
-- Texte de la migration 0060, avec deux paramètres de plus. L'ancienne version du site, qui ne
-- les envoie pas, continue de l'appeler.
drop function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text
);

create function public.boucler_tache(
  p_id uuid,
  p_type text,
  p_resultat text default null,
  p_compte_rendu text default '',
  p_suivante_echeance date default null,
  p_suivante_rang integer default null,
  p_prochaine_titre text default null,
  p_prochaine_categorie text default 'relance',
  p_prochaine_echeance date default null,
  p_prochaine_heure time default null,
  p_prochaine_motif text default '',
  p_temperature text default null,
  p_sans_prochaine_action boolean default false,
  p_visite_points_positifs text default '',
  p_visite_points_negatifs text default '',
  p_visite_interet text default null,
  p_visite_suite text default null,
  p_reaction_bien text default null,
  p_raison_refus text default '',
  p_prochaine_automatisation text default null,
  p_visite_points_negatifs_choix text[] default '{}',
  p_raison_refus_choix text[] default '{}'
)
returns setof public.taches
language plpgsql
set search_path = ''
as $$
declare
  t public.taches;
  visite boolean := p_type = 'visite';
begin
  perform set_config('immocrm.origine', 'echange', true);
  select * into t
  from public.taches
  where id = p_id and archived_at is null;
  if not found then
    raise exception 'Tâche introuvable.' using errcode = 'P0002';
  end if;
  if t.contact_id is null then
    raise exception 'Cette tâche n''est liée à aucun contact.' using errcode = '22023';
  end if;
  if p_prochaine_titre is not null and coalesce(p_sans_prochaine_action, false) then
    raise exception 'Choix contradictoire : une prochaine action et son refus.'
      using errcode = '22023';
  end if;
  if p_prochaine_titre is not null and p_prochaine_echeance is null then
    raise exception 'La prochaine action n''a pas de date.' using errcode = '22023';
  end if;
  if p_prochaine_automatisation is not null
     and not public.regle_automatisation_connue(p_prochaine_automatisation) then
    raise exception 'Règle d''automatisation inconnue.' using errcode = '22023';
  end if;

  -- 1. La tâche est faite (refusée si elle est déjà close : pas de double boucle). Les
  -- règles qui suivent une tâche faite (estimation, visite) créent leurs tâches ici.
  return query
    select * from public.cloturer_tache(p_id, 'faite', p_suivante_echeance, p_suivante_rang);

  -- 2. Ce qui s'est passé entre dans le journal, daté de maintenant ; pour une visite, avec
  -- son compte rendu structuré.
  insert into public.activites (
    user_id, type, resultat, compte_rendu, contact_id, bien_id, projet_vendeur_id,
    projet_acquereur_id, visite_points_positifs, visite_points_negatifs,
    visite_points_negatifs_choix, visite_interet, visite_suite
  )
  values (
    t.user_id, p_type, p_resultat, coalesce(p_compte_rendu, ''), t.contact_id, t.bien_id,
    t.projet_vendeur_id, t.projet_acquereur_id,
    case when visite then coalesce(p_visite_points_positifs, '') else '' end,
    case when visite then coalesce(p_visite_points_negatifs, '') else '' end,
    case when visite then coalesce(p_visite_points_negatifs_choix, '{}') else '{}' end,
    case when visite then p_visite_interet end,
    case when visite then p_visite_suite end
  );

  -- 2 bis. Après une visite d'un projet d'achat : la réaction de l'acquéreur au bien visité,
  -- dans sa sélection (vide : inchangée). Le bien y entre s'il n'y était pas.
  if visite and p_reaction_bien is not null
     and t.projet_acquereur_id is not null and t.bien_id is not null then
    update public.biens_proposes
      set reaction = p_reaction_bien,
          raison_refus = case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus, '') else '' end,
          raison_refus_choix = case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus_choix, '{}') else '{}' end
      where projet_acquereur_id = t.projet_acquereur_id and bien_id = t.bien_id
        and archived_at is null;
    if not found then
      insert into public.biens_proposes (
        user_id, projet_acquereur_id, bien_id, reaction, raison_refus, raison_refus_choix
      )
      values (
        t.user_id, t.projet_acquereur_id, t.bien_id, p_reaction_bien,
        case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus, '') else '' end,
        case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus_choix, '{}') else '{}' end
      );
    end if;
  end if;

  -- 3. La température, si elle a changé pendant l'échange.
  if p_temperature is not null then
    update public.contacts
      set temperature = p_temperature
      where id = t.contact_id and temperature is distinct from p_temperature;
  end if;

  -- 4. La suite.
  if p_prochaine_titre is not null then
    return query
      insert into public.taches (
        user_id, titre, motif, categorie, echeance, heure, contact_id, bien_id,
        projet_vendeur_id, projet_acquereur_id, automatisation
      )
      values (
        t.user_id, p_prochaine_titre, coalesce(p_prochaine_motif, ''), p_prochaine_categorie,
        p_prochaine_echeance, p_prochaine_heure, t.contact_id, t.bien_id,
        t.projet_vendeur_id, t.projet_acquereur_id,
        -- Une relance voulue n'est jamais retenue par la garde : la mention ne compte que si
        -- la règle est active.
        case
          when p_prochaine_automatisation is not null
               and public.automatisation_active(t.user_id, p_prochaine_automatisation)
          then p_prochaine_automatisation
        end
      )
      returning *;
  elsif coalesce(p_sans_prochaine_action, false) then
    -- Le refus n'est noté que si plus rien n'est prévu pour ce contact.
    update public.contacts
      set sans_prochaine_action_le = now()
      where id = t.contact_id and prochaine_action_le is null;
  elsif not exists (
    select 1 from public.taches
    where contact_id = t.contact_id and etat = 'a_faire' and archived_at is null
  ) then
    raise exception 'Prévoyez la prochaine action, ou confirmez qu''il n''y en aura pas.'
      using errcode = '22023';
  end if;
  perform set_config('immocrm.origine', '', true);
end;
$$;

comment on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text, text[], text[]
) is
  'Boucle de relance : tâche faite, activité consignée (avec le compte rendu d''une visite et la réaction au bien visité), prochaine action créée (ou refus confirmé), en une seule opération.';

revoke all on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text, text[], text[]
) from public, anon;
grant execute on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text, text[], text[]
) to authenticated;

-- Texte de la migration 0025 : des points négatifs cochés suffisent à clore la demande.
create or replace function public.activites_automatiser()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is not null then
    return null;
  end if;
  -- Seule une estimation du jour compte : une estimation ancienne notée après coup (ou une
  -- reprise d'historique) ne crée pas de tâches.
  if new.type = 'estimation'
     and new.date_activite = (now() at time zone 'Europe/Paris')::date then
    perform public.automatiser_estimation(
      new.user_id, new.date_activite, new.contact_id, new.bien_id, new.projet_vendeur_id
    );
  elsif new.type = 'visite' and new.contact_id is not null
        and (new.visite_interet is not null or new.visite_suite is not null
             or btrim(new.visite_points_positifs) <> '' or btrim(new.visite_points_negatifs) <> ''
             or cardinality(new.visite_points_negatifs_choix) > 0
             or btrim(new.compte_rendu) <> '') then
    update public.taches
    set etat = 'faite', cloturee_le = now()
    where user_id = new.user_id and automatisation = 'visite_terminee'
      and automatisation_cle like 'visite_terminee:%:compte_rendu'
      and contact_id = new.contact_id and bien_id is not distinct from new.bien_id
      and etat = 'a_faire' and archived_at is null;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Anonymisation (texte de la migration 0060)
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

  -- Le motif de la vente s'efface en entier, choix compris. La base en demande un à partir de
  -- l'étape Estimation : « Autre », sans précision.
  update public.projets_vendeurs
    set notes = '', motif_perte_detail = '', agences_consultees = '',
        motif_vente = '',
        motif_vente_choix = case
          when etape in ('premier_contact', 'decouverte') then null
          else 'autre'
        end
    where contact_id = any (fiches);
  update public.projets_acquereurs
    set notes = '', motif_perte_detail = '', criteres_indispensables = '',
        criteres_souhaites = ''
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
  -- La précision d'un changement de prix (celle d'un avenant y est recopiée).
  update public.biens_prix
    set motif_detail = ''
    where motif_detail <> '' and bien_id in (
      select bien_id from public.projets_vendeurs where id = any (ventes_vendeur)
      union
      select bien_id from public.biens_proprietaires where contact_id = any (fiches)
    );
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
  perform set_config('immocrm.historique', '', true);
  return resultat;
end;
$$;
