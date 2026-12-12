-- 0038_sources_hygiene_revue
-- Tableau de bord, volets Sources et Hygiène, et revue du vendredi (étape 3.4).
--   1. Table « revues » : une revue de la semaine terminée, par semaine (lundi), avec sa date,
--      une note libre, le plan de prospection et le nombre de créneaux bloqués.
--   2. Colonne « taches.revue_semaine » : la tâche récurrente « Revue de la semaine » ouvre le
--      parcours de la revue. Une seule à faire à la fois. « cloturer_tache » recopie la colonne
--      sur l'occurrence suivante.
--   3. Fonctions de lecture, avec les droits du compte connecté (les règles d'accès par ligne
--      s'y appliquent), qui ne renvoient que des nombres ou des lignes allégées :
--      « sources_prospection », « demandes_entrantes_delais », « recommandations »,
--      « vendeurs_sans_compte_rendu » et « revue_dossiers ».
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Revues de la semaine
-- ---------------------------------------------------------------------------

create table public.revues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  semaine date not null
    constraint revues_semaine_lundi check (extract(isodow from semaine) = 1),
  terminee_le timestamptz not null default now(),
  note text not null default ''
    constraint revues_note_longueur check (char_length(note) <= 5000),
  plan_prospection text not null default ''
    constraint revues_plan_longueur check (char_length(plan_prospection) <= 2000),
  creneaux integer not null default 0
    constraint revues_creneaux_positifs check (creneaux between 0 and 100),
  constraint revues_une_par_semaine unique (user_id, semaine)
);

comment on table public.revues is
  'Revues de la semaine (rituel du vendredi) terminées : une par semaine.';
comment on column public.revues.semaine is 'Lundi de la semaine passée en revue.';
comment on column public.revues.terminee_le is 'Moment où la revue a été terminée.';
comment on column public.revues.note is 'Note libre écrite à la fin de la revue.';
comment on column public.revues.plan_prospection is 'Plan de prospection de la semaine suivante.';
comment on column public.revues.creneaux is
  'Nombre de créneaux de prospection bloqués pendant la revue.';

create index revues_user_id_idx on public.revues (user_id);

create trigger revues_maj_updated_at
  before update on public.revues
  for each row execute function public.maj_updated_at();

revoke all on table public.revues from public, anon, authenticated;
grant select, insert, update on table public.revues to authenticated;

alter table public.revues enable row level security;

create policy revues_lecture_proprietaire on public.revues
  for select to authenticated using ((select auth.uid()) = user_id);
create policy revues_creation_proprietaire on public.revues
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy revues_modification_proprietaire on public.revues
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Tâche « Revue de la semaine »
-- ---------------------------------------------------------------------------

alter table public.taches
  add column revue_semaine boolean not null default false;

comment on column public.taches.revue_semaine is
  'Tâche « Revue de la semaine » : elle ouvre le parcours de la revue du vendredi.';

-- Une seule revue à faire à la fois : deux séries en parallèle seraient un doublon.
create unique index taches_revue_semaine_unique on public.taches (user_id)
  where revue_semaine and etat = 'a_faire' and archived_at is null;

create or replace function public.cloturer_tache(
  p_id uuid,
  p_etat text,
  p_suivante_echeance date default null,
  p_suivante_rang integer default null
)
returns setof public.taches
language plpgsql
set search_path = ''
as $$
declare
  t public.taches;
begin
  if p_etat is null or p_etat not in ('faite', 'annulee') then
    raise exception 'Clôture impossible : état inconnu.' using errcode = '22023';
  end if;

  select * into t
  from public.taches
  where id = p_id and archived_at is null
  for update;
  if not found then
    raise exception 'Tâche introuvable.' using errcode = 'P0002';
  end if;
  if t.etat <> 'a_faire' then
    raise exception 'Cette tâche est déjà close.' using errcode = '22023';
  end if;

  update public.taches
    set etat = p_etat, cloturee_le = now()
    where id = p_id;

  if p_suivante_echeance is null then
    return;
  end if;

  if t.recurrence is null then
    raise exception 'Cette tâche n''est pas récurrente.' using errcode = '22023';
  end if;
  if p_suivante_echeance <= t.echeance
     or p_suivante_rang is null or p_suivante_rang <= t.recurrence_rang then
    raise exception 'Occurrence suivante incohérente.' using errcode = '22023';
  end if;

  return query
    insert into public.taches (
      user_id, titre, motif, categorie, priorite, echeance, heure, duree, lieu,
      contact_id, bien_id, projet_vendeur_id, projet_acquereur_id, recurrence,
      recurrence_ancre, recurrence_rang, revue_semaine
    )
    values (
      t.user_id, t.titre, t.motif, t.categorie, t.priorite, p_suivante_echeance, t.heure,
      t.duree, t.lieu, t.contact_id, t.bien_id, t.projet_vendeur_id, t.projet_acquereur_id,
      t.recurrence, t.recurrence_ancre, p_suivante_rang, t.revue_semaine
    )
    returning *;
end;
$$;

comment on function public.cloturer_tache(uuid, text, date, integer) is
  'Clôt une tâche (faite ou annulée) et crée, si une date est donnée, l''occurrence suivante '
  'de sa série (marque « revue de la semaine » comprise).';

revoke all on function public.cloturer_tache(uuid, text, date, integer) from public, anon;
grant execute on function public.cloturer_tache(uuid, text, date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Volet Sources
-- ---------------------------------------------------------------------------

-- Contacts, mandats et ventes par origine, sur une période (jours de Paris, bornes comprises).
--   - contacts : fiches créées dans la période (archivées comprises, hors fiches absorbées par
--     une fusion, comme pour les objectifs) ;
--   - mandats : signés dans la période, rapportés à l'origine du vendeur (contact du projet de
--     vente) ;
--   - ventes : offre acceptée dans la période, vente non annulée, rapportée à l'origine du
--     vendeur ; « honoraires » : part du mandataire, sinon honoraires de la vente.
-- « source » vaut « non_renseignee » quand la fiche n'a pas d'origine (ou pas de vendeur).
create or replace function public.sources_prospection(p_debut date, p_fin date)
returns table (source text, contacts integer, mandats integer, ventes integer, honoraires integer)
language sql
stable
set search_path = ''
as $$
  with
  nouveaux as (
    select coalesce(c.source, 'non_renseignee') as source, count(*)::integer as nombre
    from public.contacts c
    where c.fusionne_dans_id is null
      and (c.created_at at time zone 'Europe/Paris')::date between p_debut and p_fin
    group by 1
  ),
  signes as (
    select coalesce(c.source, 'non_renseignee') as source, count(*)::integer as nombre
    from public.mandats m
    left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
    left join public.contacts c on c.id = pv.contact_id
    where m.archived_at is null and m.date_signature between p_debut and p_fin
    group by 1
  ),
  vendues as (
    select
      coalesce(c.source, 'non_renseignee') as source,
      count(*)::integer as nombre,
      coalesce(sum(coalesce(tr.honoraires_part, tr.honoraires_prevus)), 0)::integer as montant
    from public.transactions tr
    left join public.mandats m on m.id = tr.mandat_id
    left join public.projets_vendeurs pv
      on pv.id = coalesce(tr.projet_vendeur_id, m.projet_vendeur_id)
    left join public.contacts c on c.id = pv.contact_id
    where tr.archived_at is null and tr.etat <> 'annulee'
      and tr.offre_acceptee_le between p_debut and p_fin
    group by 1
  ),
  toutes as (
    select n.source from nouveaux n
    union select s.source from signes s
    union select v.source from vendues v
  )
  select
    t.source,
    coalesce(n.nombre, 0),
    coalesce(s.nombre, 0),
    coalesce(v.nombre, 0),
    coalesce(v.montant, 0)
  from toutes t
  left join nouveaux n on n.source = t.source
  left join signes s on s.source = t.source
  left join vendues v on v.source = t.source;
$$;

comment on function public.sources_prospection(date, date) is
  'Volet Sources : contacts créés, mandats signés et ventes par origine du contact, sur une '
  'période. Ne renvoie que des nombres.';

revoke all on function public.sources_prospection(date, date) from public, anon;
grant execute on function public.sources_prospection(date, date) to authenticated;

-- Demandes entrantes reçues dans la période et leur première réponse.
--   - une demande est un projet d'achat dont la réception est notée (« recue_le »), ou, à
--     défaut, une fiche contact d'origine « demande entrante » (reçue à sa création) ;
--   - la première réponse est le premier échange au journal avec la personne (notes et
--     activités retirées exclues) au plus tôt le jour de la réception ; son moment est le jour
--     et l'heure de l'activité (sans heure : le moment de la saisie, au plus tard le soir du
--     jour noté). Une réponse notée avant la réception compte pour un délai nul.
-- 500 demandes au plus, les plus récentes d'abord.
create or replace function public.demandes_entrantes_delais(p_debut date, p_fin date)
returns table (
  contact_id uuid,
  personne text,
  projet_acquereur_id uuid,
  recue_le timestamptz,
  repondu_le timestamptz
)
language sql
stable
set search_path = ''
as $$
  with
  demandes as (
    select pa.contact_id, pa.id as projet_id, pa.recue_le as recue
    from public.projets_acquereurs pa
    where pa.archived_at is null and pa.recue_le is not null
      and (pa.recue_le at time zone 'Europe/Paris')::date between p_debut and p_fin
    union all
    select c.id, null::uuid, c.created_at
    from public.contacts c
    where c.archived_at is null and c.fusionne_dans_id is null
      and c.source = 'demande_entrante'
      and (c.created_at at time zone 'Europe/Paris')::date between p_debut and p_fin
      and not exists (
        select 1 from public.projets_acquereurs pa
        where pa.contact_id = c.id and pa.archived_at is null and pa.recue_le is not null
      )
  )
  select
    d.contact_id,
    case when c.type = 'societe' then c.raison_sociale
         else btrim(c.prenom || ' ' || c.nom) end,
    d.projet_id,
    d.recue,
    (
      select min(greatest(d.recue, case
        when a.heure is not null then (a.date_activite + a.heure) at time zone 'Europe/Paris'
        else least(a.created_at, (a.date_activite + 1)::timestamp at time zone 'Europe/Paris')
      end))
      from public.activites a
      where a.contact_id = d.contact_id
        and a.archived_at is null
        and a.type <> 'note'
        and a.date_activite >= (d.recue at time zone 'Europe/Paris')::date
    )
  from demandes d
  join public.contacts c on c.id = d.contact_id
  order by d.recue desc
  limit 500;
$$;

comment on function public.demandes_entrantes_delais(date, date) is
  'Volet Sources : demandes entrantes reçues dans la période et moment de la première réponse.';

revoke all on function public.demandes_entrantes_delais(date, date) from public, anon;
grant execute on function public.demandes_entrantes_delais(date, date) to authenticated;

-- Les recommandations : une ligne par contact recommandé (fiche active, « recommandé par »
-- renseigné), avec son prescripteur, le jour de la recommandation (création de la fiche), les
-- mandats signés et les ventes (non annulées) issus de ses projets de vente, et « remercie » :
-- le prescripteur a eu un échange au journal (notes exclues) depuis la recommandation.
-- 1 000 lignes au plus, les plus récentes d'abord.
create or replace function public.recommandations()
returns table (
  prescripteur_id uuid,
  prescripteur text,
  contact_id uuid,
  personne text,
  recommande_le date,
  mandats integer,
  ventes integer,
  remercie boolean
)
language sql
stable
set search_path = ''
as $$
  select
    p.id,
    case when p.type = 'societe' then p.raison_sociale
         else btrim(p.prenom || ' ' || p.nom) end,
    c.id,
    case when c.type = 'societe' then c.raison_sociale
         else btrim(c.prenom || ' ' || c.nom) end,
    (c.created_at at time zone 'Europe/Paris')::date,
    (
      select count(*)::integer
      from public.mandats m
      join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
      where pv.contact_id = c.id and m.archived_at is null
    ),
    (
      select count(*)::integer
      from public.transactions tr
      join public.projets_vendeurs pv on pv.id = tr.projet_vendeur_id
      where pv.contact_id = c.id and tr.archived_at is null and tr.etat <> 'annulee'
    ),
    exists (
      select 1 from public.activites a
      where a.contact_id = p.id and a.archived_at is null and a.type <> 'note'
        and a.date_activite >= (c.created_at at time zone 'Europe/Paris')::date
    )
  from public.contacts c
  join public.contacts p on p.id = c.recommande_par_id
  where c.archived_at is null and c.fusionne_dans_id is null and p.archived_at is null
  order by c.created_at desc
  limit 1000;
$$;

comment on function public.recommandations() is
  'Volet Sources : chaque contact recommandé, son prescripteur, ses mandats et ventes, et si '
  'le prescripteur a été recontacté depuis (remerciement).';

revoke all on function public.recommandations() from public, anon;
grant execute on function public.recommandations() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Volet Hygiène
-- ---------------------------------------------------------------------------

-- Mandats actifs dont le vendeur n'a pas reçu de compte rendu depuis « p_jours » jours (15 par
-- défaut) : dernier compte rendu envoyé, ou à défaut début du mandat. Le plus ancien d'abord.
create or replace function public.vendeurs_sans_compte_rendu(p_jours integer default 15)
returns table (
  mandat_id uuid,
  bien_id uuid,
  titre text,
  contact_id uuid,
  vendeur text,
  dernier_le date
)
language sql
stable
set search_path = ''
as $$
  select * from (
    select
      m.id,
      m.bien_id,
      btrim(b.adresse || case when b.ville <> '' then ', ' || b.ville else '' end),
      pv.contact_id,
      case when c.type = 'societe' then c.raison_sociale
           else btrim(c.prenom || ' ' || c.nom) end,
      coalesce(
        (
          select max((cr.envoye_le at time zone 'Europe/Paris')::date)
          from public.mandats_comptes_rendus cr
          where cr.mandat_id = m.id and cr.archived_at is null
        ),
        m.date_debut
      ) as dernier_le
    from public.mandats m
    left join public.biens b on b.id = m.bien_id
    left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
    left join public.contacts c on c.id = pv.contact_id
    where m.archived_at is null and m.etat = 'actif'
  ) l
  where l.dernier_le <= (now() at time zone 'Europe/Paris')::date - greatest(p_jours, 1)
  order by l.dernier_le, l.id
  limit 200;
$$;

comment on function public.vendeurs_sans_compte_rendu(integer) is
  'Volet Hygiène : mandats actifs sans compte rendu au vendeur depuis p_jours jours.';

revoke all on function public.vendeurs_sans_compte_rendu(integer) from public, anon;
grant execute on function public.vendeurs_sans_compte_rendu(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Revue des pipelines
-- ---------------------------------------------------------------------------

-- Les dossiers en cours des trois pipelines, une ligne allégée chacun : « genre » vendeur
-- (projet de vente actif), acquereur (projet d'achat actif) ou vente (transaction en cours).
-- « derniere_activite » : dernier échange au journal (notes exclues) lié au projet ou à son
-- contact, ou, pour une vente, au bien ou à ses deux projets. « prochaine_action » : la plus
-- proche des tâches à faire liées de la même façon. 300 dossiers au plus par pipeline.
create or replace function public.revue_dossiers()
returns table (
  genre text,
  id uuid,
  titre text,
  personne text,
  contact_id uuid,
  etape text,
  etape_le date,
  derniere_activite date,
  prochaine_action date
)
language sql
stable
set search_path = ''
as $$
  with
  noms as (
    select c.id,
      case when c.type = 'societe' then c.raison_sociale
           else btrim(c.prenom || ' ' || c.nom) end as nom
    from public.contacts c
  ),
  titres as (
    select b.id,
      btrim(b.adresse || case when b.ville <> '' then ', ' || b.ville else '' end) as titre
    from public.biens b
  )
  (
    select 'vendeur', pv.id, t.titre, n.nom, pv.contact_id, pv.etape, pv.etape_le,
      (select max(a.date_activite) from public.activites a
        where a.archived_at is null and a.type <> 'note'
          and (a.projet_vendeur_id = pv.id or a.contact_id = pv.contact_id)),
      (select min(ta.echeance) from public.taches ta
        where ta.archived_at is null and ta.etat = 'a_faire'
          and (ta.projet_vendeur_id = pv.id or ta.contact_id = pv.contact_id))
    from public.projets_vendeurs pv
    left join titres t on t.id = pv.bien_id
    left join noms n on n.id = pv.contact_id
    where pv.archived_at is null and pv.etat = 'actif'
    order by pv.etape_le, pv.id
    limit 300
  )
  union all
  (
    select 'acquereur', pa.id, null::text, n.nom, pa.contact_id, pa.etape, pa.etape_le,
      (select max(a.date_activite) from public.activites a
        where a.archived_at is null and a.type <> 'note'
          and (a.projet_acquereur_id = pa.id or a.contact_id = pa.contact_id)),
      (select min(ta.echeance) from public.taches ta
        where ta.archived_at is null and ta.etat = 'a_faire'
          and (ta.projet_acquereur_id = pa.id or ta.contact_id = pa.contact_id))
    from public.projets_acquereurs pa
    left join noms n on n.id = pa.contact_id
    where pa.archived_at is null and pa.etat = 'actif'
    order by pa.etape_le, pa.id
    limit 300
  )
  union all
  (
    select 'vente', tr.id, t.titre, n.nom, pv.contact_id, tr.etape, tr.etape_le,
      (select max(a.date_activite) from public.activites a
        where a.archived_at is null and a.type <> 'note'
          and (a.bien_id = tr.bien_id or a.projet_vendeur_id = tr.projet_vendeur_id
               or a.projet_acquereur_id = tr.projet_acquereur_id)),
      (select min(ta.echeance) from public.taches ta
        where ta.archived_at is null and ta.etat = 'a_faire'
          and (ta.bien_id = tr.bien_id or ta.projet_vendeur_id = tr.projet_vendeur_id
               or ta.projet_acquereur_id = tr.projet_acquereur_id))
    from public.transactions tr
    left join titres t on t.id = tr.bien_id
    left join public.projets_vendeurs pv on pv.id = tr.projet_vendeur_id
    left join noms n on n.id = pv.contact_id
    where tr.archived_at is null and tr.etat = 'en_cours'
    order by tr.etape_le, tr.id
    limit 300
  );
$$;

comment on function public.revue_dossiers() is
  'Revue du vendredi : les dossiers en cours des trois pipelines, avec leur dernier échange et '
  'leur prochaine action.';

revoke all on function public.revue_dossiers() from public, anon;
grant execute on function public.revue_dossiers() to authenticated;
