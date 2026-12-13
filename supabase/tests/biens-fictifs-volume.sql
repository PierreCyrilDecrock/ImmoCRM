-- Essai de volume de la carte du secteur (étape 3.7) : ajoute 5 000 biens fictifs placés sur
-- la carte, et un échange fictif sur un peu plus de la moitié d'entre eux, pour vérifier que
-- la carte reste fluide avec plusieurs milliers de points.
--
-- !!! PROJET DE TEST UNIQUEMENT (« Immo CRM - test »). Ne jamais lancer sur le projet réel. !!!
--
-- Tout est inventé : 200 voies imaginaires (« rue de l'Exemple du Nord »…) dans les cinq villes
-- inexistantes des essais, code postal 00000. Les positions sont tirées autour d'un point fixe,
-- rue par rue (les numéros se suivent le long de la voie, pairs d'un côté, impairs de l'autre) :
-- elles ne correspondent à aucune adresse réelle. Aucune adresse n'est envoyée au service
-- d'adresses : les biens sont placés à la main (« manuelle »). Aucun contact n'est créé.
-- Chaque bien porte la description « Bien fictif, créé pour l'essai de volume de la carte. ».
--
-- Garde-fous : le script s'arrête si la base a plusieurs comptes, si elle contient plus de
-- 20 fiches de contact qui ne sont pas étiquetées « fictif », ou si l'essai a déjà été chargé.
--
-- Pour retirer ces biens (éditeur SQL de Supabase, projet de test), leurs échanges compris :
--   delete from public.biens
--   where description = 'Bien fictif, créé pour l''essai de volume de la carte.';
-- Les rues restées vides se retirent depuis leur fiche (menu « … »), ou d'un coup :
--   update public.zones z set archived_at = now()
--   where z.type = 'rue' and z.archived_at is null and z.commune in (
--     'Villefictive', 'Exemple-sur-Test', 'Saint-Factice', 'Bourg-Imaginaire', 'Essai-les-Bains')
--   and not exists (select 1 from public.biens b where b.zone_id = z.id);

do $volume$
declare
  nombre constant integer := 5000;
  marque constant text := 'Bien fictif, créé pour l''essai de volume de la carte.';
  proprietaire uuid;
  voies constant text[] := array[
    'rue de l''Exemple', 'avenue du Test', 'impasse Fictive', 'place de la Démonstration',
    'chemin des Essais', 'boulevard Factice', 'allée des Spécimens', 'quai de la Maquette',
    'rue du Brouillon', 'cours Imaginaire'
  ];
  qualificatifs constant text[] := array[
    'du Nord', 'du Sud', 'de l''Est', 'de l''Ouest', 'Haute', 'Basse', 'Neuve', 'Vieille',
    'des Tests', 'Prolongée', 'du Centre', 'des Prés', 'des Vignes', 'du Moulin', 'de la Gare',
    'du Château', 'des Écoles', 'de l''Église', 'du Stade', 'des Lilas'
  ];
  villes constant text[] := array[
    'Villefictive', 'Exemple-sur-Test', 'Saint-Factice', 'Bourg-Imaginaire', 'Essai-les-Bains'
  ];
  -- Centre de chaque ville fictive (degrés) : un point fixe, puis des écarts de quelques km.
  centre_lat constant double precision := 46.80;
  centre_lon constant double precision := 1.70;
  villes_dlat constant double precision[] := array[0, 0.045, -0.040, 0.020, -0.015];
  villes_dlon constant double precision[] := array[0, 0.060, 0.050, -0.070, -0.055];
  -- Statuts : 45 % repérés, 20 % en veille, 6 % en estimation, 8 % en mandat, 3 % sous
  -- offre, 12 % vendus, 6 % retirés (sur 100 tirages).
  statuts constant text[] := array[
    'repere', 'en_veille', 'en_estimation', 'en_mandat', 'sous_offre', 'vendu', 'retire'
  ];
  seuils constant integer[] := array[45, 65, 71, 79, 82, 94, 100];
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Essai de volume refusé : la base doit avoir un seul compte.';
  end if;
  select id into proprietaire from auth.users;

  if (select count(*) from public.contacts c where not ('fictif' = any(c.etiquettes))) > 20 then
    raise exception 'Essai de volume refusé : cette base contient des fiches non fictives. Est-ce bien le projet de test ?';
  end if;
  if exists (select 1 from public.biens b where b.description = marque) then
    raise exception 'Essai de volume de la carte déjà chargé.';
  end if;

  insert into public.biens (
    user_id, adresse, code_postal, ville, type, categorie, statut, description,
    latitude, longitude, position_source
  )
  select
    proprietaire,
    f.numero || ' ' || f.voie,
    '00000',
    villes[f.ville],
    f.type,
    case when f.type = 'terrain' then null else 'ancien' end,
    statuts[(select min(i) from generate_subscripts(seuils, 1) i where f.tirage < seuils[i])],
    marque,
    -- Le long de la voie : 12 m par numéro ; pairs et impairs de part et d'autre (10 m).
    f.lat0 + (f.numero * 0.00011) * cos(f.angle)
      + (case when f.numero % 2 = 0 then 0.00009 else -0.00009 end) * sin(f.angle),
    f.lon0 + (f.numero * 0.00015) * sin(f.angle)
      - (case when f.numero % 2 = 0 then 0.00013 else -0.00013 end) * cos(f.angle),
    'manuelle'
  from (
    select
      g.rang,
      v.voie,
      v.ville,
      v.lat0,
      v.lon0,
      v.angle,
      -- 25 biens par voie en moyenne, numéros de 1 à 80, tous différents dans la voie.
      1 + (g.rang / 200) * 3 + (h.h1 % 3) as numero,
      h.h2 % 100 as tirage,
      case
        when h.h3 % 100 < 55 then 'appartement'
        when h.h3 % 100 < 90 then 'maison'
        when h.h3 % 100 < 95 then 'terrain'
        else 'commerce'
      end as type
    from generate_series(0, nombre - 1) as g(rang)
    cross join lateral (
      select
        hashint4(g.rang) & 2147483647 as h1,
        hashint4(g.rang + 100000) & 2147483647 as h2,
        hashint4(g.rang + 200000) & 2147483647 as h3
    ) as h
    cross join lateral (
      -- La voie du bien (200 voies, 40 par ville) et son tracé : point de départ à moins
      -- de 1,5 km du centre de la ville, direction tirée une fois pour toutes.
      select
        voies[1 + (g.rang % 200) % 10] || ' ' || qualificatifs[1 + (g.rang % 200) / 10] as voie,
        1 + (g.rang % 200) / 40 as ville,
        centre_lat + villes_dlat[1 + (g.rang % 200) / 40]
          + ((hashint4(g.rang % 200 + 500000) & 2147483647) % 2600 - 1300) / 100000.0 as lat0,
        centre_lon + villes_dlon[1 + (g.rang % 200) / 40]
          + ((hashint4(g.rang % 200 + 600000) & 2147483647) % 3800 - 1900) / 100000.0 as lon0,
        ((hashint4(g.rang % 200 + 700000) & 2147483647) % 360) * pi() / 180 as angle
    ) as v
  ) as f;

  -- Un échange fictif (sans contact) sur 55 % des biens, de la veille à trois ans en arrière.
  insert into public.activites (user_id, type, compte_rendu, date_activite, heure, bien_id)
  select
    proprietaire,
    case when (hashint4(r.rang::integer + 800000) & 2147483647) % 3 = 0 then 'porte_a_porte' else 'autre' end,
    'Échange fictif, créé pour l''essai de volume de la carte.',
    current_date - 1 - ((hashint4(r.rang::integer + 900000) & 2147483647) % 1100),
    '10:00',
    r.id
  from (
    select b.id, row_number() over (order by b.id) as rang
    from public.biens b
    where b.description = marque
  ) r
  where (hashint4(r.rang::integer + 1000000) & 2147483647) % 100 < 55;
end
$volume$;

analyze public.biens;
analyze public.activites;

select
  (select count(*) from public.biens where description = 'Bien fictif, créé pour l''essai de volume de la carte.') as biens_essai,
  (select count(*) from public.activites where compte_rendu = 'Échange fictif, créé pour l''essai de volume de la carte.') as echanges_essai;
