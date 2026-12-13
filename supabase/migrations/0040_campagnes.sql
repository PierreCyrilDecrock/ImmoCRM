-- 0040_campagnes
-- Campagnes de prospection (étape 3.6).
--   1. Table « campagnes » : une opération de boitage, de porte-à-porte, d'appels ou de pige,
--      sur une zone facultative, avec ses dates, le support distribué, le nombre
--      d'exemplaires, un objectif et des notes.
--   2. Lien facultatif d'un contact vers la campagne qui l'a fait venir (« campagne_id »).
--   3. Le journal note les portes frappées : une activité « porte_a_porte » porte sa campagne,
--      sa rue (zone), son numéro et son résultat (absent, pas intéressé, à revoir, contact
--      créé). Le compteur de portes du tableau de bord (fonction effort_hebdomadaire) les
--      compte déjà : rien à y changer. Toute activité peut aussi porter sa campagne.
--   4. Table « annonces_pige » : une annonce de particulier repérée (adresse ou secteur,
--      prix, lien, date du premier appel, réponse obtenue, date de rappel). Aucune collecte
--      automatique : chaque annonce est saisie à la main. Aucun numéro de téléphone n'y est
--      enregistré : on n'appelle que la fiche contact du vendeur, avec son accord.
--   5. Fonction « pige_noter_appel » : note un appel sur une annonce (activité au journal et
--      suivi de l'annonce). Elle applique la règle du consentement téléphonique de l'étape
--      1.3 : pas d'appel sans fiche contact, jamais d'appel à une personne opposée au
--      démarchage, et sans accord enregistré, un motif noté le jour même est exigé.
--   6. Fonction « campagnes_bilan » : pour chaque campagne, l'effort fourni (portes, appels,
--      annonces), les contacts rattachés, les rendez-vous de pige, les estimations et les
--      mandats signés de ces contacts.
--   7. Fusion de deux contacts : la campagne et les annonces de la fiche absorbée passent à la
--      fiche gardée.
--   8. « vider_donnees_test » vide aussi les campagnes et les annonces.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Table « campagnes »
-- ---------------------------------------------------------------------------
create table public.campagnes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  nom text not null
    constraint campagnes_nom_renseigne check (btrim(nom) <> '')
    constraint campagnes_nom_longueur check (char_length(nom) <= 160),
  type text not null
    constraint campagnes_type_connu check (type in ('boitage', 'porte_a_porte', 'appels', 'pige')),
  zone_id uuid,
  date_debut date not null default ((now() at time zone 'Europe/Paris')::date),
  date_fin date,
  support text not null default ''
    constraint campagnes_support_longueur check (char_length(support) <= 200),
  exemplaires integer
    constraint campagnes_exemplaires_plausible check (exemplaires between 1 and 1000000),
  objectif text not null default ''
    constraint campagnes_objectif_longueur check (char_length(objectif) <= 500),
  notes text not null default ''
    constraint campagnes_notes_longueur check (char_length(notes) <= 5000),

  constraint campagnes_user_id_id_unique unique (user_id, id),
  constraint campagnes_dates_ordonnees check (date_fin is null or date_fin >= date_debut),
  constraint campagnes_zone_fk
    foreign key (user_id, zone_id)
    references public.zones (user_id, id)
);

comment on table public.campagnes is
  'Campagnes de prospection : boitage, porte-à-porte, appels ou pige, sur une zone.';
comment on column public.campagnes.type is 'boitage, porte_a_porte, appels ou pige.';
comment on column public.campagnes.zone_id is 'Zone travaillée (secteur, quartier ou rue). Facultative.';
comment on column public.campagnes.date_debut is 'Premier jour de la campagne (date de distribution pour un boitage).';
comment on column public.campagnes.date_fin is 'Dernier jour de la campagne. Vide : en cours.';
comment on column public.campagnes.support is 'Support distribué (flyer, lettre, carte…).';
comment on column public.campagnes.exemplaires is
  'Nombre d''exemplaires distribués : sert au taux de retour d''un boitage.';
comment on column public.campagnes.objectif is 'Objectif de la campagne, en clair.';

create index campagnes_user_id_idx on public.campagnes (user_id);
create index campagnes_zone_idx on public.campagnes (user_id, zone_id) where zone_id is not null;

create trigger campagnes_maj_updated_at
  before update on public.campagnes
  for each row execute function public.maj_updated_at();

revoke all on table public.campagnes from public, anon, authenticated;
grant select, insert, update on table public.campagnes to authenticated;

alter table public.campagnes enable row level security;

create policy campagnes_lecture_proprietaire on public.campagnes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy campagnes_creation_proprietaire on public.campagnes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy campagnes_modification_proprietaire on public.campagnes
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. La campagne d'un contact
-- ---------------------------------------------------------------------------
alter table public.contacts
  add column campagne_id uuid,
  add constraint contacts_campagne_fk
    foreign key (user_id, campagne_id)
    references public.campagnes (user_id, id);

comment on column public.contacts.campagne_id is
  'Campagne de prospection qui a fait venir le contact (boitage, porte-à-porte, pige…). Facultative.';

create index contacts_campagne_idx on public.contacts (user_id, campagne_id)
  where campagne_id is not null;

-- ---------------------------------------------------------------------------
-- 4. Table « annonces_pige » (avant le journal, qui s'y réfère)
-- ---------------------------------------------------------------------------
create table public.annonces_pige (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  campagne_id uuid,
  -- Où : une adresse, ou au moins un secteur (une zone).
  adresse text not null default ''
    constraint annonces_pige_adresse_longueur check (char_length(adresse) <= 200),
  ville text not null default ''
    constraint annonces_pige_ville_longueur check (char_length(ville) <= 80),
  zone_id uuid,
  type_bien text not null default ''
    constraint annonces_pige_type_bien_longueur check (char_length(type_bien) <= 80),
  prix integer
    constraint annonces_pige_prix_plausible check (prix between 1 and 100000000),
  lien text not null default ''
    constraint annonces_pige_lien_longueur check (char_length(lien) <= 1000)
    constraint annonces_pige_lien_web check (lien = '' or lien ~* '^https?://'),
  -- Le vendeur, une fois sa fiche créée : c'est elle qui porte téléphone et consentement.
  contact_id uuid,

  premier_appel_le date,
  dernier_appel_le date,
  appels integer not null default 0
    constraint annonces_pige_appels_positifs check (appels >= 0),
  reponse text not null default ''
    constraint annonces_pige_reponse_connue check (reponse in (
      '', 'sans_reponse', 'a_rappeler', 'rendez_vous', 'pas_interesse', 'refus_agence',
      'deja_vendu'
    )),
  rappel_le date,
  notes text not null default ''
    constraint annonces_pige_notes_longueur check (char_length(notes) <= 5000),

  constraint annonces_pige_user_id_id_unique unique (user_id, id),
  constraint annonces_pige_ou check (btrim(adresse) <> '' or zone_id is not null),
  constraint annonces_pige_campagne_fk
    foreign key (user_id, campagne_id)
    references public.campagnes (user_id, id),
  constraint annonces_pige_zone_fk
    foreign key (user_id, zone_id)
    references public.zones (user_id, id),
  -- Une fiche contact effacée (droit à l'effacement) laisse l'annonce, sans vendeur.
  constraint annonces_pige_contact_fk
    foreign key (user_id, contact_id)
    references public.contacts (user_id, id)
    on delete set null (contact_id)
);

comment on table public.annonces_pige is
  'Pige : annonces de particuliers saisies à la main (aucune collecte automatique), et leur suivi d''appels.';
comment on column public.annonces_pige.adresse is 'Adresse du bien, si l''annonce la donne.';
comment on column public.annonces_pige.zone_id is 'Secteur, quartier ou rue de l''annonce.';
comment on column public.annonces_pige.lien is 'Lien vers l''annonce (http ou https).';
comment on column public.annonces_pige.contact_id is
  'Fiche contact du vendeur : elle porte le téléphone et l''accord pour être appelé.';
comment on column public.annonces_pige.premier_appel_le is 'Jour du premier appel. Tenu par pige_noter_appel.';
comment on column public.annonces_pige.dernier_appel_le is 'Jour du dernier appel. Tenu par pige_noter_appel.';
comment on column public.annonces_pige.appels is 'Nombre d''appels notés. Tenu par pige_noter_appel.';
comment on column public.annonces_pige.reponse is
  'Dernière réponse : sans_reponse, a_rappeler, rendez_vous, pas_interesse, refus_agence, deja_vendu ; vide : pas encore appelée.';
comment on column public.annonces_pige.rappel_le is 'Jour où rappeler. Vide : aucun rappel prévu.';

create index annonces_pige_user_id_idx on public.annonces_pige (user_id);
create index annonces_pige_campagne_idx on public.annonces_pige (user_id, campagne_id)
  where campagne_id is not null;
create index annonces_pige_contact_idx on public.annonces_pige (user_id, contact_id)
  where contact_id is not null;
create index annonces_pige_rappel_idx on public.annonces_pige (user_id, rappel_le)
  where rappel_le is not null and archived_at is null;

create trigger annonces_pige_maj_updated_at
  before update on public.annonces_pige
  for each row execute function public.maj_updated_at();

revoke all on table public.annonces_pige from public, anon, authenticated;
grant select, insert, update on table public.annonces_pige to authenticated;

alter table public.annonces_pige enable row level security;

create policy annonces_pige_lecture_proprietaire on public.annonces_pige
  for select to authenticated using ((select auth.uid()) = user_id);
create policy annonces_pige_creation_proprietaire on public.annonces_pige
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy annonces_pige_modification_proprietaire on public.annonces_pige
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Le journal : campagne, porte frappée, annonce appelée
-- ---------------------------------------------------------------------------
alter table public.activites
  add column campagne_id uuid,
  add column zone_id uuid,
  add column porte_numero text not null default ''
    constraint activites_porte_numero_longueur check (char_length(porte_numero) <= 12),
  add column porte_resultat text
    constraint activites_porte_resultat_connu
      check (porte_resultat in ('absent', 'pas_interesse', 'a_revoir', 'contact_cree')),
  add column annonce_id uuid,
  -- Rue, numéro et résultat d'une porte n'existent que pour un porte-à-porte.
  add constraint activites_porte_seulement check (
    type = 'porte_a_porte' or (porte_resultat is null and porte_numero = '' and zone_id is null)
  ),
  add constraint activites_campagne_fk
    foreign key (user_id, campagne_id)
    references public.campagnes (user_id, id),
  add constraint activites_zone_fk
    foreign key (user_id, zone_id)
    references public.zones (user_id, id),
  add constraint activites_annonce_fk
    foreign key (user_id, annonce_id)
    references public.annonces_pige (user_id, id);

comment on column public.activites.campagne_id is 'Campagne de prospection de l''activité. Facultative.';
comment on column public.activites.zone_id is 'Porte-à-porte : la rue de la porte frappée.';
comment on column public.activites.porte_numero is 'Porte-à-porte : le numéro de la porte (« 12 », « 12 bis »).';
comment on column public.activites.porte_resultat is
  'Porte-à-porte : absent, pas_interesse, a_revoir ou contact_cree.';
comment on column public.activites.annonce_id is 'Pige : l''annonce appelée.';

create index activites_campagne_idx on public.activites (user_id, campagne_id)
  where campagne_id is not null and archived_at is null;
create index activites_annonce_idx on public.activites (user_id, annonce_id)
  where annonce_id is not null;

-- ---------------------------------------------------------------------------
-- 5. Noter un appel de pige, en respectant le consentement téléphonique
-- ---------------------------------------------------------------------------
-- Règles (étape 1.3, cadrage « Conformité ») :
--   - on n'appelle qu'une fiche contact : celle du vendeur, liée à l'annonce ;
--   - une personne opposée au démarchage n'est jamais appelée pour prospecter ;
--   - sans accord enregistré (« oui »), il faut un motif noté le jour même pour ce contact
--     (table appels_sans_accord, comme pour l'appel depuis la fiche).
-- L'appel rejoint le journal (avec sa campagne et son annonce) ; l'annonce garde la date du
-- premier et du dernier appel, leur nombre, la réponse et la date de rappel. Une réponse qui
-- clôt l'annonce (pas intéressé, refus des agences, déjà vendu) efface le rappel.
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
  );

  update public.annonces_pige a set
    premier_appel_le = coalesce(a.premier_appel_le, aujourdhui),
    dernier_appel_le = aujourdhui,
    appels = a.appels + 1,
    reponse = p_reponse,
    rappel_le = rappel
  where a.id = annonce.id
  returning * into annonce;

  return annonce;
end;
$$;

comment on function public.pige_noter_appel(uuid, text, date, text) is
  'Pige : note un appel sur une annonce (journal et suivi), après avoir vérifié le consentement téléphonique du vendeur.';

revoke all on function public.pige_noter_appel(uuid, text, date, text) from public, anon;
grant execute on function public.pige_noter_appel(uuid, text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Bilan des campagnes
-- ---------------------------------------------------------------------------
-- Pour chaque campagne active :
--   - portes : portes frappées (activités porte-à-porte de la campagne), et par résultat ;
--   - appels : appels notés pour la campagne (pige comprise) ;
--   - annonces : annonces de pige de la campagne ; rendez_vous : celles dont la réponse est
--     « rendez-vous » ;
--   - contacts : fiches rattachées à la campagne (archivées comprises, hors fiches absorbées
--     par une fusion) ;
--   - estimations : estimations au journal avec ces contacts ;
--   - mandats : mandats signés sur un projet de vente de ces contacts ;
--   - derniere_activite_le : le jour de la dernière activité de la campagne.
create or replace function public.campagnes_bilan()
returns table (
  campagne_id uuid,
  portes integer,
  portes_absent integer,
  portes_pas_interesse integer,
  portes_a_revoir integer,
  portes_contact_cree integer,
  appels integer,
  annonces integer,
  rendez_vous integer,
  contacts integer,
  estimations integer,
  mandats integer,
  derniere_activite_le date
)
language sql
stable
set search_path = ''
as $$
  with
  effort as (
    select
      a.campagne_id,
      count(*) filter (where a.type = 'porte_a_porte')::integer as portes,
      count(*) filter (where a.porte_resultat = 'absent')::integer as absent,
      count(*) filter (where a.porte_resultat = 'pas_interesse')::integer as pas_interesse,
      count(*) filter (where a.porte_resultat = 'a_revoir')::integer as a_revoir,
      count(*) filter (where a.porte_resultat = 'contact_cree')::integer as contact_cree,
      count(*) filter (where a.type = 'appel')::integer as appels,
      max(a.date_activite) as derniere
    from public.activites a
    where a.campagne_id is not null and a.archived_at is null
    group by 1
  ),
  pige as (
    select
      p.campagne_id,
      count(*)::integer as annonces,
      count(*) filter (where p.reponse = 'rendez_vous')::integer as rendez_vous
    from public.annonces_pige p
    where p.campagne_id is not null and p.archived_at is null
    group by 1
  ),
  venus as (
    select c.campagne_id, c.id as contact_id
    from public.contacts c
    where c.campagne_id is not null and c.fusionne_dans_id is null
  ),
  nombre_venus as (
    select v.campagne_id, count(*)::integer as nombre from venus v group by 1
  ),
  estimees as (
    select v.campagne_id, count(*)::integer as nombre
    from venus v
    join public.activites a
      on a.contact_id = v.contact_id and a.type = 'estimation' and a.archived_at is null
    group by 1
  ),
  signes as (
    select v.campagne_id, count(*)::integer as nombre
    from venus v
    join public.projets_vendeurs pv on pv.contact_id = v.contact_id
    join public.mandats m
      on m.projet_vendeur_id = pv.id and m.archived_at is null and m.date_signature is not null
    group by 1
  )
  select
    k.id,
    coalesce(e.portes, 0),
    coalesce(e.absent, 0),
    coalesce(e.pas_interesse, 0),
    coalesce(e.a_revoir, 0),
    coalesce(e.contact_cree, 0),
    coalesce(e.appels, 0),
    coalesce(p.annonces, 0),
    coalesce(p.rendez_vous, 0),
    coalesce(n.nombre, 0),
    coalesce(es.nombre, 0),
    coalesce(s.nombre, 0),
    e.derniere
  from public.campagnes k
  left join effort e on e.campagne_id = k.id
  left join pige p on p.campagne_id = k.id
  left join nombre_venus n on n.campagne_id = k.id
  left join estimees es on es.campagne_id = k.id
  left join signes s on s.campagne_id = k.id
  where k.archived_at is null;
$$;

comment on function public.campagnes_bilan() is
  'Bilan de chaque campagne : portes frappées par résultat, appels, annonces, rendez-vous, contacts rattachés, estimations et mandats. Ne renvoie que des nombres.';

revoke all on function public.campagnes_bilan() from public, anon, authenticated;
grant execute on function public.campagnes_bilan() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Fusion de deux contacts : campagne et annonces suivent la fiche gardée
-- ---------------------------------------------------------------------------
create or replace function public.contacts_fusion_campagne()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fusionne_dans_id is not null and old.fusionne_dans_id is null then
    update public.contacts c
    set campagne_id = new.campagne_id
    where c.id = new.fusionne_dans_id and c.user_id = new.user_id
      and c.campagne_id is null and new.campagne_id is not null;
    update public.annonces_pige a
    set contact_id = new.fusionne_dans_id
    where a.contact_id = new.id and a.user_id = new.user_id;
  end if;
  return null;
end;
$$;

comment on function public.contacts_fusion_campagne() is
  'Déclencheur : à la fusion, la fiche gardée reprend la campagne (si elle n''en a pas) et les annonces de pige de la fiche absorbée.';

revoke all on function public.contacts_fusion_campagne() from public, anon, authenticated;

create trigger contacts_fusion_campagne
  after update of fusionne_dans_id on public.contacts
  for each row execute function public.contacts_fusion_campagne();

-- ---------------------------------------------------------------------------
-- 8. Vider le projet de test : les campagnes et les annonces aussi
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
  delete from public.biens where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.zones where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;

  return total;
end;
$$;

comment on function public.vider_donnees_test() is
  'Projet de test seulement : supprime toutes les fiches du compte connecté (sauf ses réglages). Refuse d''agir sans la marque prive.projet_de_test.';

revoke all on function public.vider_donnees_test() from public, anon;
grant execute on function public.vider_donnees_test() to authenticated;
