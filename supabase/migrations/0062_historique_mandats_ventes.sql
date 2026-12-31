-- Historique des mandats, des ventes, des tâches, de la prospection et de la gestion (étape J.3 ;
-- lignes 21 à 33, 35, 37, 44 à 46, 49, 53 à 55 et 57 de docs/historique.md).
--
-- Le déclencheur commun de la migration 0060, noter_historique, est complété puis branché sur
-- treize tables. Rien n'est ajouté pour les fiches déjà présentes : leur historique commence à
-- leur prochain changement. Aucune donnée existante n'est modifiée.
--
-- Un réglage de plus, limité à une opération comme les deux de 0060 :
--   immocrm.activite : l'appel du journal qui accompagne une réponse de pige.
-- ATTENTION : toute migration qui recrée pige_noter_appel doit reprendre ses deux lignes
-- « set_config('immocrm… ». supabase/tests/historique.sql le vérifie.
--
-- Aucune colonne de texte libre n'est notée avec une personne : prive.historique_sans_texte ne
-- change pas. Les notes, dont celle de la vigilance sur l'origine des fonds, ne sont pas suivies.

-- ---------------------------------------------------------------------------
-- 1. Trois règles propres à ces tables, hors de portée de l'application (schéma prive)
-- ---------------------------------------------------------------------------
-- Ce changement est-il déjà gardé ailleurs ?
--   - Avenant : lui seul modifie les dates ou les honoraires d'un mandat par un déclencheur
--     (profondeur 2 et plus), et il garde ces changements.
--   - Date du prêt ou de l'acte : elle existe sur la vente et dans son échéancier, qui se
--     recopient. Elle est notée sur la vente tant que l'échéancier ne la porte pas, puis sur
--     l'échéancier. Bout à bout, les deux suites donnent toutes les dates, une fois chacune.
create function prive.historique_deja_note(
  p_objet text, p_champ text, p_avant jsonb, p_apres jsonb, p_profondeur integer
)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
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

-- Un tri des fiches inactives : les fiches anonymisées depuis le précédent, et celles qui
-- restent (mêmes conditions que la fonction fiches_inactives). Le précédent est le dernier tri
-- noté ; à défaut, le jour gardé dans les réglages.
create function prive.historique_tri(p_compte uuid, p_reglages jsonb, p_ancien jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_depuis timestamptz;
  v_avant date := ((now() at time zone 'Europe/Paris')::date
    - make_interval(months => (p_reglages ->> 'inactives_mois')::integer))::date;
  v_anonymisees integer;
  v_restantes integer;
begin
  select max(change_le) into v_depuis from public.historique
    where user_id = p_compte and objet = 'reglages' and champ = 'tri';
  if v_depuis is null then
    v_depuis := ((p_ancien ->> 'tri_inactives_le')::date + 1)::timestamp at time zone 'Europe/Paris';
  end if;
  -- Une fiche fusionnée est anonymisée avec celle qui l'a absorbée : elle ne compte pas deux fois.
  select count(*) filter (where anonymise_le is not null
           and (v_depuis is null or anonymise_le >= v_depuis)),
         count(*) filter (where anonymise_le is null and dernier_contact_le < v_avant)
    into v_anonymisees, v_restantes
    from public.contacts
    where user_id = p_compte and fusionne_dans_id is null;
  return jsonb_build_object('tri_inactives_le', p_reglages -> 'tri_inactives_le',
    'anonymisees', v_anonymisees, 'restantes', v_restantes);
end;
$$;

revoke all on function prive.historique_deja_note(text, text, jsonb, jsonb, integer)
  from public, anon, authenticated;
revoke all on function prive.historique_tri(uuid, jsonb, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Le déclencheur commun, complété (texte de la migration 0060)
-- ---------------------------------------------------------------------------
-- En plus de 0060 : les changements déjà gardés ailleurs, l'origine d'une date recopiée dans
-- l'échéancier, la personne d'une alerte ('cle' en premier argument), l'appel du journal et les
-- chiffres d'un tri.
create or replace function public.noter_historique()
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
  v_origine_champ text;
  v_contact uuid;
  v_contact_champ uuid;
  v_activite uuid;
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
    -- Déjà porté par un avenant, ou par l'autre copie d'une date de vente (migration 0062).
    if prive.historique_deja_note(tg_table_name, v_champ, v_avant, v_apres, pg_trigger_depth()) then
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
        -- Une clé d'alerte (« contact-<identifiant> », « vente-… ») ne désigne pas toujours
        -- une personne.
        v_contact := case
          when tg_argv[0] = 'cle' then
            substring(v_apres ->> 'cle' from '^contact-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$')
          else v_apres ->> split_part(tg_argv[0], '>', 1)
        end::uuid;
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
    v_origine_champ := coalesce(v_origine, 'fiche');
    v_contact_champ := v_contact;
    v_activite := null;

    -- Date du prêt ou de l'acte changée sur la fiche vente : l'échéancier la recopie, mais le
    -- report est le vôtre. Seule la vente modifie ces deux dates par un déclencheur.
    if tg_table_name = 'transactions_echeances' and v_champ = 'echeance_le' and tg_op = 'UPDATE'
       and v_apres ->> 'nature' in ('obtention_pret', 'acte') then
      v_origine_champ := coalesce(nullif(current_setting('immocrm.origine', true), ''), 'fiche');
    end if;

    if tg_table_name = 'annonces_pige' then
      if v_champ <> 'appel' then
        -- Le prix et le retrait parlent de l'annonce, qui reste quand la personne est supprimée.
        v_contact_champ := null;
      elsif v_avant -> 'appels' is distinct from v_apres -> 'appels' then
        v_activite := nullif(current_setting('immocrm.activite', true), '')::uuid;
      end if;
    end if;

    if tg_table_name = 'reglages' and v_champ = 'tri' then
      v_ancienne := case when v_ancienne <> 'null'
        then jsonb_build_object('tri_inactives_le', v_ancienne) end;
      v_nouvelle := prive.historique_tri(new.user_id, v_apres, v_ancienne);
    end if;

    if v_genre = 'evenement' then
      insert into public.historique
        (user_id, objet, objet_id, champ, genre, ancienne, nouvelle, origine, contact_id,
         activite_id)
      values
        (new.user_id, tg_table_name, coalesce((v_apres ->> 'id')::uuid, new.user_id), v_champ,
         v_genre, v_ancienne, v_nouvelle, v_origine_champ, v_contact_champ, v_activite);
    else
      -- La ligne du jour garde sa première ancienne valeur.
      insert into public.historique as h
        (user_id, objet, objet_id, champ, genre, ancienne, nouvelle, origine, contact_id,
         activite_id)
      values
        (new.user_id, tg_table_name, coalesce((v_apres ->> 'id')::uuid, new.user_id), v_champ,
         v_genre, v_ancienne, v_nouvelle, v_origine_champ, v_contact_champ, v_activite)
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

revoke all on function public.noter_historique() from public, anon, authenticated;

-- Appel de pige (texte de la migration 0040) : la réponse notée est reliée à l'appel du journal.
create or replace function public.pige_noter_appel(
  p_annonce uuid,
  p_reponse text,
  p_rappel_le date default null,
  p_compte_rendu text default ''
)
returns public.annonces_pige
language plpgsql
set search_path = ''
as $$
declare
  annonce public.annonces_pige;
  personne public.contacts;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  rappel date := p_rappel_le;
  v_activite uuid;
begin
  select * into annonce from public.annonces_pige a
  where a.id = p_annonce and a.archived_at is null;
  if annonce.id is null then
    raise exception 'Cette annonce n''existe plus.' using errcode = 'P0002';
  end if;
  if p_reponse is null or p_reponse not in (
    'sans_reponse', 'a_rappeler', 'rendez_vous', 'pas_interesse', 'refus_agence', 'deja_vendu'
  ) then
    raise exception 'Choisissez la réponse obtenue.' using errcode = '22023';
  end if;
  if annonce.contact_id is null then
    raise exception 'Appel bloqué : créez d''abord la fiche du vendeur, qui porte son accord pour être appelé.'
      using errcode = 'P0001';
  end if;
  select * into personne from public.contacts c
  where c.id = annonce.contact_id and c.archived_at is null;
  if personne.id is null then
    raise exception 'La fiche du vendeur n''existe plus.' using errcode = 'P0002';
  end if;
  if personne.opposition_demarchage then
    raise exception 'Appel bloqué : ce vendeur s''oppose au démarchage. La pige ne peut pas l''appeler.'
      using errcode = 'P0001';
  end if;
  if personne.accord_appel <> 'oui' and not exists (
    select 1 from public.appels_sans_accord s
    where s.contact_id = personne.id and s.archived_at is null
      and (s.created_at at time zone 'Europe/Paris')::date = aujourdhui
  ) then
    raise exception 'Appel bloqué : aucun accord enregistré pour appeler ce vendeur. Notez son accord sur sa fiche, ou le motif de cet appel.'
      using errcode = 'P0001';
  end if;
  if p_reponse in ('pas_interesse', 'refus_agence', 'deja_vendu') then
    rappel := null;
  end if;
  if rappel is not null and rappel < aujourdhui then
    raise exception 'La date de rappel ne peut pas être passée.' using errcode = '22023';
  end if;

  insert into public.activites (
    user_id, type, resultat, compte_rendu, contact_id, campagne_id, annonce_id
  ) values (
    annonce.user_id,
    'appel',
    case p_reponse
      when 'sans_reponse' then 'pas_de_reponse'
      when 'a_rappeler' then 'rappeler'
      else 'joint'
    end,
    left(coalesce(btrim(p_compte_rendu), ''), 5000),
    personne.id,
    annonce.campagne_id,
    annonce.id
  )
  returning id into v_activite;

  -- L'historique : relie la réponse à cet appel du journal.
  perform set_config('immocrm.activite', v_activite::text, true);

  update public.annonces_pige a set
    premier_appel_le = coalesce(a.premier_appel_le, aujourdhui),
    dernier_appel_le = aujourdhui,
    appels = a.appels + 1,
    reponse = p_reponse,
    rappel_le = rappel
  where a.id = annonce.id
  returning * into annonce;
  perform set_config('immocrm.activite', '', true);

  return annonce;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Mandats et mise en vente
-- ---------------------------------------------------------------------------
-- Sans personne, comme les biens : l'histoire d'un mandat ou d'une vente ne dit rien d'elle.
-- Le prix du mandat est déjà gardé dans biens_prix et dans les avenants.
create trigger a_historique
  after insert or update on public.mandats
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:honoraires:honoraires_montant,honoraires_pourcentage,honoraires_charge',
    'valeur:type',
    'valeur:date_signature',
    'valeur:dates:date_debut,duree_mois,date_fin',
    'valeur:reconduction',
    'valeur:hors_etablissement',
    'valeur:demande_expresse:demande_expresse,demande_expresse_le'
  );

create trigger a_historique
  after insert or update on public.mandats_checklist
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:echeance_le',
    'evenement:faite_le'
  );

-- ---------------------------------------------------------------------------
-- 4. Ventes
-- ---------------------------------------------------------------------------
create trigger a_historique
  after insert or update on public.transactions
  for each row execute function public.noter_historique(
    '', 'creation',
    'evenement:etape:etape,etat',
    'evenement:compromis_prevu_le',
    'evenement:pret_limite_le',
    'evenement:acte_prevu_le',
    'evenement:compromis:compromis_le,notification_le',
    'evenement:sans_pret',
    'evenement:vigilance_fonds_le',
    'valeur:prix_vente',
    'valeur:honoraires_prevus',
    'valeur:honoraires_part',
    'valeur:honoraires_encaissement_prevu_le',
    'valeur:encaissement:honoraires_encaisses,honoraires_encaisses_le'
  );

create trigger a_historique
  after insert or update on public.transactions_echeances
  for each row execute function public.noter_historique(
    '', 'creation',
    'evenement:echeance_le',
    'evenement:faite_le'
  );

create trigger a_historique
  after insert or update on public.transactions_pieces
  for each row execute function public.noter_historique(
    '', 'creation',
    'evenement:recue_le'
  );

-- ---------------------------------------------------------------------------
-- 5. Tâches et alertes
-- ---------------------------------------------------------------------------
-- La création d'une tâche n'est pas notée : sa date d'origine est l'ancienne valeur du premier
-- report.
create trigger a_historique
  after insert or update on public.taches
  for each row execute function public.noter_historique(
    'contact_id', 'sans_creation',
    'evenement:echeance',
    'evenement:etat:etat,cloturee_le'
  );

create trigger a_historique
  after insert or update on public.alertes_reportees
  for each row execute function public.noter_historique(
    'cle', 'creation',
    'evenement:report:jusqu_au,motif:cle'
  );

-- ---------------------------------------------------------------------------
-- 6. Prospection
-- ---------------------------------------------------------------------------
create trigger a_historique
  after insert or update on public.annonces_pige
  for each row execute function public.noter_historique(
    'contact_id', 'creation',
    'evenement:appel:appels,reponse,rappel_le',
    'valeur:prix',
    'evenement:archived_at'
  );

create trigger a_historique
  after insert or update on public.zones
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:contour',
    'evenement:archived_at'
  );

create trigger a_historique
  after insert or update on public.campagnes
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:dates:date_debut,date_fin',
    'valeur:exemplaires',
    'valeur:objectif',
    'evenement:archived_at'
  );

-- ---------------------------------------------------------------------------
-- 7. Gestion et réglages (jamais l'apparence)
-- ---------------------------------------------------------------------------
create trigger a_historique
  after insert or update on public.objectifs
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:honoraires_vises',
    'valeur:honoraire_moyen',
    'valeur:taux_contacts_estimations',
    'valeur:taux_estimations_mandats',
    'valeur:taux_mandats_ventes',
    'valeur:effort_contacts',
    'valeur:effort_appels',
    'valeur:effort_portes',
    'valeur:effort_estimations'
  );

create trigger a_historique
  after insert or update on public.echeances_pro
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:fin_le'
  );

create trigger a_historique
  after insert or update on public.reglages
  for each row execute function public.noter_historique(
    '', 'creation',
    'valeur:relance_chaud',
    'valeur:relance_tiede',
    'valeur:relance_froid',
    'valeur:relance_veille',
    'valeur:automatisations',
    'valeur:inactives_mois',
    'valeur:formation_heures_objectif',
    'evenement:tri:tri_inactives_le'
  );
