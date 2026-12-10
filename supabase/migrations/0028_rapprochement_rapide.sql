-- 0028_rapprochement_rapide
-- Rapprochement (étape 2.7) : les listes calculent le score une seule fois par projet ou par
-- bien (la requête de 0027, dépliée par PostgreSQL, le recalculait pour chaque usage) et lisent
-- la marge une seule fois ; les écarts évidents (type, budget) sont écartés avant le calcul.
-- Même résultat, plus vite.
-- Aucune donnée n'est modifiée. Conventions : voir docs/donnees.md.

create or replace function public.acquereurs_correspondants(
  p_bien uuid,
  p_limite integer default 50
)
returns table (
  projet_acquereur_id uuid,
  contact_id uuid,
  score integer,
  criteres jsonb,
  prix_propose integer
)
language sql
stable
set search_path = ''
as $$
  with bien as (
    select * from public.biens where id = p_bien and archived_at is null
  ),
  marge as (select public.rapprochement_marge() as m),
  calcul as materialized (
    select p.id, p.contact_id, bp.prix_propose, public.rapprochement_score(b, p, marge.m) as r
    from bien b
    cross join marge
    join public.projets_acquereurs p
      on p.user_id = b.user_id and p.etat = 'actif' and p.archived_at is null
         and p.budget_max is not null
    left join public.biens_proposes bp
      on bp.projet_acquereur_id = p.id and bp.bien_id = b.id and bp.archived_at is null
    where (bp.id is null or b.prix < bp.prix_propose)
      -- Écarts évidents (type, budget) : le score n'est pas calculé.
      and (cardinality(p.types_biens) = 0 or b.type = any (p.types_biens))
      and (b.prix is null or b.prix <= p.budget_max * (1 + greatest(marge.m, 0) / 100.0))
  )
  select id, contact_id, (r ->> 'score')::integer, r -> 'criteres', prix_propose
  from calcul
  where (r ->> 'retenu')::boolean
  order by (r ->> 'score')::integer desc, id
  limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;

comment on function public.acquereurs_correspondants(uuid, integer) is
  'Fiche Bien : les projets acquéreurs actifs auxquels le bien correspond, du meilleur score au moins bon.';

revoke all on function public.acquereurs_correspondants(uuid, integer) from public, anon;
grant execute on function public.acquereurs_correspondants(uuid, integer) to authenticated;

-- Projet acquéreur : les biens en mandat qui lui correspondent.
create or replace function public.biens_correspondants(
  p_projet uuid,
  p_limite integer default 50
)
returns table (
  bien_id uuid,
  score integer,
  criteres jsonb,
  prix_propose integer
)
language sql
stable
set search_path = ''
as $$
  with projet as (
    select * from public.projets_acquereurs
    where id = p_projet and archived_at is null and etat = 'actif' and budget_max is not null
  ),
  marge as (select public.rapprochement_marge() as m),
  calcul as materialized (
    select b.id, bp.prix_propose, public.rapprochement_score(b, p, marge.m) as r
    from projet p
    cross join marge
    join public.biens b
      on b.user_id = p.user_id and b.statut = 'en_mandat' and b.archived_at is null
    left join public.biens_proposes bp
      on bp.projet_acquereur_id = p.id and bp.bien_id = b.id and bp.archived_at is null
    where (bp.id is null or b.prix < bp.prix_propose)
      -- Écarts évidents (type, budget) : le score n'est pas calculé.
      and (cardinality(p.types_biens) = 0 or b.type = any (p.types_biens))
      and (b.prix is null or b.prix <= p.budget_max * (1 + greatest(marge.m, 0) / 100.0))
  )
  select id, (r ->> 'score')::integer, r -> 'criteres', prix_propose
  from calcul
  where (r ->> 'retenu')::boolean
  order by (r ->> 'score')::integer desc, id
  limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;

comment on function public.biens_correspondants(uuid, integer) is
  'Projet acquéreur actif : les biens en mandat qui lui correspondent, du meilleur score au moins bon.';

revoke all on function public.biens_correspondants(uuid, integer) from public, anon;
grant execute on function public.biens_correspondants(uuid, integer) to authenticated;
