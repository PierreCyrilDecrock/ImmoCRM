-- 0058_serie_rouverte
-- Rouvrir une tâche récurrente (bouton « Rouvrir ») laissait l'occurrence suivante, créée à
-- la clôture : la série avançait ensuite en double, sans fin. La réouverture retire désormais
-- les occurrences à venir. Le reste de la fonction est celui de 0051.
-- Aucune donnée existante n'est modifiée. Conventions : voir docs/donnees.md.

create or replace function public.taches_rouverte_defaire()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  jour date := (old.cloturee_le at time zone 'Europe/Paris')::date;
begin
  -- Seulement ce que cette clôture avait coché : une date notée un autre jour reste.
  if old.etat = 'faite' and new.transaction_echeance_id is not null then
    update public.transactions_echeances set faite_le = null
    where id = new.transaction_echeance_id and user_id = new.user_id and faite_le = jour;
  end if;
  if old.etat = 'faite' and new.mandat_checklist_id is not null then
    update public.mandats_checklist set faite_le = null
    where id = new.mandat_checklist_id and user_id = new.user_id and faite_le = jour;
  end if;

  -- La tâche rouverte redevient le compte rendu à faire : la suivante est retirée.
  if new.compte_rendu_mandat_id is not null then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where compte_rendu_mandat_id = new.compte_rendu_mandat_id and user_id = new.user_id
      and id <> new.id and etat = 'a_faire' and archived_at is null;
  end if;

  -- Tâches automatiques nées de la clôture et encore à faire. Leur clé est libérée pour
  -- qu'elles soient recréées si la tâche est cochée à nouveau.
  if old.etat = 'faite' then
    update public.taches
    set etat = 'annulee', cloturee_le = now(), automatisation_cle = null
    where user_id = new.user_id and etat = 'a_faire' and archived_at is null
      and (automatisation_cle like 'visite_terminee:' || new.id || ':%'
           or (new.categorie = 'estimation' and automatisation = 'estimation_realisee'
               and created_at = old.cloturee_le));
  end if;
  -- Série : les occurrences nées de cette clôture, encore à faire, sont retirées, sinon la
  -- série avancerait en double. L'occurrence suivante est créée dans la même opération que la
  -- clôture : son moment de création est celui de la clôture. On suit la chaîne, occurrence
  -- après occurrence, même si la date de l'une d'elles a été changée depuis.
  if old.recurrence is not null then
    with recursive chaine as (
      select t.id, t.etat, t.cloturee_le
      from public.taches t
      where t.user_id = old.user_id and t.id <> old.id and t.recurrence is not null
        and t.created_at = old.cloturee_le
      union
      select t.id, t.etat, t.cloturee_le
      from chaine c
      join public.taches t
        on t.created_at = c.cloturee_le and t.user_id = old.user_id and t.id <> old.id
        and t.recurrence is not null
    )
    update public.taches
    set etat = 'annulee', cloturee_le = now()
    where id in (select id from chaine where etat = 'a_faire') and archived_at is null;
  end if;
  return null;
end;
$$;

