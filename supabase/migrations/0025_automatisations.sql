-- 0025_automatisations
-- Moteur d'automatisations de tâches (étape 2.6). Le CRM crée des tâches et des rappels ;
-- il n'envoie jamais rien sans validation. Une règle = un déclencheur, des tâches créées.
--   1. Réglages : colonne « automatisations » (objet JSON) : pour chaque règle, active ou
--      non, et ses délais en jours (ou en mois). Absente : la règle est active, avec ses
--      délais conseillés. Le catalogue des règles est dans src/features/automatisations.
--   2. Tâches : colonnes « automatisation » (la règle qui a créé la tâche, affichée sur la
--      tâche) et « automatisation_cle » (une clé par déclenchement : la même règle déclenchée
--      deux fois par le même événement ne crée pas de doublon).
--   3. Le moteur : fonctions « automatisation_active », « automatisation_delai » et
--      « creer_tache_automatique ». Toute tâche insérée passe par une garde unique : la règle
--      est reconnue (y compris pour les automatismes déjà écrits), et une règle désactivée
--      ne crée rien.
--   4. Les automatismes déjà écrits suivent leurs réglages : compte rendu au vendeur
--      (fréquence), alertes de mandat (deux paliers), échéancier du compromis (prêt, acte).
--      La relance suivante, proposée par l'application, est marquée par « boucler_tache ».
--   5. Nouvelles règles : estimation réalisée (avis de valeur, rappel du vendeur), visite
--      terminée (compte rendu à chaud, rappel de l'acquéreur), acte signé (avis client,
--      recommandation, nouvelles à 6 mois, anniversaire ; vendeur et acquéreur en veille
--      client).
--   6. Une règle réactivée rattrape les tâches qui manquent (compte rendu, checklist,
--      échéancier).
-- Les tâches existantes créées par les automatismes reçoivent la mention de leur règle.
-- Aucune donnée n'est supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Réglages des automatisations.
-- ---------------------------------------------------------------------------
-- Règles connues : leur identifiant est aussi celui du catalogue de l'application.
create or replace function public.regle_automatisation_connue(p_regle text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_regle in (
    'relance_suivante', 'estimation_realisee', 'visite_terminee', 'checklist_mise_en_vente',
    'compte_rendu_vendeur', 'alertes_mandat', 'echeancier_compromis', 'acte_signe',
    'revue_sans_action'
  );
$$;

comment on function public.regle_automatisation_connue(text) is
  'Vrai si l''identifiant désigne une règle du moteur d''automatisations.';

-- Forme attendue : { "<règle>": { "active": booléen, "delais": { "<clé>": entier 0 à 730 } } }.
create or replace function public.automatisations_lisibles(p_valeur jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  regle text;
  contenu jsonb;
  cle text;
  delai jsonb;
begin
  if jsonb_typeof(p_valeur) <> 'object' then
    return false;
  end if;
  for regle, contenu in select * from jsonb_each(p_valeur) loop
    if not public.regle_automatisation_connue(regle) or jsonb_typeof(contenu) <> 'object' then
      return false;
    end if;
    if exists (select 1 from jsonb_object_keys(contenu) k where k not in ('active', 'delais')) then
      return false;
    end if;
    if contenu ? 'active' and jsonb_typeof(contenu -> 'active') <> 'boolean' then
      return false;
    end if;
    if contenu ? 'delais' then
      if jsonb_typeof(contenu -> 'delais') <> 'object' then
        return false;
      end if;
      for cle, delai in select * from jsonb_each(contenu -> 'delais') loop
        if char_length(cle) > 40 or jsonb_typeof(delai) <> 'number'
           or (delai #>> '{}')::numeric <> trunc((delai #>> '{}')::numeric)
           or (delai #>> '{}')::numeric not between 0 and 730 then
          return false;
        end if;
      end loop;
    end if;
  end loop;
  return true;
end;
$$;

comment on function public.automatisations_lisibles(jsonb) is
  'Vérifie la forme des réglages d''automatisations : règles connues, « active » booléen, délais entiers de 0 à 730.';

alter table public.reglages
  add column automatisations jsonb not null default '{}'::jsonb
    constraint reglages_automatisations_lisibles check (public.automatisations_lisibles(automatisations))
    constraint reglages_automatisations_taille check (pg_column_size(automatisations) <= 8192);

comment on column public.reglages.automatisations is
  'Réglages des automatisations : pour chaque règle, active ou non et ses délais. Une règle absente est active, avec ses délais conseillés.';

-- ---------------------------------------------------------------------------
-- 2. La règle qui a créé une tâche, et la clé de son déclenchement.
-- ---------------------------------------------------------------------------
alter table public.taches
  add column automatisation text
    constraint taches_automatisation_connue
      check (automatisation is null or public.regle_automatisation_connue(automatisation)),
  add column automatisation_cle text
    constraint taches_automatisation_cle_longueur check (char_length(automatisation_cle) <= 200),
  add constraint taches_automatisation_cle_avec_regle
    check (automatisation_cle is null or automatisation is not null);

comment on column public.taches.automatisation is
  'Règle d''automatisation qui a créé la tâche (vide : tâche saisie à la main). Affichée sur la tâche.';
comment on column public.taches.automatisation_cle is
  'Clé du déclenchement (règle, événement, tâche prévue) : la même clé ne crée jamais deux tâches.';

create unique index taches_automatisation_cle_unique
  on public.taches (user_id, automatisation_cle)
  where automatisation_cle is not null;

-- Les tâches déjà créées par les automatismes reçoivent la mention de leur règle.
update public.taches set automatisation = 'compte_rendu_vendeur'
where compte_rendu_mandat_id is not null and automatisation is null;
update public.taches set automatisation = 'echeancier_compromis'
where transaction_echeance_id is not null and automatisation is null;
update public.taches set automatisation = 'checklist_mise_en_vente'
where mandat_checklist_id is not null and automatisation is null;

-- ---------------------------------------------------------------------------
-- 3. Le moteur.
-- ---------------------------------------------------------------------------
-- Une règle est active sauf si elle a été désactivée dans Réglages → Automatisations.
create or replace function public.automatisation_active(p_user uuid, p_regle text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select (r.automatisations -> p_regle -> 'active') is distinct from 'false'::jsonb
     from public.reglages r
     where r.user_id = p_user),
    true
  );
$$;

comment on function public.automatisation_active(uuid, text) is
  'Vrai si la règle d''automatisation est active pour ce compte (active par défaut).';

revoke all on function public.automatisation_active(uuid, text) from public, anon;
grant execute on function public.automatisation_active(uuid, text) to authenticated;

-- Le délai réglé (en jours, ou en mois pour les délais exprimés ainsi), sinon le délai conseillé.
create or replace function public.automatisation_delai(
  p_user uuid,
  p_regle text,
  p_cle text,
  p_defaut integer
)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select case
              when jsonb_typeof(r.automatisations -> p_regle -> 'delais' -> p_cle) = 'number'
              then (r.automatisations -> p_regle -> 'delais' ->> p_cle)::numeric::integer
            end
     from public.reglages r
     where r.user_id = p_user),
    p_defaut
  );
$$;

comment on function public.automatisation_delai(uuid, text, text, integer) is
  'Délai réglé pour une règle d''automatisation (jours ou mois), sinon le délai conseillé donné.';

revoke all on function public.automatisation_delai(uuid, text, text, integer) from public, anon;
grant execute on function public.automatisation_delai(uuid, text, text, integer) to authenticated;

-- Crée une tâche au nom d'une règle. Une clé déjà utilisée ne crée rien (pas de doublon) ;
-- une règle désactivée ne crée rien (garde des tâches, ci-dessous).
create or replace function public.creer_tache_automatique(
  p_user uuid,
  p_regle text,
  p_cle text,
  p_titre text,
  p_motif text,
  p_categorie text,
  p_priorite integer,
  p_echeance date,
  p_contact uuid,
  p_bien uuid default null,
  p_projet_vendeur uuid default null,
  p_projet_acquereur uuid default null
)
returns void
language sql
set search_path = ''
as $$
  insert into public.taches (
    user_id, titre, motif, categorie, priorite, echeance, contact_id, bien_id,
    projet_vendeur_id, projet_acquereur_id, automatisation, automatisation_cle
  )
  values (
    p_user, left(p_titre, 200), left(coalesce(p_motif, ''), 2000), p_categorie, p_priorite,
    p_echeance, p_contact, p_bien, p_projet_vendeur, p_projet_acquereur, p_regle,
    left(p_regle || ':' || p_cle, 200)
  )
  on conflict (user_id, automatisation_cle) where automatisation_cle is not null do nothing;
$$;

comment on function public.creer_tache_automatique(
  uuid, text, text, text, text, text, integer, date, uuid, uuid, uuid, uuid
) is
  'Moteur d''automatisations : crée la tâche d''une règle, sauf si la même clé a déjà servi ou si la règle est désactivée.';

revoke all on function public.creer_tache_automatique(
  uuid, text, text, text, text, text, integer, date, uuid, uuid, uuid, uuid
) from public, anon;
grant execute on function public.creer_tache_automatique(
  uuid, text, text, text, text, text, integer, date, uuid, uuid, uuid, uuid
) to authenticated;

-- La garde unique : toute tâche insérée y passe. Les tâches des automatismes déjà écrits
-- (compte rendu, échéancier, checklist) sont reconnues à leur lien ; une règle désactivée
-- n'en crée aucune.
create or replace function public.taches_automatisation_garder()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.automatisation is null then
    new.automatisation := case
      when new.compte_rendu_mandat_id is not null then 'compte_rendu_vendeur'
      when new.transaction_echeance_id is not null then 'echeancier_compromis'
      when new.mandat_checklist_id is not null then 'checklist_mise_en_vente'
    end;
  end if;
  if new.automatisation is not null
     and not public.automatisation_active(new.user_id, new.automatisation) then
    return null;
  end if;
  return new;
end;
$$;

comment on function public.taches_automatisation_garder() is
  'Déclencheur : reconnaît la règle d''une tâche automatique et n''insère rien si la règle est désactivée.';

revoke all on function public.taches_automatisation_garder() from public, anon, authenticated;

create trigger taches_automatisation_garder
  before insert on public.taches
  for each row execute function public.taches_automatisation_garder();

-- ---------------------------------------------------------------------------
-- 4. Les automatismes déjà écrits suivent leurs réglages.
-- ---------------------------------------------------------------------------
-- Compte rendu au vendeur : la fréquence (15 jours conseillés).
create or replace function public.mandats_suivi_vendeur()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if new.etat = 'actif' and new.archived_at is null
     and (tg_op = 'INSERT' or old.etat <> 'actif' or old.archived_at is not null) then
    perform public.planifier_compte_rendu_vendeur(
      new.id,
      greatest(
        coalesce(new.date_debut, new.date_signature)
          + public.automatisation_delai(new.user_id, 'compte_rendu_vendeur', 'frequence', 15),
        aujourdhui
      )
    );
  elsif tg_op = 'UPDATE' and old.etat = 'actif' and old.archived_at is null
        and (new.etat <> 'actif' or new.archived_at is not null) then
    update public.taches
    set etat = 'annulee', cloturee_le = now()
    where compte_rendu_mandat_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  end if;
  return null;
end;
$$;

create or replace function public.taches_compte_rendu_suivant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.planifier_compte_rendu_vendeur(
    new.compte_rendu_mandat_id,
    (now() at time zone 'Europe/Paris')::date
      + public.automatisation_delai(new.user_id, 'compte_rendu_vendeur', 'frequence', 15)
  );
  return null;
end;
$$;

comment on function public.taches_compte_rendu_suivant() is
  'Déclencheur : la tâche de compte rendu close, la suivante est créée après la fréquence réglée (15 jours conseillés) tant que le mandat est actif.';

create or replace function public.envoyer_compte_rendu_vendeur(
  p_mandat uuid,
  p_canal text,
  p_texte text,
  p_depuis date,
  p_nb_visites integer default 0
)
returns setof public.mandats_comptes_rendus
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
  vendeur uuid;
  activite uuid;
  texte text := btrim(coalesce(p_texte, ''));
begin
  if p_canal is null or p_canal not in ('sms', 'courriel', 'autre') then
    raise exception 'Choisissez par où le compte rendu est parti : SMS, courriel ou autre.'
      using errcode = '22023';
  end if;
  if texte = '' then
    raise exception 'Le compte rendu est vide.' using errcode = '22023';
  end if;

  select * into m
  from public.mandats
  where id = p_mandat and archived_at is null
  for update;
  if not found then
    raise exception 'Mandat introuvable.' using errcode = 'P0002';
  end if;
  if m.etat <> 'actif' then
    raise exception 'Ce mandat est terminé : il n''y a plus de compte rendu à envoyer.'
      using errcode = '23514';
  end if;

  select contact_id into vendeur
  from public.projets_vendeurs
  where id = m.projet_vendeur_id;

  -- 1. L'envoi entre au journal du vendeur, du bien et du projet.
  insert into public.activites (
    user_id, type, compte_rendu, contact_id, bien_id, projet_vendeur_id
  )
  values (
    m.user_id,
    case p_canal when 'sms' then 'sms' when 'courriel' then 'courriel' else 'autre' end,
    left('Compte rendu au vendeur envoyé.' || chr(10) || chr(10) || texte, 5000),
    vendeur,
    m.bien_id,
    m.projet_vendeur_id
  )
  returning id into activite;

  -- 2. La tâche de compte rendu est faite ; la suivante suit la fréquence réglée
  -- (déclencheur). Sans tâche à faire, la suivante est créée directement.
  update public.taches
  set etat = 'faite', cloturee_le = now()
  where compte_rendu_mandat_id = m.id and user_id = m.user_id
    and etat = 'a_faire' and archived_at is null;
  if not found then
    perform public.planifier_compte_rendu_vendeur(
      m.id,
      (now() at time zone 'Europe/Paris')::date
        + public.automatisation_delai(m.user_id, 'compte_rendu_vendeur', 'frequence', 15)
    );
  end if;

  -- 3. Le compte rendu rejoint la liste de ceux envoyés au vendeur.
  return query
  insert into public.mandats_comptes_rendus (
    user_id, mandat_id, canal, texte, depuis, nb_visites, activite_id
  )
  values (
    m.user_id, m.id, p_canal, left(texte, 5000), coalesce(p_depuis, m.date_signature),
    greatest(coalesce(p_nb_visites, 0), 0), activite
  )
  returning *;
end;
$$;

-- Alertes de mandat : deux paliers réglables (30 et 15 jours conseillés). La colonne
-- « premier » dit si le mandat est au premier palier (alerte orange) ou au second (rouge).
drop function public.mandats_a_echeance(date, integer);

create function public.mandats_a_echeance(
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
  'Écran Aujourd''hui : mandats actifs proches de leur fin, aux deux paliers réglés (30 et 15 jours conseillés) puis échus, sauf avenant signé depuis le début du palier. Rien si la règle est désactivée.';

revoke all on function public.mandats_a_echeance(date, integer) from public, anon, authenticated;
grant execute on function public.mandats_a_echeance(date, integer) to authenticated;

-- Échéancier du compromis : délais du prêt et de l'acte réglables. La fin du délai de
-- rétractation de l'acquéreur (10 jours) est fixée par la loi et ne se règle pas.
create or replace function public.generer_echeancier_transaction(p_transaction uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  t public.transactions;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  fin_retractation date;
begin
  select * into t from public.transactions where id = p_transaction;
  if not found or t.compromis_le is null or t.etat <> 'en_cours' or t.archived_at is not null then
    return;
  end if;
  -- Un échéancier existe déjà : on ne le double pas.
  if exists (
    select 1 from public.transactions_echeances
    where transaction_id = t.id and user_id = t.user_id and archived_at is null
  ) then
    return;
  end if;

  fin_retractation := public.jour_ouvrable(coalesce(t.notification_le, t.compromis_le) + 10);

  insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
  values (
    t.user_id, t.id, 'retractation', 'Fin du délai de rétractation de l''acquéreur',
    fin_retractation,
    -- Déjà passé au financement : le délai est purgé.
    case when t.etape in ('financement', 'acte', 'honoraires')
      then least(greatest(fin_retractation + 1, t.compromis_le), aujourdhui) end
  );

  if not t.sans_pret then
    insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le)
    values (
      t.user_id, t.id, 'depot_pret', 'Dépôt de la demande de prêt',
      public.jour_ouvrable(
        t.compromis_le
          + public.automatisation_delai(t.user_id, 'echeancier_compromis', 'depot_pret', 10)
      )
    );
    insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
    values (
      t.user_id, t.id, 'obtention_pret', 'Obtention du prêt',
      coalesce(
        t.pret_limite_le,
        public.jour_ouvrable(
          t.compromis_le
            + public.automatisation_delai(t.user_id, 'echeancier_compromis', 'obtention_pret', 45)
        )
      ),
      t.accord_pret_le
    );
  end if;

  insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
  values (
    t.user_id, t.id, 'acte', 'Signature de l''acte',
    coalesce(
      t.acte_prevu_le,
      public.jour_ouvrable(
        t.compromis_le + public.automatisation_delai(t.user_id, 'echeancier_compromis', 'acte', 90)
      )
    ),
    t.acte_le
  );
end;
$$;

-- Relance suivante : la prochaine action proposée par la boucle de relance (et acceptée)
-- porte la mention de la règle. Même fonction qu'en 0015, avec un paramètre de plus.
drop function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text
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
end;
$$;

comment on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text
) is
  'Boucle de relance : tâche faite, activité consignée (avec le compte rendu d''une visite et la réaction au bien visité), prochaine action créée (ou refus confirmé), en une seule opération.';

revoke all on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text
) from public, anon;
grant execute on function public.boucler_tache(
  uuid, text, text, text, date, integer, text, text, date, time, text, text, boolean,
  text, text, text, text, text, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Nouvelles règles.
-- ---------------------------------------------------------------------------
-- Estimation réalisée : avis de valeur à J+2, rappel du vendeur à J+7. La clé tient au
-- projet (sinon au bien, sinon au contact) et au jour : la tâche d'estimation cochée et
-- l'estimation notée au journal le même jour ne déclenchent la règle qu'une fois.
create or replace function public.automatiser_estimation(
  p_user uuid,
  p_jour date,
  p_contact uuid,
  p_bien uuid,
  p_projet_vendeur uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  sujet text := coalesce(p_projet_vendeur, p_bien, p_contact)::text;
begin
  if sujet is null then
    return;
  end if;
  perform public.creer_tache_automatique(
    p_user, 'estimation_realisee', sujet || ':' || p_jour || ':avis_valeur',
    'Envoyer l''avis de valeur',
    'Estimation réalisée : rédigez et envoyez l''avis de valeur au vendeur. Rien ne part sans vous.',
    'administratif', 1,
    greatest(p_jour + public.automatisation_delai(p_user, 'estimation_realisee', 'avis_valeur', 2), aujourdhui),
    p_contact, p_bien, p_projet_vendeur
  );
  perform public.creer_tache_automatique(
    p_user, 'estimation_realisee', sujet || ':' || p_jour || ':rappel_vendeur',
    'Rappeler le vendeur après l''estimation',
    'Estimation réalisée : recueillez la réaction du vendeur à l''avis de valeur et proposez le mandat.',
    'relance', 2,
    greatest(p_jour + public.automatisation_delai(p_user, 'estimation_realisee', 'rappel_vendeur', 7), aujourdhui),
    p_contact, p_bien, p_projet_vendeur
  );
end;
$$;

comment on function public.automatiser_estimation(uuid, date, uuid, uuid, uuid) is
  'Règle « Estimation réalisée » : avis de valeur et rappel du vendeur, sans doublon.';

revoke all on function public.automatiser_estimation(uuid, date, uuid, uuid, uuid) from public, anon;
grant execute on function public.automatiser_estimation(uuid, date, uuid, uuid, uuid) to authenticated;

-- Visite terminée : demander le compte rendu à chaud (le jour même), puis rappeler
-- l'acquéreur à J+1. La clé tient à la tâche de visite.
create or replace function public.automatiser_visite(p_tache public.taches)
returns void
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if p_tache.contact_id is null then
    return;
  end if;
  perform public.creer_tache_automatique(
    p_tache.user_id, 'visite_terminee', p_tache.id || ':compte_rendu',
    'Recueillir le compte rendu de la visite',
    'Visite terminée : notez à chaud les points positifs, les points négatifs et l''intérêt de l''acquéreur. Le compte rendu saisi clôt cette tâche.',
    'relance', 1,
    aujourdhui + public.automatisation_delai(p_tache.user_id, 'visite_terminee', 'compte_rendu', 0),
    p_tache.contact_id, p_tache.bien_id, p_tache.projet_vendeur_id, p_tache.projet_acquereur_id
  );
  perform public.creer_tache_automatique(
    p_tache.user_id, 'visite_terminee', p_tache.id || ':rappel_acquereur',
    'Rappeler l''acquéreur après la visite',
    'Visite terminée : rappelez l''acquéreur pour connaître sa décision.',
    'relance', 2,
    aujourdhui + public.automatisation_delai(p_tache.user_id, 'visite_terminee', 'rappel_acquereur', 1),
    p_tache.contact_id, p_tache.bien_id, p_tache.projet_vendeur_id, p_tache.projet_acquereur_id
  );
end;
$$;

comment on function public.automatiser_visite(public.taches) is
  'Règle « Visite terminée » : compte rendu à chaud et rappel de l''acquéreur, sans doublon.';

revoke all on function public.automatiser_visite(public.taches) from public, anon;
grant execute on function public.automatiser_visite(public.taches) to authenticated;

-- Une tâche d'estimation ou de visite est faite : la règle correspondante se déclenche.
create or replace function public.taches_automatiser_faite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.categorie = 'estimation' then
    perform public.automatiser_estimation(
      new.user_id, (now() at time zone 'Europe/Paris')::date, new.contact_id, new.bien_id,
      new.projet_vendeur_id
    );
  elsif new.categorie = 'visite' then
    perform public.automatiser_visite(new);
  end if;
  return null;
end;
$$;

comment on function public.taches_automatiser_faite() is
  'Déclencheur : une tâche d''estimation ou de visite faite déclenche sa règle d''automatisation.';

revoke all on function public.taches_automatiser_faite() from public, anon, authenticated;

create trigger taches_automatiser_faite
  after update of etat on public.taches
  for each row
  when (old.etat = 'a_faire' and new.etat = 'faite' and new.archived_at is null
        and new.categorie in ('estimation', 'visite'))
  execute function public.taches_automatiser_faite();

-- Le journal : une estimation notée le jour même déclenche la règle (une fois par projet) ;
-- le compte rendu d'une visite clôt la demande de compte rendu à chaud.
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

comment on function public.activites_automatiser() is
  'Déclencheur : une estimation au journal déclenche sa règle ; le compte rendu d''une visite clôt la demande de compte rendu à chaud.';

revoke all on function public.activites_automatiser() from public, anon, authenticated;

create trigger activites_automatiser
  after insert on public.activites
  for each row execute function public.activites_automatiser();

-- Acte signé : pour le vendeur et pour l'acquéreur, demande d'avis client (J+7), demande
-- de recommandation (J+30), nouvelles à 6 mois et à la date anniversaire. Le vendeur,
-- l'acquéreur et le co-acquéreur passent en veille client (température « veille », client
-- existant). La clé tient à la vente, au contact et à la suite.
create or replace function public.automatiser_acte(p_transaction public.transactions)
returns void
language plpgsql
set search_path = ''
as $$
declare
  u uuid := p_transaction.user_id;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  acte date := p_transaction.acte_le;
  vendeur uuid;
  acquereur uuid;
  co_acquereur uuid;
  partie record;
begin
  if acte is null or not public.automatisation_active(u, 'acte_signe') then
    return;
  end if;

  select pv.contact_id into vendeur
  from public.projets_vendeurs pv
  where pv.user_id = u and pv.id = coalesce(
    p_transaction.projet_vendeur_id,
    (select m.projet_vendeur_id from public.mandats m
     where m.id = p_transaction.mandat_id and m.user_id = u)
  );
  select pa.contact_id, pa.co_acquereur_id into acquereur, co_acquereur
  from public.projets_acquereurs pa
  where pa.id = p_transaction.projet_acquereur_id and pa.user_id = u;

  for partie in
    select c.id, c.role, c.projet_vendeur, c.projet_acquereur
    from (values
      (vendeur, 'vendeur', p_transaction.projet_vendeur_id, null::uuid),
      (acquereur, 'acquereur', null::uuid, p_transaction.projet_acquereur_id)
    ) as c(id, role, projet_vendeur, projet_acquereur)
    where c.id is not null
  loop
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':avis_client',
      'Demander un avis client',
      'Acte signé : demandez au client de laisser un avis sur votre accompagnement. Le message part de vous, après relecture.',
      'relance', 2,
      greatest(acte + public.automatisation_delai(u, 'acte_signe', 'avis_client', 7), aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':recommandation',
      'Demander une recommandation',
      'Acte signé : demandez au client s''il connaît quelqu''un qui vend ou achète.',
      'relance', 2,
      greatest(acte + public.automatisation_delai(u, 'acte_signe', 'recommandation', 30), aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':nouvelles',
      'Prendre des nouvelles du client',
      'Acte signé : quelques mois après la vente, prenez des nouvelles du client.',
      'relance', 3,
      greatest(
        (acte + make_interval(months => public.automatisation_delai(u, 'acte_signe', 'nouvelles', 6)))::date,
        aujourdhui
      ),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':anniversaire',
      case partie.role
        when 'vendeur' then 'Anniversaire de la vente : prendre des nouvelles'
        else 'Anniversaire de l''achat : prendre des nouvelles'
      end,
      'Acte signé il y a un an : un appel pour l''anniversaire entretient la relation.',
      'relance', 3,
      greatest((acte + interval '1 year')::date, aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
  end loop;

  -- Les clients passent en veille client.
  update public.contacts
  set temperature = 'veille', client_existant = true
  where user_id = u and id in (vendeur, acquereur, co_acquereur)
    and (temperature is distinct from 'veille' or not client_existant);
end;
$$;

comment on function public.automatiser_acte(public.transactions) is
  'Règle « Acte signé » : avis client, recommandation, nouvelles à 6 mois et anniversaire pour le vendeur et l''acquéreur ; les clients passent en veille client. Sans doublon.';

revoke all on function public.automatiser_acte(public.transactions) from public, anon;
grant execute on function public.automatiser_acte(public.transactions) to authenticated;

create or replace function public.transactions_automatiser_acte()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.automatiser_acte(new);
  return null;
end;
$$;

comment on function public.transactions_automatiser_acte() is
  'Déclencheur : l''acte signé déclenche la règle « Acte signé ».';

revoke all on function public.transactions_automatiser_acte() from public, anon, authenticated;

create trigger transactions_automatiser_acte
  after update of acte_le on public.transactions
  for each row
  when (old.acte_le is null and new.acte_le is not null and new.archived_at is null)
  execute function public.transactions_automatiser_acte();

-- ---------------------------------------------------------------------------
-- 6. Une règle réactivée rattrape les tâches qui manquent.
-- ---------------------------------------------------------------------------
create or replace function public.reglages_automatisations_rattraper()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  ligne record;
begin
  if (old.automatisations -> 'compte_rendu_vendeur' -> 'active') = 'false'::jsonb
     and public.automatisation_active(new.user_id, 'compte_rendu_vendeur') then
    for ligne in
      select id, coalesce(date_debut, date_signature) as debut from public.mandats
      where user_id = new.user_id and etat = 'actif' and archived_at is null
    loop
      perform public.planifier_compte_rendu_vendeur(
        ligne.id,
        greatest(
          ligne.debut
            + public.automatisation_delai(new.user_id, 'compte_rendu_vendeur', 'frequence', 15),
          aujourdhui
        )
      );
    end loop;
  end if;

  if (old.automatisations -> 'checklist_mise_en_vente' -> 'active') = 'false'::jsonb
     and public.automatisation_active(new.user_id, 'checklist_mise_en_vente') then
    for ligne in
      select id from public.mandats_checklist
      where user_id = new.user_id and echeance_le is not null and faite_le is null
        and archived_at is null
    loop
      perform public.planifier_tache_checklist(ligne.id);
    end loop;
  end if;

  if (old.automatisations -> 'echeancier_compromis' -> 'active') = 'false'::jsonb
     and public.automatisation_active(new.user_id, 'echeancier_compromis') then
    for ligne in
      select id from public.transactions_echeances
      where user_id = new.user_id and faite_le is null and archived_at is null
    loop
      perform public.planifier_tache_echeance(ligne.id);
    end loop;
  end if;
  return null;
end;
$$;

comment on function public.reglages_automatisations_rattraper() is
  'Déclencheur : une règle réactivée (compte rendu, checklist, échéancier) crée les tâches qui manquent.';

revoke all on function public.reglages_automatisations_rattraper() from public, anon, authenticated;

create trigger reglages_automatisations_rattraper
  after update of automatisations on public.reglages
  for each row
  when (old.automatisations is distinct from new.automatisations)
  execute function public.reglages_automatisations_rattraper();
