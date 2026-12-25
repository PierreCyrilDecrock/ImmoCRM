-- 0057_dernier_echange_sans_notes
-- Une note n'est pas un échange avec la personne : la liste des contacts et l'écran
-- Aujourd'hui annonçaient pourtant « dernier échange » pour une fiche qui n'avait qu'une note,
-- alors que la fiche disait « Jamais contacté ».
-- La fonction « dernieres_activites » ne rend plus les notes.
-- Aucune donnée existante n'est modifiée. Conventions : voir docs/donnees.md.

create or replace function public.dernieres_activites(p_contacts uuid[])
returns setof public.activites
language sql
stable
set search_path = ''
as $$
  select distinct on (a.contact_id) a.*
  from public.activites a
  where a.contact_id = any (p_contacts[1:200])
    and a.archived_at is null
    and a.type <> 'note'
  order by a.contact_id, a.date_activite desc, a.heure desc, a.created_at desc, a.id desc;
$$;

comment on function public.dernieres_activites(uuid[]) is
  'Le dernier échange de chaque contact d''une liste (200 au plus) : sa dernière activité au '
  'journal, les notes écartées.';
