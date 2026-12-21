-- Mesures de la phase I (étape I.7) : 30 000 biens fictifs dont beaucoup placés, 50 zones
-- dessinées, temps de recalcul de « zone_biens » et cohérence des chiffres de 10 zones.
--
-- Mode d'emploi : sur le PROJET DE TEST seulement (« Immo CRM - test »), coller tout ce fichier
-- dans l'éditeur SQL de Supabase et cliquer sur « Run ». Le script ne laisse aucune trace : tout
-- ce qu'il crée est annulé à la fin. Il se met à la place du premier compte du projet. Tout est
-- inventé : voies imaginaires de « Fauxville », positions tirées au hasard autour d'un point fixe
-- (45,71 ; 4,81), aucune adresse réelle.
--
-- Résultat : un tableau « mesure, valeur ». Les lignes « écart » doivent valoir 0.
--
-- Répartition des biens : 70 % placés à la main, 10 % en position approximative (« centre de la
-- commune », hors de toute zone), 20 % sans position.

do $mesures$
declare
  compte uuid;
  res jsonb := '[]'::jsonb;
  t0 timestamptz;
  n integer;
  i integer;
  zid uuid;
  premiere uuid;
  un_bien uuid;
  ecart integer := 0;
  z record;
  attendu integer;
  lu integer;
  zone_biens_total integer;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet.';
  end if;
  if (select count(*) from public.biens) > 0 then
    raise exception 'Le projet contient déjà des biens : lancez ce script sur un projet de test vide.';
  end if;

  begin
    -- 1. 30 000 biens, 600 voies imaginaires.
    perform setseed(0.42);
    t0 := clock_timestamp();
    insert into public.biens (user_id, adresse, ville, code_postal, type, latitude, longitude, position_source)
    select compte,
           (1 + (g % 120)) || ' rue Fictive n° ' || (1 + (g % 600)),
           'Fauxville', '00000', 'appartement',
           case when g % 10 < 8 then 45.66 + random() * 0.10 end,
           case when g % 10 < 8 then 4.76 + random() * 0.10 end,
           case when g % 10 < 7 then 'manuelle' when g % 10 = 7 then 'commune' end
    from generate_series(1, 30000) g;
    -- Position approximative : au centre de la commune.
    update public.biens set latitude = 45.71, longitude = 4.81 where position_source = 'commune';
    res := res || jsonb_build_object('mesure', '30 000 biens insérés (sans zone)',
      'valeur', round(extract(epoch from clock_timestamp() - t0)::numeric, 2) || ' s');
    select count(*) into n from public.zones where type = 'rue';
    res := res || jsonb_build_object('mesure', 'rues nées des adresses', 'valeur', n::text);

    -- 2. 50 zones dessinées : des carrés de 0,02° sur une grille de 10 x 5 dans la zone des biens.
    t0 := clock_timestamp();
    for i in 0 .. 49 loop
      insert into public.zones (user_id, nom, type, contour)
      values (compte, 'Zone fictive ' || (i + 1), 'zone', jsonb_build_object('type', 'Polygon',
        'coordinates', jsonb_build_array(jsonb_build_array(
          jsonb_build_array(4.76 + (i % 10) * 0.01, 45.66 + (i / 10) * 0.02),
          jsonb_build_array(4.76 + (i % 10) * 0.01 + 0.015, 45.66 + (i / 10) * 0.02),
          jsonb_build_array(4.76 + (i % 10) * 0.01 + 0.015, 45.66 + (i / 10) * 0.02 + 0.025),
          jsonb_build_array(4.76 + (i % 10) * 0.01, 45.66 + (i / 10) * 0.02 + 0.025),
          jsonb_build_array(4.76 + (i % 10) * 0.01, 45.66 + (i / 10) * 0.02)))))
      returning id into zid;
      if i = 0 then premiere := zid; end if;
    end loop;
    res := res || jsonb_build_object('mesure', '50 zones créées, appartenance calculée (total)',
      'valeur', round(extract(epoch from clock_timestamp() - t0)::numeric, 2) || ' s');
    select count(*) into zone_biens_total from public.zone_biens;
    res := res || jsonb_build_object('mesure', 'lignes de zone_biens', 'valeur', zone_biens_total::text);

    -- 3. Modifier un contour (la première zone).
    t0 := clock_timestamp();
    update public.zones set contour = jsonb_build_object('type', 'Polygon',
      'coordinates', jsonb_build_array(jsonb_build_array(
        jsonb_build_array(4.76, 45.66), jsonb_build_array(4.78, 45.66),
        jsonb_build_array(4.78, 45.69), jsonb_build_array(4.76, 45.69),
        jsonb_build_array(4.76, 45.66))))
    where id = premiere;
    res := res || jsonb_build_object('mesure', 'recalcul après modification d''un contour',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric) || ' ms');

    -- 4. Déplacer un bien.
    select id into un_bien from public.biens where position_source = 'manuelle' limit 1;
    t0 := clock_timestamp();
    update public.biens set latitude = 45.665, longitude = 4.765 where id = un_bien;
    res := res || jsonb_build_object('mesure', 'recalcul après déplacement d''un bien',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric, 1) || ' ms');

    -- 5. Lectures de l'écran.
    t0 := clock_timestamp();
    select count(*) into n from public.carte_biens();
    res := res || jsonb_build_object('mesure', 'carte_biens (' || n || ' points)',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric) || ' ms');
    t0 := clock_timestamp();
    select count(*) into n from public.zones_synthese();
    res := res || jsonb_build_object('mesure', 'zones_synthese (' || n || ' zones et rues)',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric) || ' ms');
    t0 := clock_timestamp();
    select count(*) into n from public.zone_rues(premiere);
    res := res || jsonb_build_object('mesure', 'zone_rues d''une zone (' || n || ' rues)',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric) || ' ms');
    t0 := clock_timestamp();
    perform * from public.zone_apercu(
      (select contour from public.zones where id = premiere));
    res := res || jsonb_build_object('mesure', 'zone_apercu d''un tracé',
      'valeur', round((extract(epoch from clock_timestamp() - t0) * 1000)::numeric) || ' ms');

    -- 6. Cohérence : 10 zones, « zones_synthese » contre un décompte indépendant par bornes
    --    (les zones sont des rectangles : un bien est dedans quand sa position est entre les
    --    bornes, bords compris, sauf position approximative ou bien archivé).
    for z in
      select zz.id, zz.nom,
             (select min((c ->> 0)::double precision) from jsonb_array_elements(zz.contour #> '{coordinates,0}') c) as lon0,
             (select max((c ->> 0)::double precision) from jsonb_array_elements(zz.contour #> '{coordinates,0}') c) as lon1,
             (select min((c ->> 1)::double precision) from jsonb_array_elements(zz.contour #> '{coordinates,0}') c) as lat0,
             (select max((c ->> 1)::double precision) from jsonb_array_elements(zz.contour #> '{coordinates,0}') c) as lat1
      from public.zones zz where zz.type = 'zone' order by zz.nom limit 10
    loop
      select count(*) into attendu from public.biens b
      where b.archived_at is null and b.latitude is not null and b.longitude is not null
        and b.position_source is distinct from 'commune'
        and b.longitude between z.lon0 and z.lon1 and b.latitude between z.lat0 and z.lat1;
      select s.biens into lu from public.zones_synthese() s where s.zone_id = z.id;
      select count(*) into n from public.zone_biens zb where zb.zone_id = z.id;
      if attendu <> lu or attendu <> n then
        ecart := ecart + 1;
        res := res || jsonb_build_object('mesure', 'ÉCART ' || z.nom,
          'valeur', 'décompte ' || attendu || ', zones_synthese ' || lu || ', zone_biens ' || n);
      end if;
    end loop;
    res := res || jsonb_build_object('mesure', 'écart sur 10 zones (synthèse, zone_biens, décompte indépendant)',
      'valeur', ecart::text);

    raise exception using errcode = 'IC999', message = 'annulation';
  exception when sqlstate 'IC999' then
    null;
  end;

  perform set_config('immocrm.mesures_zones', res::text, false);
end
$mesures$;

select r ->> 'mesure' as mesure, r ->> 'valeur' as valeur
from jsonb_array_elements(current_setting('immocrm.mesures_zones')::jsonb) r;
