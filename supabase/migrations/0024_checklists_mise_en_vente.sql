-- 0024_checklists_mise_en_vente
-- Modèles de checklist et checklist de mise en vente (étape 2.5). Le CRM ne rédige ni ne
-- diffuse l'annonce : il vérifie que les mentions obligatoires sont renseignées avant qu'elle
-- soit dite « prête », et que la diffusion attend la fin du délai de rétractation.
--   1. Réglages : la mention du statut d'agent commercial, exigée par les annonces.
--   2. Table « checklists_modeles » : les lignes des modèles de checklist, modifiables dans
--      Réglages. Deux modèles : la mise en vente (à la signature d'un mandat) et les pièces
--      du dossier de vente (à l'ouverture d'une vente, étape 2.4). Un modèle modifié ne
--      s'applique qu'aux checklists créées ensuite.
--   3. Modèles conseillés : fonctions « initialiser_modeles_checklists » (au premier besoin)
--      et « retablir_modele_checklist » (Réglages : revenir au modèle conseillé).
--   4. Table « mandats_checklist » : la checklist de mise en vente d'un mandat. Chaque ligne
--      peut porter une date d'échéance ; elle a alors sa tâche (taches.mandat_checklist_id),
--      qui suit la ligne.
--   5. Contrôles : « Annonce rédigée » ne se coche que si le prix, les honoraires, le DPE et
--      le GES et la mention d'agent commercial sont renseignés (fonction « manques_annonce ») ;
--      « Diffusion lancée » ne se coche pas pendant le délai de rétractation d'un mandat signé
--      hors établissement, sauf demande expresse du vendeur.
--   6. À la signature d'un mandat, la base crée sa checklist ; un mandat terminé annule les
--      tâches restantes. La checklist des pièces d'une vente vient désormais du modèle.
--   7. Les comptes existants reçoivent les modèles conseillés ; les mandats actifs existants
--      reçoivent leur checklist, sans date ni tâche.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.
-- Les mentions et délais sont à faire valider par un juriste.

-- ---------------------------------------------------------------------------
-- 1. Mention du statut d'agent commercial.
-- ---------------------------------------------------------------------------
alter table public.reglages
  add column mention_agent_commercial text not null default ''
    constraint reglages_mention_agent_longueur check (char_length(mention_agent_commercial) <= 500);

comment on column public.reglages.mention_agent_commercial is
  'Mention du statut d''agent commercial à reprendre dans les annonces (immatriculation au RSAC, réseau). Vide : à renseigner avant qu''une annonce soit prête.';

-- ---------------------------------------------------------------------------
-- 2. Table « checklists_modeles »
-- ---------------------------------------------------------------------------
create table public.checklists_modeles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  modele text not null
    constraint checklists_modeles_modele_connu check (modele in ('mise_en_vente', 'pieces_vente')),
  rang smallint not null default 0
    constraint checklists_modeles_rang_positif check (rang >= 0),
  libelle text not null
    constraint checklists_modeles_libelle_renseigne check (btrim(libelle) <> '')
    constraint checklists_modeles_libelle_longueur check (char_length(libelle) <= 200),
  detail text not null default ''
    constraint checklists_modeles_detail_longueur check (char_length(detail) <= 300),

  -- Mise en vente : contrôle attaché à la ligne, et délai proposé après la signature.
  controle text
    constraint checklists_modeles_controle_connu check (controle in ('annonce', 'diffusion')),
  delai_jours smallint
    constraint checklists_modeles_delai_plausible check (delai_jours between 0 and 365),

  -- Pièces de vente : les ventes concernées, et pièce d'identité d'une partie.
  condition text not null default 'toujours'
    constraint checklists_modeles_condition_connue check (condition in (
      'toujours', 'avec_pret', 'sans_pret', 'diagnostics', 'copropriete', 'neuf', 'viager',
      'commerce', 'fonds', 'terrain'
    )),
  vigilance boolean not null default false,

  constraint checklists_modeles_user_id_id_unique unique (user_id, id),
  constraint checklists_modeles_champs_du_modele check (
    case modele
      when 'mise_en_vente' then condition = 'toujours' and not vigilance
      else controle is null and delai_jours is null
    end
  )
);

comment on table public.checklists_modeles is
  'Lignes des modèles de checklist, modifiables dans Réglages : mise en vente (à la signature d''un mandat) et pièces du dossier de vente (à l''ouverture d''une vente).';
comment on column public.checklists_modeles.modele is 'mise_en_vente ou pieces_vente.';
comment on column public.checklists_modeles.controle is
  'Mise en vente : annonce (mentions obligatoires vérifiées) ou diffusion (bloquée pendant la rétractation).';
comment on column public.checklists_modeles.delai_jours is
  'Mise en vente : échéance proposée, en jours après la signature (vide : pas de date ni de tâche).';
comment on column public.checklists_modeles.condition is
  'Pièces de vente : les ventes qui reçoivent la pièce (toutes, avec ou sans prêt, logement ou murs, copropriété, neuf, viager, commerce, fonds, terrain).';
comment on column public.checklists_modeles.vigilance is
  'Pièces de vente : pièce d''identité d''une partie (obligation de vigilance contre le blanchiment).';

create index checklists_modeles_user_id_idx on public.checklists_modeles (user_id);
create index checklists_modeles_modele_idx
  on public.checklists_modeles (user_id, modele, rang) where archived_at is null;
-- Une seule ligne « annonce » et une seule ligne « diffusion » par modèle.
create unique index checklists_modeles_controle_unique
  on public.checklists_modeles (user_id, controle)
  where controle is not null and archived_at is null;

create trigger checklists_modeles_maj_updated_at
  before update on public.checklists_modeles
  for each row execute function public.maj_updated_at();

revoke all on table public.checklists_modeles from public, anon, authenticated;
grant select, insert, update on table public.checklists_modeles to authenticated;

alter table public.checklists_modeles enable row level security;

create policy checklists_modeles_lecture_proprietaire on public.checklists_modeles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy checklists_modeles_creation_proprietaire on public.checklists_modeles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy checklists_modeles_modification_proprietaire on public.checklists_modeles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Une ligne garde son modèle et son contrôle ; une ligne de contrôle ne se retire pas.
create or replace function public.checklists_modeles_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.modele <> old.modele or new.controle is distinct from old.controle then
    raise exception 'Une ligne de modèle garde son modèle et son contrôle.' using errcode = '23514';
  end if;
  if new.controle is not null and new.archived_at is not null and old.archived_at is null then
    raise exception 'Cette ligne porte un contrôle obligatoire : elle ne peut pas être retirée du modèle.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.checklists_modeles_verifier() is
  'Déclencheur : une ligne de modèle garde son modèle et son contrôle ; une ligne de contrôle reste.';

revoke all on function public.checklists_modeles_verifier() from public, anon, authenticated;

create trigger checklists_modeles_verifier
  before update on public.checklists_modeles
  for each row execute function public.checklists_modeles_verifier();

-- ---------------------------------------------------------------------------
-- 3. Modèles conseillés.
-- ---------------------------------------------------------------------------

-- Les lignes conseillées d'un modèle. La mise en vente : diagnostics commandés puis reçus,
-- photos, annonce rédigée, panneau posé, diffusion lancée. Les pièces de vente : la liste
-- de l'étape 2.4 (modele_pieces_transaction), chaque pièce avec ses ventes concernées.
create or replace function public.modele_checklist_conseille(p_modele text)
returns table (
  rang integer, libelle text, detail text, controle text, delai_jours integer,
  condition text, vigilance boolean
)
language sql
immutable
set search_path = ''
as $$
  select l.rang, l.libelle, l.detail, l.controle, l.delai_jours, l.condition, l.vigilance
  from (values
    ('mise_en_vente', 0, 'Diagnostics commandés', 'DPE, amiante, plomb, électricité, gaz, termites, état des risques…', null, 2, 'toujours', false),
    ('mise_en_vente', 1, 'Diagnostics reçus', 'Le DPE et le GES sont à noter sur la fiche du bien', null, 15, 'toujours', false),
    ('mise_en_vente', 2, 'Photos', '', null, 7, 'toujours', false),
    ('mise_en_vente', 3, 'Annonce rédigée', 'Prix, honoraires et qui les paie, DPE et GES, statut d''agent commercial', 'annonce', 10, 'toujours', false),
    ('mise_en_vente', 4, 'Panneau posé', 'Avec l''accord écrit du vendeur', null, 7, 'toujours', false),
    ('mise_en_vente', 5, 'Diffusion lancée', 'Pas avant la fin du délai de rétractation d''un mandat signé hors établissement', 'diffusion', 15, 'toujours', false),
    ('pieces_vente', 0, 'Pièce d''identité du vendeur', 'Obligation de vigilance contre le blanchiment', null, null, 'toujours', true),
    ('pieces_vente', 1, 'Pièces d''identité des acquéreurs', 'Obligation de vigilance contre le blanchiment', null, null, 'toujours', true),
    ('pieces_vente', 2, 'Offre d''achat signée', '', null, null, 'toujours', false),
    ('pieces_vente', 3, 'Titre de propriété du vendeur', '', null, null, 'toujours', false),
    ('pieces_vente', 4, 'Justificatif de financement de l''acquéreur', 'Accord de principe, puis offre de prêt', null, null, 'avec_pret', false),
    ('pieces_vente', 5, 'Justificatif de financement de l''acquéreur', 'Attestation de fonds disponibles', null, null, 'sans_pret', false),
    ('pieces_vente', 6, 'Dernier avis de taxe foncière', '', null, null, 'toujours', false),
    ('pieces_vente', 7, 'Dossier de diagnostics techniques', 'DPE, amiante, plomb, électricité, gaz, termites, état des risques…', null, null, 'diagnostics', false),
    ('pieces_vente', 8, 'État des risques et pollutions', 'Moins de 6 mois', null, null, 'terrain', false),
    ('pieces_vente', 9, 'Règlement de copropriété et état descriptif de division', 'Copropriété', null, null, 'copropriete', false),
    ('pieces_vente', 10, 'Procès-verbaux des trois dernières assemblées générales', 'Copropriété', null, null, 'copropriete', false),
    ('pieces_vente', 11, 'Pré-état daté et fiche synthétique', 'Copropriété (syndic)', null, null, 'copropriete', false),
    ('pieces_vente', 12, 'Carnet d''entretien de l''immeuble', 'Copropriété', null, null, 'copropriete', false),
    ('pieces_vente', 13, 'Mesurage loi Carrez', 'Lot de copropriété', null, null, 'copropriete', false),
    ('pieces_vente', 14, 'Permis de construire et déclaration d''achèvement des travaux', 'Neuf', null, null, 'neuf', false),
    ('pieces_vente', 15, 'Attestation d''assurance dommages-ouvrage', 'Neuf (moins de 10 ans)', null, null, 'neuf', false),
    ('pieces_vente', 16, 'Attestation de respect de la réglementation thermique', 'Neuf', null, null, 'neuf', false),
    ('pieces_vente', 17, 'Plans et notice descriptive', 'Neuf', null, null, 'neuf', false),
    ('pieces_vente', 18, 'Actes de naissance des crédirentiers', 'Viager : âge des vendeurs', null, null, 'viager', false),
    ('pieces_vente', 19, 'Calcul du bouquet et de la rente', 'Viager : valeur, occupation, barème retenu', null, null, 'viager', false),
    ('pieces_vente', 20, 'Clause d''indexation de la rente', 'Viager', null, null, 'viager', false),
    ('pieces_vente', 21, 'Contrat d''assurance du bien en viager', 'Viager : qui assure quoi', null, null, 'viager', false),
    ('pieces_vente', 22, 'Bail commercial et ses avenants', 'Commerce', null, null, 'commerce', false),
    ('pieces_vente', 23, 'Extrait Kbis du vendeur', 'Commerce : fonds', null, null, 'fonds', false),
    ('pieces_vente', 24, 'Trois derniers bilans et chiffre d''affaires', 'Commerce : fonds', null, null, 'fonds', false),
    ('pieces_vente', 25, 'Inventaire du matériel', 'Commerce : fonds', null, null, 'fonds', false),
    ('pieces_vente', 26, 'État des inscriptions et privilèges', 'Commerce : fonds', null, null, 'fonds', false),
    ('pieces_vente', 27, 'Certificat d''urbanisme', 'Terrain', null, null, 'terrain', false),
    ('pieces_vente', 28, 'Plan de bornage', 'Terrain : géomètre', null, null, 'terrain', false),
    ('pieces_vente', 29, 'Étude géotechnique', 'Terrain constructible en zone argileuse', null, null, 'terrain', false)
  ) as l (modele, rang, libelle, detail, controle, delai_jours, condition, vigilance)
  where l.modele = p_modele
  order by l.rang;
$$;

comment on function public.modele_checklist_conseille(text) is
  'Les lignes conseillées d''un modèle de checklist (mise_en_vente ou pieces_vente).';

revoke all on function public.modele_checklist_conseille(text) from public, anon;
grant execute on function public.modele_checklist_conseille(text) to authenticated;

-- Donne à un compte les modèles conseillés qui lui manquent (aucune ligne, même retirée).
create or replace function public.initialiser_modeles_checklists(p_user uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.checklists_modeles (
    user_id, modele, rang, libelle, detail, controle, delai_jours, condition, vigilance
  )
  select p_user, m.modele, c.rang, c.libelle, c.detail, c.controle, c.delai_jours, c.condition,
    c.vigilance
  from (values ('mise_en_vente'), ('pieces_vente')) as m (modele)
  cross join lateral public.modele_checklist_conseille(m.modele) c
  where p_user is not null
    and not exists (
      select 1 from public.checklists_modeles cm
      where cm.user_id = p_user and cm.modele = m.modele
    );
$$;

comment on function public.initialiser_modeles_checklists(uuid) is
  'Crée les modèles de checklist conseillés d''un compte qui n''en a pas encore.';

revoke all on function public.initialiser_modeles_checklists(uuid) from public, anon;
grant execute on function public.initialiser_modeles_checklists(uuid) to authenticated;

-- Réglages : remplace un modèle par le modèle conseillé. Les lignes de contrôle (annonce,
-- diffusion) sont remises à leurs valeurs conseillées ; les autres sont archivées puis
-- recréées. Les checklists déjà créées ne changent pas. Renvoie le nombre de lignes.
create or replace function public.retablir_modele_checklist(p_modele text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  nb integer;
begin
  if compte is null then
    raise exception 'Connectez-vous pour modifier les modèles.' using errcode = '42501';
  end if;
  if p_modele not in ('mise_en_vente', 'pieces_vente') then
    raise exception 'Ce modèle de checklist n''existe pas.' using errcode = '22023';
  end if;

  update public.checklists_modeles set archived_at = now()
  where user_id = compte and modele = p_modele and archived_at is null and controle is null;

  update public.checklists_modeles cm
  set rang = c.rang, libelle = c.libelle, detail = c.detail, delai_jours = c.delai_jours
  from public.modele_checklist_conseille(p_modele) c
  where cm.user_id = compte and cm.modele = p_modele and cm.archived_at is null
    and cm.controle = c.controle;

  insert into public.checklists_modeles (
    user_id, modele, rang, libelle, detail, controle, delai_jours, condition, vigilance
  )
  select compte, p_modele, c.rang, c.libelle, c.detail, c.controle, c.delai_jours, c.condition,
    c.vigilance
  from public.modele_checklist_conseille(p_modele) c
  where not exists (
    select 1 from public.checklists_modeles cm
    where cm.user_id = compte and cm.modele = p_modele and cm.archived_at is null
      and cm.controle is not distinct from c.controle and c.controle is not null
  );

  select count(*) into nb from public.checklists_modeles
  where user_id = compte and modele = p_modele and archived_at is null;
  return nb;
end;
$$;

comment on function public.retablir_modele_checklist(text) is
  'Réglages : remplace un modèle de checklist par le modèle conseillé. Les checklists existantes ne changent pas.';

revoke all on function public.retablir_modele_checklist(text) from public, anon;
grant execute on function public.retablir_modele_checklist(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Table « mandats_checklist »
-- ---------------------------------------------------------------------------
create table public.mandats_checklist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  mandat_id uuid not null,
  rang smallint not null default 0
    constraint mandats_checklist_rang_positif check (rang >= 0),
  libelle text not null
    constraint mandats_checklist_libelle_renseigne check (btrim(libelle) <> '')
    constraint mandats_checklist_libelle_longueur check (char_length(libelle) <= 200),
  detail text not null default ''
    constraint mandats_checklist_detail_longueur check (char_length(detail) <= 300),
  controle text
    constraint mandats_checklist_controle_connu check (controle in ('annonce', 'diffusion')),
  -- Date d'échéance : la ligne a alors sa tâche. Vide : ni date ni tâche.
  echeance_le date,
  -- Jour où c'est fait (vide : à faire).
  faite_le date,
  note text not null default ''
    constraint mandats_checklist_note_longueur check (char_length(note) <= 500),

  constraint mandats_checklist_user_id_id_unique unique (user_id, id),

  constraint mandats_checklist_mandat_fk
    foreign key (user_id, mandat_id)
    references public.mandats (user_id, id)
    on delete cascade
);

comment on table public.mandats_checklist is
  'Checklist de mise en vente d''un mandat, créée à sa signature d''après le modèle : diagnostics, photos, annonce, panneau, diffusion. Une ligne datée a sa tâche.';
comment on column public.mandats_checklist.controle is
  'annonce : mentions obligatoires vérifiées avant de cocher ; diffusion : bloquée pendant la rétractation.';
comment on column public.mandats_checklist.echeance_le is
  'Date d''échéance ; la ligne a alors une tâche, qui suit. Vide : pas de tâche.';
comment on column public.mandats_checklist.faite_le is 'Jour où c''est fait (vide : à faire).';

create index mandats_checklist_user_id_idx on public.mandats_checklist (user_id);
create index mandats_checklist_mandat_idx
  on public.mandats_checklist (user_id, mandat_id, rang);

create trigger mandats_checklist_maj_updated_at
  before update on public.mandats_checklist
  for each row execute function public.maj_updated_at();

revoke all on table public.mandats_checklist from public, anon, authenticated;
grant select, insert, update on table public.mandats_checklist to authenticated;

alter table public.mandats_checklist enable row level security;

create policy mandats_checklist_lecture_proprietaire on public.mandats_checklist
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy mandats_checklist_creation_proprietaire on public.mandats_checklist
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy mandats_checklist_modification_proprietaire on public.mandats_checklist
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- La tâche d'une ligne de checklist.
alter table public.taches
  add column mandat_checklist_id uuid,
  add constraint taches_mandat_checklist_fk
    foreign key (user_id, mandat_checklist_id)
    references public.mandats_checklist (user_id, id)
    on delete set null (mandat_checklist_id);

comment on column public.taches.mandat_checklist_id is
  'Tâche d''une ligne datée de la checklist de mise en vente, créée et tenue à jour par la base.';

create index taches_mandat_checklist_idx on public.taches (user_id, mandat_checklist_id)
  where mandat_checklist_id is not null;

-- ---------------------------------------------------------------------------
-- 5. Contrôles.
-- ---------------------------------------------------------------------------

-- Dernier jour du délai de rétractation d'un mandat signé hors établissement : 14 jours après
-- la signature, prorogé au premier jour ouvrable (comme finRetractation dans l'application).
create or replace function public.fin_retractation_mandat(p_signature date)
returns date
language sql
immutable
set search_path = ''
as $$
  select public.jour_ouvrable(p_signature + 14);
$$;

comment on function public.fin_retractation_mandat(date) is
  'Dernier jour du délai de rétractation (14 jours, prorogé au jour ouvrable) d''un mandat signé hors établissement.';

revoke all on function public.fin_retractation_mandat(date) from public, anon;
grant execute on function public.fin_retractation_mandat(date) to authenticated;

-- Ce qui manque pour qu'une annonce soit prête (mêmes règles que manquesAnnonce dans
-- l'application) : le prix, les honoraires (montant ou pourcentage, et qui les paie), les
-- classes DPE et GES du bien (sauf un terrain), et la mention du statut d'agent commercial
-- dans les réglages. Liste vide : l'annonce peut être dite prête.
create or replace function public.manques_annonce(p_mandat uuid)
returns text[]
language sql
stable
set search_path = ''
as $$
  select array_remove(array[
    case when m.prix_vente <= 0 then 'le prix' end,
    case when m.honoraires_montant is null and m.honoraires_pourcentage is null
      then 'les honoraires et qui les paie' end,
    case when b.type is distinct from 'terrain' and b.dpe_classe is null
      then 'la classe énergie (DPE) du bien' end,
    case when b.type is distinct from 'terrain' and b.ges_classe is null
      then 'la classe climat (GES) du bien' end,
    case when coalesce(btrim(r.mention_agent_commercial), '') = ''
      then 'la mention de votre statut d''agent commercial (Réglages)' end
  ], null)
  from public.mandats m
  left join public.biens b on b.id = m.bien_id and b.user_id = m.user_id
  left join public.reglages r on r.user_id = m.user_id
  where m.id = p_mandat;
$$;

comment on function public.manques_annonce(uuid) is
  'Mentions obligatoires d''annonce manquantes pour le bien d''un mandat : prix, honoraires, DPE, GES, statut d''agent commercial.';

revoke all on function public.manques_annonce(uuid) from public, anon;
grant execute on function public.manques_annonce(uuid) to authenticated;

-- Une ligne garde son mandat et son contrôle ; « annonce » ne se coche que si rien ne
-- manque, « diffusion » pas pendant la rétractation (sauf demande expresse du vendeur).
create or replace function public.mandats_checklist_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  manques text[];
  m public.mandats;
  fin date;
begin
  if tg_op = 'UPDATE'
     and (new.mandat_id <> old.mandat_id or new.controle is distinct from old.controle) then
    raise exception 'Une ligne de checklist garde son mandat et son contrôle.' using errcode = '23514';
  end if;

  if new.faite_le is not null and new.archived_at is null
     and (tg_op = 'INSERT' or old.faite_le is null) then
    if new.controle = 'annonce' then
      manques := public.manques_annonce(new.mandat_id);
      if cardinality(manques) > 0 then
        raise exception 'L''annonce n''est pas prête : il manque %.',
          case cardinality(manques)
            when 1 then manques[1]
            else array_to_string(manques[1:cardinality(manques) - 1], ', ')
              || ' et ' || manques[cardinality(manques)]
          end
          using errcode = '23514';
      end if;
    elsif new.controle = 'diffusion' then
      select * into m from public.mandats where id = new.mandat_id and user_id = new.user_id;
      if found and m.hors_etablissement and not m.demande_expresse then
        fin := public.fin_retractation_mandat(m.date_signature);
        if new.faite_le <= fin then
          raise exception 'La diffusion ne peut pas commencer avant la fin du délai de rétractation du vendeur, le %, sauf demande expresse de sa part.',
            to_char(fin, 'DD/MM/YYYY')
            using errcode = '23514';
        end if;
      end if;
    end if;
  end if;
  return new;
end;
$$;

comment on function public.mandats_checklist_verifier() is
  'Déclencheur : contrôles « annonce prête » (mentions obligatoires) et « diffusion lancée » (après la rétractation, sauf demande expresse).';

revoke all on function public.mandats_checklist_verifier() from public, anon, authenticated;

create trigger mandats_checklist_verifier
  before insert or update on public.mandats_checklist
  for each row execute function public.mandats_checklist_verifier();

-- ---------------------------------------------------------------------------
-- 6. Tâches, génération et suivi.
-- ---------------------------------------------------------------------------

-- Crée la tâche d'une ligne datée et non faite d'un mandat actif, si elle n'en a pas déjà
-- une à faire. Liée au vendeur, au bien et au projet de vente.
create or replace function public.planifier_tache_checklist(p_ligne uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.taches (
    user_id, titre, motif, categorie, priorite, echeance, contact_id, bien_id,
    projet_vendeur_id, mandat_checklist_id
  )
  select
    l.user_id,
    left(l.libelle, 200),
    case l.controle
      when 'annonce' then
        'Mise en vente : rédigez l''annonce hors du CRM. Pour la cocher, le prix, les honoraires et qui les paie, le DPE, le GES et votre statut d''agent commercial doivent être renseignés.'
      when 'diffusion' then
        'Mise en vente : lancez la diffusion de l''annonce. Pas avant la fin du délai de rétractation d''un mandat signé hors établissement, sauf demande expresse du vendeur.'
      else 'Checklist de mise en vente du mandat.'
    end,
    'administratif',
    2,
    l.echeance_le,
    pv.contact_id,
    m.bien_id,
    m.projet_vendeur_id,
    l.id
  from public.mandats_checklist l
  join public.mandats m on m.id = l.mandat_id and m.user_id = l.user_id
  left join public.projets_vendeurs pv
    on pv.id = m.projet_vendeur_id and pv.user_id = m.user_id
  where l.id = p_ligne and l.echeance_le is not null and l.faite_le is null
    and l.archived_at is null and m.etat = 'actif' and m.archived_at is null
    and not exists (
      select 1 from public.taches t
      where t.mandat_checklist_id = l.id and t.user_id = l.user_id
        and t.etat = 'a_faire' and t.archived_at is null
    );
$$;

comment on function public.planifier_tache_checklist(uuid) is
  'Crée la tâche d''une ligne datée de checklist de mise en vente, s''il n''y en a pas déjà une à faire.';

revoke all on function public.planifier_tache_checklist(uuid) from public, anon;
grant execute on function public.planifier_tache_checklist(uuid) to authenticated;

-- La ligne change : sa tâche suit (création, date et titre, faite, annulée).
create or replace function public.mandats_checklist_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  active boolean := new.echeance_le is not null and new.faite_le is null and new.archived_at is null;
begin
  if tg_op = 'INSERT' then
    perform public.planifier_tache_checklist(new.id);
    return null;
  end if;

  if new.faite_le is not null and old.faite_le is null then
    update public.taches set etat = 'faite', cloturee_le = now()
    where mandat_checklist_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  elsif not active then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where mandat_checklist_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  else
    update public.taches
    set echeance = new.echeance_le, titre = left(new.libelle, 200)
    where mandat_checklist_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null
      and (echeance <> new.echeance_le or titre <> left(new.libelle, 200));
    perform public.planifier_tache_checklist(new.id);
  end if;
  return null;
end;
$$;

comment on function public.mandats_checklist_suivre() is
  'Déclencheur : la tâche d''une ligne de checklist de mise en vente suit la ligne.';

revoke all on function public.mandats_checklist_suivre() from public, anon, authenticated;

create trigger mandats_checklist_suivre
  after insert or update on public.mandats_checklist
  for each row execute function public.mandats_checklist_suivre();

-- La tâche d'une ligne est faite : la ligne est cochée ce jour-là (les contrôles
-- s'appliquent : une annonce incomplète refuse la tâche, avec la liste des manques).
create or replace function public.taches_checklist_faite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.mandats_checklist
  set faite_le = (coalesce(new.cloturee_le, now()) at time zone 'Europe/Paris')::date
  where id = new.mandat_checklist_id and user_id = new.user_id and faite_le is null;
  return null;
end;
$$;

comment on function public.taches_checklist_faite() is
  'Déclencheur : la tâche d''une ligne de checklist de mise en vente est faite, la ligne est cochée.';

revoke all on function public.taches_checklist_faite() from public, anon, authenticated;

create trigger taches_checklist_faite
  after update of etat on public.taches
  for each row
  when (new.mandat_checklist_id is not null and new.etat = 'faite' and old.etat <> 'faite')
  execute function public.taches_checklist_faite();

-- Crée la checklist de mise en vente d'un mandat qui n'en a pas, d'après le modèle du
-- compte. `p_avec_echeances` : dates proposées (délai du modèle après la signature, pas
-- avant aujourd'hui, au premier jour ouvrable) et tâches ; la diffusion n'est pas proposée
-- avant la fin du délai de rétractation.
create or replace function public.generer_checklist_mandat(p_mandat uuid, p_avec_echeances boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  depart date;
  apres_retractation date;
begin
  select * into m from public.mandats where id = p_mandat;
  if not found or m.archived_at is not null then
    return;
  end if;
  if exists (
    select 1 from public.mandats_checklist where mandat_id = m.id and user_id = m.user_id
  ) then
    return;
  end if;
  perform public.initialiser_modeles_checklists(m.user_id);

  depart := greatest(m.date_signature, aujourdhui);
  apres_retractation := case when m.hors_etablissement and not m.demande_expresse
    then public.fin_retractation_mandat(m.date_signature) + 1 end;

  insert into public.mandats_checklist (user_id, mandat_id, rang, libelle, detail, controle, echeance_le)
  select m.user_id, m.id,
    (row_number() over (order by c.rang, c.created_at, c.id))::smallint - 1,
    c.libelle, c.detail, c.controle,
    case when p_avec_echeances and c.delai_jours is not null then
      public.jour_ouvrable(greatest(
        depart + c.delai_jours,
        case when c.controle = 'diffusion' then apres_retractation end
      ))
    end
  from public.checklists_modeles c
  where c.user_id = m.user_id and c.modele = 'mise_en_vente' and c.archived_at is null;
end;
$$;

comment on function public.generer_checklist_mandat(uuid, boolean) is
  'Crée la checklist de mise en vente d''un mandat d''après le modèle du compte, avec ou sans dates et tâches.';

revoke all on function public.generer_checklist_mandat(uuid, boolean) from public, anon;
grant execute on function public.generer_checklist_mandat(uuid, boolean) to authenticated;

-- Le mandat est signé : sa checklist ; il se termine : les tâches restantes sont annulées.
create or replace function public.mandats_checklist_mandat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.etat = 'actif' and new.archived_at is null then
      perform public.generer_checklist_mandat(new.id, true);
    end if;
  elsif old.etat = 'actif' and old.archived_at is null
        and (new.etat <> 'actif' or new.archived_at is not null) then
    update public.taches ta set etat = 'annulee', cloturee_le = now()
    from public.mandats_checklist l
    where l.mandat_id = new.id and l.user_id = new.user_id
      and ta.mandat_checklist_id = l.id and ta.user_id = new.user_id
      and ta.etat = 'a_faire' and ta.archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.mandats_checklist_mandat() is
  'Déclencheur : checklist de mise en vente à la signature d''un mandat ; tâches annulées quand il se termine.';

revoke all on function public.mandats_checklist_mandat() from public, anon, authenticated;

create trigger mandats_checklist_mandat
  after insert or update of etat, archived_at on public.mandats
  for each row execute function public.mandats_checklist_mandat();

-- Les ventes concernées par une pièce du modèle.
create or replace function public.piece_concerne_vente(
  p_condition text,
  p_type text,
  p_categorie text,
  p_copropriete boolean,
  p_commerce_nature text,
  p_sans_pret boolean
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_condition
    when 'toujours' then true
    when 'avec_pret' then not coalesce(p_sans_pret, false)
    when 'sans_pret' then coalesce(p_sans_pret, false)
    when 'diagnostics' then p_type in ('appartement', 'maison')
      or (p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'fonds')
    when 'copropriete' then coalesce(p_copropriete, p_type = 'appartement')
      and p_type is distinct from 'terrain'
    when 'neuf' then p_categorie = 'neuf'
    when 'viager' then p_categorie = 'viager'
    when 'commerce' then p_type = 'commerce'
    when 'fonds' then p_type = 'commerce' and coalesce(p_commerce_nature, 'murs') <> 'murs'
    when 'terrain' then p_type = 'terrain'
    else false
  end;
$$;

comment on function public.piece_concerne_vente(text, text, text, boolean, text, boolean) is
  'Une pièce du modèle, selon sa condition, concerne-t-elle cette vente (type de bien, copropriété, commerce, financement) ?';

revoke all on function public.piece_concerne_vente(text, text, text, boolean, text, boolean)
  from public, anon;
grant execute on function public.piece_concerne_vente(text, text, text, boolean, text, boolean)
  to authenticated;

-- La checklist des pièces d'une vente vient désormais du modèle du compte (Réglages).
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
  perform public.initialiser_modeles_checklists(t.user_id);
  select * into b from public.biens where id = t.bien_id and user_id = t.user_id;
  insert into public.transactions_pieces (user_id, transaction_id, rang, libelle, detail, vigilance)
  select t.user_id, t.id,
    (row_number() over (order by c.rang, c.created_at, c.id))::smallint - 1,
    c.libelle, c.detail, c.vigilance
  from public.checklists_modeles c
  where c.user_id = t.user_id and c.modele = 'pieces_vente' and c.archived_at is null
    and public.piece_concerne_vente(
      c.condition, b.type, b.categorie, b.copropriete, b.commerce_nature, t.sans_pret
    );
end;
$$;

comment on function public.generer_pieces_transaction(uuid) is
  'Crée la checklist des pièces d''une vente d''après le modèle du compte, selon son bien et son financement, si elle n''en a pas encore.';

-- ---------------------------------------------------------------------------
-- 7. Comptes et mandats existants.
-- (La migration s'exécute sans compte connecté : chaque ligne garde son propriétaire.)
-- ---------------------------------------------------------------------------
select public.initialiser_modeles_checklists(u.id) from auth.users u;

select public.generer_checklist_mandat(m.id, false)
from public.mandats m
where m.etat = 'actif' and m.archived_at is null;
