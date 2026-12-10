-- 0022_transactions
-- Offres et transactions (étape 2.3). Une transaction est un dossier de vente, de l'offre
-- acceptée à l'encaissement des honoraires.
--   1. Table « offres » : projet acquéreur, bien, montant, conditions, date, validité, état
--      (en cours, acceptée, refusée, contre-proposition avec son montant).
--   2. Table « transactions » : mandat, bien, projets vendeur et acquéreur, offre acceptée,
--      prix de vente, honoraires prévus et part du mandataire, notaires du vendeur et de
--      l'acquéreur (des contacts), étape du pipeline (offre acceptée, compromis, financement,
--      acte, honoraires), dates clés, état (en cours, vendue, annulée avec son motif).
--      Les critères de sortie des étapes sont vérifiés par la base.
--   3. Fonction « accepter_offre » : accepte l'offre, crée la transaction, passe le bien
--      « sous offre » et le projet acquéreur « gagné », en une seule opération.
--   4. La transaction tient le reste à jour : l'acte signé termine le mandat (vendu, le bien
--      suit) ; une transaction annulée remet le bien en mandat et rouvre le projet acquéreur.
--   5. Gardes : un projet acquéreur dont la vente est en cours ou faite reste gagné ; un
--      mandat dont la vente est en cours ne se clôture pas à la main.
--   6. La fusion de deux contacts transfère leur rôle de notaire dans les transactions.
--   7. « vider_donnees_test » efface aussi les offres et les transactions.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Table « offres »
-- ---------------------------------------------------------------------------
create table public.offres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  projet_acquereur_id uuid not null,
  bien_id uuid not null,

  montant integer not null
    constraint offres_montant_plausible check (montant between 1 and 2000000000),
  conditions text not null default ''
    constraint offres_conditions_longueur check (char_length(conditions) <= 2000),
  offre_le date not null,
  validite_le date,

  etat text not null default 'en_cours'
    constraint offres_etat_connu
      check (etat in ('en_cours', 'acceptee', 'refusee', 'contre_proposition')),
  -- Contre-proposition du vendeur : son montant et sa date.
  contre_montant integer
    constraint offres_contre_montant_plausible check (contre_montant between 1 and 2000000000),
  contre_le date,
  -- Réponse définitive : acceptée ou refusée.
  reponse_le date,
  details text not null default ''
    constraint offres_details_longueur check (char_length(details) <= 1000),

  constraint offres_user_id_id_unique unique (user_id, id),

  constraint offres_validite_apres_offre check (validite_le is null or validite_le >= offre_le),
  constraint offres_contre_coherente
    check ((contre_montant is null) = (contre_le is null)
           and (etat <> 'contre_proposition' or contre_montant is not null)),
  constraint offres_reponse_coherente
    check ((etat in ('acceptee', 'refusee')) = (reponse_le is not null)),
  constraint offres_reponse_apres_offre check (reponse_le is null or reponse_le >= offre_le),

  constraint offres_projet_acquereur_fk
    foreign key (user_id, projet_acquereur_id)
    references public.projets_acquereurs (user_id, id)
    on delete cascade,
  constraint offres_bien_fk
    foreign key (user_id, bien_id)
    references public.biens (user_id, id)
    on delete cascade
);

comment on table public.offres is
  'Offres d''achat d''un acquéreur sur un bien : montant, conditions, validité, réponse du vendeur.';
comment on column public.offres.conditions is
  'Conditions de l''offre (prêt, délais, conditions suspensives).';
comment on column public.offres.validite_le is 'Dernier jour de validité de l''offre.';
comment on column public.offres.etat is 'en_cours, acceptee, refusee, contre_proposition.';
comment on column public.offres.contre_montant is 'Contre-proposition du vendeur, en euros.';
comment on column public.offres.reponse_le is 'Jour de la réponse définitive (acceptée ou refusée).';
comment on column public.offres.details is 'Précision sur la réponse (raison d''un refus…).';

create index offres_user_id_idx on public.offres (user_id);
create index offres_projet_idx on public.offres (user_id, projet_acquereur_id, offre_le desc);
create index offres_bien_idx on public.offres (user_id, bien_id, offre_le desc);

create trigger offres_maj_updated_at
  before update on public.offres
  for each row execute function public.maj_updated_at();

revoke all on table public.offres from public, anon, authenticated;
grant select, insert, update on table public.offres to authenticated;

alter table public.offres enable row level security;

create policy offres_lecture_proprietaire on public.offres
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy offres_creation_proprietaire on public.offres
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy offres_modification_proprietaire on public.offres
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Table « transactions »
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  -- Ce qui est vendu, et à qui
  mandat_id uuid not null,
  bien_id uuid not null,
  projet_vendeur_id uuid,
  projet_acquereur_id uuid,
  offre_id uuid,

  -- Prix et honoraires
  prix_vente integer not null
    constraint transactions_prix_plausible check (prix_vente between 1 and 2000000000),
  honoraires_prevus integer
    constraint transactions_honoraires_plausibles check (honoraires_prevus between 0 and 2000000000),
  honoraires_part integer
    constraint transactions_part_plausible check (honoraires_part between 0 and 2000000000),

  -- Notaires, choisis parmi les contacts
  notaire_vendeur_id uuid,
  notaire_acquereur_id uuid,

  -- Où en est le dossier
  etape text not null default 'offre_acceptee'
    constraint transactions_etape_connue check (etape in (
      'offre_acceptee', 'compromis', 'financement', 'acte', 'honoraires'
    )),
  etape_le date not null default ((now() at time zone 'Europe/Paris')::date),

  -- Dates clés
  offre_acceptee_le date not null,
  compromis_prevu_le date,
  compromis_le date,
  notification_le date,
  sans_pret boolean not null default false,
  pret_limite_le date,
  accord_pret_le date,
  acte_prevu_le date,
  acte_le date,
  honoraires_encaisses_le date,

  -- Issue
  etat text not null default 'en_cours'
    constraint transactions_etat_connu check (etat in ('en_cours', 'vendue', 'annulee')),
  annulee_le date,
  motif_annulation text
    constraint transactions_motif_connu check (motif_annulation in (
      'refus_pret', 'retractation', 'condition_suspensive', 'desistement_acquereur',
      'desistement_vendeur', 'autre'
    )),
  motif_annulation_detail text not null default ''
    constraint transactions_motif_detail_longueur check (char_length(motif_annulation_detail) <= 500),

  notes text not null default ''
    constraint transactions_notes_longueur check (char_length(notes) <= 2000),

  constraint transactions_user_id_id_unique unique (user_id, id),

  constraint transactions_notaires_distincts
    check (notaire_vendeur_id is null or notaire_acquereur_id is null
           or notaire_vendeur_id <> notaire_acquereur_id),
  constraint transactions_part_dans_honoraires
    check (honoraires_part is null or honoraires_prevus is null
           or honoraires_part <= honoraires_prevus),
  -- Les dates suivent l'ordre du dossier.
  constraint transactions_compromis_apres_offre
    check (compromis_le is null or compromis_le >= offre_acceptee_le),
  constraint transactions_notification_apres_compromis
    check (notification_le is null or (compromis_le is not null and notification_le >= compromis_le)),
  constraint transactions_accord_apres_compromis
    check (accord_pret_le is null or (compromis_le is not null and accord_pret_le >= compromis_le)),
  constraint transactions_acte_apres_compromis
    check (acte_le is null or (compromis_le is not null and acte_le >= compromis_le)),
  constraint transactions_encaissement_apres_acte
    check (honoraires_encaisses_le is null or (acte_le is not null and honoraires_encaisses_le >= acte_le)),
  constraint transactions_sans_pret_coherent check (not (sans_pret and accord_pret_le is not null)),

  -- Critères de sortie : une étape suppose ceux des étapes précédentes.
  -- Offre acceptée → Compromis : le compromis est signé.
  constraint transactions_critere_offre
    check (etape = 'offre_acceptee' or compromis_le is not null),
  -- Compromis → Financement : le délai de rétractation est purgé (déclencheur ci-dessous).
  -- Financement → Acte : l'accord de prêt est obtenu, ou l'achat se fait sans prêt.
  constraint transactions_critere_financement
    check (etape in ('offre_acceptee', 'compromis', 'financement')
           or accord_pret_le is not null or sans_pret),
  -- Acte → Honoraires : l'acte est signé (et seulement alors).
  constraint transactions_critere_acte check ((etape = 'honoraires') = (acte_le is not null)),
  -- Honoraires → vendue : les honoraires sont encaissés.
  constraint transactions_vendue_coherente
    check ((etat = 'vendue') = (honoraires_encaisses_le is not null)),
  -- Annulée : avec son jour et son motif, jamais après l'acte.
  constraint transactions_annulee_coherente
    check ((etat = 'annulee') = (annulee_le is not null)
           and (etat = 'annulee') = (motif_annulation is not null)
           and (etat <> 'annulee' or acte_le is null)),

  constraint transactions_mandat_fk
    foreign key (user_id, mandat_id)
    references public.mandats (user_id, id)
    on delete cascade,
  constraint transactions_bien_fk
    foreign key (user_id, bien_id)
    references public.biens (user_id, id)
    on delete cascade,
  constraint transactions_projet_vendeur_fk
    foreign key (user_id, projet_vendeur_id)
    references public.projets_vendeurs (user_id, id)
    on delete set null (projet_vendeur_id),
  constraint transactions_projet_acquereur_fk
    foreign key (user_id, projet_acquereur_id)
    references public.projets_acquereurs (user_id, id)
    on delete set null (projet_acquereur_id),
  constraint transactions_offre_fk
    foreign key (user_id, offre_id)
    references public.offres (user_id, id)
    on delete set null (offre_id),
  constraint transactions_notaire_vendeur_fk
    foreign key (user_id, notaire_vendeur_id)
    references public.contacts (user_id, id)
    on delete set null (notaire_vendeur_id),
  constraint transactions_notaire_acquereur_fk
    foreign key (user_id, notaire_acquereur_id)
    references public.contacts (user_id, id)
    on delete set null (notaire_acquereur_id)
);

comment on table public.transactions is
  'Transactions : le dossier de vente, de l''offre acceptée à l''encaissement des honoraires.';
comment on column public.transactions.prix_vente is 'Prix de vente convenu, en euros.';
comment on column public.transactions.honoraires_prevus is 'Honoraires prévus de l''agence, en euros.';
comment on column public.transactions.honoraires_part is 'Part des honoraires revenant au mandataire, en euros.';
comment on column public.transactions.etape is
  'offre_acceptee, compromis, financement, acte, honoraires.';
comment on column public.transactions.etape_le is
  'Jour d''entrée dans l''étape, à Paris. Tenu par la base.';
comment on column public.transactions.compromis_le is 'Signature du compromis (avant-contrat).';
comment on column public.transactions.notification_le is
  'Notification du compromis à l''acquéreur : son délai de rétractation de 10 jours part du lendemain. Vide : le jour du compromis.';
comment on column public.transactions.sans_pret is 'Achat sans prêt : pas de condition de financement.';
comment on column public.transactions.pret_limite_le is
  'Date limite d''obtention du prêt (condition suspensive du compromis).';
comment on column public.transactions.acte_le is 'Signature de l''acte authentique chez le notaire.';
comment on column public.transactions.etat is 'en_cours, vendue (honoraires encaissés), annulee.';
comment on column public.transactions.motif_annulation is
  'Annulée : refus_pret, retractation, condition_suspensive, desistement_acquereur, desistement_vendeur, autre.';

create index transactions_user_id_idx on public.transactions (user_id);
-- Page Pipelines : les transactions d'un état, par étape.
create index transactions_pipeline_idx
  on public.transactions (user_id, etat, etape, etape_le)
  where archived_at is null;
create index transactions_mandat_idx on public.transactions (user_id, mandat_id);
create index transactions_bien_idx on public.transactions (user_id, bien_id);
create index transactions_projet_vendeur_idx on public.transactions (user_id, projet_vendeur_id)
  where projet_vendeur_id is not null;
create index transactions_projet_acquereur_idx on public.transactions (user_id, projet_acquereur_id)
  where projet_acquereur_id is not null;
create index transactions_notaire_vendeur_idx on public.transactions (user_id, notaire_vendeur_id)
  where notaire_vendeur_id is not null;
create index transactions_notaire_acquereur_idx on public.transactions (user_id, notaire_acquereur_id)
  where notaire_acquereur_id is not null;
-- Une offre ne fait qu'une transaction ; un bien n'a qu'une vente en cours.
create unique index transactions_offre_unique on public.transactions (user_id, offre_id)
  where offre_id is not null;
create unique index transactions_bien_en_cours_unique on public.transactions (user_id, bien_id)
  where etat = 'en_cours' and archived_at is null;

create trigger transactions_maj_updated_at
  before update on public.transactions
  for each row execute function public.maj_updated_at();

revoke all on table public.transactions from public, anon, authenticated;
grant select, insert, update on table public.transactions to authenticated;

alter table public.transactions enable row level security;

create policy transactions_lecture_proprietaire on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_creation_proprietaire on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_modification_proprietaire on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Vérifications d'une transaction : ses liens ne changent pas, une transaction terminée ne
-- bouge plus, l'acte signé ne se défait pas, la rétractation est purgée avant le financement.
-- La date d'entrée dans l'étape est tenue ici.
create or replace function public.transactions_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  fin_retractation date;
begin
  if tg_op = 'UPDATE' then
    -- (Un lien vidé par la suppression de l'offre ou du projet reste permis.)
    if new.mandat_id <> old.mandat_id or new.bien_id <> old.bien_id
       or (new.offre_id is distinct from old.offre_id and new.offre_id is not null)
       or (new.projet_acquereur_id is distinct from old.projet_acquereur_id
           and new.projet_acquereur_id is not null) then
      raise exception 'Une transaction ne change ni de bien, ni de mandat, ni d''acquéreur.'
        using errcode = '23514';
    end if;
    if old.etat <> 'en_cours' and (new.etat <> old.etat or new.etape <> old.etape
       or new.acte_le is distinct from old.acte_le) then
      raise exception 'Cette transaction est terminée : elle ne change plus d''étape ni d''état.'
        using errcode = '23514';
    end if;
    if old.acte_le is not null and new.acte_le is distinct from old.acte_le then
      raise exception 'L''acte est signé : sa date ne se retire plus.' using errcode = '23514';
    end if;
    if new.etape is distinct from old.etape then
      new.etape_le := aujourdhui;
    else
      new.etape_le := old.etape_le;
    end if;
  else
    new.etape_le := aujourdhui;
    -- Le mandat et la transaction portent sur le même bien.
    if not exists (
      select 1 from public.mandats where id = new.mandat_id and bien_id = new.bien_id
    ) then
      raise exception 'La transaction et son mandat doivent porter sur le même bien.'
        using errcode = '23514';
    end if;
  end if;

  if new.etape in ('financement', 'acte', 'honoraires')
     and (tg_op = 'INSERT' or old.etape in ('offre_acceptee', 'compromis')) then
    fin_retractation := coalesce(new.notification_le, new.compromis_le) + 10;
    if aujourdhui <= fin_retractation then
      raise exception 'Le délai de rétractation de l''acquéreur court jusqu''au % inclus : attendez sa fin pour passer au financement.',
        to_char(fin_retractation, 'DD/MM/YYYY') using errcode = '23514';
    end if;
  end if;

  if new.etat = 'en_cours' and new.archived_at is null
     and (tg_op = 'INSERT' or old.etat <> 'en_cours' or old.archived_at is not null)
     and exists (
       select 1 from public.transactions
       where user_id = new.user_id and bien_id = new.bien_id and id <> new.id
         and etat = 'en_cours' and archived_at is null
     ) then
    raise exception 'Ce bien a déjà une vente en cours : annulez-la avant d''en ouvrir une autre.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.transactions_verifier() is
  'Déclencheur : liens fixes, transaction terminée figée, acte définitif, rétractation purgée avant le financement, une vente en cours par bien.';

revoke all on function public.transactions_verifier() from public, anon, authenticated;

create trigger transactions_verifier
  before insert or update on public.transactions
  for each row execute function public.transactions_verifier();

-- Une offre : le projet est dans le pipeline à sa saisie ; une offre refusée ou acceptée ne
-- change plus de réponse ; « acceptée » seulement par accepter_offre (la transaction existe).
create or replace function public.offres_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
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
  return new;
end;
$$;

comment on function public.offres_verifier() is
  'Déclencheur : offre saisie sur un projet dans le pipeline, réponse définitive, acceptation par accepter_offre.';

revoke all on function public.offres_verifier() from public, anon, authenticated;

create trigger offres_verifier
  before insert or update on public.offres
  for each row execute function public.offres_verifier();

-- ---------------------------------------------------------------------------
-- 3. Accepter une offre : la transaction est créée (prix de l'offre, ou de la
-- contre-proposition acceptée), le bien passe « sous offre », le projet acquéreur est gagné.
-- Tout ou rien. Renvoie la transaction.
-- ---------------------------------------------------------------------------
create or replace function public.accepter_offre(
  p_offre uuid,
  p_accepte_le date,
  p_honoraires_prevus integer default null,
  p_honoraires_part integer default null,
  p_notaire_vendeur uuid default null,
  p_notaire_acquereur uuid default null,
  p_compromis_prevu_le date default null
)
returns setof public.transactions
language plpgsql
set search_path = ''
as $$
declare
  o public.offres;
  m public.mandats;
  pa public.projets_acquereurs;
  prix integer;
  t public.transactions;
begin
  select * into o from public.offres where id = p_offre and archived_at is null for update;
  if not found then
    raise exception 'Offre introuvable.' using errcode = 'P0002';
  end if;
  if o.etat not in ('en_cours', 'contre_proposition') then
    raise exception 'Cette offre a déjà sa réponse : saisissez une nouvelle offre.'
      using errcode = '23514';
  end if;
  if p_accepte_le is null or p_accepte_le < o.offre_le
     or p_accepte_le > (now() at time zone 'Europe/Paris')::date then
    raise exception 'La date d''acceptation tombe entre le jour de l''offre et aujourd''hui.'
      using errcode = '22023';
  end if;

  select * into pa from public.projets_acquereurs
  where id = o.projet_acquereur_id and archived_at is null for update;
  if not found or pa.etat <> 'actif' then
    raise exception 'Ce projet d''achat n''est plus dans le pipeline : remettez-le dans le pipeline avant d''accepter l''offre.'
      using errcode = '23514';
  end if;

  select * into m from public.mandats
  where user_id = o.user_id and bien_id = o.bien_id and etat = 'actif' and archived_at is null
  limit 1;
  if not found then
    raise exception 'Ce bien n''a pas de mandat actif : une vente ne s''ouvre que sur un bien en mandat.'
      using errcode = '23514';
  end if;

  prix := case when o.etat = 'contre_proposition' then o.contre_montant else o.montant end;

  insert into public.transactions (
    mandat_id, bien_id, projet_vendeur_id, projet_acquereur_id, offre_id, prix_vente,
    honoraires_prevus, honoraires_part, notaire_vendeur_id, notaire_acquereur_id,
    offre_acceptee_le, compromis_prevu_le, sans_pret
  ) values (
    m.id, o.bien_id, m.projet_vendeur_id, pa.id, o.id, prix,
    coalesce(
      p_honoraires_prevus,
      case when m.honoraires_pourcentage is not null
        then round(prix * m.honoraires_pourcentage / 100)::integer
        else m.honoraires_montant end
    ),
    p_honoraires_part, p_notaire_vendeur, p_notaire_acquereur, p_accepte_le,
    p_compromis_prevu_le, pa.financement = 'comptant'
  )
  returning * into t;

  update public.offres set etat = 'acceptee', reponse_le = p_accepte_le where id = o.id;

  -- Le projet acquéreur quitte son pipeline : l'offre est acceptée.
  update public.projets_acquereurs
  set etape = 'visites', etat = 'gagne', offre_bien_id = o.bien_id, offre_le = p_accepte_le
  where id = pa.id;

  return next t;
end;
$$;

comment on function public.accepter_offre(uuid, date, integer, integer, uuid, uuid, date) is
  'Accepte une offre : crée la transaction, passe le bien « sous offre » et le projet acquéreur « gagné », en une seule opération.';

revoke all on function public.accepter_offre(uuid, date, integer, integer, uuid, uuid, date)
  from public, anon;
grant execute on function public.accepter_offre(uuid, date, integer, integer, uuid, uuid, date)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Le bien, le mandat et le projet acquéreur suivent la transaction.
--   - Ouverte : le bien passe « sous offre ».
--   - Acte signé : le mandat est vendu (le bien passe « vendu » par mandats_suivre).
--   - Annulée : le bien revient « en mandat » (« en veille » si le mandat a pris fin) et le
--     projet acquéreur revient aux visites, dans le pipeline.
-- ---------------------------------------------------------------------------
create or replace function public.transactions_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.etat = 'en_cours' and new.archived_at is null then
      update public.biens set statut = 'sous_offre'
      where id = new.bien_id and user_id = new.user_id and statut = 'en_mandat';
    end if;
    return null;
  end if;

  if new.acte_le is not null and old.acte_le is null then
    update public.mandats set etat = 'vendu', etat_le = new.acte_le
    where id = new.mandat_id and user_id = new.user_id and etat = 'actif';
  end if;

  if new.etat = 'annulee' and old.etat = 'en_cours' then
    update public.biens
    set statut = case
          when exists (
            select 1 from public.mandats
            where id = new.mandat_id and etat = 'actif' and archived_at is null
          ) then 'en_mandat'
          else 'en_veille'
        end
    where id = new.bien_id and user_id = new.user_id and statut = 'sous_offre';

    update public.projets_acquereurs
    set etat = 'actif', etape = 'visites', offre_bien_id = null, offre_le = null
    where id = new.projet_acquereur_id and user_id = new.user_id and etat = 'gagne';
  end if;
  return null;
end;
$$;

comment on function public.transactions_suivre() is
  'Déclencheur : bien « sous offre », mandat vendu à l''acte, bien et projet acquéreur remis en place à l''annulation.';

revoke all on function public.transactions_suivre() from public, anon, authenticated;

create trigger transactions_suivre
  after insert or update of etat, acte_le on public.transactions
  for each row execute function public.transactions_suivre();

-- ---------------------------------------------------------------------------
-- 5. Gardes.
-- ---------------------------------------------------------------------------
-- Un projet acquéreur dont la vente est en cours ou faite reste gagné : on annule la
-- transaction pour le rouvrir.
create or replace function public.projets_acquereurs_garder_vente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.etat = 'gagne' and new.etat <> 'gagne'
     and exists (
       select 1 from public.transactions
       where projet_acquereur_id = new.id and user_id = new.user_id
         and etat in ('en_cours', 'vendue') and archived_at is null
     ) then
    raise exception 'Ce projet a une vente en cours ou signée : annulez la transaction pour reprendre la recherche.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.projets_acquereurs_garder_vente() is
  'Déclencheur : un projet acquéreur dont la transaction est en cours ou vendue reste gagné.';

revoke all on function public.projets_acquereurs_garder_vente() from public, anon, authenticated;

create trigger projets_acquereurs_garder_vente
  before update of etat on public.projets_acquereurs
  for each row execute function public.projets_acquereurs_garder_vente();

-- Un mandat dont la vente est en cours ne se clôture pas à la main : l'acte le termine,
-- ou l'on annule d'abord la transaction.
create or replace function public.mandats_garder_vente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.etat = 'actif' and new.etat <> 'actif'
     and exists (
       select 1 from public.transactions
       where mandat_id = new.id and user_id = new.user_id
         and etat = 'en_cours' and acte_le is null and archived_at is null
     ) then
    raise exception 'Ce mandat a une vente en cours : la signature de l''acte le clôturera. Annulez d''abord la transaction pour le clôturer autrement.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.mandats_garder_vente() is
  'Déclencheur : un mandat dont la transaction est en cours ne se clôture qu''à l''acte.';

revoke all on function public.mandats_garder_vente() from public, anon, authenticated;

create trigger mandats_garder_vente
  before update of etat on public.mandats
  for each row execute function public.mandats_garder_vente();

-- ---------------------------------------------------------------------------
-- 6. Fusion de deux contacts : les rôles de notaire suivent la personne.
-- (Reprise de la version de la migration 0013, avec les transactions en plus.)
-- ---------------------------------------------------------------------------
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

  return resultat;
end;
$$;

comment on function public.fusionner_contacts(uuid, uuid, jsonb) is
  'Fusionne deux contacts : la fiche gardée reçoit les valeurs réunies, l''autre est archivée et pointe vers elle.';

revoke all on function public.fusionner_contacts(uuid, uuid, jsonb) from public, anon;
grant execute on function public.fusionner_contacts(uuid, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Remise à zéro du projet de test : les offres et les transactions partent aussi.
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
