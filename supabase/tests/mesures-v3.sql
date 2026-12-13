-- Recette de la version 3 : temps de réponse des fonctions du tableau de bord, de la revue,
-- des zones, des campagnes et de la carte.
--
-- Mode d'emploi : sur le PROJET DE TEST, coller tout ce fichier dans l'éditeur SQL de Supabase
-- (SQL Editor), cliquer sur « Run ». Le script se met à la place du compte connecté (le
-- premier compte du projet), appelle chaque fonction cinq fois et affiche le temps médian, en
-- millisecondes, avec le nombre de lignes rendues. Il ne lit ni n'écrit aucune fiche
-- lui-même : les fonctions appelées ne font que lire.
--
-- Repère : l'écran entier doit s'afficher en moins d'une seconde sur un téléphone ; chaque
-- fonction devrait rester sous 200 ms (l'aller-retour réseau s'y ajoute).

do $mesure$
declare
  compte uuid;
  j date := (now() at time zone 'Europe/Paris')::date;
  appels text[] := array[
    'effort_hebdomadaire(12)',
    'objectifs_donnees_reelles()',
    'pilotage_dossiers((now() at time zone ''Europe/Paris'')::date - 395)',
    'sources_prospection((now() at time zone ''Europe/Paris'')::date - 365, (now() at time zone ''Europe/Paris'')::date)',
    'demandes_entrantes_delais((now() at time zone ''Europe/Paris'')::date - 365, (now() at time zone ''Europe/Paris'')::date)',
    'recommandations()',
    'vendeurs_sans_compte_rendu(15)',
    'revue_dossiers()',
    'zones_synthese()',
    'campagnes_bilan()',
    'carte_biens()'
  ];
  appel text;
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

  foreach appel in array appels loop
    durees := '{}';
    for essai in 1..5 loop
      debut := clock_timestamp();
      if appel = 'carte_biens()' then
        execute 'select jsonb_array_length(public.carte_biens() -> ''points'')' into lignes;
      else
        execute format('select count(*) from public.%s', appel) into lignes;
      end if;
      durees := durees || round(extract(epoch from clock_timestamp() - debut) * 1000, 1);
    end loop;
    resultats := resultats || jsonb_build_array(jsonb_build_array(
      split_part(appel, '(', 1),
      (select d from unnest(durees) d order by d offset 2 limit 1),
      lignes));
  end loop;

  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.mesures', resultats::text, false);
end
$mesure$;

select r->>0 as fonction, (r->>1)::numeric as ms_median, (r->>2)::bigint as lignes
from jsonb_array_elements(current_setting('immocrm.mesures')::jsonb) r;
