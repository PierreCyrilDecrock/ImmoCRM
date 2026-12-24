-- 0052_anonymisation_sans_compte_rendu
-- Complète 0051 : annuler le compte rendu au vendeur d'une fiche anonymisée en faisait naître
-- un nouveau tant que le mandat restait actif.
--   1. Aucun compte rendu n'est plus prévu pour un vendeur anonymisé.
--   2. Au moment de l'anonymisation, les tâches encore à faire de la fiche sont annulées.
-- Aucune donnée existante n'est modifiée. Conventions : voir docs/donnees.md.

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
    -- Plus de compte rendu pour un vendeur anonymisé.
    and c.anonymise_le is null
    and not exists (
      select 1 from public.taches t
      where t.compte_rendu_mandat_id = m.id and t.user_id = m.user_id
        and t.etat = 'a_faire' and t.archived_at is null
    );
$$;

create or replace function public.contacts_anonymises_sans_suite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.taches set etat = 'annulee', cloturee_le = now()
  where contact_id = new.id and user_id = new.user_id and etat = 'a_faire';
  return null;
end;
$$;

comment on function public.contacts_anonymises_sans_suite() is
  'Déclencheur : une fiche qui vient d''être anonymisée n''a plus rien à faire.';

revoke all on function public.contacts_anonymises_sans_suite() from public, anon, authenticated;

create trigger contacts_anonymises_sans_suite
  after update of anonymise_le on public.contacts
  for each row
  when (old.anonymise_le is null and new.anonymise_le is not null)
  execute function public.contacts_anonymises_sans_suite();
