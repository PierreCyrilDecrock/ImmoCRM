-- 0023_echeancier_transaction
-- Échéancier et checklist du dossier de vente (étape 2.4). Le CRM suit les dates et les
-- pièces ; il ne rédige ni le compromis ni l'acte.
--   1. Fonction « est_jour_non_ouvre » : samedi, dimanche ou l'un des onze jours fériés
--      (Pâques calculé), comme dans l'application.
--   2. Table « transactions_echeances » : l'échéancier d'une vente (fin du délai de
--      rétractation de l'acquéreur, dépôt de la demande de prêt, obtention du prêt, autres
--      conditions suspensives saisies librement, acte), chaque échéance avec sa date, son
--      jour de réalisation et sa note.
--   3. Table « transactions_pieces » : la checklist des pièces du dossier, cochable avec une
--      date, adaptée au type de bien et modifiable.
--   4. Transactions : la case « vigilance sur l'origine des fonds effectuée », avec sa date
--      et sa note.
--   5. Chaque échéance crée sa tâche (colonne taches.transaction_echeance_id) ; la tâche et
--      l'échéance avancent ensemble.
--   6. À la signature du compromis, la base génère l'échéancier ; à l'ouverture d'une vente,
--      la checklist. Les dates du prêt et de l'acte restent les mêmes sur la vente et dans
--      l'échéancier ; l'accord de prêt, l'acte signé et le passage au financement cochent
--      l'échéance correspondante ; une vente terminée annule les tâches restantes.
--   7. Fonction « transactions_echeances_proches » : les échéances à 7 jours ou moins, ou
--      dépassées, des ventes en cours, pour le bloc Alertes.
--   8. Les ventes en cours existantes reçoivent leur checklist, et leur échéancier si le
--      compromis est signé.
-- Aucune donnée existante n'est modifiée ni supprimée ; l'étape 8 crée des échéances, des
-- pièces et des tâches. Conventions : voir docs/donnees.md. Les délais sont à faire valider
-- par un juriste.

-- ---------------------------------------------------------------------------
-- 1. Jours non ouvrés (mêmes règles que estJourNonOuvre dans l'application).
-- ---------------------------------------------------------------------------
create or replace function public.dimanche_de_paques(p_annee integer)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  a integer := p_annee % 19;
  b integer := p_annee / 100;
  c integer := p_annee % 100;
  d integer := b / 4;
  e integer := b % 4;
  f integer := (b + 8) / 25;
  g integer := (b - f + 1) / 3;
  h integer := (19 * a + b - d - g + 15) % 30;
  i integer := c / 4;
  k integer := c % 4;
  l integer := (32 + 2 * e + 2 * i - h - k) % 7;
  m integer := (a + 11 * h + 22 * l) / 451;
begin
  return make_date(
    p_annee,
    (h + l - 7 * m + 114) / 31,
    ((h + l - 7 * m + 114) % 31) + 1
  );
end;
$$;

comment on function public.dimanche_de_paques(integer) is
  'Dimanche de Pâques d''une année (calendrier grégorien, algorithme de Meeus).';

revoke all on function public.dimanche_de_paques(integer) from public, anon;
grant execute on function public.dimanche_de_paques(integer) to authenticated;

create or replace function public.est_jour_non_ouvre(p_jour date)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  annee integer := extract(year from p_jour)::integer;
  paques date := public.dimanche_de_paques(annee);
begin
  return extract(isodow from p_jour) >= 6
    or p_jour in (
      make_date(annee, 1, 1), paques + 1, make_date(annee, 5, 1), make_date(annee, 5, 8),
      paques + 39, paques + 50, make_date(annee, 7, 14), make_date(annee, 8, 15),
      make_date(annee, 11, 1), make_date(annee, 11, 11), make_date(annee, 12, 25)
    );
end;
$$;

comment on function public.est_jour_non_ouvre(date) is
  'Samedi, dimanche ou jour férié de France métropolitaine : un délai n''expire pas ce jour-là.';

revoke all on function public.est_jour_non_ouvre(date) from public, anon;
grant execute on function public.est_jour_non_ouvre(date) to authenticated;

-- Le premier jour ouvrable à partir de ce jour (lui-même s'il est ouvrable).
create or replace function public.jour_ouvrable(p_jour date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  jour date := p_jour;
begin
  while public.est_jour_non_ouvre(jour) loop
    jour := jour + 1;
  end loop;
  return jour;
end;
$$;

comment on function public.jour_ouvrable(date) is
  'Le jour donné, ou le premier jour ouvrable qui le suit.';

revoke all on function public.jour_ouvrable(date) from public, anon;
grant execute on function public.jour_ouvrable(date) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Table « transactions_echeances »
-- ---------------------------------------------------------------------------
create table public.transactions_echeances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  transaction_id uuid not null,
  nature text not null
    constraint transactions_echeances_nature_connue check (nature in (
      'retractation', 'depot_pret', 'obtention_pret', 'condition_suspensive', 'acte'
    )),
  libelle text not null
    constraint transactions_echeances_libelle_renseigne check (btrim(libelle) <> '')
    constraint transactions_echeances_libelle_longueur check (char_length(libelle) <= 200),
  echeance_le date not null,
  -- Jour où l'échéance a été tenue (vide : à venir, ou en retard si la date est passée).
  faite_le date,
  note text not null default ''
    constraint transactions_echeances_note_longueur check (char_length(note) <= 1000),

  constraint transactions_echeances_user_id_id_unique unique (user_id, id),

  constraint transactions_echeances_transaction_fk
    foreign key (user_id, transaction_id)
    references public.transactions (user_id, id)
    on delete cascade
);

comment on table public.transactions_echeances is
  'Échéancier d''une vente : rétractation de l''acquéreur, prêt (dépôt, obtention), autres conditions suspensives, acte. Chaque échéance a sa tâche.';
comment on column public.transactions_echeances.nature is
  'retractation, depot_pret, obtention_pret, condition_suspensive (saisie libre), acte.';
comment on column public.transactions_echeances.echeance_le is
  'Date limite (ou prévue, pour l''acte). Modifiable.';
comment on column public.transactions_echeances.faite_le is
  'Jour où l''échéance a été tenue : délai purgé, demande déposée, prêt obtenu, condition levée, acte signé.';

create index transactions_echeances_user_id_idx on public.transactions_echeances (user_id);
create index transactions_echeances_transaction_idx
  on public.transactions_echeances (user_id, transaction_id, echeance_le);
-- Bloc Alertes : les échéances non tenues, par date.
create index transactions_echeances_a_tenir_idx
  on public.transactions_echeances (user_id, echeance_le)
  where faite_le is null and archived_at is null;
-- Une seule échéance de chaque nature générée (rétractation, prêt, acte) par vente.
create unique index transactions_echeances_nature_unique
  on public.transactions_echeances (user_id, transaction_id, nature)
  where nature <> 'condition_suspensive' and archived_at is null;

create trigger transactions_echeances_maj_updated_at
  before update on public.transactions_echeances
  for each row execute function public.maj_updated_at();

revoke all on table public.transactions_echeances from public, anon, authenticated;
grant select, insert, update on table public.transactions_echeances to authenticated;

alter table public.transactions_echeances enable row level security;

create policy transactions_echeances_lecture_proprietaire on public.transactions_echeances
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_echeances_creation_proprietaire on public.transactions_echeances
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_echeances_modification_proprietaire on public.transactions_echeances
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Une échéance ne change pas de vente ni de nature.
create or replace function public.transactions_echeances_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.transaction_id <> old.transaction_id or new.nature <> old.nature then
    raise exception 'Une échéance ne change ni de vente ni de nature.' using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.transactions_echeances_verifier() is
  'Déclencheur : une échéance garde sa vente et sa nature.';

revoke all on function public.transactions_echeances_verifier() from public, anon, authenticated;

create trigger transactions_echeances_verifier
  before update on public.transactions_echeances
  for each row execute function public.transactions_echeances_verifier();

-- ---------------------------------------------------------------------------
-- 3. Table « transactions_pieces »
-- ---------------------------------------------------------------------------
create table public.transactions_pieces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  transaction_id uuid not null,
  rang smallint not null default 0
    constraint transactions_pieces_rang_positif check (rang >= 0),
  libelle text not null
    constraint transactions_pieces_libelle_renseigne check (btrim(libelle) <> '')
    constraint transactions_pieces_libelle_longueur check (char_length(libelle) <= 200),
  -- Pourquoi cette pièce (obligation de vigilance, copropriété…), en une ligne.
  detail text not null default ''
    constraint transactions_pieces_detail_longueur check (char_length(detail) <= 300),
  -- Pièce d'identité d'une partie : obligation de vigilance contre le blanchiment.
  vigilance boolean not null default false,
  recue_le date,
  note text not null default ''
    constraint transactions_pieces_note_longueur check (char_length(note) <= 500),

  constraint transactions_pieces_user_id_id_unique unique (user_id, id),

  constraint transactions_pieces_transaction_fk
    foreign key (user_id, transaction_id)
    references public.transactions (user_id, id)
    on delete cascade
);

comment on table public.transactions_pieces is
  'Checklist des pièces du dossier de vente : proposée selon le type de bien, modifiable, cochée avec la date de réception.';
comment on column public.transactions_pieces.rang is 'Ordre d''affichage dans la checklist.';
comment on column public.transactions_pieces.vigilance is
  'Pièce d''identité d''une partie (obligation de vigilance contre le blanchiment).';
comment on column public.transactions_pieces.recue_le is 'Jour de réception (vide : pièce attendue).';

create index transactions_pieces_user_id_idx on public.transactions_pieces (user_id);
create index transactions_pieces_transaction_idx
  on public.transactions_pieces (user_id, transaction_id, rang);

create trigger transactions_pieces_maj_updated_at
  before update on public.transactions_pieces
  for each row execute function public.maj_updated_at();

revoke all on table public.transactions_pieces from public, anon, authenticated;
grant select, insert, update on table public.transactions_pieces to authenticated;

alter table public.transactions_pieces enable row level security;

create policy transactions_pieces_lecture_proprietaire on public.transactions_pieces
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_pieces_creation_proprietaire on public.transactions_pieces
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_pieces_modification_proprietaire on public.transactions_pieces
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Une pièce ne change pas de vente.
create or replace function public.transactions_pieces_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.transaction_id <> old.transaction_id then
    raise exception 'Une pièce ne change pas de vente.' using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.transactions_pieces_verifier() is
  'Déclencheur : une pièce garde sa vente.';

revoke all on function public.transactions_pieces_verifier() from public, anon, authenticated;

create trigger transactions_pieces_verifier
  before update on public.transactions_pieces
  for each row execute function public.transactions_pieces_verifier();

-- ---------------------------------------------------------------------------
-- 4. Vigilance sur l'origine des fonds.
-- ---------------------------------------------------------------------------
alter table public.transactions
  add column vigilance_fonds_le date,
  add column vigilance_fonds_note text not null default ''
    constraint transactions_vigilance_note_longueur check (char_length(vigilance_fonds_note) <= 1000);

comment on column public.transactions.vigilance_fonds_le is
  'Vigilance sur l''origine des fonds de l''acquéreur effectuée ce jour (vide : pas encore).';
comment on column public.transactions.vigilance_fonds_note is
  'Ce qui a été vérifié (provenance de l''apport, justificatifs vus…).';

-- ---------------------------------------------------------------------------
-- 5. La tâche de chaque échéance.
-- ---------------------------------------------------------------------------
alter table public.taches
  add column transaction_echeance_id uuid,
  add constraint taches_transaction_echeance_fk
    foreign key (user_id, transaction_echeance_id)
    references public.transactions_echeances (user_id, id)
    on delete set null (transaction_echeance_id);

comment on column public.taches.transaction_echeance_id is
  'Tâche d''une échéance de vente (échéancier du compromis), créée et tenue à jour par la base.';

create index taches_transaction_echeance_idx on public.taches (user_id, transaction_echeance_id)
  where transaction_echeance_id is not null;

-- Le motif de la tâche d'une échéance, selon sa nature.
create or replace function public.motif_echeance_transaction(p_nature text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_nature
    when 'retractation' then
      'Dernier jour du délai de rétractation de l''acquéreur. Le lendemain, vérifiez auprès du notaire qu''aucune rétractation n''est arrivée.'
    when 'depot_pret' then
      'Date limite de dépôt de la demande de prêt prévue au compromis : demandez à l''acquéreur le justificatif de dépôt.'
    when 'obtention_pret' then
      'Date limite d''obtention du prêt (condition suspensive) : demandez l''accord de prêt, ou une prorogation écrite.'
    when 'acte' then
      'Signature de l''acte authentique prévue : confirmez la date et le lieu avec les notaires et les parties.'
    else
      'Condition suspensive du compromis à lever : vérifiez qu''elle est réalisée et notez-le dans l''échéancier.'
  end;
$$;

revoke all on function public.motif_echeance_transaction(text) from public, anon;
grant execute on function public.motif_echeance_transaction(text) to authenticated;

-- Crée la tâche d'une échéance non tenue d'une vente en cours, si elle n'en a pas déjà une
-- à faire. Liée à l'acquéreur, au bien et au projet d'achat.
create or replace function public.planifier_tache_echeance(p_echeance uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.taches (
    user_id, titre, motif, categorie, priorite, echeance, contact_id, bien_id,
    projet_acquereur_id, transaction_echeance_id
  )
  select
    e.user_id,
    left(e.libelle, 200),
    public.motif_echeance_transaction(e.nature),
    'administratif',
    case when e.nature in ('retractation', 'obtention_pret', 'acte') then 1 else 2 end,
    e.echeance_le,
    pa.contact_id,
    t.bien_id,
    t.projet_acquereur_id,
    e.id
  from public.transactions_echeances e
  join public.transactions t on t.id = e.transaction_id and t.user_id = e.user_id
  left join public.projets_acquereurs pa
    on pa.id = t.projet_acquereur_id and pa.user_id = t.user_id
  where e.id = p_echeance and e.faite_le is null and e.archived_at is null
    and t.etat = 'en_cours' and t.archived_at is null
    and not exists (
      select 1 from public.taches ta
      where ta.transaction_echeance_id = e.id and ta.user_id = e.user_id
        and ta.etat = 'a_faire' and ta.archived_at is null
    );
$$;

comment on function public.planifier_tache_echeance(uuid) is
  'Crée la tâche d''une échéance de vente non tenue, s''il n''y en a pas déjà une à faire.';

-- Les déclencheurs s'exécutent avec les droits du compte connecté (règles d'accès par ligne).
revoke all on function public.planifier_tache_echeance(uuid) from public, anon;
grant execute on function public.planifier_tache_echeance(uuid) to authenticated;

-- L'échéance change : sa tâche suit (création, date et titre, faite, annulée), et les dates
-- du prêt et de l'acte sont recopiées sur la vente.
create or replace function public.transactions_echeances_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  active boolean := new.faite_le is null and new.archived_at is null;
begin
  if tg_op = 'INSERT' then
    perform public.planifier_tache_echeance(new.id);
    return null;
  end if;

  if new.archived_at is not null and old.archived_at is null then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  elsif new.faite_le is not null and old.faite_le is null then
    update public.taches set etat = 'faite', cloturee_le = now()
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  elsif active and (old.faite_le is not null or old.archived_at is not null) then
    perform public.planifier_tache_echeance(new.id);
  elsif active then
    update public.taches
    set echeance = new.echeance_le, titre = left(new.libelle, 200)
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null
      and (echeance <> new.echeance_le or titre <> left(new.libelle, 200));
  end if;

  -- La vente garde les mêmes dates que son échéancier.
  if new.archived_at is null and new.echeance_le <> old.echeance_le then
    if new.nature = 'obtention_pret' then
      update public.transactions set pret_limite_le = new.echeance_le
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and pret_limite_le is distinct from new.echeance_le;
    elsif new.nature = 'acte' then
      update public.transactions set acte_prevu_le = new.echeance_le
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and acte_prevu_le is distinct from new.echeance_le;
    end if;
  end if;
  return null;
end;
$$;

comment on function public.transactions_echeances_suivre() is
  'Déclencheur : la tâche d''une échéance suit l''échéance ; les dates du prêt et de l''acte sont recopiées sur la vente.';

revoke all on function public.transactions_echeances_suivre() from public, anon, authenticated;

create trigger transactions_echeances_suivre
  after insert or update on public.transactions_echeances
  for each row execute function public.transactions_echeances_suivre();

-- La tâche d'une échéance est faite : l'échéance est tenue, ce jour-là.
create or replace function public.taches_echeance_faite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.transactions_echeances
  set faite_le = (coalesce(new.cloturee_le, now()) at time zone 'Europe/Paris')::date
  where id = new.transaction_echeance_id and user_id = new.user_id and faite_le is null;
  return null;
end;
$$;

comment on function public.taches_echeance_faite() is
  'Déclencheur : la tâche d''une échéance de vente est faite, l''échéance est notée tenue.';

revoke all on function public.taches_echeance_faite() from public, anon, authenticated;

create trigger taches_echeance_faite
  after update of etat on public.taches
  for each row
  when (new.transaction_echeance_id is not null and new.etat = 'faite' and old.etat <> 'faite')
  execute function public.taches_echeance_faite();

-- ---------------------------------------------------------------------------
-- 6. Génération et suivi par la vente.
-- ---------------------------------------------------------------------------

-- Délais proposés (repris dans l'application, `DELAIS_ECHEANCIER`) : dépôt de la demande de
-- prêt 10 jours après le compromis, obtention du prêt 45 jours après (sauf date limite déjà
-- notée), acte 90 jours après (sauf date prévue). Une date qui tomberait un samedi, un
-- dimanche ou un jour férié va au premier jour ouvrable suivant. La rétractation de
-- l'acquéreur finit 10 jours après la notification (ou le compromis), prorogée de même.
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
      public.jour_ouvrable(t.compromis_le + 10)
    );
    insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
    values (
      t.user_id, t.id, 'obtention_pret', 'Obtention du prêt',
      coalesce(t.pret_limite_le, public.jour_ouvrable(t.compromis_le + 45)),
      t.accord_pret_le
    );
  end if;

  insert into public.transactions_echeances (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
  values (
    t.user_id, t.id, 'acte', 'Signature de l''acte',
    coalesce(t.acte_prevu_le, public.jour_ouvrable(t.compromis_le + 90)),
    t.acte_le
  );
end;
$$;

comment on function public.generer_echeancier_transaction(uuid) is
  'Génère l''échéancier d''une vente dont le compromis est signé (rétractation, prêt, acte), s''il n''existe pas encore.';

revoke all on function public.generer_echeancier_transaction(uuid) from public, anon;
grant execute on function public.generer_echeancier_transaction(uuid) to authenticated;

-- La checklist proposée pour un bien : les pièces de toute vente, puis celles propres au type
-- (appartement ou maison ancien, neuf, viager, commerce, terrain), et à la copropriété.
-- La liste reste modifiable sur la fiche de la vente (ajouter, renommer, retirer).
create or replace function public.modele_pieces_transaction(
  p_type text,
  p_categorie text,
  p_copropriete boolean,
  p_commerce_nature text,
  p_sans_pret boolean
)
returns table (rang integer, libelle text, detail text, vigilance boolean)
language sql
immutable
set search_path = ''
as $$
  with pieces (n, libelle, detail, vigilance, retenue) as (
    values
      (1, 'Pièce d''identité du vendeur', 'Obligation de vigilance contre le blanchiment', true, true),
      (2, 'Pièces d''identité des acquéreurs', 'Obligation de vigilance contre le blanchiment', true, true),
      (3, 'Offre d''achat signée', '', false, true),
      (4, 'Titre de propriété du vendeur', '', false, true),
      (5, 'Justificatif de financement de l''acquéreur',
        case when p_sans_pret then 'Attestation de fonds disponibles'
          else 'Accord de principe, puis offre de prêt' end, false, true),
      (6, 'Dernier avis de taxe foncière', '', false, true),
      -- Logements et murs de commerce : diagnostics.
      (7, 'Dossier de diagnostics techniques',
        'DPE, amiante, plomb, électricité, gaz, termites, état des risques…', false,
        p_type in ('appartement', 'maison')
          or (p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'fonds')),
      (8, 'État des risques et pollutions', 'Moins de 6 mois', false, p_type = 'terrain'),
      -- Copropriété.
      (9, 'Règlement de copropriété et état descriptif de division', 'Copropriété', false,
        coalesce(p_copropriete, p_type = 'appartement') and p_type <> 'terrain'),
      (10, 'Procès-verbaux des trois dernières assemblées générales', 'Copropriété', false,
        coalesce(p_copropriete, p_type = 'appartement') and p_type <> 'terrain'),
      (11, 'Pré-état daté et fiche synthétique', 'Copropriété (syndic)', false,
        coalesce(p_copropriete, p_type = 'appartement') and p_type <> 'terrain'),
      (12, 'Carnet d''entretien de l''immeuble', 'Copropriété', false,
        coalesce(p_copropriete, p_type = 'appartement') and p_type <> 'terrain'),
      (13, 'Mesurage loi Carrez', 'Lot de copropriété', false,
        coalesce(p_copropriete, p_type = 'appartement') and p_type <> 'terrain'),
      -- Neuf.
      (14, 'Permis de construire et déclaration d''achèvement des travaux', 'Neuf', false,
        p_categorie = 'neuf'),
      (15, 'Attestation d''assurance dommages-ouvrage', 'Neuf (moins de 10 ans)', false,
        p_categorie = 'neuf'),
      (16, 'Attestation de respect de la réglementation thermique', 'Neuf', false,
        p_categorie = 'neuf'),
      (17, 'Plans et notice descriptive', 'Neuf', false, p_categorie = 'neuf'),
      -- Viager.
      (18, 'Actes de naissance des crédirentiers', 'Viager : âge des vendeurs', false,
        p_categorie = 'viager'),
      (19, 'Calcul du bouquet et de la rente', 'Viager : valeur, occupation, barème retenu', false,
        p_categorie = 'viager'),
      (20, 'Clause d''indexation de la rente', 'Viager', false, p_categorie = 'viager'),
      (21, 'Contrat d''assurance du bien en viager', 'Viager : qui assure quoi', false,
        p_categorie = 'viager'),
      -- Commerce.
      (22, 'Bail commercial et ses avenants', 'Commerce', false, p_type = 'commerce'),
      (23, 'Extrait Kbis du vendeur', 'Commerce : fonds', false,
        p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'murs'),
      (24, 'Trois derniers bilans et chiffre d''affaires', 'Commerce : fonds', false,
        p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'murs'),
      (25, 'Inventaire du matériel', 'Commerce : fonds', false,
        p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'murs'),
      (26, 'État des inscriptions et privilèges', 'Commerce : fonds', false,
        p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'murs'),
      -- Terrain.
      (27, 'Certificat d''urbanisme', 'Terrain', false, p_type = 'terrain'),
      (28, 'Plan de bornage', 'Terrain : géomètre', false, p_type = 'terrain'),
      (29, 'Étude géotechnique', 'Terrain constructible en zone argileuse', false,
        p_type = 'terrain')
  )
  select (row_number() over (order by p.n))::integer - 1, p.libelle, p.detail, p.vigilance
  from pieces p
  where p.retenue
  order by p.n;
$$;

comment on function public.modele_pieces_transaction(text, text, boolean, text, boolean) is
  'Checklist proposée pour le dossier de vente, selon le type de bien, le type secondaire, la copropriété, la nature d''un commerce et le financement.';

revoke all on function public.modele_pieces_transaction(text, text, boolean, text, boolean)
  from public, anon;
grant execute on function public.modele_pieces_transaction(text, text, boolean, text, boolean)
  to authenticated;

-- Crée la checklist d'une vente qui n'en a pas.
create or replace function public.generer_pieces_transaction(p_transaction uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  t public.transactions;
  b public.biens;
begin
  select * into t from public.transactions where id = p_transaction;
  if not found then
    return;
  end if;
  if exists (
    select 1 from public.transactions_pieces where transaction_id = t.id and user_id = t.user_id
  ) then
    return;
  end if;
  select * into b from public.biens where id = t.bien_id and user_id = t.user_id;
  insert into public.transactions_pieces (user_id, transaction_id, rang, libelle, detail, vigilance)
  select t.user_id, t.id, m.rang, m.libelle, m.detail, m.vigilance
  from public.modele_pieces_transaction(
    b.type, b.categorie, b.copropriete, b.commerce_nature, t.sans_pret
  ) m;
end;
$$;

comment on function public.generer_pieces_transaction(uuid) is
  'Crée la checklist des pièces d''une vente, selon son bien, si elle n''en a pas encore.';

revoke all on function public.generer_pieces_transaction(uuid) from public, anon;
grant execute on function public.generer_pieces_transaction(uuid) to authenticated;

-- La vente change : checklist à l'ouverture, échéancier au compromis, dates et échéances
-- tenues à jour, tâches annulées quand la vente se termine.
create or replace function public.transactions_echeancier_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if tg_op = 'INSERT' then
    perform public.generer_pieces_transaction(new.id);
    perform public.generer_echeancier_transaction(new.id);
    return null;
  end if;

  if new.compromis_le is not null and old.compromis_le is null then
    perform public.generer_echeancier_transaction(new.id);
  end if;

  -- Dates modifiées sur la vente : l'échéance non tenue suit.
  if new.pret_limite_le is not null and new.pret_limite_le is distinct from old.pret_limite_le then
    update public.transactions_echeances set echeance_le = new.pret_limite_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null and echeance_le <> new.pret_limite_le;
  end if;
  if new.acte_prevu_le is not null and new.acte_prevu_le is distinct from old.acte_prevu_le then
    update public.transactions_echeances set echeance_le = new.acte_prevu_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null and echeance_le <> new.acte_prevu_le;
  end if;

  -- Ce qui est fait sur la vente coche l'échéance.
  if new.etape in ('financement', 'acte', 'honoraires')
     and old.etape in ('offre_acceptee', 'compromis') then
    update public.transactions_echeances set faite_le = aujourdhui
    where transaction_id = new.id and user_id = new.user_id and nature = 'retractation'
      and faite_le is null and archived_at is null;
  end if;
  if new.accord_pret_le is not null and old.accord_pret_le is null then
    update public.transactions_echeances set faite_le = new.accord_pret_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null;
  end if;
  if new.sans_pret and not old.sans_pret then
    update public.transactions_echeances set archived_at = now()
    where transaction_id = new.id and user_id = new.user_id
      and nature in ('depot_pret', 'obtention_pret') and faite_le is null and archived_at is null;
  end if;
  if new.acte_le is not null and old.acte_le is null then
    update public.transactions_echeances set faite_le = new.acte_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null;
  end if;

  -- Vente terminée ou archivée : les tâches des échéances restantes sont annulées.
  if (new.etat <> 'en_cours' or new.archived_at is not null)
     and old.etat = 'en_cours' and old.archived_at is null then
    update public.taches ta set etat = 'annulee', cloturee_le = now()
    from public.transactions_echeances e
    where e.transaction_id = new.id and e.user_id = new.user_id
      and ta.transaction_echeance_id = e.id and ta.user_id = new.user_id
      and ta.etat = 'a_faire' and ta.archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.transactions_echeancier_suivre() is
  'Déclencheur : checklist à l''ouverture d''une vente, échéancier au compromis, dates du prêt et de l''acte, échéances cochées, tâches annulées à la fin de la vente.';

revoke all on function public.transactions_echeancier_suivre() from public, anon, authenticated;

create trigger transactions_echeancier_suivre
  after insert or update on public.transactions
  for each row execute function public.transactions_echeancier_suivre();

-- ---------------------------------------------------------------------------
-- 7. Échéances proches ou dépassées des ventes en cours, pour le bloc Alertes.
-- ---------------------------------------------------------------------------
-- Les échéances non tenues des ventes en cours dont la date tombe dans `p_jours` jours au plus,
-- ou est passée ; les plus proches d'abord, `p_limite` lignes au plus (50 au maximum) ;
-- `total` donne le nombre d'échéances concernées.
create or replace function public.transactions_echeances_proches(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_jours integer default 7,
  p_limite integer default 10
)
returns table (
  echeance_id uuid,
  transaction_id uuid,
  nature text,
  libelle text,
  echeance_le date,
  jours integer,
  bien_id uuid,
  contact_id uuid,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  select e.id, e.transaction_id, e.nature, e.libelle, e.echeance_le,
    (e.echeance_le - p_aujourdhui), t.bien_id, pa.contact_id, count(*) over ()
  from public.transactions_echeances e
  join public.transactions t on t.id = e.transaction_id
  left join public.projets_acquereurs pa on pa.id = t.projet_acquereur_id
  where e.faite_le is null and e.archived_at is null
    and t.etat = 'en_cours' and t.archived_at is null
    and e.echeance_le <= p_aujourdhui + greatest(p_jours, 0)
  order by e.echeance_le, e.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.transactions_echeances_proches(date, integer, integer) is
  'Écran Aujourd''hui : échéances non tenues des ventes en cours, à p_jours jours ou moins, ou dépassées.';

revoke all on function public.transactions_echeances_proches(date, integer, integer)
  from public, anon, authenticated;
grant execute on function public.transactions_echeances_proches(date, integer, integer)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Les ventes en cours existantes : checklist, et échéancier si le compromis est signé.
-- (La migration s'exécute sans compte connecté : chaque ligne garde son propriétaire.)
-- ---------------------------------------------------------------------------
select public.generer_pieces_transaction(t.id)
from public.transactions t
where t.etat = 'en_cours' and t.archived_at is null;

select public.generer_echeancier_transaction(t.id)
from public.transactions t
where t.etat = 'en_cours' and t.archived_at is null and t.compromis_le is not null;
