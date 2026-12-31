-- Étape J.6 : photos régulières des chiffres (lignes 34 et 39 à 41 de docs/historique.md).
--
-- Une « photo » est un relevé de chiffres à une date (rien à voir avec les photos d'un bien).
-- Elle ne contient aucun nom : des nombres, des mois et l'identifiant de la zone.
--
--   1. Table « photos_chiffres » : une seule photo par genre, période et objet.
--        - « revenu » et « hygiene », chaque semaine (période : le lundi) ;
--        - « zone », chaque mois et pour chaque zone dessinée (période : le premier du mois).
--      L'application la prend à la première ouverture de la période, avec les calculs de ses
--      écrans. Une photo ne se modifie ni ne se supprime ; elle part avec sa zone ou son compte.
--   2. La base refuse une photo d'une autre période que celle en cours (à Paris) : une période
--      manquée reste vide.
--   3. Colonne « revues.chiffres » : l'effort, les objectifs et l'hygiène affichés, figés à la
--      validation de la revue du vendredi. Vide pour les revues d'avant.
--   4. Remise à zéro du projet de test : la nouvelle table aussi.
--
-- La migration n'efface et ne modifie aucune donnée existante.

-- ---------------------------------------------------------------------------
-- 1. Table « photos_chiffres »
-- ---------------------------------------------------------------------------
-- Ni « updated_at » ni « archived_at » : une photo ne change pas et ne s'archive pas.
-- « created_at » est le moment de la prise.
create table public.photos_chiffres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  genre text not null
    constraint photos_chiffres_genre_connu check (genre in ('revenu', 'hygiene', 'zone')),
  periode date not null,
  zone_id uuid,
  chiffres jsonb not null,

  constraint photos_chiffres_periode_juste check (
    case when genre = 'zone' then extract(day from periode) = 1
         else extract(isodow from periode) = 1 end
  ),
  constraint photos_chiffres_objet check ((genre = 'zone') = (zone_id is not null)),
  -- Exactement les chiffres prévus pour chaque genre, tous présents, aucun texte.
  constraint photos_chiffres_contenu check (
    jsonb_typeof(chiffres) = 'object' and case genre
      when 'hygiene' then
        chiffres ?& array['sans_action', 'en_retard', 'vendeurs']
        and chiffres - array['sans_action', 'en_retard', 'vendeurs'] = '{}'
        and not jsonb_path_exists(chiffres, '$.* ? (!(@.type() == "number"))')
      when 'zone' then
        chiffres ?& array['biens', 'contacts', 'mandats', 'ventes']
        and chiffres - array['biens', 'contacts', 'mandats', 'ventes'] = '{}'
        and not jsonb_path_exists(chiffres, '$.* ? (!(@.type() == "number"))')
      else
        chiffres - 'mois' = '{}'
        and coalesce(jsonb_typeof(chiffres -> 'mois') = 'array', false)
        and jsonb_path_exists(chiffres, '$.mois[*]')
        and not jsonb_path_exists(chiffres, '$.mois[*] ? (
          !(@.mois like_regex "^[0-9]{4}-(0[1-9]|1[0-2])$")
          || !(@.signe.type() == "number")
          || !(@.potentiel.type() == "number")
        )')
        and not jsonb_path_exists(chiffres, '$.mois[*].keyvalue() ? (
          !(@.key == "mois" || @.key == "signe" || @.key == "potentiel")
        )')
    end
  ),
  -- Deux appareils ouverts ensemble : le second n'ajoute rien (« on conflict do nothing »).
  constraint photos_chiffres_une_par_periode
    unique nulls not distinct (user_id, genre, periode, zone_id),
  constraint photos_chiffres_zone_fk
    foreign key (user_id, zone_id)
    references public.zones (user_id, id)
    on delete cascade
);

comment on table public.photos_chiffres is
  'Photos régulières des chiffres : un relevé par genre, période et objet. Lecture et ajout seulement. Voir docs/historique.md.';
comment on column public.photos_chiffres.created_at is 'Moment de la prise.';
comment on column public.photos_chiffres.genre is
  'revenu (prévision par mois) et hygiene (trois compteurs), chaque semaine ; zone (compteurs), chaque mois.';
comment on column public.photos_chiffres.periode is
  'Lundi de la semaine, ou premier jour du mois pour une zone.';
comment on column public.photos_chiffres.zone_id is 'La zone photographiée ; vide pour les autres genres.';
comment on column public.photos_chiffres.chiffres is
  'revenu : {mois: [{mois, signe, potentiel}]} ; hygiene : {sans_action, en_retard, vendeurs} ; zone : {biens, contacts, mandats, ventes}.';

create index photos_chiffres_zone_idx on public.photos_chiffres (user_id, zone_id)
  where zone_id is not null;

-- Lire et ajouter, jamais modifier ni supprimer.
revoke all on table public.photos_chiffres from public, anon, authenticated;
grant select, insert on table public.photos_chiffres to authenticated;

alter table public.photos_chiffres enable row level security;

create policy photos_chiffres_lecture_proprietaire on public.photos_chiffres
  for select to authenticated using ((select auth.uid()) = user_id);
create policy photos_chiffres_creation_proprietaire on public.photos_chiffres
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Seulement la période en cours
-- ---------------------------------------------------------------------------
-- Un déclencheur, pas une contrainte : la restauration d'une sauvegarde suspend les
-- déclencheurs, et remet donc les photos des périodes passées.
create function public.photos_chiffres_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  maintenant timestamp := now() at time zone 'Europe/Paris';
begin
  if new.periode <> date_trunc(case new.genre when 'zone' then 'month' else 'week' end, maintenant)::date then
    raise exception 'Une photo des chiffres ne se prend que pour la période en cours.'
      using errcode = '22023';
  end if;
  -- L'application ne choisit pas le moment de la prise.
  new.created_at := now();
  return new;
end;
$$;

comment on function public.photos_chiffres_verifier() is
  'Déclencheur : une photo porte la semaine ou le mois en cours à Paris ; aucune période manquée n''est inventée.';
revoke all on function public.photos_chiffres_verifier() from public, anon, authenticated;

create trigger photos_chiffres_verifier
  before insert on public.photos_chiffres
  for each row execute function public.photos_chiffres_verifier();

-- ---------------------------------------------------------------------------
-- 3. Les chiffres figés avec la revue du vendredi
-- ---------------------------------------------------------------------------
alter table public.revues
  add column chiffres jsonb,
  -- Trois parties, faites de nombres (ou de vide : aucun objectif fixé), sans aucun texte.
  add constraint revues_chiffres_forme check (
    chiffres is null or (
      jsonb_typeof(chiffres) = 'object'
      and chiffres ?& array['effort', 'objectifs', 'hygiene']
      and case when jsonb_typeof(chiffres) = 'object'
            then chiffres - array['effort', 'objectifs', 'hygiene'] = '{}' else false end
      and not jsonb_path_exists(chiffres, 'strict $.* ? (@.type() != "object")')
      and not jsonb_path_exists(chiffres, '$.*.* ? (@.type() != "number" && @.type() != "null")')
    )
  );

comment on column public.revues.chiffres is
  'Chiffres et objectifs affichés, figés à la validation : {effort, objectifs, hygiene}. Vide pour une revue d''avant la migration 0065.';

-- ---------------------------------------------------------------------------
-- 4. Remise à zéro du projet de test (texte de la migration 0064, plus les photos)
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
  delete from public.offres_tours where user_id = compte;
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
  -- Les photos des chiffres, de même (celles des zones sont déjà parties avec elles).
  delete from public.photos_chiffres where user_id = compte;

  return total;
end;
$$;
