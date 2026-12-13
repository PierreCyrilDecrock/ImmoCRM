-- 0043_commissions_frais
-- Commissions et frais (étape 4.4). Un suivi de ce qui est encaissé et dépensé : une aide,
-- pas une comptabilité (la facturation reste hors périmètre).
--   1. Transactions : date d'encaissement prévue des honoraires et montant réellement
--      encaissé (à côté des honoraires prévus, de la part du mandataire et du jour
--      d'encaissement, qui existent depuis l'étape 2.3).
--   2. Table « depenses » : date, catégorie (publicité, diagnostics offerts, abonnements,
--      déplacements, formation, autres), montant en centimes, note, photo du justificatif.
--   3. Espace de stockage privé « justificatifs » : un JPEG de 500 Ko au plus par dépense,
--      dans le dossier du compte. Seul le propriétaire peut y lire, envoyer et supprimer.
--   4. Table « trajets » : date, motif, distance en kilomètres, lien facultatif vers un
--      rendez-vous (une tâche avec une heure).
--   5. « pilotage_dossiers » renvoie aussi, pour une vente, le montant encaissé et la date
--      d'encaissement prévue (le volet Revenu du tableau de bord s'en sert).
--   6. « vider_donnees_test » vide aussi les dépenses et les trajets.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Transactions : encaissement prévu et montant encaissé
-- ---------------------------------------------------------------------------
alter table public.transactions
  add column honoraires_encaissement_prevu_le date,
  add column honoraires_encaisses integer
    constraint transactions_encaisses_plausibles
      check (honoraires_encaisses between 0 and 2000000000),
  add constraint transactions_encaisses_avec_date
    check (honoraires_encaisses is null or honoraires_encaisses_le is not null);

comment on column public.transactions.honoraires_encaissement_prevu_le is
  'Jour où les honoraires doivent être encaissés. Vide : le jour de l''acte (prévu ou signé).';
comment on column public.transactions.honoraires_encaisses is
  'Montant réellement encaissé par le mandataire, en euros. Vide : sa part prévue (sinon les honoraires).';

-- ---------------------------------------------------------------------------
-- 2. Table « depenses »
-- ---------------------------------------------------------------------------
create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  depense_le date not null default ((now() at time zone 'Europe/Paris')::date),
  categorie text not null
    constraint depenses_categorie_connue check (categorie in (
      'publicite', 'diagnostics', 'abonnements', 'deplacements', 'formation', 'autres'
    )),
  -- En centimes : un ticket de 12,50 € vaut 1250. Au plus un million d'euros.
  montant integer not null
    constraint depenses_montant_plausible check (montant between 1 and 100000000),
  note text not null default ''
    constraint depenses_note_longueur check (char_length(note) <= 500),
  justificatif text
    constraint depenses_justificatif_longueur check (char_length(justificatif) <= 200),
  justificatif_taille integer
    constraint depenses_justificatif_taille_plausible
      check (justificatif_taille > 0 and justificatif_taille <= 512000),

  constraint depenses_user_id_id_unique unique (user_id, id),
  constraint depenses_justificatif_unique unique (justificatif),
  -- Le fichier est dans le dossier du compte et de la dépense.
  constraint depenses_justificatif_range check (
    justificatif is null or justificatif like user_id::text || '/' || id::text || '/%'
  ),
  constraint depenses_justificatif_coherent
    check ((justificatif is null) = (justificatif_taille is null)),
  constraint depenses_date_plausible check (depense_le >= date '2000-01-01')
);

comment on table public.depenses is
  'Dépenses professionnelles : un suivi, pas une comptabilité. Justificatif dans l''espace privé justificatifs.';
comment on column public.depenses.categorie is
  'publicite, diagnostics (diagnostics offerts), abonnements, deplacements, formation, autres.';
comment on column public.depenses.montant is 'Montant payé, en centimes d''euro.';
comment on column public.depenses.justificatif is
  'Emplacement de la photo du justificatif dans l''espace justificatifs. Vide : pas de photo.';
comment on column public.depenses.justificatif_taille is 'Poids de la photo, en octets.';

create index depenses_user_id_idx on public.depenses (user_id);
create index depenses_date_idx on public.depenses (user_id, depense_le desc);

create trigger depenses_maj_updated_at
  before update on public.depenses
  for each row execute function public.maj_updated_at();

revoke all on table public.depenses from public, anon, authenticated;
grant select, insert, update on table public.depenses to authenticated;

alter table public.depenses enable row level security;

create policy depenses_lecture_proprietaire on public.depenses
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy depenses_creation_proprietaire on public.depenses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy depenses_modification_proprietaire on public.depenses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Espace de stockage privé « justificatifs »
-- Chemin : <identifiant du compte>/<identifiant de la dépense>/<nom>.jpg
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('justificatifs', 'justificatifs', false, 512000, array['image/jpeg']);

create policy justificatifs_lecture_proprietaire on storage.objects
  for select to authenticated
  using (
    bucket_id = 'justificatifs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Envoi : dans son dossier, et seulement pour une dépense qui existe (les règles d'accès par
-- ligne de « depenses » s'appliquent à cette vérification).
create policy justificatifs_envoi_proprietaire on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'justificatifs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.depenses d
      where d.id::text = (storage.foldername(name))[2]
    )
  );

create policy justificatifs_suppression_proprietaire on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'justificatifs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Pas de règle de modification : un fichier envoyé ne se remplace pas, il se supprime.

-- ---------------------------------------------------------------------------
-- 4. Table « trajets »
-- ---------------------------------------------------------------------------
-- Un trajet peut renvoyer à un rendez-vous : la tâche doit appartenir au même compte.
alter table public.taches
  add constraint taches_user_id_id_unique unique (user_id, id);

create table public.trajets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  trajet_le date not null default ((now() at time zone 'Europe/Paris')::date),
  motif text not null
    constraint trajets_motif_renseigne check (btrim(motif) <> '')
    constraint trajets_motif_longueur check (char_length(motif) <= 200),
  distance numeric(6, 1) not null
    constraint trajets_distance_plausible check (distance > 0 and distance <= 5000),
  tache_id uuid,

  constraint trajets_user_id_id_unique unique (user_id, id),
  constraint trajets_date_plausible check (trajet_le >= date '2000-01-01'),
  constraint trajets_tache_fk
    foreign key (user_id, tache_id)
    references public.taches (user_id, id)
    on delete set null (tache_id)
);

comment on table public.trajets is
  'Trajets professionnels : date, motif, kilomètres parcourus. Un suivi, pas une comptabilité.';
comment on column public.trajets.distance is 'Kilomètres parcourus (aller et retour compris), au dixième.';
comment on column public.trajets.tache_id is 'Rendez-vous lié (une tâche avec une heure). Facultatif.';

create index trajets_user_id_idx on public.trajets (user_id);
create index trajets_date_idx on public.trajets (user_id, trajet_le desc);
create index trajets_tache_idx on public.trajets (user_id, tache_id) where tache_id is not null;

create trigger trajets_maj_updated_at
  before update on public.trajets
  for each row execute function public.maj_updated_at();

revoke all on table public.trajets from public, anon, authenticated;
grant select, insert, update on table public.trajets to authenticated;

alter table public.trajets enable row level security;

create policy trajets_lecture_proprietaire on public.trajets
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy trajets_creation_proprietaire on public.trajets
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy trajets_modification_proprietaire on public.trajets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 5. « pilotage_dossiers » : montant encaissé et encaissement prévu d'une vente
-- Les colonnes renvoyées changent : la fonction est recréée (aucune donnée n'est touchée).
-- ---------------------------------------------------------------------------
drop function public.pilotage_dossiers(date);

create function public.pilotage_dossiers(p_visites_depuis date default null)
returns table (
  genre text,
  id uuid,
  bien_id uuid,
  titre text,
  personne text,
  le date,
  estime_le date,
  type text,
  etat text,
  etat_le date,
  motif text,
  honoraires integer,
  part integer,
  prevu_le date,
  fin_le date,
  encaisse_le date,
  compromis_le date,
  mandat_le date,
  vendu boolean,
  nombre integer,
  encaisse integer,
  encaissement_prevu_le date
)
language sql
stable
set search_path = ''
as $$
  with
  noms as (
    select
      c.id,
      case when c.type = 'societe' then c.raison_sociale
           else btrim(c.prenom || ' ' || c.nom) end as nom
    from public.contacts c
  ),
  titres as (
    select
      b.id,
      btrim(b.adresse || case when b.ville <> '' then ', ' || b.ville else '' end) as titre
    from public.biens b
  )
  -- Projets de vente
  select
    'projet_vendeur', pv.id, pv.bien_id, t.titre, n.nom,
    (pv.created_at at time zone 'Europe/Paris')::date,
    coalesce(pv.estimation_le, pv.avis_remis_le),
    pv.mandat_type, pv.etat, pv.etape_le, pv.motif_perte,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, null::integer, null::integer, null::date
  from public.projets_vendeurs pv
  left join titres t on t.id = pv.bien_id
  left join noms n on n.id = pv.contact_id
  where pv.archived_at is null

  union all

  -- Mandats
  select
    'mandat', m.id, m.bien_id, t.titre, n.nom,
    m.date_signature, null::date,
    m.type, m.etat, m.etat_le, null::text,
    coalesce(
      m.honoraires_montant,
      case when m.honoraires_pourcentage is not null
           then round(m.prix_vente * m.honoraires_pourcentage / 100)::integer end
    ),
    null::integer, m.date_fin, null::date, null::date, null::date, null::date,
    exists (
      select 1 from public.transactions tr
      where tr.mandat_id = m.id and tr.archived_at is null and tr.etat <> 'annulee'
    ),
    null::integer, null::integer, null::date
  from public.mandats m
  left join titres t on t.id = m.bien_id
  left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
  left join noms n on n.id = pv.contact_id
  where m.archived_at is null

  union all

  -- Ventes
  select
    'vente', tr.id, tr.bien_id, t.titre, n.nom,
    tr.offre_acceptee_le, null::date,
    null::text, tr.etat, tr.annulee_le, tr.motif_annulation,
    tr.honoraires_prevus, tr.honoraires_part,
    tr.acte_prevu_le, tr.acte_le, tr.honoraires_encaisses_le, tr.compromis_le,
    m.date_signature,
    null::boolean, null::integer,
    tr.honoraires_encaisses, tr.honoraires_encaissement_prevu_le
  from public.transactions tr
  left join titres t on t.id = tr.bien_id
  left join public.mandats m on m.id = tr.mandat_id
  left join public.projets_vendeurs pv on pv.id = coalesce(tr.projet_vendeur_id, m.projet_vendeur_id)
  left join noms n on n.id = pv.contact_id
  where tr.archived_at is null

  union all

  -- Offres
  select
    'offre', o.id, o.bien_id, t.titre, n.nom,
    o.offre_le, null::date,
    null::text, o.etat, o.reponse_le, null::text,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, null::integer, null::integer, null::date
  from public.offres o
  left join titres t on t.id = o.bien_id
  left join public.projets_acquereurs pa on pa.id = o.projet_acquereur_id
  left join noms n on n.id = pa.contact_id
  where o.archived_at is null

  union all

  -- Visites, regroupées par bien et par jour
  select
    'visites', null::uuid, a.bien_id, t.titre, null::text,
    a.date_activite, null::date,
    null::text, null::text, null::date, null::text,
    null::integer, null::integer, null::date, null::date, null::date, null::date, null::date,
    null::boolean, count(*)::integer, null::integer, null::date
  from public.activites a
  left join titres t on t.id = a.bien_id
  where a.archived_at is null
    and a.type = 'visite'
    and a.bien_id is not null
    and a.date_activite >= coalesce(
      p_visites_depuis,
      ((now() at time zone 'Europe/Paris')::date - interval '13 months')::date
    )
  group by a.bien_id, t.titre, a.date_activite;
$$;

comment on function public.pilotage_dossiers(date) is
  'Dossiers sous forme allégée (projets de vente, mandats, ventes, offres, visites par bien et par jour), pour le tableau de bord et le suivi des commissions.';

revoke all on function public.pilotage_dossiers(date) from public, anon;
grant execute on function public.pilotage_dossiers(date) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. « vider_donnees_test » vide aussi les dépenses et les trajets
-- (Les fichiers des justificatifs sont retirés par l'application, avant.)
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
