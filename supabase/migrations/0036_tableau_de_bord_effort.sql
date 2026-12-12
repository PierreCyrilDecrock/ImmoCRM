-- 0036_tableau_de_bord_effort
-- Tableau de bord, volet Effort (étape 3.2) : « est-ce que je travaille assez ? ».
--   1. Fonction « effort_hebdomadaire » : semaine par semaine (du lundi au dimanche, jours de
--      Paris), les appels de prospection, les portes frappées, les nouveaux contacts et les
--      estimations réalisées, ainsi que le temps passé par type d'activité (à partir des durées
--      saisies dans le journal). Les semaines sans activité sont renvoyées à zéro : l'historique
--      n'a pas de trou. Tout vient de ce qui est déjà saisi : aucune saisie supplémentaire.
--      Elle ne renvoie que des nombres, jamais une fiche, et s'exécute avec les droits du compte
--      connecté : les règles d'accès par ligne s'y appliquent.
--   2. Index des fiches contact par date de création, pour compter vite les nouveaux contacts.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.
--
-- Ce qui compte comme « de prospection ». Le journal ne porte pas de case « prospection » : on
-- la déduit, sans rien demander de plus. Un appel, un message ou un courriel est de prospection
-- s'il n'est lié à aucun projet (vendeur ou acquéreur) et que la personne appelée :
--   - n'avait, ce jour-là, aucun projet en cours chez le mandataire (aucun projet vendeur ni
--     acquéreur créé ce jour-là ou avant, non archivé) ;
--   - n'est pas notaire ;
-- ou si l'appel n'est rattaché à aucune fiche (une annonce de pige appelée sans créer de fiche).
-- Une fois qu'une personne a un projet, l'appeler devient du suivi, et le reste : le compte d'une
-- semaine passée ne bouge donc pas quand un prospect devient client.
--
-- Le temps passé, par type d'activité (seules les activités dont la durée est saisie comptent ;
-- les autres sont comptées à part dans « sans_duree ») :
--   - prospection : portes frappées, appels, messages et courriels de prospection ;
--   - rendez-vous : rendez-vous et estimations ;
--   - visites : visites ;
--   - suivi des clients : appels, messages et courriels qui ne sont pas de prospection ;
--   - administratif : documents envoyés, notes et autres activités.

-- ---------------------------------------------------------------------------
-- 1. Fonction « effort_hebdomadaire »
-- ---------------------------------------------------------------------------
create or replace function public.effort_hebdomadaire(p_semaines integer default 12)
returns table (
  semaine date,
  appels integer,
  portes integer,
  contacts integer,
  estimations integer,
  minutes_prospection integer,
  minutes_rendez_vous integer,
  minutes_visites integer,
  minutes_suivi integer,
  minutes_administratif integer,
  sans_duree integer
)
language sql
stable
set search_path = ''
as $$
  with bornes as (
    -- Lundi de la semaine en cours (jour de Paris), et lundi de la plus ancienne semaine.
    select
      date_trunc('week', (now() at time zone 'Europe/Paris')::date)::date as lundi_courant,
      greatest(1, least(coalesce(p_semaines, 12), 104)) as nombre
  ),
  semaines as (
    select (b.lundi_courant - 7 * s.rang)::date as lundi
    from bornes b
    cross join lateral generate_series(0, b.nombre - 1) as s (rang)
  ),
  periode as (
    select min(lundi) as debut, max(lundi) + 6 as fin from semaines
  ),
  activites_classees as (
    select
      date_trunc('week', a.date_activite)::date as lundi,
      a.type,
      a.duree,
      (
        a.type in ('appel', 'sms', 'courriel')
        and a.projet_vendeur_id is null
        and a.projet_acquereur_id is null
        and (
          a.contact_id is null
          or (
            not exists (
              select 1 from public.contacts c
              where c.id = a.contact_id and 'notaire' = any (c.roles)
            )
            and not exists (
              select 1 from public.projets_vendeurs pv
              where pv.user_id = a.user_id and pv.contact_id = a.contact_id
                and pv.archived_at is null
                and (pv.created_at at time zone 'Europe/Paris')::date <= a.date_activite
            )
            and not exists (
              select 1 from public.projets_acquereurs pa
              where pa.user_id = a.user_id and pa.contact_id = a.contact_id
                and pa.archived_at is null
                and (pa.created_at at time zone 'Europe/Paris')::date <= a.date_activite
            )
          )
        )
      ) as prospection
    from public.activites a, periode p
    where a.archived_at is null
      and a.date_activite between p.debut and p.fin
  ),
  par_semaine as (
    select
      lundi,
      count(*) filter (where type = 'appel' and prospection)::integer as appels,
      count(*) filter (where type = 'porte_a_porte')::integer as portes,
      count(*) filter (where type = 'estimation')::integer as estimations,
      coalesce(sum(duree) filter (where type = 'porte_a_porte' or prospection), 0)::integer
        as minutes_prospection,
      coalesce(sum(duree) filter (where type in ('rendez_vous', 'estimation')), 0)::integer
        as minutes_rendez_vous,
      coalesce(sum(duree) filter (where type = 'visite'), 0)::integer as minutes_visites,
      coalesce(sum(duree) filter (
        where type in ('appel', 'sms', 'courriel') and not prospection
      ), 0)::integer as minutes_suivi,
      coalesce(sum(duree) filter (where type in ('document', 'note', 'autre')), 0)::integer
        as minutes_administratif,
      count(*) filter (where duree is null and type <> 'note')::integer as sans_duree
    from activites_classees
    group by lundi
  ),
  -- Nouveaux contacts : fiches créées dans la semaine, archivées comprises, hors fiches
  -- absorbées par une fusion (la personne était déjà comptée), comme pour les objectifs.
  contacts_par_semaine as (
    select
      date_trunc('week', (c.created_at at time zone 'Europe/Paris')::date)::date as lundi,
      count(*)::integer as contacts
    from public.contacts c, periode p
    where c.fusionne_dans_id is null
      and c.created_at >= (p.debut::timestamp at time zone 'Europe/Paris')
      and c.created_at < ((p.fin + 1)::timestamp at time zone 'Europe/Paris')
    group by 1
  )
  select
    s.lundi,
    coalesce(ps.appels, 0),
    coalesce(ps.portes, 0),
    coalesce(cs.contacts, 0),
    coalesce(ps.estimations, 0),
    coalesce(ps.minutes_prospection, 0),
    coalesce(ps.minutes_rendez_vous, 0),
    coalesce(ps.minutes_visites, 0),
    coalesce(ps.minutes_suivi, 0),
    coalesce(ps.minutes_administratif, 0),
    coalesce(ps.sans_duree, 0)
  from semaines s
  left join par_semaine ps on ps.lundi = s.lundi
  left join contacts_par_semaine cs on cs.lundi = s.lundi
  order by s.lundi;
$$;

comment on function public.effort_hebdomadaire(integer) is
  'Effort par semaine (lundi à dimanche, Paris), semaines vides comprises : appels de prospection, portes frappées, nouveaux contacts, estimations, et minutes par type d''activité.';

revoke all on function public.effort_hebdomadaire(integer) from public, anon;
grant execute on function public.effort_hebdomadaire(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Index : les fiches contact par date de création
-- ---------------------------------------------------------------------------
create index contacts_creation_idx on public.contacts (user_id, created_at);
