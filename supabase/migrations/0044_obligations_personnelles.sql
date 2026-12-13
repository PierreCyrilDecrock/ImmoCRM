-- 0044_obligations_personnelles
-- Obligations personnelles du mandataire (étape 4.5). Le cadrage les suit comme de simples
-- rappels ; les chiffres (14 heures de formation par an) sont à faire valider.
--   1. Réglages : objectif annuel d'heures de formation continue (14 par défaut).
--   2. Table « formations » : formations suivies (date, intitulé, organisme, heures,
--      photo du justificatif dans l'espace privé « justificatifs »).
--   3. Espace « justificatifs » : l'envoi est aussi permis pour une formation qui existe.
--   4. Table « echeances_pro » : échéances professionnelles réglables (attestation
--      d'habilitation, assurance RCP, autres) et leur date de fin. Les rappels à 60 et
--      30 jours sont calculés par l'application, dans le bloc Alertes.
--   5. « vider_donnees_test » vide aussi les formations et les échéances.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Réglages : objectif d'heures de formation
-- ---------------------------------------------------------------------------
alter table public.reglages
  add column formation_heures_objectif numeric(4, 1) not null default 14
    constraint reglages_formation_objectif_plausible
      check (formation_heures_objectif > 0 and formation_heures_objectif <= 200);

comment on column public.reglages.formation_heures_objectif is
  'Heures de formation continue visées par année civile (14 par défaut, chiffre à faire valider).';

-- ---------------------------------------------------------------------------
-- 2. Table « formations »
-- ---------------------------------------------------------------------------
create table public.formations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  suivie_le date not null default ((now() at time zone 'Europe/Paris')::date),
  intitule text not null
    constraint formations_intitule_renseigne check (btrim(intitule) <> '')
    constraint formations_intitule_longueur check (char_length(intitule) <= 200),
  organisme text not null default ''
    constraint formations_organisme_longueur check (char_length(organisme) <= 200),
  -- Au dixième d'heure (une demi-heure : 0,5).
  heures numeric(5, 1) not null
    constraint formations_heures_plausibles check (heures > 0 and heures <= 200),
  justificatif text
    constraint formations_justificatif_longueur check (char_length(justificatif) <= 200),
  justificatif_taille integer
    constraint formations_justificatif_taille_plausible
      check (justificatif_taille > 0 and justificatif_taille <= 512000),

  constraint formations_user_id_id_unique unique (user_id, id),
  constraint formations_justificatif_unique unique (justificatif),
  constraint formations_justificatif_range check (
    justificatif is null or justificatif like user_id::text || '/' || id::text || '/%'
  ),
  constraint formations_justificatif_coherent
    check ((justificatif is null) = (justificatif_taille is null)),
  constraint formations_date_plausible check (suivie_le >= date '2000-01-01')
);

comment on table public.formations is
  'Formations continues suivies : date, intitulé, organisme, heures, photo de l''attestation.';
comment on column public.formations.heures is 'Heures de formation, au dixième.';
comment on column public.formations.justificatif is
  'Emplacement de la photo de l''attestation dans l''espace justificatifs. Vide : pas de photo.';

create index formations_user_id_idx on public.formations (user_id);
create index formations_date_idx on public.formations (user_id, suivie_le desc);

create trigger formations_maj_updated_at
  before update on public.formations
  for each row execute function public.maj_updated_at();

revoke all on table public.formations from public, anon, authenticated;
grant select, insert, update on table public.formations to authenticated;

alter table public.formations enable row level security;

create policy formations_lecture_proprietaire on public.formations
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy formations_creation_proprietaire on public.formations
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy formations_modification_proprietaire on public.formations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Espace « justificatifs » : envoi aussi pour une formation qui existe
-- Chemin : <identifiant du compte>/<identifiant de la formation>/<nom>.jpg
-- (Les règles de lecture et de suppression, par dossier du compte, valent déjà.)
-- ---------------------------------------------------------------------------
create policy justificatifs_envoi_formation on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'justificatifs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.formations f
      where f.id::text = (storage.foldername(name))[2]
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Table « echeances_pro »
-- ---------------------------------------------------------------------------
create table public.echeances_pro (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  nature text not null
    constraint echeances_pro_nature_connue check (nature in ('habilitation', 'rcp', 'autre')),
  libelle text not null
    constraint echeances_pro_libelle_renseigne check (btrim(libelle) <> '')
    constraint echeances_pro_libelle_longueur check (char_length(libelle) <= 200),
  fin_le date not null
    constraint echeances_pro_date_plausible check (fin_le >= date '2000-01-01'),
  note text not null default ''
    constraint echeances_pro_note_longueur check (char_length(note) <= 500),

  constraint echeances_pro_user_id_id_unique unique (user_id, id)
);

comment on table public.echeances_pro is
  'Échéances professionnelles du mandataire (attestation d''habilitation, assurance RCP, autres). Rappels à 60 et 30 jours dans les alertes.';
comment on column public.echeances_pro.nature is 'habilitation, rcp (assurance de responsabilité civile professionnelle), autre.';
comment on column public.echeances_pro.fin_le is 'Dernier jour de validité. Renouveler : reporter cette date.';

create index echeances_pro_user_id_idx on public.echeances_pro (user_id);
create index echeances_pro_fin_idx on public.echeances_pro (user_id, fin_le);

create trigger echeances_pro_maj_updated_at
  before update on public.echeances_pro
  for each row execute function public.maj_updated_at();

revoke all on table public.echeances_pro from public, anon, authenticated;
grant select, insert, update on table public.echeances_pro to authenticated;

alter table public.echeances_pro enable row level security;

create policy echeances_pro_lecture_proprietaire on public.echeances_pro
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy echeances_pro_creation_proprietaire on public.echeances_pro
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy echeances_pro_modification_proprietaire on public.echeances_pro
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 5. « vider_donnees_test » vide aussi les formations et les échéances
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
