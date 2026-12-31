-- Historique, socle et contacts (étape J.1 ; lignes 1 à 5, 47 et 48 de docs/historique.md).
--
-- La base note elle-même les changements importants dans une table commune, `historique`.
-- L'application la lit, sans pouvoir l'écrire. Cette migration pose la table, la fonction de
-- déclencheur commune (réutilisée par les étapes J.2 et J.3) et le suivi des contacts. Aucun
-- passé n'est inventé : une fiche déjà présente n'a pas de valeur de départ.
--
-- Deux réglages limités à une opération, posés par les fonctions de la base à leur début et
-- vidés à leur fin (une erreur annule tout, réglage compris). L'application ne peut pas les
-- poser :
--   immocrm.origine    : « echange », « automatisation » ou « fusion » ;
--   immocrm.historique : « suspendu », plus rien n'est noté (anonymisation, remise à zéro).
-- ATTENTION : toute migration qui recrée une de ces fonctions doit reprendre ses deux lignes
-- « set_config('immocrm… », sinon l'origine se perd ou l'anonymisation recopie ce qu'elle efface.
-- (Supabase refuse la forme « set immocrm… » dans l'en-tête d'une fonction : elle demande un
-- droit que le compte postgres n'a pas.)
-- supabase/tests/historique.sql le vérifie.

-- ---------------------------------------------------------------------------
-- 1. La table
-- ---------------------------------------------------------------------------
create table public.historique (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  change_le timestamptz not null default clock_timestamp(),
  jour date not null generated always as ((change_le at time zone 'Europe/Paris')::date) stored,
  objet text not null,
  objet_id uuid not null,
  champ text not null,
  genre text not null,
  ancienne jsonb,
  nouvelle jsonb not null,
  origine text not null default 'fiche',
  contact_id uuid,
  activite_id uuid references public.activites (id) on delete set null,
  constraint historique_contact foreign key (user_id, contact_id)
    references public.contacts (user_id, id) on delete cascade,
  constraint historique_objet_connu check (objet in (
    'contacts', 'biens', 'projets_vendeurs', 'projets_acquereurs', 'biens_proposes', 'mandats',
    'mandats_checklist', 'transactions', 'transactions_echeances', 'transactions_pieces',
    'taches', 'alertes_reportees', 'annonces_pige', 'zones', 'campagnes', 'objectifs',
    'echeances_pro', 'reglages'
  )),
  constraint historique_genre_connu check (genre in ('valeur', 'evenement')),
  constraint historique_origine_connue
    check (origine in ('fiche', 'echange', 'automatisation', 'fusion'))
);

comment on table public.historique is
  'Changements importants, notés par la base (noter_historique). Lecture seule pour l''application. Voir docs/historique.md.';
comment on column public.historique.change_le is
  'Moment du changement ; pour une valeur changée plusieurs fois le même jour, le dernier.';
comment on column public.historique.jour is 'Le jour à Paris de change_le.';
comment on column public.historique.objet is 'Nom de la table suivie.';
comment on column public.historique.champ is 'Nom de la colonne, ou du groupe de colonnes.';
comment on column public.historique.genre is
  '« valeur » : une ligne par jour ; « evenement » : une ligne par changement.';
comment on column public.historique.ancienne is
  'Avant : une valeur, ou un objet pour un groupe. Vide (NULL) pour la valeur de départ.';
comment on column public.historique.contact_id is
  'La personne concernée : la ligne part avec elle. La fiche gardée, si la sienne a été fusionnée.';
comment on column public.historique.activite_id is
  'L''échange du journal lié au changement (réponses de pige, étape J.3).';

create index historique_objet_idx on public.historique (user_id, objet, objet_id, change_le);
create index historique_contact_idx on public.historique (user_id, contact_id, change_le)
  where contact_id is not null;
create index historique_champ_idx on public.historique (user_id, objet, champ, jour);
create index historique_activite_idx on public.historique (activite_id)
  where activite_id is not null;
create unique index historique_valeur_du_jour
  on public.historique (user_id, objet, objet_id, champ, jour) where genre = 'valeur';

create trigger historique_maj_updated_at
  before update on public.historique
  for each row execute function public.maj_updated_at();

-- Lecture seule : ni règle ni droit d'écriture.
revoke all on table public.historique from public, anon, authenticated;
grant select on table public.historique to authenticated;

alter table public.historique enable row level security;

create policy historique_lecture_proprietaire on public.historique
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Deux aides, hors de portée de l'application (schéma prive)
-- ---------------------------------------------------------------------------
-- Rien à noter comme valeur de départ : vide, « non », « inconnu », ou un groupe entièrement vide.
create function prive.historique_vide(p_valeur jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_valeur is null then true
    when jsonb_typeof(p_valeur) = 'object' then not exists (
      select 1 from jsonb_each(p_valeur) e
      where e.value not in ('null', '""', '[]', '{}', 'false', '"inconnu"')
    )
    else p_valeur in ('null', '""', '[]', 'false', '"inconnu"')
  end;
$$;

-- La même valeur sans ses textes libres. La liste vaut aussi pour les projets (étape J.2) :
-- toute nouvelle colonne de texte suivie doit y entrer.
create function prive.historique_sans_texte(p_champ text, p_valeur jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with textes (noms) as (
    values (array[
      'accord_appel_preuve', 'etiquettes', 'source_detail', 'recommande_par_id',
      'motif_perte_detail', 'motif_vente', 'agences_consultees', 'raison_refus'
    ])
  )
  select case
    when jsonb_typeof(p_valeur) = 'object' then (
      select jsonb_object_agg(e.key, case
        when e.key <> all (t.noms) then e.value
        when jsonb_typeof(e.value) = 'array' then '[]'
        when e.key = 'recommande_par_id' then 'null'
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

revoke all on function prive.historique_vide(jsonb) from public, anon, authenticated;
revoke all on function prive.historique_sans_texte(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Le déclencheur commun
-- ---------------------------------------------------------------------------
-- À poser APRÈS création et modification, sous le nom « a_historique » : PostgreSQL lance les
-- déclencheurs par ordre alphabétique, et l'historique doit précéder les réactions en chaîne.
-- Ne pas le filtrer par « update of <colonne> » : d'autres déclencheurs changent des colonnes
-- que la requête ne cite pas.
--
-- Arguments :
--   1. la personne concernée : '' (aucune), une colonne ('id', 'contact_id'), ou
--      'colonne>table' quand elle se lit dans le contact_id d'une autre table
--      ('projet_acquereur_id>projets_acquereurs') ;
--   2. 'creation' (noter aussi les valeurs de départ) ou 'sans_creation' ;
--   3. et suivants, un par champ : 'genre:champ[:colonnes[:accompagnement]]'. Sans colonnes, le
--      champ est la colonne. Plusieurs colonnes, séparées par des virgules, forment un groupe
--      gardé d'un bloc. L'accompagnement est gardé avec le groupe, mais son seul changement ne
--      crée pas de ligne.
create function public.noter_historique()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avant jsonb;
  v_apres jsonb := to_jsonb(new);
  v_regle text;
  v_genre text;
  v_champ text;
  v_colonnes text[];
  v_gardees text[];
  v_ancienne jsonb;
  v_nouvelle jsonb;
  v_origine text;
  v_contact uuid;
  v_prepare boolean := false;
  v_ligne public.historique;
begin
  if current_setting('immocrm.historique', true) = 'suspendu' then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    v_avant := to_jsonb(old);
  elsif tg_argv[1] = 'sans_creation' then
    return null;
  end if;

  foreach v_regle in array tg_argv[2:] loop
    v_genre := split_part(v_regle, ':', 1);
    v_champ := split_part(v_regle, ':', 2);
    v_colonnes := string_to_array(coalesce(nullif(split_part(v_regle, ':', 3), ''), v_champ), ',');
    v_gardees := v_colonnes || string_to_array(nullif(split_part(v_regle, ':', 4), ''), ',');
    -- Une faute dans les arguments ne doit pas passer pour « rien n'a changé ».
    if not v_apres ?& v_gardees then
      raise exception 'Historique : colonne inconnue dans « % » (table %).', v_regle, tg_table_name;
    end if;

    if tg_op = 'UPDATE' and not exists (
      select 1 from unnest(v_colonnes) c where v_avant -> c is distinct from v_apres -> c
    ) then
      continue;
    end if;

    if cardinality(v_gardees) = 1 then
      v_nouvelle := v_apres -> v_gardees[1];
      v_ancienne := v_avant -> v_gardees[1];
    else
      select jsonb_object_agg(c, v_apres -> c),
             case when tg_op = 'UPDATE' then jsonb_object_agg(c, v_avant -> c) end
        into v_nouvelle, v_ancienne
        from unnest(v_gardees) c;
    end if;
    if tg_op = 'INSERT' and prive.historique_vide(v_nouvelle) then
      continue;
    end if;

    -- « Recommandé par » vidé parce que cette personne vient d'être supprimée : ne rien en garder.
    if tg_op = 'UPDATE' and v_champ = 'recommande_par_id' and v_nouvelle = 'null' then
      if not exists (
        select 1 from public.contacts where id = (v_avant ->> 'recommande_par_id')::uuid
      ) then
        continue;
      end if;
    end if;

    -- L'origine et la personne : une seule fois, au premier changement noté.
    if not v_prepare then
      v_origine := nullif(current_setting('immocrm.origine', true), '');
      if v_origine is distinct from 'fusion' and pg_trigger_depth() > 1 then
        v_origine := 'automatisation';
      end if;
      if tg_table_name = 'contacts' then
        v_contact := coalesce(new.fusionne_dans_id, new.id);
      elsif tg_argv[0] <> '' then
        v_contact := (v_apres ->> split_part(tg_argv[0], '>', 1))::uuid;
        if v_contact is not null then
          if split_part(tg_argv[0], '>', 2) <> '' then
            execute format('select contact_id from public.%I where id = $1',
              split_part(tg_argv[0], '>', 2)) into v_contact using v_contact;
          end if;
          -- La personne ou son projet vient d'être supprimé : cette modification en est la
          -- suite, elle ne doit rien réécrire.
          if not exists (select 1 from public.contacts where id = v_contact) then
            return null;
          end if;
        end if;
      end if;
      v_prepare := true;
    end if;

    if v_genre = 'evenement' then
      insert into public.historique
        (user_id, objet, objet_id, champ, genre, ancienne, nouvelle, origine, contact_id)
      values
        (new.user_id, tg_table_name, coalesce((v_apres ->> 'id')::uuid, new.user_id), v_champ,
         v_genre, v_ancienne, v_nouvelle, coalesce(v_origine, 'fiche'), v_contact);
    else
      -- La ligne du jour garde sa première ancienne valeur.
      insert into public.historique as h
        (user_id, objet, objet_id, champ, genre, ancienne, nouvelle, origine, contact_id)
      values
        (new.user_id, tg_table_name, coalesce((v_apres ->> 'id')::uuid, new.user_id), v_champ,
         v_genre, v_ancienne, v_nouvelle, coalesce(v_origine, 'fiche'), v_contact)
      on conflict (user_id, objet, objet_id, champ, jour) where genre = 'valeur'
      do update set nouvelle = excluded.nouvelle, origine = excluded.origine,
        change_le = excluded.change_le, contact_id = excluded.contact_id
      returning h.* into v_ligne;
      -- Revenue au point de départ dans la journée : rien ne s'est passé.
      if v_ligne.nouvelle = v_ligne.ancienne
         or (v_ligne.ancienne is null and prive.historique_vide(v_ligne.nouvelle)) then
        delete from public.historique where id = v_ligne.id;
      end if;
    end if;
  end loop;
  return null;
end;
$$;

comment on function public.noter_historique() is
  'Déclencheur commun : note dans historique les colonnes données en arguments. Seule fonction à y ajouter des lignes.';
revoke all on function public.noter_historique() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Les contacts
-- ---------------------------------------------------------------------------
create trigger a_historique
  after insert or update on public.contacts
  for each row execute function public.noter_historique(
    'id', 'creation',
    'evenement:temperature',
    'evenement:accord_appel:accord_appel,accord_appel_date,accord_appel_preuve',
    'evenement:opposition_demarchage:opposition_demarchage,opposition_demarchage_date',
    'evenement:client_existant',
    'evenement:archived_at',
    'valeur:prochaine_action_le',
    'valeur:sans_prochaine_action_le',
    'valeur:roles',
    'valeur:etiquettes',
    'valeur:source:source,source_detail',
    'valeur:campagne_id',
    'valeur:recommande_par_id'
  );

-- ---------------------------------------------------------------------------
-- 5. Vie privée : fusion, anonymisation, suppression
-- ---------------------------------------------------------------------------
-- Ces trois déclencheurs passent après « a_historique » (ordre alphabétique) : ce que la même
-- opération vient de noter est traité aussi.
create function public.historique_fusion_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.historique
    set contact_id = new.fusionne_dans_id
    where user_id = new.user_id and contact_id = new.id;
  return null;
end;
$$;

create function public.historique_anonymiser_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.historique
    set ancienne = prive.historique_sans_texte(champ, ancienne),
        nouvelle = prive.historique_sans_texte(champ, nouvelle)
    where user_id = new.user_id and contact_id = new.id;
  return null;
end;
$$;

-- L'historique de la personne part par sa clé étrangère. Reste son identifiant dans
-- « recommandé par » chez les autres : il est effacé, et la ligne avec s'il n'en reste rien.
-- La base vide ensuite le lien sur leurs fiches ; noter_historique reconnaît ce cas.
create function public.historique_supprimer_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('immocrm.historique', true) = 'suspendu' then
    return null;
  end if;
  update public.historique
    set ancienne = case when ancienne = to_jsonb(old.id) then 'null' else ancienne end,
        nouvelle = case when nouvelle = to_jsonb(old.id) then 'null' else nouvelle end
    where user_id = old.user_id and objet = 'contacts' and champ = 'recommande_par_id'
      and (ancienne = to_jsonb(old.id) or nouvelle = to_jsonb(old.id));
  delete from public.historique
    where user_id = old.user_id and objet = 'contacts' and champ = 'recommande_par_id'
      and nouvelle = 'null' and coalesce(ancienne, 'null') = 'null';
  return null;
end;
$$;

revoke all on function public.historique_fusion_contact() from public, anon, authenticated;
revoke all on function public.historique_anonymiser_contact() from public, anon, authenticated;
revoke all on function public.historique_supprimer_contact() from public, anon, authenticated;

create trigger a_historique_fusion
  after update of fusionne_dans_id on public.contacts
  for each row
  when (new.fusionne_dans_id is not null
        and new.fusionne_dans_id is distinct from old.fusionne_dans_id)
  execute function public.historique_fusion_contact();

create trigger a_historique_anonymisation
  after update of anonymise_le on public.contacts
  for each row
  when (new.anonymise_le is not null and new.anonymise_le is distinct from old.anonymise_le)
  execute function public.historique_anonymiser_contact();

create trigger a_historique_suppression
  after delete on public.contacts
  for each row execute function public.historique_supprimer_contact();

-- ---------------------------------------------------------------------------
-- 6. L'origine
-- ---------------------------------------------------------------------------
-- Boucle de relance (texte de la migration 0025) : ce qu'elle change vient d'un échange.
create or replace function public.boucler_tache(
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
  p_prochaine_automatisation text default null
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
    projet_acquereur_id, visite_points_positifs, visite_points_negatifs, visite_interet,
    visite_suite
  )
  values (
    t.user_id, p_type, p_resultat, coalesce(p_compte_rendu, ''), t.contact_id, t.bien_id,
    t.projet_vendeur_id, t.projet_acquereur_id,
    case when visite then coalesce(p_visite_points_positifs, '') else '' end,
    case when visite then coalesce(p_visite_points_negatifs, '') else '' end,
    case when visite then p_visite_interet end,
    case when visite then p_visite_suite end
  );

  -- 2 bis. Après une visite d'un projet d'achat : la réaction de l'acquéreur au bien visité,
  -- dans sa sélection (vide : inchangée). Le bien y entre s'il n'y était pas.
  if visite and p_reaction_bien is not null
     and t.projet_acquereur_id is not null and t.bien_id is not null then
    update public.biens_proposes
      set reaction = p_reaction_bien,
          raison_refus = case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus, '') else '' end
      where projet_acquereur_id = t.projet_acquereur_id and bien_id = t.bien_id
        and archived_at is null;
    if not found then
      insert into public.biens_proposes (
        user_id, projet_acquereur_id, bien_id, reaction, raison_refus
      )
      values (
        t.user_id, t.projet_acquereur_id, t.bien_id, p_reaction_bien,
        case when p_reaction_bien = 'refuse' then coalesce(p_raison_refus, '') else '' end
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

-- Fusion (texte de la migration 0022) : ne passe pas pour un contact qui se réchauffe.
create or replace function public.fusionner_contacts(
  p_garde uuid,
  p_absorbe uuid,
  p_valeurs jsonb
)
returns public.contacts
language plpgsql
set search_path = ''
as $$
declare
  v public.contacts;
  resultat public.contacts;
  nb integer;
begin
  perform set_config('immocrm.origine', 'fusion', true);
  if p_garde is null or p_absorbe is null or p_garde = p_absorbe then
    raise exception 'Fusion impossible : il faut deux fiches différentes.' using errcode = '22023';
  end if;

  -- Verrouille les deux fiches le temps de la fusion.
  select count(*) into nb
  from (
    select 1 from public.contacts
    where id in (p_garde, p_absorbe) and fusionne_dans_id is null
    for update
  ) fiches;
  if nb <> 2 then
    raise exception 'Fusion impossible : fiche introuvable ou déjà fusionnée.' using errcode = '22023';
  end if;

  v := jsonb_populate_record(null::public.contacts, p_valeurs);

  update public.contacts
    set recommande_par_id = p_garde
    where recommande_par_id = p_absorbe and id <> p_garde;

  -- Les appels sans accord de la fiche absorbée suivent la personne.
  update public.appels_sans_accord
    set contact_id = p_garde
    where contact_id = p_absorbe;

  -- Les biens de la fiche absorbée suivent la personne. Bien déjà possédé par la fiche
  -- gardée : le lien en double est archivé.
  update public.biens_proprietaires a
    set archived_at = now()
    where a.contact_id = p_absorbe
      and a.archived_at is null
      and exists (
        select 1 from public.biens_proprietaires g
        where g.contact_id = p_garde and g.bien_id = a.bien_id and g.archived_at is null
      );
  update public.biens_proprietaires
    set contact_id = p_garde
    where contact_id = p_absorbe;

  -- Les tâches de la fiche absorbée suivent la personne.
  update public.taches
    set contact_id = p_garde
    where contact_id = p_absorbe;

  -- Le journal de la fiche absorbée suit la personne (la date du dernier contact de la
  -- fiche gardée est recalculée en même temps).
  update public.activites
    set contact_id = p_garde
    where contact_id = p_absorbe;

  -- Les projets vendeurs de la fiche absorbée suivent la personne.
  update public.projets_vendeurs
    set contact_id = p_garde
    where contact_id = p_absorbe;

  -- Les projets acquéreurs aussi, comme acquéreur principal ou comme co-acquéreur.
  update public.projets_acquereurs
    set contact_id = p_garde,
        co_acquereur_id = nullif(co_acquereur_id, p_garde)
    where contact_id = p_absorbe;
  update public.projets_acquereurs
    set co_acquereur_id = nullif(p_garde, contact_id)
    where co_acquereur_id = p_absorbe;

  -- Les rôles de notaire dans les transactions. Si la fiche gardée était déjà le notaire de
  -- l'autre partie, le notaire absorbé est retiré plutôt que doublé.
  update public.transactions
    set notaire_vendeur_id = nullif(p_garde, notaire_acquereur_id)
    where notaire_vendeur_id = p_absorbe;
  update public.transactions
    set notaire_acquereur_id = nullif(p_garde, notaire_vendeur_id)
    where notaire_acquereur_id = p_absorbe;

  update public.contacts
    set archived_at = coalesce(archived_at, now()),
        fusionne_dans_id = p_garde
    where id = p_absorbe;

  update public.contacts
    set type = v.type,
        civilite = v.civilite,
        prenom = v.prenom,
        nom = v.nom,
        raison_sociale = v.raison_sociale,
        telephones = v.telephones,
        courriels = v.courriels,
        adresse = v.adresse,
        code_postal = v.code_postal,
        ville = v.ville,
        notes = v.notes,
        roles = v.roles,
        etiquettes = v.etiquettes,
        source = v.source,
        source_detail = v.source_detail,
        -- Une fiche ne peut être recommandée ni par elle-même, ni par celle qu'elle absorbe.
        recommande_par_id = nullif(nullif(v.recommande_par_id, p_garde), p_absorbe),
        temperature = v.temperature,
        -- Consentement : ce que l'application n'envoie pas reste tel quel sur la fiche gardée.
        collecte_origine = coalesce(v.collecte_origine, collecte_origine),
        collecte_date = coalesce(v.collecte_date, collecte_date),
        accord_appel = coalesce(v.accord_appel, accord_appel),
        accord_appel_date = case when v.accord_appel is null then accord_appel_date else v.accord_appel_date end,
        accord_appel_preuve = case when v.accord_appel is null then accord_appel_preuve else coalesce(v.accord_appel_preuve, '') end,
        client_existant = coalesce(v.client_existant, client_existant),
        opposition_demarchage = coalesce(v.opposition_demarchage, opposition_demarchage),
        opposition_demarchage_date = case when v.opposition_demarchage is null then opposition_demarchage_date else v.opposition_demarchage_date end
    where id = p_garde
    returning * into resultat;

  perform set_config('immocrm.origine', '', true);
  return resultat;
end;
$$;

-- Un échange saisi sans tâche à clore change la température par une demande à part : cette
-- fonction garde son origine.
create function public.changer_temperature_echange(p_id uuid, p_temperature text)
returns public.contacts
language plpgsql
set search_path = ''
as $$
declare
  resultat public.contacts;
begin
  perform set_config('immocrm.origine', 'echange', true);
  update public.contacts
    set temperature = p_temperature
    where id = p_id
    returning * into resultat;
  if not found then
    raise exception 'Fiche introuvable.' using errcode = 'P0002';
  end if;
  perform set_config('immocrm.origine', '', true);
  return resultat;
end;
$$;

comment on function public.changer_temperature_echange(uuid, text) is
  'Température changée en consignant un échange : comme sur la fiche, mais notée avec l''origine « echange ».';
revoke all on function public.changer_temperature_echange(uuid, text)
  from public, anon, authenticated;
grant execute on function public.changer_temperature_echange(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Anonymisation : les textes des projets aussi (décision D12), sans rien noter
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

  -- La base refuse un motif de vente vide à partir de l'étape Estimation.
  update public.projets_vendeurs
    set notes = '', motif_perte_detail = '', agences_consultees = '',
        motif_vente = case
          when etape in ('premier_contact', 'decouverte') then ''
          else 'Effacé (fiche anonymisée)'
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

-- ---------------------------------------------------------------------------
-- 8. Remise à zéro du projet de test : l'historique aussi
-- ---------------------------------------------------------------------------
create or replace function public.vider_donnees_test()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  nb integer;
  total integer := 0;
begin
  perform set_config('immocrm.historique', 'suspendu', true);
  if compte is null then
    raise exception 'Connectez-vous pour vider les données.' using errcode = '42501';
  end if;
  if not exists (select 1 from prive.projet_de_test) then
    raise exception 'Les données ne peuvent être vidées que sur le projet de test.'
      using errcode = '22023';
  end if;

  -- Des tables qui dépendent des autres vers les fiches principales.
  delete from public.priorites_du_jour where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.formations where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.echeances_pro where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.trajets where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.depenses where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.transactions where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.offres where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats_comptes_rendus where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.taches where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats_avenants where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_proposes where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.activites where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.annonces_pige where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.appels_sans_accord where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_proprietaires where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.projets_acquereurs where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.projets_vendeurs where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_photos where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_prix where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.contacts where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.campagnes where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.zone_biens where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.zones where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;

  perform set_config('immocrm.historique', '', true);
  -- L'historique en dernier : celui des contacts est déjà parti avec eux. Ses lignes ne sont
  -- pas des fiches : elles n'entrent pas dans le total affiché.
  delete from public.historique where user_id = compte;

  return total;
end;
$$;

