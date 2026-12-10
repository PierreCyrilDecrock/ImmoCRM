-- 0021_suivi_vendeur
-- Échéances de mandat et suivi du vendeur (étape 2.2). Le CRM crée des tâches et prépare
-- des textes ; il n'envoie jamais rien lui-même.
--   1. Une tâche peut être le « compte rendu au vendeur » d'un mandat (colonne
--      taches.compte_rendu_mandat_id).
--   2. Table « mandats_comptes_rendus » : les comptes rendus envoyés au vendeur (moment,
--      canal, texte, nombre de visites, période couverte, activité du journal).
--   3. Chaque mandat actif a sa tâche « Compte rendu au vendeur » : la première 15 jours
--      après le début du mandat ; à chaque clôture, la suivante 15 jours plus tard, tant que
--      le mandat est actif. Un mandat qui se termine annule la sienne.
--   4. Fonction « envoyer_compte_rendu_vendeur » : consigne l'envoi (journal et liste des
--      comptes rendus) et clôt la tâche, en une seule opération.
--   5. Fonction « mandats_a_echeance » : les mandats actifs qui finissent dans 30 jours au
--      plus, par palier (30 jours, 15 jours, échu), pour le bloc Alertes.
--   6. Fonction « mandats_sans_nouvelles » : les mandats actifs dont le vendeur n'a pas eu
--      de nouvelles depuis 15 jours.
--   7. Les mandats actifs existants reçoivent leur tâche de compte rendu.
--   8. « vider_donnees_test » efface aussi les comptes rendus.
-- Aucune donnée existante n'est modifiée ni supprimée ; l'étape 7 crée des tâches.
-- Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. La tâche « compte rendu au vendeur » d'un mandat.
-- ---------------------------------------------------------------------------
alter table public.taches
  add column compte_rendu_mandat_id uuid,
  add constraint taches_compte_rendu_mandat_fk
    foreign key (user_id, compte_rendu_mandat_id)
    references public.mandats (user_id, id)
    on delete set null (compte_rendu_mandat_id);

comment on column public.taches.compte_rendu_mandat_id is
  'Tâche « Compte rendu au vendeur » de ce mandat, créée et renouvelée tous les 15 jours par la base.';

create index taches_compte_rendu_idx on public.taches (user_id, compte_rendu_mandat_id)
  where compte_rendu_mandat_id is not null;

-- ---------------------------------------------------------------------------
-- 2. Table « mandats_comptes_rendus »
-- ---------------------------------------------------------------------------
create table public.mandats_comptes_rendus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  mandat_id uuid not null,
  envoye_le timestamptz not null default now(),
  canal text not null
    constraint mandats_comptes_rendus_canal_connu check (canal in ('sms', 'courriel', 'autre')),
  texte text not null
    constraint mandats_comptes_rendus_texte_renseigne check (btrim(texte) <> '')
    constraint mandats_comptes_rendus_texte_longueur check (char_length(texte) <= 5000),
  -- Ce que le compte rendu couvrait : les visites faites depuis ce jour.
  depuis date not null,
  nb_visites integer not null default 0
    constraint mandats_comptes_rendus_visites_positives check (nb_visites >= 0),
  -- L'envoi consigné au journal.
  activite_id uuid,

  constraint mandats_comptes_rendus_mandat_fk
    foreign key (user_id, mandat_id)
    references public.mandats (user_id, id)
    on delete cascade,
  -- L'activité est créée par la même opération, pour le même compte.
  constraint mandats_comptes_rendus_activite_fk
    foreign key (activite_id)
    references public.activites (id)
    on delete set null
);

comment on table public.mandats_comptes_rendus is
  'Comptes rendus envoyés au vendeur d''un mandat : préparés par le CRM, relus et envoyés par le mandataire depuis sa messagerie, puis consignés.';
comment on column public.mandats_comptes_rendus.canal is 'sms, courriel, autre (messagerie instantanée…).';
comment on column public.mandats_comptes_rendus.texte is 'Le texte envoyé, tel que relu et corrigé.';
comment on column public.mandats_comptes_rendus.depuis is
  'Début de la période couverte : le précédent compte rendu, ou le début du mandat.';
comment on column public.mandats_comptes_rendus.nb_visites is 'Visites faites pendant la période.';
comment on column public.mandats_comptes_rendus.activite_id is 'L''envoi, consigné au journal.';

create index mandats_comptes_rendus_user_id_idx on public.mandats_comptes_rendus (user_id);
create index mandats_comptes_rendus_mandat_idx
  on public.mandats_comptes_rendus (user_id, mandat_id, envoye_le desc);
create index mandats_comptes_rendus_activite_idx
  on public.mandats_comptes_rendus (activite_id)
  where activite_id is not null;

create trigger mandats_comptes_rendus_maj_updated_at
  before update on public.mandats_comptes_rendus
  for each row execute function public.maj_updated_at();

revoke all on table public.mandats_comptes_rendus from public, anon, authenticated;
grant select, insert, update on table public.mandats_comptes_rendus to authenticated;

alter table public.mandats_comptes_rendus enable row level security;

create policy mandats_comptes_rendus_lecture_proprietaire on public.mandats_comptes_rendus
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy mandats_comptes_rendus_creation_proprietaire on public.mandats_comptes_rendus
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy mandats_comptes_rendus_modification_proprietaire on public.mandats_comptes_rendus
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. La tâche « Compte rendu au vendeur », tous les 15 jours tant que le mandat est actif.
-- Elle est liée au vendeur (contact principal du projet de vente), au bien et au projet.
-- ---------------------------------------------------------------------------

-- Crée la tâche de compte rendu d'un mandat actif à la date donnée, sauf s'il en a déjà
-- une à faire. Appelée par les déclencheurs et par « envoyer_compte_rendu_vendeur ».
create or replace function public.planifier_compte_rendu_vendeur(p_mandat uuid, p_echeance date)
returns void
language sql
set search_path = ''
as $$
  insert into public.taches (
    user_id, titre, motif, categorie, priorite, echeance, contact_id, bien_id,
    projet_vendeur_id, compte_rendu_mandat_id
  )
  select
    m.user_id,
    'Compte rendu au vendeur',
    'Faire le point avec le vendeur : visites, retours des visiteurs, demandes reçues. Le texte est préparé à l''ouverture ; rien ne part sans vous.',
    'administratif',
    2,
    p_echeance,
    pv.contact_id,
    m.bien_id,
    m.projet_vendeur_id,
    m.id
  from public.mandats m
  left join public.projets_vendeurs pv
    on pv.id = m.projet_vendeur_id and pv.user_id = m.user_id
  where m.id = p_mandat and m.etat = 'actif' and m.archived_at is null
    and not exists (
      select 1 from public.taches t
      where t.compte_rendu_mandat_id = m.id and t.user_id = m.user_id
        and t.etat = 'a_faire' and t.archived_at is null
    );
$$;

comment on function public.planifier_compte_rendu_vendeur(uuid, date) is
  'Crée la tâche « Compte rendu au vendeur » d''un mandat actif, s''il n''en a pas déjà une à faire.';

-- Les déclencheurs s'exécutent avec les droits du compte connecté : il doit pouvoir appeler
-- cette fonction, qui ne voit que ses propres mandats (règles d'accès par ligne).
revoke all on function public.planifier_compte_rendu_vendeur(uuid, date) from public, anon;
grant execute on function public.planifier_compte_rendu_vendeur(uuid, date) to authenticated;

-- Le mandat commence : première tâche 15 jours après son début (pas avant aujourd'hui).
-- Le mandat se termine (ou est archivé) : sa tâche à faire est annulée.
create or replace function public.mandats_suivi_vendeur()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if new.etat = 'actif' and new.archived_at is null
     and (tg_op = 'INSERT' or old.etat <> 'actif' or old.archived_at is not null) then
    perform public.planifier_compte_rendu_vendeur(
      new.id,
      greatest(coalesce(new.date_debut, new.date_signature) + 15, aujourdhui)
    );
  elsif tg_op = 'UPDATE' and old.etat = 'actif' and old.archived_at is null
        and (new.etat <> 'actif' or new.archived_at is not null) then
    update public.taches
    set etat = 'annulee', cloturee_le = now()
    where compte_rendu_mandat_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.mandats_suivi_vendeur() is
  'Déclencheur : crée la tâche de compte rendu d''un mandat qui commence, annule celle d''un mandat qui se termine.';

revoke all on function public.mandats_suivi_vendeur() from public, anon, authenticated;

create trigger mandats_suivi_vendeur
  after insert or update of etat, archived_at on public.mandats
  for each row execute function public.mandats_suivi_vendeur();

-- La tâche de compte rendu est close (faite ou annulée « cette fois ») : la suivante tombe
-- 15 jours plus tard, si le mandat est toujours actif.
create or replace function public.taches_compte_rendu_suivant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.planifier_compte_rendu_vendeur(
    new.compte_rendu_mandat_id,
    (now() at time zone 'Europe/Paris')::date + 15
  );
  return null;
end;
$$;

comment on function public.taches_compte_rendu_suivant() is
  'Déclencheur : la tâche de compte rendu close, la suivante est créée 15 jours plus tard tant que le mandat est actif.';

revoke all on function public.taches_compte_rendu_suivant() from public, anon, authenticated;

create trigger taches_compte_rendu_suivant
  after update of etat on public.taches
  for each row
  when (old.etat = 'a_faire' and new.etat <> 'a_faire'
        and new.compte_rendu_mandat_id is not null and new.archived_at is null)
  execute function public.taches_compte_rendu_suivant();

-- ---------------------------------------------------------------------------
-- 4. Consigner l'envoi d'un compte rendu : le journal, la liste des comptes rendus du
-- mandat, puis la tâche close (la suivante est créée à 15 jours). Tout ou rien.
-- ---------------------------------------------------------------------------
create or replace function public.envoyer_compte_rendu_vendeur(
  p_mandat uuid,
  p_canal text,
  p_texte text,
  p_depuis date,
  p_nb_visites integer default 0
)
returns setof public.mandats_comptes_rendus
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
  vendeur uuid;
  activite uuid;
  texte text := btrim(coalesce(p_texte, ''));
begin
  if p_canal is null or p_canal not in ('sms', 'courriel', 'autre') then
    raise exception 'Choisissez par où le compte rendu est parti : SMS, courriel ou autre.'
      using errcode = '22023';
  end if;
  if texte = '' then
    raise exception 'Le compte rendu est vide.' using errcode = '22023';
  end if;

  select * into m
  from public.mandats
  where id = p_mandat and archived_at is null
  for update;
  if not found then
    raise exception 'Mandat introuvable.' using errcode = 'P0002';
  end if;
  if m.etat <> 'actif' then
    raise exception 'Ce mandat est terminé : il n''y a plus de compte rendu à envoyer.'
      using errcode = '23514';
  end if;

  select contact_id into vendeur
  from public.projets_vendeurs
  where id = m.projet_vendeur_id;

  -- 1. L'envoi entre au journal du vendeur, du bien et du projet.
  insert into public.activites (
    user_id, type, compte_rendu, contact_id, bien_id, projet_vendeur_id
  )
  values (
    m.user_id,
    case p_canal when 'sms' then 'sms' when 'courriel' then 'courriel' else 'autre' end,
    left('Compte rendu au vendeur envoyé.' || chr(10) || chr(10) || texte, 5000),
    vendeur,
    m.bien_id,
    m.projet_vendeur_id
  )
  returning id into activite;

  -- 2. La tâche de compte rendu est faite ; la suivante tombe dans 15 jours (déclencheur).
  -- Sans tâche à faire, la suivante est créée directement.
  update public.taches
  set etat = 'faite', cloturee_le = now()
  where compte_rendu_mandat_id = m.id and user_id = m.user_id
    and etat = 'a_faire' and archived_at is null;
  if not found then
    perform public.planifier_compte_rendu_vendeur(
      m.id, (now() at time zone 'Europe/Paris')::date + 15
    );
  end if;

  -- 3. Le compte rendu rejoint la liste de ceux envoyés au vendeur.
  return query
  insert into public.mandats_comptes_rendus (
    user_id, mandat_id, canal, texte, depuis, nb_visites, activite_id
  )
  values (
    m.user_id, m.id, p_canal, left(texte, 5000), coalesce(p_depuis, m.date_signature),
    greatest(coalesce(p_nb_visites, 0), 0), activite
  )
  returning *;
end;
$$;

comment on function public.envoyer_compte_rendu_vendeur(uuid, text, text, date, integer) is
  'Consigne l''envoi d''un compte rendu au vendeur (journal, liste des comptes rendus) et reporte la tâche à 15 jours, en une seule opération. N''envoie rien.';

revoke all on function public.envoyer_compte_rendu_vendeur(uuid, text, text, date, integer)
  from public, anon;
grant execute on function public.envoyer_compte_rendu_vendeur(uuid, text, text, date, integer)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Mandats qui approchent de leur terme : alertes à 30 et 15 jours, puis échus.
-- ---------------------------------------------------------------------------
-- Un mandat actif apparaît quand il lui reste 30 jours ou moins. Le palier est 30 (de 30 à
-- 16 jours), 15 (de 15 à 0 jour) ou 0 (échu). Un avenant signé depuis le début du palier en
-- cours (« renégocier le prix », « renouveler ») le fait taire jusqu'au palier suivant ; un
-- mandat échu reste signalé jusqu'à sa prolongation ou sa clôture. Les plus proches d'abord,
-- `p_limite` lignes au plus (50 au maximum) ; `total` donne le nombre de mandats concernés.
create or replace function public.mandats_a_echeance(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_limite integer default 10
)
returns table (
  mandat_id uuid,
  bien_id uuid,
  projet_vendeur_id uuid,
  contact_id uuid,
  date_fin date,
  jours integer,
  palier integer,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with proches as (
    select m.id, m.bien_id, m.projet_vendeur_id, m.date_fin,
      (m.date_fin - p_aujourdhui) as jours
    from public.mandats m
    where m.etat = 'actif' and m.archived_at is null and m.date_fin is not null
      and m.date_fin <= p_aujourdhui + 30
  ),
  paliers as (
    select pr.*,
      case when pr.jours < 0 then 0 when pr.jours <= 15 then 15 else 30 end as palier
    from proches pr
  ),
  a_signaler as (
    select pa.*
    from paliers pa
    where pa.palier = 0
       or not exists (
         select 1 from public.mandats_avenants av
         where av.mandat_id = pa.id and av.archived_at is null
           and av.date_avenant >= pa.date_fin - pa.palier
       )
  )
  select s.id, s.bien_id, s.projet_vendeur_id, pv.contact_id, s.date_fin, s.jours, s.palier,
         count(*) over ()
  from a_signaler s
  left join public.projets_vendeurs pv on pv.id = s.projet_vendeur_id
  order by s.date_fin, s.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.mandats_a_echeance(date, integer) is
  'Écran Aujourd''hui : mandats actifs à 30 jours ou moins de leur fin (paliers 30, 15, échu), sauf avenant signé depuis le début du palier.';

revoke all on function public.mandats_a_echeance(date, integer) from public, anon, authenticated;
grant execute on function public.mandats_a_echeance(date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Vendeurs sans nouvelles depuis 15 jours.
-- ---------------------------------------------------------------------------
-- Pour chaque mandat actif, la dernière nouvelle donnée au vendeur : la plus récente des
-- activités du journal liées au vendeur ou au projet de vente (notes exclues) et des
-- comptes rendus envoyés. Le début du mandat compte comme une nouvelle. Les mandats dont la
-- dernière nouvelle date d'au moins `p_jours` jours, les plus anciens d'abord.
create or replace function public.mandats_sans_nouvelles(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_jours integer default 15,
  p_limite integer default 10
)
returns table (
  mandat_id uuid,
  bien_id uuid,
  projet_vendeur_id uuid,
  contact_id uuid,
  derniere_nouvelle_le date,
  sans_nouvelles_depuis date,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with actifs as (
    select m.id, m.bien_id, m.projet_vendeur_id, pv.contact_id,
      coalesce(m.date_debut, m.date_signature) as debut
    from public.mandats m
    left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
    where m.etat = 'actif' and m.archived_at is null
  ),
  avec_nouvelles as (
    select a.*,
      greatest(
        (select max(ac.date_activite) from public.activites ac
          where a.contact_id is not null and ac.contact_id = a.contact_id
            and ac.archived_at is null and ac.type <> 'note'),
        (select max(ac.date_activite) from public.activites ac
          where a.projet_vendeur_id is not null and ac.projet_vendeur_id = a.projet_vendeur_id
            and ac.archived_at is null and ac.type <> 'note'),
        (select max((cr.envoye_le at time zone 'Europe/Paris')::date)
          from public.mandats_comptes_rendus cr
          where cr.mandat_id = a.id and cr.archived_at is null)
      ) as derniere
    from actifs a
  ),
  sans as (
    select an.*, greatest(an.derniere, an.debut) as depuis
    from avec_nouvelles an
    where greatest(an.derniere, an.debut) <= p_aujourdhui - greatest(p_jours, 1)
  )
  select s.id, s.bien_id, s.projet_vendeur_id, s.contact_id, s.derniere, s.depuis,
         count(*) over ()
  from sans s
  order by s.depuis, s.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.mandats_sans_nouvelles(date, integer, integer) is
  'Écran Aujourd''hui : mandats actifs dont le vendeur n''a pas eu de nouvelles depuis p_jours jours.';

revoke all on function public.mandats_sans_nouvelles(date, integer, integer)
  from public, anon, authenticated;
grant execute on function public.mandats_sans_nouvelles(date, integer, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Les mandats actifs existants reçoivent leur tâche de compte rendu (15 jours après le
-- début du mandat, pas avant aujourd'hui).
-- ---------------------------------------------------------------------------
insert into public.taches (
  user_id, titre, motif, categorie, priorite, echeance, contact_id, bien_id,
  projet_vendeur_id, compte_rendu_mandat_id
)
select
  m.user_id,
  'Compte rendu au vendeur',
  'Faire le point avec le vendeur : visites, retours des visiteurs, demandes reçues. Le texte est préparé à l''ouverture ; rien ne part sans vous.',
  'administratif',
  2,
  greatest(coalesce(m.date_debut, m.date_signature) + 15, (now() at time zone 'Europe/Paris')::date),
  pv.contact_id,
  m.bien_id,
  m.projet_vendeur_id,
  m.id
from public.mandats m
left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id and pv.user_id = m.user_id
where m.etat = 'actif' and m.archived_at is null
  and not exists (
    select 1 from public.taches t
    where t.compte_rendu_mandat_id = m.id and t.etat = 'a_faire' and t.archived_at is null
  );

-- ---------------------------------------------------------------------------
-- 8. Remise à zéro du projet de test : les comptes rendus partent aussi.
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
