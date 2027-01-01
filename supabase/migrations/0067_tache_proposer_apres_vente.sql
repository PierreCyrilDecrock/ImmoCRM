-- ImmoCRM — 0067 : la tâche « Proposer ce bien » ne survit pas à la vente (suite de la recette J.12).
--
-- Proposer un bien à un acquéreur crée une tâche de relance pour le jour
-- (« proposer_bien_correspondant », migration 0027). Une fois le bien vendu, elle n'a plus
-- d'objet : elle est annulée quand le bien passe « Vendu », par l'acte signé ou à la main,
-- comme les tâches de suivi de visite quand une offre est acceptée (migration 0034).
--
-- Seules ces tâches sont concernées, reconnues à leur titre et à leur motif, écrits par
-- l'application. Celles que vous avez écrites ou réécrites vous-même restent à faire.
-- Cette migration ne modifie aucune donnée existante. La fonction agit avec les droits du
-- compte connecté : les règles d'accès par ligne s'appliquent.
-- Test : supabase/tests/tache-proposer.sql.

create or replace function public.biens_annuler_propositions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.taches
  set etat = 'annulee', cloturee_le = now()
  where user_id = new.user_id and bien_id = new.id
    and projet_acquereur_id is not null
    and categorie = 'relance'
    and starts_with(titre, 'Proposer ')
    and motif like 'Correspond à % à sa recherche.%'
    and etat = 'a_faire' and archived_at is null;
  return null;
end;
$$;

comment on function public.biens_annuler_propositions() is
  'Déclencheur : un bien vendu annule les tâches « Proposer ce bien » encore à faire.';

revoke all on function public.biens_annuler_propositions() from public, anon, authenticated;

create trigger biens_annuler_propositions
  after update of statut on public.biens
  for each row
  when (new.statut = 'vendu' and old.statut is distinct from new.statut)
  execute function public.biens_annuler_propositions();
