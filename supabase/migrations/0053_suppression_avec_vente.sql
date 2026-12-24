-- Corrections de la relecture, suite : la suppression définitive applique la même règle que
-- l'écran des fiches inactives. Une personne qui a pris part à une vente (non annulée) est
-- conservée ; passé le délai de 5 ans, elle s'anonymise au lieu de se supprimer.
create or replace function public.supprimer_contact_definitivement(p_id uuid)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  fiches uuid[];
  nb integer;
begin
  -- La fiche et celles qui ont été fusionnées dans elle.
  with recursive liees as (
    select c.id from public.contacts c where c.id = p_id
    union
    select c.id from public.contacts c join liees l on c.fusionne_dans_id = l.id
  )
  select coalesce(array_agg(id), '{}') into fiches from liees;

  if exists (
    select 1
    from unnest(fiches) as f (id)
    cross join lateral public.contact_ventes(f.id) v
    where v.nombre > 0
  ) then
    raise exception 'Cette fiche a pris part à une vente : elle ne peut pas être supprimée.'
      using errcode = '22023';
  end if;

  delete from public.contacts where id = any (fiches);
  get diagnostics nb = row_count;
  return nb;
end;
$$;
