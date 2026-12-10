-- 0020_mandats
-- Mandats et avenants (étape 2.1). Le CRM suit la vie du mandat sans le rédiger : la
-- rédaction, la signature et le registre officiel restent hors de l'outil.
--   1. Le type de mandat d'un projet vendeur peut être « semi-exclusif ».
--   2. Table « mandats » : projet vendeur, bien, type, numéro au registre (saisi à la main),
--      dates (signature, début, durée, fin), reconduction, prix de vente, honoraires (montant,
--      pourcentage, à la charge du vendeur ou de l'acquéreur), signature hors établissement
--      et demande expresse du vendeur, état (actif, expiré, résilié, vendu).
--      Un seul mandat actif par bien ; un numéro n'est utilisé qu'une fois.
--   3. Table « mandats_avenants » : date, nature, ancien et nouveau prix, ancienne et
--      nouvelle date de fin. Un avenant met à jour le mandat.
--   4. Le bien suit son mandat : « en mandat » quand un mandat actif existe, prix de vente
--      du mandat et de ses avenants (l'historique des prix se remplit tout seul), « vendu »
--      quand le mandat se termine par la vente, « en veille » après une expiration ou une
--      résiliation. Le projet vendeur garde le type et la date du mandat.
--   5. Loi Hoguet : une visite ne se planifie que sur un bien qui a un mandat actif, avec
--      numéro, type et dates, et pendant la durée du mandat.
--   6. Fonction « signer_mandat » : passe le projet à « Mandat signé » et crée le mandat,
--      en une seule opération.
--   7. Un projet dont le mandat est actif ne revient pas en arrière dans le pipeline.
--   8. « vider_donnees_test » efface aussi les mandats et les avenants.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Le type de mandat d'un projet vendeur : simple, exclusif ou semi-exclusif.
-- ---------------------------------------------------------------------------
alter table public.projets_vendeurs
  drop constraint projets_vendeurs_mandat_type_connu,
  add constraint projets_vendeurs_mandat_type_connu
    check (mandat_type in ('simple', 'exclusif', 'semi_exclusif'));

comment on column public.projets_vendeurs.mandat_type is
  'Mandat signé : simple, exclusif ou semi_exclusif. Recopié du mandat quand il existe.';

-- ---------------------------------------------------------------------------
-- 2. Table « mandats »
-- ---------------------------------------------------------------------------
create table public.mandats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  -- Ce qui est vendu, et le projet d'où vient le mandat
  projet_vendeur_id uuid,
  bien_id uuid not null,

  -- Le contrat
  type text not null
    constraint mandats_type_connu check (type in ('simple', 'exclusif', 'semi_exclusif')),
  numero text not null default ''
    constraint mandats_numero_longueur check (char_length(numero) <= 50),
  date_signature date not null,
  date_debut date,
  duree_mois smallint
    constraint mandats_duree_plausible check (duree_mois between 1 and 120),
  date_fin date,
  reconduction boolean not null default false,

  -- Prix et honoraires
  prix_vente integer not null
    constraint mandats_prix_plausible check (prix_vente between 0 and 2000000000),
  honoraires_montant integer
    constraint mandats_honoraires_plausibles check (honoraires_montant between 0 and 2000000000),
  honoraires_pourcentage numeric(5, 2)
    constraint mandats_pourcentage_plausible check (honoraires_pourcentage between 0 and 100),
  honoraires_charge text not null default 'vendeur'
    constraint mandats_charge_connue check (honoraires_charge in ('vendeur', 'acquereur')),

  -- Signature hors établissement (à domicile) : délai de rétractation de 14 jours
  hors_etablissement boolean not null default false,
  demande_expresse boolean not null default false,
  demande_expresse_le date,

  -- Vie du mandat
  etat text not null default 'actif'
    constraint mandats_etat_connu check (etat in ('actif', 'expire', 'resilie', 'vendu')),
  etat_le date,

  notes text not null default ''
    constraint mandats_notes_longueur check (char_length(notes) <= 2000),

  constraint mandats_user_id_id_unique unique (user_id, id),

  -- Le mandat commence au plus tôt le jour de sa signature, et finit après avoir commencé.
  constraint mandats_debut_apres_signature
    check (date_debut is null or date_debut >= date_signature),
  constraint mandats_fin_apres_debut
    check (date_fin is null or date_fin > coalesce(date_debut, date_signature)),
  -- La demande expresse ne concerne qu'un mandat signé hors établissement, et porte sa date.
  constraint mandats_demande_expresse_coherente
    check ((demande_expresse = (demande_expresse_le is not null))
           and (not demande_expresse or hors_etablissement)),
  -- Un mandat terminé porte la date de sa fin de vie ; un mandat actif n'en a pas.
  constraint mandats_etat_coherent check ((etat = 'actif') = (etat_le is null)),

  -- Le projet et le bien appartiennent au même compte que le mandat.
  constraint mandats_projet_vendeur_fk
    foreign key (user_id, projet_vendeur_id)
    references public.projets_vendeurs (user_id, id)
    on delete set null (projet_vendeur_id),
  constraint mandats_bien_fk
    foreign key (user_id, bien_id)
    references public.biens (user_id, id)
    on delete cascade
);

comment on table public.mandats is
  'Mandats de vente : le contrat suivi par le CRM (type, numéro au registre, dates, prix, honoraires, état). Rédaction et registre officiel hors de l''outil.';
comment on column public.mandats.projet_vendeur_id is 'Projet vendeur d''où vient le mandat.';
comment on column public.mandats.type is 'simple, exclusif, semi_exclusif.';
comment on column public.mandats.numero is
  'Numéro au registre des mandats du titulaire de la carte, saisi à la main ; vide tant qu''il n''est pas connu.';
comment on column public.mandats.date_debut is 'Début du mandat (souvent le jour de la signature).';
comment on column public.mandats.duree_mois is 'Durée initiale, en mois.';
comment on column public.mandats.date_fin is
  'Fin du mandat ; mise à jour par un avenant de prolongation.';
comment on column public.mandats.reconduction is 'Reconduction tacite prévue au mandat.';
comment on column public.mandats.prix_vente is
  'Prix de vente en euros, mis à jour par les avenants ; le bien affiche ce prix.';
comment on column public.mandats.honoraires_pourcentage is 'Honoraires en % du prix de vente.';
comment on column public.mandats.honoraires_charge is 'Honoraires à la charge du vendeur ou de l''acquéreur.';
comment on column public.mandats.hors_etablissement is
  'Signé hors établissement (à domicile) : délai de rétractation de 14 jours, diffusion bloquée.';
comment on column public.mandats.demande_expresse is
  'Le vendeur a demandé expressément que la diffusion commence avant la fin du délai de rétractation.';
comment on column public.mandats.etat is 'actif, expire, resilie, vendu.';
comment on column public.mandats.etat_le is 'Jour où le mandat a pris fin (expiré, résilié, vendu).';

create index mandats_user_id_idx on public.mandats (user_id);
-- Page Mandats : les mandats d'un état, par date de fin.
create index mandats_liste_idx on public.mandats (user_id, etat, date_fin)
  where archived_at is null;
create index mandats_bien_idx on public.mandats (user_id, bien_id);
create index mandats_projet_idx on public.mandats (user_id, projet_vendeur_id)
  where projet_vendeur_id is not null;
-- Un seul mandat actif par bien ; un numéro au registre ne sert qu'une fois.
create unique index mandats_bien_actif_unique on public.mandats (user_id, bien_id)
  where etat = 'actif' and archived_at is null;
create unique index mandats_numero_unique on public.mandats (user_id, lower(btrim(numero)))
  where btrim(numero) <> '' and archived_at is null;

create trigger mandats_maj_updated_at
  before update on public.mandats
  for each row execute function public.maj_updated_at();

revoke all on table public.mandats from public, anon, authenticated;
grant select, insert, update on table public.mandats to authenticated;

alter table public.mandats enable row level security;

create policy mandats_lecture_proprietaire on public.mandats
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy mandats_creation_proprietaire on public.mandats
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy mandats_modification_proprietaire on public.mandats
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Vérifications qui portent sur d'autres lignes : un seul mandat actif par bien, un numéro
-- unique, un projet qui porte sur le même bien. Les refus sont expliqués en français.
create or replace function public.mandats_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  bien_du_projet uuid;
begin
  if tg_op = 'UPDATE' and new.bien_id <> old.bien_id then
    raise exception 'Un mandat ne change pas de bien.' using errcode = '23514';
  end if;

  if new.projet_vendeur_id is not null
     and (tg_op = 'INSERT' or new.projet_vendeur_id is distinct from old.projet_vendeur_id) then
    select bien_id into bien_du_projet
    from public.projets_vendeurs
    where id = new.projet_vendeur_id;
    if bien_du_projet is distinct from new.bien_id then
      raise exception 'Le mandat et son projet de vente doivent porter sur le même bien.'
        using errcode = '23514';
    end if;
  end if;

  if new.etat = 'actif' and new.archived_at is null
     and (tg_op = 'INSERT' or old.etat <> 'actif' or old.archived_at is not null)
     and exists (
       select 1 from public.mandats
       where user_id = new.user_id and bien_id = new.bien_id and id <> new.id
         and etat = 'actif' and archived_at is null
     ) then
    raise exception 'Ce bien a déjà un mandat actif : clôturez-le avant d''en saisir un autre.'
      using errcode = '23514';
  end if;

  if btrim(new.numero) <> '' and new.archived_at is null
     and (tg_op = 'INSERT' or lower(btrim(new.numero)) <> lower(btrim(old.numero))
          or old.archived_at is not null)
     and exists (
       select 1 from public.mandats
       where user_id = new.user_id and id <> new.id and archived_at is null
         and lower(btrim(numero)) = lower(btrim(new.numero))
     ) then
    raise exception 'Ce numéro de mandat est déjà utilisé par un autre mandat.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

comment on function public.mandats_verifier() is
  'Déclencheur : un mandat actif par bien, un numéro unique, projet et mandat sur le même bien.';

revoke all on function public.mandats_verifier() from public, anon, authenticated;

create trigger mandats_verifier
  before insert or update on public.mandats
  for each row execute function public.mandats_verifier();

-- ---------------------------------------------------------------------------
-- 3. Table « mandats_avenants »
-- ---------------------------------------------------------------------------
create table public.mandats_avenants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  mandat_id uuid not null,
  date_avenant date not null,
  nature text not null
    constraint mandats_avenants_nature_connue
      check (nature in ('prix', 'prolongation', 'autre')),
  -- L'ancien prix et l'ancienne date de fin sont recopiés du mandat par la base.
  ancien_prix integer,
  nouveau_prix integer
    constraint mandats_avenants_prix_plausible check (nouveau_prix between 0 and 2000000000),
  ancienne_date_fin date,
  nouvelle_date_fin date,
  details text not null default ''
    constraint mandats_avenants_details_longueur check (char_length(details) <= 1000),

  -- Chaque nature porte ce qu'elle change.
  constraint mandats_avenants_prix_coherent check (nature <> 'prix' or nouveau_prix is not null),
  constraint mandats_avenants_prolongation_coherente
    check (nature <> 'prolongation' or nouvelle_date_fin is not null),
  constraint mandats_avenants_autre_coherent check (nature <> 'autre' or btrim(details) <> ''),

  constraint mandats_avenants_mandat_fk
    foreign key (user_id, mandat_id)
    references public.mandats (user_id, id)
    on delete cascade
);

comment on table public.mandats_avenants is
  'Avenants d''un mandat : modification du prix, prolongation ou autre changement. Un avenant met à jour le mandat ; il ne se modifie plus ensuite.';
comment on column public.mandats_avenants.nature is 'prix, prolongation, autre.';
comment on column public.mandats_avenants.ancien_prix is 'Prix du mandat avant l''avenant (recopié par la base).';
comment on column public.mandats_avenants.ancienne_date_fin is
  'Fin du mandat avant l''avenant (recopiée par la base).';

create index mandats_avenants_user_id_idx on public.mandats_avenants (user_id);
create index mandats_avenants_mandat_idx
  on public.mandats_avenants (user_id, mandat_id, date_avenant desc);

create trigger mandats_avenants_maj_updated_at
  before update on public.mandats_avenants
  for each row execute function public.maj_updated_at();

revoke all on table public.mandats_avenants from public, anon, authenticated;
grant select, insert, update on table public.mandats_avenants to authenticated;

alter table public.mandats_avenants enable row level security;

create policy mandats_avenants_lecture_proprietaire on public.mandats_avenants
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy mandats_avenants_creation_proprietaire on public.mandats_avenants
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy mandats_avenants_modification_proprietaire on public.mandats_avenants
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Avant l'ajout : le mandat est actif ; l'ancien prix et l'ancienne date de fin viennent de
-- lui. Avant une modification : seuls la date de l'avenant et son détail changent.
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
  new.ancien_prix := m.prix_vente;
  new.ancienne_date_fin := m.date_fin;
  return new;
end;
$$;

comment on function public.mandats_avenants_preparer() is
  'Déclencheur : un avenant porte sur un mandat actif, recopie son prix et sa fin, et ne se modifie plus.';

revoke all on function public.mandats_avenants_preparer() from public, anon, authenticated;

create trigger mandats_avenants_preparer
  before insert or update on public.mandats_avenants
  for each row execute function public.mandats_avenants_preparer();

-- Après l'ajout : le mandat prend le nouveau prix et la nouvelle date de fin.
create or replace function public.mandats_avenants_appliquer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.mandats
  set prix_vente = coalesce(new.nouveau_prix, prix_vente),
      date_fin = coalesce(new.nouvelle_date_fin, date_fin)
  where id = new.mandat_id and user_id = new.user_id
    and (new.nouveau_prix is not null or new.nouvelle_date_fin is not null);
  return null;
end;
$$;

comment on function public.mandats_avenants_appliquer() is
  'Déclencheur : un avenant met à jour le prix et la date de fin de son mandat.';

revoke all on function public.mandats_avenants_appliquer() from public, anon, authenticated;

create trigger mandats_avenants_appliquer
  after insert on public.mandats_avenants
  for each row execute function public.mandats_avenants_appliquer();

-- ---------------------------------------------------------------------------
-- 4. Le bien et le projet suivent leur mandat.
-- ---------------------------------------------------------------------------
create or replace function public.mandats_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is null and new.etat = 'actif' then
    -- « En mandat » s'il n'était pas déjà plus loin ; le prix du mandat (l'historique des
    -- prix du bien se remplit par son propre déclencheur).
    update public.biens
    set statut = case
          when statut in ('repere', 'en_veille', 'en_estimation') then 'en_mandat'
          else statut
        end,
        prix = new.prix_vente
    where id = new.bien_id and user_id = new.user_id
      and (statut in ('repere', 'en_veille', 'en_estimation')
           or prix is distinct from new.prix_vente);
  elsif tg_op = 'UPDATE' and old.etat = 'actif' and new.etat <> 'actif'
        and new.archived_at is null then
    if new.etat = 'vendu' then
      update public.biens set statut = 'vendu'
      where id = new.bien_id and user_id = new.user_id and statut in ('en_mandat', 'sous_offre');
    else
      -- Expiré ou résilié : le bien reste suivi, en veille.
      update public.biens set statut = 'en_veille'
      where id = new.bien_id and user_id = new.user_id and statut = 'en_mandat';
    end if;
  end if;

  -- Le projet vendeur garde le type et la date de signature de son mandat.
  if new.projet_vendeur_id is not null and new.archived_at is null then
    update public.projets_vendeurs
    set mandat_type = new.type, mandat_le = new.date_signature
    where id = new.projet_vendeur_id and user_id = new.user_id
      and (mandat_type is distinct from new.type or mandat_le is distinct from new.date_signature);
  end if;
  return null;
end;
$$;

comment on function public.mandats_suivre() is
  'Déclencheur : statut et prix du bien, type et date du mandat sur le projet vendeur.';

revoke all on function public.mandats_suivre() from public, anon, authenticated;

-- Seulement sur les colonnes qui comptent : vider le lien vers un projet supprimé ne
-- déclenche rien.
create trigger mandats_suivre
  after insert or update of etat, prix_vente, type, date_signature, archived_at
  on public.mandats
  for each row execute function public.mandats_suivre();

-- ---------------------------------------------------------------------------
-- 5. Loi Hoguet : pas de visite sans mandat actif, numéroté et daté, ni hors de sa durée.
-- Vérifié à la création d'une visite liée à un bien (rendez-vous de catégorie « visite »,
-- y compris par planifier_visite), et quand on change sa date, son bien ou sa catégorie.
-- ---------------------------------------------------------------------------
create or replace function public.taches_verifier_mandat()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
begin
  if new.categorie <> 'visite' or new.bien_id is null or new.etat <> 'a_faire' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and old.categorie = new.categorie
     and old.bien_id is not distinct from new.bien_id
     and old.echeance = new.echeance
     and old.etat = new.etat then
    return new;
  end if;

  select * into m
  from public.mandats
  where user_id = new.user_id and bien_id = new.bien_id
    and etat = 'actif' and archived_at is null
  limit 1;
  if not found then
    raise exception 'Visite impossible : ce bien n''a pas de mandat actif. La loi Hoguet exige un mandat écrit, inscrit au registre, avant toute visite.'
      using errcode = '23514';
  end if;
  if btrim(m.numero) = '' then
    raise exception 'Visite impossible : le mandat de ce bien n''a pas encore de numéro au registre. Notez-le sur la fiche du mandat.'
      using errcode = '23514';
  end if;
  if m.date_debut is null or m.date_fin is null then
    raise exception 'Visite impossible : les dates de début et de fin du mandat de ce bien ne sont pas renseignées.'
      using errcode = '23514';
  end if;
  if new.echeance < m.date_debut then
    raise exception 'Visite impossible avant le début du mandat, le %.',
      to_char(m.date_debut, 'DD/MM/YYYY') using errcode = '23514';
  end if;
  if new.echeance > m.date_fin then
    raise exception 'Visite impossible après la fin du mandat, le % : prolongez-le d''abord par un avenant.',
      to_char(m.date_fin, 'DD/MM/YYYY') using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.taches_verifier_mandat() is
  'Déclencheur : une visite liée à un bien exige un mandat actif avec numéro, type et dates (loi Hoguet).';

revoke all on function public.taches_verifier_mandat() from public, anon, authenticated;

create trigger taches_verifier_mandat
  before insert or update on public.taches
  for each row execute function public.taches_verifier_mandat();

-- ---------------------------------------------------------------------------
-- 6. Signer le mandat d'un projet vendeur : le projet passe à « Mandat signé » (gagné) et
-- le mandat est créé ; le bien suit (déclencheur ci-dessus). Tout ou rien. Un projet déjà
-- gagné (mandat noté avant la version 2) reçoit simplement son mandat.
-- ---------------------------------------------------------------------------
create or replace function public.signer_mandat(
  p_projet uuid,
  p_type text,
  p_date_signature date,
  p_prix_vente integer,
  p_numero text default '',
  p_date_debut date default null,
  p_duree_mois smallint default null,
  p_date_fin date default null,
  p_reconduction boolean default false,
  p_honoraires_montant integer default null,
  p_honoraires_pourcentage numeric default null,
  p_honoraires_charge text default 'vendeur',
  p_hors_etablissement boolean default false,
  p_demande_expresse boolean default false,
  p_notes text default ''
)
returns setof public.mandats
language plpgsql
set search_path = ''
as $$
declare
  p public.projets_vendeurs;
begin
  select * into p
  from public.projets_vendeurs
  where id = p_projet and archived_at is null
  for update;
  if not found then
    raise exception 'Projet introuvable.' using errcode = 'P0002';
  end if;
  if p.etat not in ('actif', 'gagne') then
    raise exception 'Ce projet n''est plus dans le pipeline : remettez-le dans le pipeline avant de signer le mandat.'
      using errcode = '23514';
  end if;

  update public.projets_vendeurs
  set etape = 'mandat_signe', etat = 'gagne', mandat_type = p_type, mandat_le = p_date_signature
  where id = p.id;

  return query
  insert into public.mandats (
    projet_vendeur_id, bien_id, type, numero, date_signature, date_debut, duree_mois,
    date_fin, reconduction, prix_vente, honoraires_montant, honoraires_pourcentage,
    honoraires_charge, hors_etablissement, demande_expresse, demande_expresse_le, notes
  ) values (
    p.id, p.bien_id, p_type, btrim(coalesce(p_numero, '')), p_date_signature, p_date_debut,
    p_duree_mois, p_date_fin, coalesce(p_reconduction, false), p_prix_vente,
    p_honoraires_montant, p_honoraires_pourcentage, coalesce(p_honoraires_charge, 'vendeur'),
    coalesce(p_hors_etablissement, false), coalesce(p_demande_expresse, false),
    case when coalesce(p_demande_expresse, false)
      then (now() at time zone 'Europe/Paris')::date end,
    coalesce(p_notes, '')
  )
  returning *;
end;
$$;

comment on function public.signer_mandat(
  uuid, text, date, integer, text, date, smallint, date, boolean, integer, numeric, text,
  boolean, boolean, text
) is
  'Passe un projet vendeur à « Mandat signé » et crée son mandat, en une seule opération.';

revoke all on function public.signer_mandat(
  uuid, text, date, integer, text, date, smallint, date, boolean, integer, numeric, text,
  boolean, boolean, text
) from public, anon;
grant execute on function public.signer_mandat(
  uuid, text, date, integer, text, date, smallint, date, boolean, integer, numeric, text,
  boolean, boolean, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Un projet dont le mandat est actif reste à « Mandat signé ».
-- ---------------------------------------------------------------------------
create or replace function public.projets_vendeurs_garder_mandat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.etape = 'mandat_signe' and new.etape <> 'mandat_signe'
     and exists (
       select 1 from public.mandats
       where projet_vendeur_id = new.id and user_id = new.user_id
         and etat = 'actif' and archived_at is null
     ) then
    raise exception 'Ce projet a un mandat actif : clôturez le mandat avant de revenir en arrière.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.projets_vendeurs_garder_mandat() is
  'Déclencheur : un projet dont le mandat est actif ne quitte pas l''étape « Mandat signé ».';

revoke all on function public.projets_vendeurs_garder_mandat() from public, anon, authenticated;

create trigger projets_vendeurs_garder_mandat
  before update of etape on public.projets_vendeurs
  for each row execute function public.projets_vendeurs_garder_mandat();

-- ---------------------------------------------------------------------------
-- 8. Remise à zéro du projet de test : les mandats et leurs avenants partent aussi.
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
  delete from public.mandats_avenants where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_proposes where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.activites where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.taches where user_id = compte;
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
  delete from public.biens where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;

  return total;
end;
$$;

comment on function public.vider_donnees_test() is
  'Projet de test seulement : supprime toutes les fiches du compte connecté (sauf ses réglages). Refuse d''agir sans la marque prive.projet_de_test.';

revoke all on function public.vider_donnees_test() from public, anon;
grant execute on function public.vider_donnees_test() to authenticated;
