-- Étape H.7 : temps de la première page de la liste des contacts (50 fiches et le total),
-- dans chacun des ordres et onglets du nouveau tableau, et des lectures qui l'accompagnent.
--
-- Mode d'emploi : sur le PROJET DE TEST (30 000 contacts fictifs), coller tout ce fichier dans
-- l'éditeur SQL de Supabase (SQL Editor), cliquer sur « Run ». Le script se met à la place du
-- compte connecté (le premier compte du projet, règles d'accès par ligne actives), lance
-- chaque lecture cinq fois et affiche le temps médian, en millisecondes, avec le nombre de
-- lignes rendues. Il ne fait que lire.
--
-- Chaque lecture reprend celle que le site envoie (`chercherContacts`) : les fiches de la page
-- et, dans la même requête, le nombre total (`count=exact`).

do $mesure$
declare
  compte uuid;
  lectures text[][] := array[
    ['Tous, par prochaine action',
     'select count(*) over () from public.contacts where archived_at is null order by prochaine_action_le, nom_tri, id limit 50'],
    ['Tous, par nom',
     'select count(*) over () from public.contacts where archived_at is null order by nom_tri, id limit 50'],
    ['Tous, par dernier échange',
     'select count(*) over () from public.contacts where archived_at is null order by dernier_contact_le, nom_tri, id limit 50'],
    ['Tous, par prochaine action, page 3',
     'select count(*) over () from public.contacts where archived_at is null order by prochaine_action_le, nom_tri, id limit 50 offset 100'],
    ['Vendeur et Chaud, par prochaine action',
     'select count(*) over () from public.contacts where archived_at is null and roles @> array[''vendeur''] and temperature = ''chaud'' order by prochaine_action_le, nom_tri, id limit 50'],
    ['Téléphone « 0612 45 78 90 »',
     'select count(*) over () from public.contacts where archived_at is null and recherche like ''%0612457890%'' order by prochaine_action_le, nom_tri, id limit 50'],
    ['Sans prochaine action (par nom)',
     'select count(*) over () from public.contacts where archived_at is null and prochaine_action_le is null order by nom_tri, id limit 50'],
    ['Compteur de l''onglet Sans prochaine action',
     'select count(*) over () from public.contacts where archived_at is null and prochaine_action_le is null order by nom_tri, id limit 1'],
    ['Archivés, par prochaine action',
     'select count(*) over () from public.contacts where archived_at is not null order by prochaine_action_le, nom_tri, id limit 50'],
    ['Étiquettes du filtre',
     'select count(*) over () from public.etiquettes_contacts()']
  ];
  rang integer;
  essai integer;
  debut timestamptz;
  durees numeric[];
  lignes bigint;
  resultats jsonb := '[]'::jsonb;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : la mesure a besoin du compte de connexion.';
  end if;
  perform set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', compte)::text, true);
  set local role authenticated;

  for rang in 1..array_length(lectures, 1) loop
    durees := '{}';
    for essai in 1..5 loop
      debut := clock_timestamp();
      execute format('select coalesce(max(n), 0) from (%s) as page(n)', lectures[rang][2])
        into lignes;
      durees := durees || round(extract(epoch from clock_timestamp() - debut) * 1000, 1);
    end loop;
    resultats := resultats || jsonb_build_array(jsonb_build_array(
      lectures[rang][1],
      (select d from unnest(durees) d order by d offset 2 limit 1),
      lignes));
  end loop;

  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.mesures', resultats::text, false);
end
$mesure$;

select r->>0 as lecture, (r->>1)::numeric as ms_median, (r->>2)::bigint as total
from jsonb_array_elements(current_setting('immocrm.mesures')::jsonb) r;
