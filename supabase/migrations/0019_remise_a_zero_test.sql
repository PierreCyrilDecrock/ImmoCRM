-- 0019_remise_a_zero_test
-- Remise à zéro du projet de test : effacer d'un geste toutes les fiches du compte pour
-- essayer l'application depuis une base vide.
--   1. Schéma privé « prive » et table « prive.projet_de_test » : une marque, posée à la main
--      sur le seul projet de test par le script supabase/tests/marquer-projet-test.sql.
--      Ce schéma n'est pas exposé à l'application : aucun compte ne peut lire ni écrire la
--      marque. Le projet réel ne la reçoit jamais.
--   2. Fonction « vider_donnees_test » : supprime toutes les lignes du compte connecté
--      (contacts, biens, tâches, journal, projets, sélections, historique des prix, photos,
--      trois actions du jour…), sauf ses réglages (délais de relance, apparence). Elle
--      refuse d'agir sans la marque : sur le projet réel, elle ne fait rien.
-- Exception aux conventions (docs/donnees.md) : la fonction s'exécute avec les droits de son
-- propriétaire (« security definer »), car aucune table ne donne le droit de suppression.
-- Elle ne touche que les lignes du compte qui l'appelle (user_id = auth.uid()).
-- Les fichiers des photos ne se suppriment pas en SQL : l'application les retire du stockage
-- avant d'appeler la fonction (src/lib/remise-a-zero.ts).
-- Cette migration ne modifie ni ne supprime aucune donnée.

-- ---------------------------------------------------------------------------
-- 1. La marque du projet de test.
-- ---------------------------------------------------------------------------
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create table prive.projet_de_test (
  marque boolean primary key default true
    constraint projet_de_test_une_ligne check (marque),
  marque_le timestamptz not null default now()
);

comment on table prive.projet_de_test is
  'Une ligne sur le projet de test seulement (supabase/tests/marquer-projet-test.sql) ; vide sur le projet réel.';

revoke all on table prive.projet_de_test from public, anon, authenticated;
alter table prive.projet_de_test enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Vider les données du compte, sur le projet de test seulement.
-- Renvoie le nombre de lignes supprimées, toutes tables confondues.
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
