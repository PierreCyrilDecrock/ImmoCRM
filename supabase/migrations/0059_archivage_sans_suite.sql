-- 0059_archivage_sans_suite
-- Une fiche archivée gardait ses tâches à faire : elles restaient dans « Aujourd'hui »,
-- l'agenda et les listes. Désormais :
--   1. archiver une fiche annule ses tâches à faire (les tâches faites restent, et les
--      annulées se retrouvent dans « Terminées ») ;
--   2. aucun compte rendu au vendeur n'est prévu tant que sa fiche est archivée ;
--   3. restaurer la fiche reprévoit le compte rendu de ses mandats en cours.
-- Les tâches encore à faire des fiches déjà archivées sont annulées aussi.
-- Conventions : voir docs/donnees.md.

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
  left join public.contacts c
    on c.id = pv.contact_id and c.user_id = m.user_id
  where m.id = p_mandat and m.etat = 'actif' and m.archived_at is null
    -- Plus de compte rendu pour un vendeur anonymisé ou archivé.
    and c.anonymise_le is null
    and c.archived_at is null
    and not exists (
      select 1 from public.taches t
      where t.compte_rendu_mandat_id = m.id and t.user_id = m.user_id
        and t.etat = 'a_faire' and t.archived_at is null
    );
$$;

create or replace function public.contacts_archivage_taches()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is not null then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where contact_id = new.id and user_id = new.user_id and etat = 'a_faire'
      and archived_at is null;
  else
    perform public.planifier_compte_rendu_vendeur(
      m.id,
      (now() at time zone 'Europe/Paris')::date + 15
    )
    from public.mandats m
    join public.projets_vendeurs pv on pv.id = m.projet_vendeur_id and pv.user_id = m.user_id
    where pv.contact_id = new.id and m.user_id = new.user_id
      and m.etat = 'actif' and m.archived_at is null;
  end if;
  return null;
end;
$$;

comment on function public.contacts_archivage_taches() is
  'Déclencheur : archiver une fiche annule ses tâches à faire ; la restaurer reprévoit le '
  'compte rendu au vendeur de ses mandats en cours.';

revoke all on function public.contacts_archivage_taches() from public, anon, authenticated;

create trigger contacts_archivage_taches
  after update of archived_at on public.contacts
  for each row
  when ((old.archived_at is null) <> (new.archived_at is null))
  execute function public.contacts_archivage_taches();

-- Les fiches déjà archivées : ce qui restait à faire est annulé.
update public.taches t
set etat = 'annulee', cloturee_le = now()
from public.contacts c
where c.id = t.contact_id and c.user_id = t.user_id and c.archived_at is not null
  and t.etat = 'a_faire' and t.archived_at is null;
