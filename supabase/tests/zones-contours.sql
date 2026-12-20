-- Zones dessinées (étape I.1) : cas fixes du contour et de l'appartenance calculée.
--
-- Mode d'emploi : sur le PROJET DE TEST seulement, coller tout ce fichier dans l'éditeur SQL
-- de Supabase (SQL Editor), cliquer sur « Run », lire le tableau affiché. Résultat attendu :
-- « OK » sur chaque ligne. Les cas sont ceux de docs/zones-dessinees.md (« Cas fixes »), repris
-- à l'identique par les tests TypeScript de l'étape I.2 (`contour.test.ts`).
--
-- Le test ne laisse aucune trace : tout ce qu'il crée est annulé à la fin, qu'il réussisse ou
-- non. Il se met à la place du premier compte du projet. Les coordonnées sont fictives : les
-- points (x, y) sont (longitude, latitude), les biens sont des biens fictifs de « Fauxville ».

create or replace function pg_temp.carre(x0 double precision, y0 double precision,
                                         x1 double precision, y1 double precision)
returns jsonb language sql immutable as $$
  select jsonb_build_object('type', 'Polygon', 'coordinates',
    jsonb_build_array(jsonb_build_array(
      jsonb_build_array(x0, y0), jsonb_build_array(x1, y0), jsonb_build_array(x1, y1),
      jsonb_build_array(x0, y1), jsonb_build_array(x0, y0))))
$$;

create or replace function pg_temp.anneau(positions double precision[])
returns jsonb language sql immutable as $$
  select jsonb_build_object('type', 'Polygon', 'coordinates', jsonb_build_array(
    (select jsonb_agg(jsonb_build_array(positions[2 * i - 1], positions[2 * i]) order by i)
     from generate_series(1, array_length(positions, 1) / 2) i)))
$$;

create or replace function pg_temp.v(verifs jsonb, cas text, attendu text, obtenu text)
returns jsonb language sql immutable as $$
  select verifs || jsonb_build_array(jsonb_build_object(
    'cas', cas, 'attendu', attendu, 'obtenu', obtenu,
    'verdict', case when attendu is not distinct from obtenu then 'OK' else 'ÉCHEC' end))
$$;

do $test$
declare
  compte uuid;
  verifs jsonb := '[]'::jsonb;
  carre_a jsonb := pg_temp.carre(0, 0, 10, 10);
  carre_b jsonb := pg_temp.carre(5, 5, 15, 15);
  zone_u jsonb := pg_temp.anneau(array[0,0, 9,0, 9,9, 6,9, 6,3, 3,3, 3,9, 0,9, 0,0]);
  cas record;
  za uuid; zb uuid; zu uuid; zq uuid; zs uuid; zs2 uuid; zq2 uuid; zr uuid;
  b1 uuid; b2 uuid; b3 uuid; b4 uuid; b5 uuid; b6 uuid; b7 uuid; b8 uuid;
  ids uuid[];
  n integer;
  txt text;
  syn record;
  apercu record;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : le test a besoin du compte de connexion.';
  end if;

  -- -------------------------------------------------------------------------
  -- 1. point_dans_contour : carré A et zone en U (tableaux de docs/zones-dessinees.md)
  -- -------------------------------------------------------------------------
  for cas in
    select * from (values
      (1,  5.0, 5.0, 'A', true),   (2, 15.0, 5.0, 'A', false),
      (3,  0.0, 0.0, 'A', true),   (4, 10.0, 10.0, 'A', true),
      (5,  5.0, 0.0, 'A', true),   (6, 10.0, 5.0, 'A', true),
      (7, -0.0000001, 5.0, 'A', false), (8, 5.0, 10.0000001, 'A', false),
      (9, -5.0, 10.0, 'A', false),
      (10, 1.0, 5.0, 'U', true),   (11, 7.0, 5.0, 'U', true),
      (12, 4.0, 1.0, 'U', true),   (13, 4.0, 5.0, 'U', false),
      (14, 4.0, 3.0, 'U', true),   (15, 3.0, 6.0, 'U', true),
      (16, 4.0, 9.0, 'U', false),  (17, 1.0, 9.0, 'U', true),
      (18, 4.0, 9.5, 'U', false)
    ) as t (num, px, py, forme, attendu)
  loop
    verifs := pg_temp.v(
      verifs,
      'point n° ' || cas.num || ' (' || cas.px || ', ' || cas.py || ') dans ' ||
        case cas.forme when 'A' then 'le carré A' else 'la zone en U' end,
      case when cas.attendu then 'dedans' else 'dehors' end,
      case when public.point_dans_contour(
        cas.py, cas.px, case cas.forme when 'A' then carre_a else zone_u end)
        then 'dedans' else 'dehors' end
    );
  end loop;

  verifs := pg_temp.v(verifs, 'point sans latitude', 'dehors',
    case when public.point_dans_contour(null, 5, carre_a) then 'dedans' else 'dehors' end);
  verifs := pg_temp.v(verifs, 'point sans longitude', 'dehors',
    case when public.point_dans_contour(5, null, carre_a) then 'dedans' else 'dehors' end);
  verifs := pg_temp.v(verifs, 'contour vide', 'dehors',
    case when public.point_dans_contour(5, 5, null) then 'dedans' else 'dehors' end);

  -- -------------------------------------------------------------------------
  -- 2. contour_valide : cas valides et refusés
  -- -------------------------------------------------------------------------
  verifs := pg_temp.v(verifs, 'contour : carré valide', 'valide',
    coalesce(public.contour_valide(carre_a), 'valide'));
  verifs := pg_temp.v(verifs, 'contour : zone en U valide', 'valide',
    coalesce(public.contour_valide(zone_u), 'valide'));
  verifs := pg_temp.v(verifs, 'contour : absent (rien à contrôler)', 'valide',
    coalesce(public.contour_valide(null), 'valide'));
  verifs := pg_temp.v(verifs, 'contour : nœud papillon refusé',
    'Le tracé se croise : retouchez-le pour que les côtés ne se coupent pas.',
    public.contour_valide(pg_temp.anneau(array[0,0, 10,10, 10,0, 0,10, 0,0])));
  verifs := pg_temp.v(verifs, 'contour : points alignés refusés',
    'Le tracé n''entoure aucune surface.',
    public.contour_valide(pg_temp.anneau(array[0,0, 5,5, 10,10, 0,0])));
  verifs := pg_temp.v(verifs, 'contour : deux sommets refusés', 'Posez au moins trois points.',
    public.contour_valide(pg_temp.anneau(array[0,0, 10,10, 0,0])));
  verifs := pg_temp.v(verifs, 'contour : latitude 95 refusée',
    'Un point du tracé est hors de la carte.',
    public.contour_valide(pg_temp.anneau(array[0,0, 10,0, 10,95, 0,0])));
  verifs := pg_temp.v(verifs, 'contour : anneau non fermé refusé', 'Posez au moins trois points.',
    public.contour_valide(pg_temp.anneau(array[0,0, 10,0, 10,10, 0,10])));
  verifs := pg_temp.v(verifs, 'contour : pas un polygone refusé',
    'Le tracé n''est pas un contour valide.',
    public.contour_valide('{"type":"Point","coordinates":[1,2]}'::jsonb));
  verifs := pg_temp.v(verifs, 'contour : plus de 500 sommets refusé',
    'Le tracé a trop de points (500 au plus).',
    public.contour_valide(jsonb_build_object('type', 'Polygon', 'coordinates', jsonb_build_array(
      (select jsonb_agg(jsonb_build_array(i, 0)) from generate_series(1, 502) i)))));

  -- -------------------------------------------------------------------------
  -- 3. Appartenance calculée, dans la base (tout est annulé à la fin)
  -- -------------------------------------------------------------------------
  begin
    -- Un bien posé avant les zones (testera recalculer_zone), les autres après (recalculer_bien).
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '1 rue des Essais', 'Fauxville', 'appartement', 2, 2, 'manuelle')
    returning id into b1;

    insert into public.zones (user_id, nom, type, contour) values (compte, 'Zone A fictive', 'zone', carre_a)
    returning id into za;
    insert into public.zones (user_id, nom, type, contour) values (compte, 'Zone B fictive', 'zone', carre_b)
    returning id into zb;

    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '2 rue des Essais', 'Fauxville', 'appartement', 7, 7, 'manuelle') returning id into b2;
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '3 rue des Essais', 'Fauxville', 'appartement', 12, 12, 'manuelle') returning id into b3;
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '4 rue des Essais', 'Fauxville', 'appartement', 20, 20, 'manuelle') returning id into b4;
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '5 rue des Essais', 'Fauxville', 'appartement', 5, 5, 'manuelle') returning id into b5;
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '6 rue des Essais', 'Fauxville', 'appartement', 10, 10, 'manuelle') returning id into b6;
    -- Un bien sans position : dans aucune zone.
    insert into public.biens (user_id, adresse, ville, type)
    values (compte, '7 rue des Essais', 'Fauxville', 'appartement') returning id into b7;
    -- Un bien archivé dès sa création : dans aucune zone.
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source, archived_at)
    values (compte, '8 rue des Essais', 'Fauxville', 'appartement', 6, 6, 'manuelle', now()) returning id into b8;
    ids := array[b1, b2, b3, b4, b5, b6, b7, b8];

    select count(*) into n from public.zone_biens where zone_id = za and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'deux zones qui se chevauchent : biens de A', '4', n::text);
    select count(*) into n from public.zone_biens where zone_id = zb and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'deux zones qui se chevauchent : biens de B', '4', n::text);
    select count(distinct bien_id) into n from public.zone_biens where bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'biens dans au moins une zone (4 + 4 ne font pas 8)', '5', n::text);
    select string_agg(left(a.adresse, 1), '' order by a.adresse) into txt
    from public.zone_biens zb2 join public.biens a on a.id = zb2.bien_id
    where zb2.zone_id = za and zb2.bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'biens de A (1, 2, 5, 6)', '1256', txt);
    select string_agg(left(a.adresse, 1), '' order by a.adresse) into txt
    from public.zone_biens zb2 join public.biens a on a.id = zb2.bien_id
    where zb2.zone_id = zb and zb2.bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'biens de B (2, 3, 5, 6)', '2356', txt);
    select count(*) into n from public.zone_biens where bien_id in (b2, b5, b6) ;
    verifs := pg_temp.v(verifs, 'un bien dans les deux zones : trois biens, deux lignes chacun', '6', n::text);
    select count(*) into n from public.zone_biens where bien_id in (b4, b7, b8);
    verifs := pg_temp.v(verifs, 'bien hors contour, sans position ou archivé : aucune ligne', '0', n::text);

    -- Déplacer un bien hors du contour, puis dedans.
    update public.biens set latitude = 20, longitude = 20 where id = b2;
    select count(*) into n from public.zone_biens where bien_id = b2;
    verifs := pg_temp.v(verifs, 'bien déplacé hors des zones : il en sort', '0', n::text);
    update public.biens set latitude = 7, longitude = 7 where id = b2;
    select count(*) into n from public.zone_biens where bien_id = b2;
    verifs := pg_temp.v(verifs, 'bien déplacé dans les deux zones : il y entre', '2', n::text);

    -- Position effacée (bien « à placer ») : il sort de toutes les zones.
    update public.biens set latitude = null, longitude = null, position_source = null where id = b2;
    select count(*) into n from public.zone_biens where bien_id = b2;
    verifs := pg_temp.v(verifs, 'bien dont la position est effacée : il sort', '0', n::text);
    update public.biens set latitude = 7, longitude = 7, position_source = 'manuelle' where id = b2;

    -- Archiver puis rétablir un bien.
    update public.biens set archived_at = now() where id = b6;
    select count(*) into n from public.zone_biens where bien_id = b6;
    verifs := pg_temp.v(verifs, 'bien archivé : il sort', '0', n::text);
    update public.biens set archived_at = null where id = b6;
    select count(*) into n from public.zone_biens where bien_id = b6;
    verifs := pg_temp.v(verifs, 'bien rétabli : il revient', '2', n::text);

    -- Synthèse de la zone A, comparée au décompte à la main.
    select * into syn from public.zones_synthese() s where s.zone_id = za;
    verifs := pg_temp.v(verifs, 'zones_synthese de A : biens', '4', syn.biens::text);
    verifs := pg_temp.v(verifs, 'zones_synthese de A : biens par statut', '{"repere": 4}', syn.par_statut::text);
    select * into syn from public.zones_synthese() s where s.zone_id = zb;
    verifs := pg_temp.v(verifs, 'zones_synthese de B : biens', '4', syn.biens::text);

    -- Les rues touchées (une seule rue : la rue des Essais).
    select count(*) into n from public.zone_rues(za);
    verifs := pg_temp.v(verifs, 'zone_rues de A : une rue', '1', n::text);
    select biens_dans_la_zone into n from public.zone_rues(za);
    verifs := pg_temp.v(verifs, 'zone_rues de A : 4 biens dans la zone', '4', n::text);
    select biens_de_la_rue into n from public.zone_rues(za);
    verifs := pg_temp.v(verifs, 'zone_rues de A : 7 biens actifs dans la rue (b8 archivé)', '7', n::text);

    -- L'aperçu d'un contour pas enregistré donne les mêmes nombres que la zone enregistrée.
    select * into apercu from public.zone_apercu(carre_a);
    verifs := pg_temp.v(verifs, 'zone_apercu du carré A : biens', '4', apercu.biens::text);
    verifs := pg_temp.v(verifs, 'zone_apercu du carré A : rues', '1', apercu.rues::text);
    verifs := pg_temp.v(verifs, 'zone_apercu du carré A : chevauche B (3 biens en commun : 2, 5, 6)',
      'Zone B fictive:3',
      (select string_agg((e ->> 'nom') || ':' || (e ->> 'biens_communs'), ',')
        from jsonb_array_elements(apercu.chevauchements) e where e ->> 'nom' like 'Zone %'
          and e ->> 'zone_id' = zb::text));

    -- Retoucher le contour de B : seuls les biens du nouveau contour restent.
    update public.zones set contour = pg_temp.carre(0, 0, 3, 3) where id = zb;
    select string_agg(left(a.adresse, 1), '' order by a.adresse) into txt
    from public.zone_biens zb2 join public.biens a on a.id = zb2.bien_id
    where zb2.zone_id = zb and zb2.bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'contour de B retouché : seul le bien 1 reste', '1', txt);
    update public.zones set contour = carre_b where id = zb;
    select count(*) into n from public.zone_biens where zone_id = zb and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'contour de B remis : 4 biens', '4', n::text);

    -- Contour à valider : aucun bien.
    update public.zones set contour_a_valider = true where id = zb;
    select count(*) into n from public.zone_biens where zone_id = zb;
    verifs := pg_temp.v(verifs, 'zone en contour à valider : aucun bien', '0', n::text);
    update public.zones set contour_a_valider = false where id = zb;
    select count(*) into n from public.zone_biens where zone_id = zb and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'contour validé : 4 biens', '4', n::text);

    -- Archiver la zone A : plus de lignes pour elle, B n'est pas touchée ; la rétablir.
    update public.zones set archived_at = now() where id = za;
    select count(*) into n from public.zone_biens where zone_id = za;
    verifs := pg_temp.v(verifs, 'zone archivée : aucun bien', '0', n::text);
    select count(*) into n from public.zone_biens where zone_id = zb and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'zone A archivée : B garde ses 4 biens', '4', n::text);
    update public.zones set archived_at = null where id = za;
    select count(*) into n from public.zone_biens where zone_id = za and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'zone rétablie : 4 biens', '4', n::text);

    -- Contour concave : le bien dans l'encoche n'y est pas.
    insert into public.zones (user_id, nom, type, contour) values (compte, 'Zone en U fictive', 'zone', zone_u)
    returning id into zu;
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '9 rue des Essais', 'Fauxville', 'appartement', 5, 4, 'manuelle') returning id into b8;
    select count(*) into n from public.zone_biens where zone_id = zu and bien_id = b8;
    verifs := pg_temp.v(verifs, 'bien dans l''encoche du U : dehors', '0', n::text);
    update public.biens set latitude = 5, longitude = 1 where id = b8;
    select count(*) into n from public.zone_biens where zone_id = zu and bien_id = b8;
    verifs := pg_temp.v(verifs, 'bien dans un bras du U : dedans', '1', n::text);

    -- La zone supprimée emporte ses lignes ; un bien supprimé aussi.
    delete from public.zones where id = zu;
    select count(*) into n from public.zone_biens where zone_id = zu;
    verifs := pg_temp.v(verifs, 'zone supprimée : plus de lignes', '0', n::text);

    -- -----------------------------------------------------------------------
    -- 4. Règles du type « zone »
    -- -----------------------------------------------------------------------
    begin
      insert into public.zones (user_id, nom, type) values (compte, 'Sans contour', 'zone');
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'zone sans contour refusée', 'Une zone dessinée a besoin d''un contour.', txt);

    begin
      insert into public.zones (user_id, nom, type, contour)
      values (compte, 'Contour croisé', 'zone', pg_temp.anneau(array[0,0, 10,10, 10,0, 0,10, 0,0]));
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'zone au contour croisé refusée',
      'Le tracé se croise : retouchez-le pour que les côtés ne se coupent pas.', txt);

    begin
      insert into public.zones (user_id, nom, type, contour, parent_id)
      values (compte, 'Avec parent', 'zone', carre_a, za);
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'zone dessinée dans une autre zone refusée',
      'Une zone dessinée ne se range dans aucune autre zone.', txt);

    insert into public.zones (user_id, nom, type, commune)
    values (compte, 'Rue fictive des Tests', 'rue', 'Fauxville') returning id into zr;
    begin
      update public.zones set type = 'zone', contour = carre_a where id = zr;
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'une rue ne devient pas une zone', 'Une rue ne devient pas une zone.', txt);

    -- Un quartier d'un secteur devient une zone : plus de parent, ses rues sont détachées.
    insert into public.zones (user_id, nom, type) values (compte, 'Secteur fictif', 'secteur') returning id into zs;
    insert into public.zones (user_id, nom, type, parent_id) values (compte, 'Quartier fictif', 'quartier', zs)
    returning id into zq;
    update public.zones set parent_id = zq where id = zr;
    update public.zones set type = 'zone', contour = carre_a where id = zq;
    select (select parent_id is null from public.zones where id = zq)::text
      || '/' || (select parent_id is null from public.zones where id = zr)::text into txt;
    verifs := pg_temp.v(verifs, 'quartier devenu zone : sans parent, sa rue détachée', 'true/true', txt);
    select count(*) into n from public.zone_biens where zone_id = zq and bien_id = any (ids);
    verifs := pg_temp.v(verifs, 'quartier devenu zone : ses biens sont calculés', '4', n::text);

    -- Un secteur devient une zone : ses quartiers sont détachés aussi.
    insert into public.zones (user_id, nom, type) values (compte, 'Secteur fictif 2', 'secteur') returning id into zs2;
    insert into public.zones (user_id, nom, type, parent_id) values (compte, 'Quartier fictif 2', 'quartier', zs2)
    returning id into zq2;
    update public.zones set type = 'zone', contour = carre_b where id = zs2;
    select (select parent_id is null from public.zones where id = zq2)::text into txt;
    verifs := pg_temp.v(verifs, 'secteur devenu zone : son quartier est détaché', 'true', txt);

    begin
      update public.zones set type = 'quartier' where id = zq;
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'une zone dessinée garde son type', 'Une zone dessinée garde son type.', txt);

    begin
      update public.zones set contour = pg_temp.anneau(array[0,0, 5,5, 10,10, 0,0]) where id = zq;
      txt := 'accepté';
    exception when sqlstate '22023' then get stacked diagnostics txt = message_text;
    end;
    verifs := pg_temp.v(verifs, 'contour retouché mal formé refusé', 'Le tracé n''entoure aucune surface.', txt);

    -- Anciens types : une zone ancienne (rue, quartier) garde son comportement.
    -- Position approximative (« au centre de la commune ») : hors de toute zone (D11).
    insert into public.biens (user_id, adresse, ville, type, latitude, longitude, position_source)
    values (compte, '10 rue des Essais', 'Fauxville', 'appartement', 7, 7, 'commune') returning id into b8;
    select count(*) into n from public.zone_biens where bien_id = b8;
    verifs := pg_temp.v(verifs, 'bien à position approximative dans le contour : aucune zone', '0', n::text);
    select ap.biens into n from public.zone_apercu(carre_a) ap;
    -- Le carré A contient aussi le bien « 9 rue » (déplacé dans un bras du U plus haut) : on
    -- compare donc à ce que la zone A enregistrée contient, sans le bien approximatif.
    verifs := pg_temp.v(verifs, 'zone_apercu ignore le bien à position approximative',
      (select count(*)::text from public.zone_biens where zone_id = za), n::text);
    update public.biens set position_source = 'manuelle' where id = b8;
    select count(*) into n from public.zone_biens where bien_id = b8;
    verifs := pg_temp.v(verifs, 'bien replacé à la main : il entre dans les quatre zones qui le contiennent (A, B, quartier et secteur devenus zones)', '4', n::text);
    update public.biens set position_source = 'commune' where id = b8;
    select count(*) into n from public.zone_biens where bien_id = b8;
    verifs := pg_temp.v(verifs, 'bien repassé en position approximative : il sort', '0', n::text);

    insert into public.zones (user_id, nom, type) values (compte, 'Quartier ancien fictif', 'quartier') returning id into zq2;
    select count(*) into n from public.zones_synthese() s where s.zone_id = zq2 and s.biens = 0;
    verifs := pg_temp.v(verifs, 'quartier ancien : synthèse inchangée (0 bien)', '1', n::text);

    -- Annule tout ce que le test a créé.
    raise exception using errcode = 'IC999', message = 'annulation du test';
  exception when sqlstate 'IC999' then
    null;
  end;

  perform set_config('immocrm.test_zones_contours', verifs::text, false);
end
$test$;

select *
from jsonb_to_recordset(current_setting('immocrm.test_zones_contours')::jsonb) as r(
  cas text,
  attendu text,
  obtenu text,
  verdict text
);
