-- 0045_rappels_hygiene_donnees
-- Rappels et hygiène des données (étape 4.6).
--   1. Rappel du matin par courriel, sans ouvrir l'application :
--      - table « rappel_matin » (une ligne par compte) : activé ou non, heure choisie, adresse
--        du site (pour le lien du courriel), adresse de la fonction d'envoi, état du dernier
--        envoi ; un essai se demande en notant « essai_demande_le » ;
--      - extensions pg_cron (tâche planifiée) et pg_net (appel de la fonction d'envoi) ;
--      - toutes les 5 minutes, « prive.declencher_rappels_matin » repère les comptes dont
--        l'heure est venue (ou qui demandent un essai), tire un jeton à usage unique valable
--        10 minutes (schéma privé, jamais exposé) et appelle la fonction Supabase
--        « rappel-matin » avec ce seul jeton ;
--      - « preparer_rappel_matin » (réservée au rôle service_role, donc à la fonction
--        d'envoi) échange le jeton contre le résumé de l'écran Aujourd'hui : heures et
--        catégories des rendez-vous, nombres de relances, de tâches et d'alertes urgentes,
--        sans aucun nom, titre, motif ni coordonnée ; « noter_rappel_matin » consigne le
--        résultat de l'envoi.
--   2. Fiches inactives (RGPD, repère CNIL : 3 ans après le dernier contact pour un
--      prospect) :
--      - réglages : durée d'inactivité (36 mois par défaut) et date du dernier tri (alerte
--        trimestrielle) ;
--      - colonne « contacts.anonymise_le » ;
--      - fonction « fiches_inactives » : les fiches sans échange depuis la date donnée, avec
--        ou sans vente (les clients ayant une vente sont traités à part) ;
--      - fonction « anonymiser_contact » : efface l'identité, les coordonnées et les textes
--        libres de la fiche et de ce qui s'y rattache, garde les dates, rôles, source,
--        température, étapes et montants (les statistiques ne bougent pas). Refusée pour un
--        client dont une vente est en cours ou a moins de 5 ans.
--      Rien n'est jamais supprimé ni anonymisé automatiquement.
--   3. Fonction « usage_supabase » : taille de la base et place occupée par les fichiers.
--   4. « vider_donnees_test » ne change pas : le rappel du matin est un réglage.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- 1. Table « rappel_matin »
-- ---------------------------------------------------------------------------
create table public.rappel_matin (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  actif boolean not null default false,
  -- Heure de Paris, de 5 h à 11 h 45, par quart d'heure.
  heure time not null default '07:30'
    constraint rappel_matin_heure_matin check (
      heure between '05:00' and '11:45'
      and extract(minute from heure)::integer % 15 = 0
      and extract(second from heure) = 0
    ),
  -- Adresse publique du site, pour le lien « Ouvrir ImmoCRM » du courriel.
  adresse_site text not null default ''
    constraint rappel_matin_adresse_site_format
      check (adresse_site = '' or (adresse_site ~ '^https?://\S+$' and char_length(adresse_site) <= 300)),
  -- Adresse de la fonction d'envoi, sur le projet Supabase lui-même et nulle part ailleurs.
  adresse_fonction text not null default ''
    constraint rappel_matin_adresse_fonction_format
      check (adresse_fonction = '' or adresse_fonction ~ '^https://[a-z0-9]{10,40}\.supabase\.co/functions/v1/rappel-matin$'),
  -- Un essai demandé depuis Réglages : il part dans les 5 minutes.
  essai_demande_le timestamptz,
  -- Jour (heure de Paris) du dernier rappel planifié parti : un seul par jour.
  dernier_envoi_le date,
  -- Dernier envoi tenté (planifié ou essai) et son résultat : vide si tout s'est bien passé.
  dernier_essai_le timestamptz,
  derniere_erreur text not null default ''
    constraint rappel_matin_erreur_longueur check (char_length(derniere_erreur) <= 500),

  constraint rappel_matin_une_ligne_par_utilisateur unique (user_id)
);

comment on table public.rappel_matin is
  'Rappel du matin par courriel : activé ou non, heure choisie, état du dernier envoi. Une ligne par compte.';
comment on column public.rappel_matin.heure is
  'Heure d''envoi, heure de Paris (de 5 h à 11 h 45, par quart d''heure).';
comment on column public.rappel_matin.adresse_fonction is
  'Adresse de la fonction Supabase « rappel-matin » du projet, notée par l''application à l''activation.';
comment on column public.rappel_matin.essai_demande_le is
  'Essai demandé depuis Réglages : le courriel part dans les 5 minutes, puis la date s''efface.';
comment on column public.rappel_matin.dernier_envoi_le is
  'Jour (heure de Paris) du dernier rappel planifié : un seul par jour.';
comment on column public.rappel_matin.derniere_erreur is
  'Explication du dernier échec d''envoi, en français ; vide si le dernier envoi a réussi.';

create trigger rappel_matin_maj_updated_at
  before update on public.rappel_matin
  for each row execute function public.maj_updated_at();

revoke all on table public.rappel_matin from public, anon, authenticated;
grant select, insert, update on table public.rappel_matin to authenticated;

alter table public.rappel_matin enable row level security;

create policy rappel_matin_lecture_proprietaire on public.rappel_matin
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy rappel_matin_creation_proprietaire on public.rappel_matin
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy rappel_matin_modification_proprietaire on public.rappel_matin
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Jetons à usage unique (schéma privé, jamais exposé à l'application).
-- ---------------------------------------------------------------------------
create table prive.rappel_matin_jetons (
  jeton text primary key
    constraint rappel_matin_jetons_format check (jeton ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  essai boolean not null default false,
  cree_le timestamptz not null default now(),
  expire_le timestamptz not null default now() + interval '10 minutes',
  -- Le résumé a été lu : le jeton ne sert plus qu'à noter le résultat de l'envoi.
  utilise_le timestamptz
);

comment on table prive.rappel_matin_jetons is
  'Jetons à usage unique du rappel du matin : tirés par la tâche planifiée, consommés par la fonction d''envoi.';

revoke all on table prive.rappel_matin_jetons from public, anon, authenticated;
alter table prive.rappel_matin_jetons enable row level security;

-- ---------------------------------------------------------------------------
-- Le déclenchement, toutes les 5 minutes. Un rappel planifié part si l'heure choisie est
-- passée depuis moins de 2 heures et qu'aucun n'est parti ce jour-là : une coupure de
-- quelques minutes ne le fait pas manquer, et il n'arrive jamais l'après-midi.
-- ---------------------------------------------------------------------------
create or replace function prive.declencher_rappels_matin()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  paris timestamp := now() at time zone 'Europe/Paris';
  jour date := (now() at time zone 'Europe/Paris')::date;
  r public.rappel_matin;
  planifie boolean;
  jeton text;
  nb integer := 0;
begin
  -- Les jetons expirés ne servent plus à rien.
  delete from prive.rappel_matin_jetons where expire_le < now() - interval '1 hour';

  for r in
    select * from public.rappel_matin
    where adresse_fonction <> ''
      and (
        (actif
          and paris::time >= heure
          and paris::time < heure + interval '2 hours'
          and (dernier_envoi_le is null or dernier_envoi_le < jour))
        or (essai_demande_le is not null and essai_demande_le > now() - interval '1 hour')
      )
    for update skip locked
  loop
    planifie := r.actif
      and paris::time >= r.heure
      and paris::time < r.heure + interval '2 hours'
      and (r.dernier_envoi_le is null or r.dernier_envoi_le < jour);
    jeton := encode(extensions.gen_random_bytes(32), 'hex');

    insert into prive.rappel_matin_jetons (jeton, user_id, essai)
    values (jeton, r.user_id, not planifie);

    -- La fonction efface ce message si l'envoi réussit ; s'il reste, elle n'a pas répondu.
    update public.rappel_matin
      set dernier_envoi_le = case when planifie then jour else dernier_envoi_le end,
          essai_demande_le = null,
          dernier_essai_le = now(),
          derniere_erreur = 'La fonction d''envoi n''a pas répondu : vérifiez qu''elle est bien déployée sur ce projet.'
      where id = r.id;

    perform net.http_post(
      url := r.adresse_fonction,
      body := jsonb_build_object('jeton', jeton),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 20000
    );
    nb := nb + 1;
  end loop;

  -- Un essai trop ancien (fonction absente pendant plus d'une heure) est abandonné.
  update public.rappel_matin
    set essai_demande_le = null
    where essai_demande_le is not null and essai_demande_le <= now() - interval '1 hour';

  return nb;
end;
$$;

comment on function prive.declencher_rappels_matin() is
  'Tâche planifiée (toutes les 5 minutes) : appelle la fonction d''envoi pour chaque rappel du matin dû ou essai demandé.';

revoke all on function prive.declencher_rappels_matin() from public, anon, authenticated;

-- La tâche planifiée (remplacée si elle existe déjà).
select cron.schedule('rappel-matin', '*/5 * * * *', 'select prive.declencher_rappels_matin()');

-- ---------------------------------------------------------------------------
-- Le résumé du matin, pour la fonction d'envoi. Les comptes et les alertes reprennent les
-- règles de l'écran Aujourd'hui :
--   - rendez-vous : tâches à faire aujourd'hui avec une heure (heure, catégorie, durée) ;
--   - relances : relances à faire en retard, ou d'aujourd'hui sans heure ;
--   - tâches : les autres tâches à faire en retard, ou d'aujourd'hui sans heure ;
--   - alertes urgentes : celles dont l'échéance est dépassée (mandat échu, échéance d'une
--     vente, étape de mise en vente, vendeur sans nouvelles depuis plus de 15 jours, projet
--     sans activité depuis plus de 15 jours, échéance professionnelle), moins celles
--     traitées ou reportées depuis l'écran.
-- Aucun nom, titre, motif, adresse ni coordonnée : le courriel ne doit rien révéler.
-- ---------------------------------------------------------------------------
create or replace function public.preparer_rappel_matin(p_jeton text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  j prive.rappel_matin_jetons;
  r public.rappel_matin;
  jour date := (now() at time zone 'Europe/Paris')::date;
  destinataire text;
  rendez_vous jsonb;
  relances integer;
  taches integer;
  urgentes integer := 0;
  nb integer;
  masquees text[];
begin
  if p_jeton is null or p_jeton !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  update prive.rappel_matin_jetons
    set utilise_le = now()
    where jeton = p_jeton and utilise_le is null and expire_le > now()
    returning * into j;
  if not found then
    return null;
  end if;

  select * into r from public.rappel_matin where user_id = j.user_id;
  select u.email into destinataire from auth.users u where u.id = j.user_id;
  if r.id is null or destinataire is null then
    return null;
  end if;

  -- Les fonctions de l'écran Aujourd'hui lisent le compte de la session : on le leur donne.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', j.user_id, 'role', 'authenticated')::text, true);

  select coalesce(jsonb_agg(jsonb_build_object(
           'heure', to_char(t.heure, 'HH24:MI'),
           'categorie', t.categorie,
           'duree', t.duree) order by t.heure), '[]'::jsonb)
    into rendez_vous
  from public.taches t
  where t.user_id = j.user_id and t.archived_at is null and t.etat = 'a_faire'
    and t.echeance = jour and t.heure is not null;

  select count(*) filter (where t.categorie = 'relance'),
         count(*) filter (where t.categorie <> 'relance')
    into relances, taches
  from public.taches t
  where t.user_id = j.user_id and t.archived_at is null and t.etat = 'a_faire'
    and (t.echeance < jour or (t.echeance = jour and t.heure is null));

  -- Alertes urgentes : échéance dépassée, et non masquée depuis l'écran Aujourd'hui.
  masquees := array(
    select a.cle from public.alertes_reportees a
    where a.user_id = j.user_id and a.jusqu_au > jour);

  select count(*) into nb from public.mandats_a_echeance(jour, 1000) m
    where m.jours < 0 and not ('echeance_echu-' || m.mandat_id) = any (masquees);
  urgentes := urgentes + nb;

  select count(*) into nb from public.transactions_echeances_proches(jour, 7, 1000) e
    where e.jours < 0 and not ('vente-' || e.echeance_id) = any (masquees);
  urgentes := urgentes + nb;

  select count(*) into nb from public.mandats_checklist_en_retard(jour, 1000) c
    where c.premiere_echeance < jour and not ('checklist-' || c.mandat_id) = any (masquees);
  urgentes := urgentes + nb;

  select count(*) into nb from public.mandats_sans_nouvelles(jour, 15, 1000) s
    where jour - s.sans_nouvelles_depuis > 15 and not ('nouvelles-' || s.mandat_id) = any (masquees);
  urgentes := urgentes + nb;

  select count(*) into nb from public.projets_sans_activite(jour, 15, 1000) p
    where jour - p.calme_depuis > 15 and not ('projet-' || p.projet_id) = any (masquees);
  urgentes := urgentes + nb;

  select count(*) into nb from public.echeances_pro e
    where e.user_id = j.user_id and e.archived_at is null and e.fin_le < jour
      and not ('echeance_pro_depassee-' || e.id) = any (masquees);
  urgentes := urgentes + nb;

  return jsonb_build_object(
    'destinataire', destinataire,
    'adresse_site', r.adresse_site,
    'jour', jour,
    'essai', j.essai,
    'rendez_vous', rendez_vous,
    'relances', relances,
    'taches', taches,
    'alertes_urgentes', urgentes
  );
end;
$$;

comment on function public.preparer_rappel_matin(text) is
  'Résumé de l''écran Aujourd''hui (sans aucun détail confidentiel) contre un jeton à usage unique. Réservée à la fonction Supabase « rappel-matin ».';

revoke all on function public.preparer_rappel_matin(text) from public, anon, authenticated;
grant execute on function public.preparer_rappel_matin(text) to service_role;

-- Le résultat de l'envoi : vide si tout s'est bien passé, sinon l'explication.
create or replace function public.noter_rappel_matin(p_jeton text, p_erreur text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  j prive.rappel_matin_jetons;
begin
  if p_jeton is null or p_jeton !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  delete from prive.rappel_matin_jetons
    where jeton = p_jeton and utilise_le is not null and expire_le > now()
    returning * into j;
  if not found then
    return false;
  end if;

  update public.rappel_matin
    set derniere_erreur = left(coalesce(btrim(p_erreur), ''), 500),
        dernier_essai_le = now()
    where user_id = j.user_id;
  return true;
end;
$$;

comment on function public.noter_rappel_matin(text, text) is
  'Consigne le résultat d''un envoi du rappel du matin. Réservée à la fonction Supabase « rappel-matin ».';

revoke all on function public.noter_rappel_matin(text, text) from public, anon, authenticated;
grant execute on function public.noter_rappel_matin(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Fiches inactives
-- ---------------------------------------------------------------------------
alter table public.reglages
  add column inactives_mois smallint not null default 36
    constraint reglages_inactives_mois_plausible check (inactives_mois between 6 and 120),
  add column tri_inactives_le date;

comment on column public.reglages.inactives_mois is
  'Fiches inactives : durée sans échange, en mois, au-delà de laquelle une fiche est listée (36 : repère CNIL pour un prospect).';
comment on column public.reglages.tri_inactives_le is
  'Dernier tri des fiches inactives : l''écran Aujourd''hui le rappelle chaque trimestre.';

alter table public.contacts
  add column anonymise_le timestamptz;

comment on column public.contacts.anonymise_le is
  'Fiche anonymisée (droit à l''oubli, fiches inactives) : identité, coordonnées et textes libres effacés.';

-- Les clients ayant une vente sont traités à part : une vente en cours, ou close depuis
-- moins de 5 ans (obligations de conservation, lutte contre le blanchiment), protège la fiche.
create or replace function public.contact_ventes(p_id uuid)
returns table (nombre integer, en_cours boolean, derniere_le date)
language sql
stable
set search_path = ''
as $$
  select
    count(*)::integer,
    coalesce(bool_or(t.etat = 'en_cours'), false),
    max(coalesce(t.acte_le, t.honoraires_encaisses_le, t.etape_le))
  from public.transactions t
  where t.etat <> 'annulee'
    and (
      t.notaire_vendeur_id = p_id
      or t.notaire_acquereur_id = p_id
      or t.projet_vendeur_id in (select pv.id from public.projets_vendeurs pv where pv.contact_id = p_id)
      or t.projet_acquereur_id in (select pa.id from public.projets_acquereurs pa where pa.contact_id = p_id)
    );
$$;

comment on function public.contact_ventes(uuid) is
  'Ventes (non annulées) auxquelles un contact a pris part : nombre, une en cours, date de la dernière.';

revoke all on function public.contact_ventes(uuid) from public, anon;
grant execute on function public.contact_ventes(uuid) to authenticated;

-- Les fiches sans échange depuis la date donnée (dernier contact strictement avant),
-- ni anonymisées ni fusionnées, archivées comprises, les plus anciennes d'abord.
create or replace function public.fiches_inactives(p_avant date, p_limite integer default 200)
returns table (
  id uuid,
  type text,
  civilite text,
  prenom text,
  nom text,
  raison_sociale text,
  roles text[],
  source text,
  dernier_contact_le date,
  prochaine_action_le date,
  archived_at timestamptz,
  ventes integer,
  vente_en_cours boolean,
  derniere_vente_le date,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  select
    c.id, c.type, c.civilite, c.prenom, c.nom, c.raison_sociale, c.roles, c.source,
    c.dernier_contact_le, c.prochaine_action_le, c.archived_at,
    v.nombre, v.en_cours, v.derniere_le,
    count(*) over ()
  from public.contacts c
  cross join lateral public.contact_ventes(c.id) v
  where c.anonymise_le is null
    and c.fusionne_dans_id is null
    and c.dernier_contact_le < p_avant
  order by c.dernier_contact_le, c.nom_tri, c.id
  limit greatest(1, least(coalesce(p_limite, 200), 500));
$$;

comment on function public.fiches_inactives(date, integer) is
  'Fiches sans échange depuis la date donnée (purge RGPD), avec leurs ventes : jamais rien de supprimé automatiquement.';

revoke all on function public.fiches_inactives(date, integer) from public, anon;
grant execute on function public.fiches_inactives(date, integer) to authenticated;

-- Anonymiser une fiche : sous les règles d'accès du compte connecté.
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

  -- Ce qui s'y rattache : textes libres effacés, dates, types et montants gardés.
  update public.activites
    set compte_rendu = '', visite_points_positifs = '', visite_points_negatifs = '',
        porte_numero = ''
    where contact_id = any (fiches);

  update public.taches
    set titre = 'Tâche d''une fiche anonymisée', motif = '', lieu = ''
    where contact_id = any (fiches);
  update public.taches
    set etat = 'annulee', cloturee_le = now()
    where contact_id = any (fiches) and etat = 'a_faire';

  update public.appels_sans_accord
    set telephone = '', detail = case when motif = 'autre' then 'Anonymisé.' else '' end
    where contact_id = any (fiches);

  update public.projets_vendeurs
    set notes = '', motif_perte_detail = ''
    where contact_id = any (fiches);
  update public.projets_acquereurs
    set notes = '', motif_perte_detail = ''
    where contact_id = any (fiches);
  update public.offres o
    set details = ''
    from public.projets_acquereurs pa
    where pa.id = o.projet_acquereur_id and pa.contact_id = any (fiches);
  update public.mandats_comptes_rendus cr
    set texte = 'Compte rendu effacé (fiche anonymisée).'
    from public.mandats m
    join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
    where m.id = cr.mandat_id and pv.contact_id = any (fiches);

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

comment on function public.anonymiser_contact(uuid) is
  'Anonymise une fiche (et celles fusionnées dans elle) : identité, coordonnées et textes libres effacés, statistiques gardées.';

revoke all on function public.anonymiser_contact(uuid) from public, anon;
grant execute on function public.anonymiser_contact(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Usage de Supabase : taille de la base et place occupée par les fichiers du compte.
-- S'exécute avec les droits du compte connecté.
-- ---------------------------------------------------------------------------
create or replace function public.usage_supabase()
returns table (base_octets bigint, fichiers bigint, fichiers_octets bigint)
language sql
stable
set search_path = ''
as $$
  select
    pg_catalog.pg_database_size(pg_catalog.current_database()),
    (select count(*) from storage.objects o),
    (select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint from storage.objects o);
$$;

comment on function public.usage_supabase() is
  'Taille de la base et nombre et poids des fichiers stockés par le compte connecté, en octets.';

revoke all on function public.usage_supabase() from public, anon;
grant execute on function public.usage_supabase() to authenticated;
