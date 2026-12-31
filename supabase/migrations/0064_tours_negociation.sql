-- Étape J.5 : les tours de négociation d'une offre (ligne 20 de l'inventaire).
--
--   1. Table « offres_tours » : une ligne par tour (rang, auteur, montant, date, conditions,
--      détail). Le premier tour est l'offre elle-même.
--   2. Reprise des offres et des contre-propositions existantes, contrôlée : la migration
--      s'arrête s'il en manque une.
--   3. Règles d'un tour : les auteurs alternent, les dates se suivent, rien après une
--      acceptation ou un refus, correction le jour de la saisie seulement.
--   4. L'offre suit ses tours : ses colonnes restent justes pour les écrans et les calculs qui
--      les lisent. « Accepter l'offre » reprend donc le montant du dernier tour.
--   5. L'ancienne version du site, qui écrit la contre-proposition sur l'offre, crée le tour.
--   6. Anonymisation et remise à zéro du projet de test : la nouvelle table aussi.
--
-- La migration n'efface et ne modifie aucune donnée existante.

-- ---------------------------------------------------------------------------
-- 1. Table « offres_tours »
-- ---------------------------------------------------------------------------
-- Pas d'« archived_at » : un tour suit son offre, il ne s'archive pas seul.
create table public.offres_tours (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  offre_id uuid not null,
  -- Calculé par la base : l'application ne l'envoie pas.
  rang integer not null default 1
    constraint offres_tours_rang_positif check (rang >= 1),
  auteur text not null
    constraint offres_tours_auteur_connu check (auteur in ('acquereur', 'vendeur')),
  montant integer not null
    constraint offres_tours_montant_plausible check (montant between 1 and 2000000000),
  tour_le date not null,
  conditions text not null default ''
    constraint offres_tours_conditions_longueur check (char_length(conditions) <= 2000),
  details text not null default ''
    constraint offres_tours_details_longueur check (char_length(details) <= 1000),

  -- Le premier tour est l'offre de l'acquéreur, puis les auteurs alternent.
  constraint offres_tours_auteurs_alternent check ((rang % 2 = 1) = (auteur = 'acquereur')),
  constraint offres_tours_rang_unique unique (user_id, offre_id, rang),
  constraint offres_tours_offre_fk
    foreign key (user_id, offre_id)
    references public.offres (user_id, id)
    on delete cascade
);

comment on table public.offres_tours is
  'Tours de négociation d''une offre : le premier est l''offre, puis chaque proposition du vendeur ou de l''acquéreur.';
comment on column public.offres_tours.rang is 'Numéro du tour, calculé par la base : 1 pour l''offre.';
comment on column public.offres_tours.auteur is 'acquereur ou vendeur : ils alternent.';
comment on column public.offres_tours.tour_le is 'Jour de la proposition.';
comment on column public.offres_tours.conditions is 'Conditions posées à ce tour.';
comment on column public.offres_tours.details is 'Précision libre sur ce tour.';

create index offres_tours_user_id_idx on public.offres_tours (user_id);

create trigger offres_tours_maj_updated_at
  before update on public.offres_tours
  for each row execute function public.maj_updated_at();

revoke all on table public.offres_tours from public, anon, authenticated;
grant select, insert, update on table public.offres_tours to authenticated;

alter table public.offres_tours enable row level security;

create policy offres_tours_lecture_proprietaire on public.offres_tours
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy offres_tours_creation_proprietaire on public.offres_tours
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy offres_tours_modification_proprietaire on public.offres_tours
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Reprise de l'existant (avant les déclencheurs)
-- ---------------------------------------------------------------------------
-- La précision d'une offre refusée est la raison du refus : elle reste sur l'offre. Sinon,
-- elle accompagne la contre-proposition s'il y en a une, l'offre elle-même à défaut.
insert into public.offres_tours
  (user_id, created_at, updated_at, offre_id, rang, auteur, montant, tour_le, conditions, details)
select user_id, created_at, updated_at, id, 1, 'acquereur', montant, offre_le, conditions,
  case when etat <> 'refusee' and contre_montant is null then details else '' end
from public.offres;

insert into public.offres_tours
  (user_id, created_at, updated_at, offre_id, rang, auteur, montant, tour_le, details)
select user_id, updated_at, updated_at, id, 2, 'vendeur', contre_montant, contre_le,
  case when etat <> 'refusee' then details else '' end
from public.offres
where contre_montant is not null;

do $$
begin
  if (select count(*) from public.offres_tours)
     <> (select count(*) + count(contre_montant) from public.offres) then
    raise exception 'La reprise des offres est incomplète : rien n''est appliqué.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Les règles d'un tour
-- ---------------------------------------------------------------------------
create or replace function public.offres_tours_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  o public.offres;
  avant public.offres_tours;
  apres public.offres_tours;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  -- L'anonymisation vide les textes, quel que soit l'âge du tour.
  if tg_op = 'UPDATE' and current_setting('immocrm.historique', true) = 'suspendu' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.user_id, new.offre_id, new.rang, new.auteur, new.created_at)
       is distinct from (old.user_id, old.offre_id, old.rang, old.auteur, old.created_at) then
      raise exception 'Un tour ne change ni d''offre, ni de rang, ni d''auteur.'
        using errcode = '23514';
    end if;
    if (new.montant, new.tour_le, new.conditions, new.details)
       is not distinct from (old.montant, old.tour_le, old.conditions, old.details) then
      return new;
    end if;
  end if;

  -- L'offre est réservée le temps de l'opération : deux appareils ne se doublent pas.
  select * into o from public.offres
  where id = new.offre_id and user_id = new.user_id for update;
  if not found then
    raise exception 'Offre introuvable.' using errcode = 'P0002';
  end if;

  if tg_op = 'INSERT' then
    -- Depuis le déclencheur des offres (profondeur 2), l'offre porte déjà son nouvel état.
    if pg_trigger_depth() = 1 then
      if o.archived_at is not null or o.etat not in ('en_cours', 'contre_proposition') then
        raise exception 'Cette offre a déjà sa réponse : saisissez une nouvelle offre.'
          using errcode = '23514';
      end if;
      new.created_at := now();
    end if;
    select * into avant from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id
    order by rang desc limit 1;
    if avant.id is null and new.auteur <> 'acquereur' then
      raise exception 'Le premier tour est l''offre de l''acquéreur.' using errcode = '23514';
    end if;
    if avant.auteur = new.auteur then
      raise exception 'Le dernier tour vient déjà %.', case avant.auteur
          when 'vendeur' then 'du vendeur : le suivant est celui de l''acquéreur'
          else 'de l''acquéreur : le suivant est celui du vendeur' end
        using errcode = '23514';
    end if;
    new.rang := coalesce(avant.rang, 0) + 1;
  else
    if o.archived_at is not null or o.etat not in ('en_cours', 'contre_proposition') then
      raise exception 'Cette offre a sa réponse : ses tours ne changent plus.'
        using errcode = '23514';
    end if;
    if (old.created_at at time zone 'Europe/Paris')::date <> aujourdhui then
      raise exception 'Un tour ne se corrige que le jour de sa saisie.' using errcode = '23514';
    end if;
    select * into avant from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id and rang = new.rang - 1;
    select * into apres from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id and rang = new.rang + 1;
  end if;

  if new.tour_le > aujourdhui then
    raise exception 'Un tour ne peut pas être daté dans le futur.' using errcode = '22023';
  end if;
  if new.tour_le < avant.tour_le or new.tour_le > apres.tour_le then
    raise exception 'Les dates des tours se suivent.' using errcode = '22023';
  end if;
  return new;
end;
$$;

comment on function public.offres_tours_verifier() is
  'Déclencheur : auteurs alternés, dates dans l''ordre, rien après la réponse, correction le jour même.';
revoke all on function public.offres_tours_verifier() from public, anon, authenticated;

create trigger offres_tours_verifier
  before insert or update on public.offres_tours
  for each row execute function public.offres_tours_verifier();

-- ---------------------------------------------------------------------------
-- 4. L'offre suit ses tours
-- ---------------------------------------------------------------------------
-- « montant » : dernière proposition de l'acquéreur ; « contre_montant » et « contre_le » :
-- dernière demande du vendeur ; « etat » : « contre_proposition » si le vendeur a parlé en
-- dernier ; « offre_le » : toujours le jour de la première offre (les indicateurs la comptent
-- ce mois-là) ; « conditions » : les dernières posées par l'acquéreur ; « details » : ceux du
-- dernier tour, jusqu'à la réponse.
create or replace function public.offres_tours_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  premier public.offres_tours;
  dernier public.offres_tours;
  achat public.offres_tours;
  vente public.offres_tours;
  conditions_achat text;
begin
  if current_setting('immocrm.historique', true) = 'suspendu' then
    return null;
  end if;
  select * into premier from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id order by rang limit 1;
  select * into dernier from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id order by rang desc limit 1;
  select * into achat from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id and auteur = 'acquereur'
    order by rang desc limit 1;
  select * into vente from public.offres_tours
    where user_id = new.user_id and offre_id = new.offre_id and auteur = 'vendeur'
    order by rang desc limit 1;
  select t.conditions into conditions_achat from public.offres_tours t
    where t.user_id = new.user_id and t.offre_id = new.offre_id and t.auteur = 'acquereur'
      and t.conditions <> ''
    order by t.rang desc limit 1;

  update public.offres o
  set montant = achat.montant,
      offre_le = premier.tour_le,
      conditions = coalesce(conditions_achat, ''),
      contre_montant = vente.montant,
      contre_le = vente.tour_le,
      etat = case dernier.auteur when 'vendeur' then 'contre_proposition' else 'en_cours' end,
      details = dernier.details
  where o.id = new.offre_id and o.user_id = new.user_id
    and o.etat in ('en_cours', 'contre_proposition');
  return null;
end;
$$;

comment on function public.offres_tours_suivre() is
  'Déclencheur : les colonnes de l''offre suivent ses tours tant qu''elle attend une réponse.';
revoke all on function public.offres_tours_suivre() from public, anon, authenticated;

create trigger offres_tours_suivre
  after insert or update on public.offres_tours
  for each row execute function public.offres_tours_suivre();

-- ---------------------------------------------------------------------------
-- 5. Une offre crée son premier tour ; l'ancienne version du site, sa contre-proposition
-- ---------------------------------------------------------------------------
-- Texte de la migration 0022, complété : le montant, la date et la contre-proposition d'une
-- offre ne se changent plus que par ses tours, et la réponse suit le dernier tour.
create or replace function public.offres_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  dernier date;
begin
  if tg_op = 'INSERT' then
    if new.etat = 'acceptee' then
      raise exception 'Une offre se saisit en cours, refusée ou avec sa contre-proposition ; elle s''accepte ensuite.'
        using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.projets_acquereurs
      where id = new.projet_acquereur_id and etat = 'actif' and archived_at is null
    ) then
      raise exception 'Ce projet d''achat n''est pas dans le pipeline : remettez-le dans le pipeline avant de saisir une offre.'
        using errcode = '23514';
    end if;
    return new;
  end if;

  if new.projet_acquereur_id <> old.projet_acquereur_id or new.bien_id <> old.bien_id then
    raise exception 'Une offre ne change ni d''acquéreur ni de bien.' using errcode = '23514';
  end if;
  if old.etat in ('acceptee', 'refusee') and new.etat <> old.etat then
    raise exception 'Cette offre a déjà sa réponse : saisissez une nouvelle offre.'
      using errcode = '23514';
  end if;
  if new.etat = 'acceptee' and old.etat <> 'acceptee'
     and not exists (select 1 from public.transactions where offre_id = new.id) then
    raise exception 'Une offre s''accepte par « Accepter l''offre », qui ouvre la transaction.'
      using errcode = '23514';
  end if;

  -- Profondeur 1 : l'offre est modifiée directement, pas par ses tours.
  if pg_trigger_depth() = 1 then
    if (new.montant, new.offre_le) is distinct from (old.montant, old.offre_le)
       or (new.etat = 'en_cours' and old.etat = 'contre_proposition')
       or ((new.contre_montant, new.contre_le) is distinct from (old.contre_montant, old.contre_le)
           and not (old.etat = 'en_cours' and new.etat = 'contre_proposition')) then
      raise exception 'Les montants et les dates d''une offre se notent dans ses tours.'
        using errcode = '23514';
    end if;
    if new.etat in ('acceptee', 'refusee') and new.etat <> old.etat then
      select max(tour_le) into dernier from public.offres_tours
      where user_id = new.user_id and offre_id = new.id;
      if new.reponse_le < dernier then
        raise exception 'La réponse suit le dernier tour, du %.', to_char(dernier, 'DD/MM/YYYY')
          using errcode = '22023';
      end if;
    end if;
  end if;
  return new;
end;
$$;

comment on function public.offres_verifier() is
  'Déclencheur : offre saisie sur un projet dans le pipeline, montants notés par ses tours, réponse définitive, acceptation par accepter_offre.';

create or replace function public.offres_noter_tours()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.offres_tours
      (user_id, offre_id, auteur, montant, tour_le, conditions, details)
    values (new.user_id, new.id, 'acquereur', new.montant, new.offre_le, new.conditions,
      case when new.etat <> 'refusee' and new.contre_montant is null then new.details else '' end);
  end if;
  if new.contre_montant is not null
     and (tg_op = 'INSERT'
          or (pg_trigger_depth() = 1 and old.etat = 'en_cours'
              and new.etat = 'contre_proposition')) then
    insert into public.offres_tours (user_id, offre_id, auteur, montant, tour_le, details)
    values (new.user_id, new.id, 'vendeur', new.contre_montant, new.contre_le,
      case when new.etat <> 'refusee' then new.details else '' end);
  end if;
  return null;
end;
$$;

comment on function public.offres_noter_tours() is
  'Déclencheur : premier tour d''une nouvelle offre ; contre-proposition écrite sur l''offre par l''ancienne version du site.';
revoke all on function public.offres_noter_tours() from public, anon, authenticated;

create trigger offres_noter_tours
  after insert or update on public.offres
  for each row execute function public.offres_noter_tours();

-- ---------------------------------------------------------------------------
-- 6. Anonymisation (texte de la migration 0063, plus les tours)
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
  update public.offres_tours
    set details = '', conditions = ''
    where offre_id in (
      select id from public.offres where projet_acquereur_id = any (projets_achat)
    ) and (details <> '' or conditions <> '');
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

-- ---------------------------------------------------------------------------
-- 7. Remise à zéro du projet de test (texte de la migration 0060, plus les tours)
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

  return total;
end;
$$;
