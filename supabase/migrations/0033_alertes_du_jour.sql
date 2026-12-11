-- 0033_alertes_du_jour
-- Écran « Aujourd'hui » complet (étape 2.10).
--   1. Table « alertes_reportees » : une alerte traitée ou reportée depuis l'écran
--      Aujourd'hui ne réapparaît pas avant le jour choisi (le lendemain au plus tôt). Une
--      ligne par alerte et par compte, désignée par sa clé (« vente-<id> », « mandat-<id> »…) ;
--      elle ne contient aucune donnée de client.
--   2. Fonction « mandats_checklist_en_retard » : les mandats actifs dont une étape datée de
--      la mise en vente (diagnostics, photos, annonce, panneau, diffusion) n'est pas faite à
--      sa date, un mandat par ligne, le plus ancien retard d'abord.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Table « alertes_reportees »
-- ---------------------------------------------------------------------------
create table public.alertes_reportees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- La clé de l'alerte, telle que l'écran Aujourd'hui la calcule.
  cle text not null
    constraint alertes_reportees_cle_format check (cle ~ '^[a-z_]+(-[0-9a-f-]+)?$')
    constraint alertes_reportees_cle_longueur check (char_length(cle) <= 80),
  -- L'alerte reste masquée jusqu'à la veille de ce jour (à Paris) ; elle revient ce jour-là.
  jusqu_au date not null,
  -- traitee : faite pour aujourd'hui ; reportee : remise à un autre jour.
  motif text not null default 'reportee'
    constraint alertes_reportees_motif_connu check (motif in ('traitee', 'reportee')),

  constraint alertes_reportees_une_par_cle unique (user_id, cle)
);

comment on table public.alertes_reportees is
  'Alertes de l''écran Aujourd''hui traitées ou reportées : masquées jusqu''au jour indiqué.';
comment on column public.alertes_reportees.cle is
  'Clé de l''alerte calculée par l''écran Aujourd''hui (genre et identifiant de la fiche).';
comment on column public.alertes_reportees.jusqu_au is
  'Jour où l''alerte réapparaît (à Paris), si elle tient toujours.';

-- La contrainte d'unicité (user_id, cle) sert aussi d'index ; la lecture du jour filtre sur
-- jusqu_au.
create index alertes_reportees_jusqu_au_idx on public.alertes_reportees (user_id, jusqu_au);

create trigger alertes_reportees_maj_updated_at
  before update on public.alertes_reportees
  for each row execute function public.maj_updated_at();

-- Droits : rien pour un visiteur sans session ; lecture, création et modification pour un
-- compte connecté (pas de suppression : une ligne passée ne masque plus rien).
revoke all on table public.alertes_reportees from public, anon, authenticated;
grant select, insert, update on table public.alertes_reportees to authenticated;

alter table public.alertes_reportees enable row level security;

create policy alertes_reportees_lecture_proprietaire on public.alertes_reportees
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy alertes_reportees_creation_proprietaire on public.alertes_reportees
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy alertes_reportees_modification_proprietaire on public.alertes_reportees
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Fonction « mandats_checklist_en_retard »
-- ---------------------------------------------------------------------------
-- Index partiel : seules les étapes datées et pas encore faites sont lues.
create index mandats_checklist_a_faire_idx
  on public.mandats_checklist (user_id, echeance_le)
  where faite_le is null and archived_at is null and echeance_le is not null;

create or replace function public.mandats_checklist_en_retard(
  p_aujourdhui date default ((now() at time zone 'Europe/Paris')::date),
  p_limite integer default 10
)
returns table (
  mandat_id uuid,
  bien_id uuid,
  contact_id uuid,
  premiere_echeance date,
  nombre integer,
  libelles text[],
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with retards as (
    select c.mandat_id, min(c.echeance_le) as premiere, count(*)::integer as nombre,
      array_agg(c.libelle order by c.echeance_le, c.rang) as libelles
    from public.mandats_checklist c
    where c.faite_le is null and c.archived_at is null
      and c.echeance_le is not null and c.echeance_le < p_aujourdhui
    group by c.mandat_id
  )
  select m.id, m.bien_id, pv.contact_id, r.premiere, r.nombre, r.libelles, count(*) over ()
  from retards r
  join public.mandats m on m.id = r.mandat_id
  left join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id
  where m.etat = 'actif' and m.archived_at is null
  order by r.premiere, m.id
  limit least(greatest(p_limite, 0), 50);
$$;

comment on function public.mandats_checklist_en_retard(date, integer) is
  'Écran Aujourd''hui : mandats actifs dont une étape datée de la mise en vente est en retard.';

revoke all on function public.mandats_checklist_en_retard(date, integer)
  from public, anon, authenticated;
grant execute on function public.mandats_checklist_en_retard(date, integer) to authenticated;
