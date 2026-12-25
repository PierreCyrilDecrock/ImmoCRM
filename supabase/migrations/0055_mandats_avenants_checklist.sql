-- Mandats : avenant de prix et checklist de mise en vente.
--   1. Un avenant de prix recalcule le pourcentage des honoraires (le montant ne change pas),
--      et un prix inférieur aux honoraires est refusé.
--   2. Décocher une ligne de mise en vente rouvre sa tâche, au lieu d'en laisser une « faite »
--      et d'en créer une nouvelle.

-- ---------------------------------------------------------------------------
-- 1. Avenants (mêmes déclencheurs qu'en 0020).
-- ---------------------------------------------------------------------------
create or replace function public.mandats_avenants_preparer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  m public.mandats;
begin
  if tg_op = 'UPDATE' then
    if new.mandat_id <> old.mandat_id
       or new.nature <> old.nature
       or new.nouveau_prix is distinct from old.nouveau_prix
       or new.nouvelle_date_fin is distinct from old.nouvelle_date_fin
       or new.ancien_prix is distinct from old.ancien_prix
       or new.ancienne_date_fin is distinct from old.ancienne_date_fin
       or new.archived_at is distinct from old.archived_at then
      raise exception 'Un avenant enregistré ne se modifie pas : ajoutez-en un nouveau.'
        using errcode = '23514';
    end if;
    return new;
  end if;

  select * into m
  from public.mandats
  where id = new.mandat_id and user_id = new.user_id and archived_at is null
  for update;
  if not found then
    raise exception 'Mandat introuvable.' using errcode = 'P0002';
  end if;
  if m.etat <> 'actif' then
    raise exception 'Un avenant ne s''ajoute qu''à un mandat actif.' using errcode = '23514';
  end if;
  if new.nouvelle_date_fin is not null
     and new.nouvelle_date_fin <= coalesce(m.date_debut, m.date_signature) then
    raise exception 'La nouvelle date de fin doit tomber après le début du mandat.'
      using errcode = '23514';
  end if;
  if new.nouveau_prix is not null and new.nouveau_prix < m.honoraires_montant then
    raise exception 'Le nouveau prix est inférieur aux honoraires du mandat (% €) : modifiez d''abord les honoraires.',
      replace(to_char(m.honoraires_montant, 'FM999,999,999,999'), ',', ' ')
      using errcode = '23514';
  end if;
  new.ancien_prix := m.prix_vente;
  new.ancienne_date_fin := m.date_fin;
  return new;
end;
$$;

create or replace function public.mandats_avenants_appliquer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.mandats
  set prix_vente = coalesce(new.nouveau_prix, prix_vente),
      date_fin = coalesce(new.nouvelle_date_fin, date_fin),
      honoraires_pourcentage = case
        when new.nouveau_prix > 0 and honoraires_montant is not null
          then round(honoraires_montant * 100.0 / new.nouveau_prix, 2)
        else honoraires_pourcentage
      end
  where id = new.mandat_id and user_id = new.user_id
    and (new.nouveau_prix is not null or new.nouvelle_date_fin is not null);
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Checklist de mise en vente (même déclencheur qu'en 0024).
-- ---------------------------------------------------------------------------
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
    -- Ligne décochée : la tâche que la coche avait close est rouverte.
    if old.faite_le is not null then
      update public.taches set etat = 'a_faire', cloturee_le = null
      where id = (
          select id from public.taches
          where mandat_checklist_id = new.id and user_id = new.user_id
            and etat = 'faite' and archived_at is null
          order by cloturee_le desc
          limit 1
        )
        and exists (
          select 1 from public.mandats
          where id = new.mandat_id and etat = 'actif' and archived_at is null
        )
        and not exists (
          select 1 from public.taches
          where mandat_checklist_id = new.id and user_id = new.user_id
            and etat = 'a_faire' and archived_at is null
        );
    end if;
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
