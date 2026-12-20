-- Données fictives pour tester les zones dessinées (phase I : tracé, reprise, campagnes) autour
-- d'Oullins (69600) : 17 biens placés (ou non) sur la carte, 2 secteurs, 3 quartiers et leurs
-- rues, 6 campagnes rattachées à des zones, 2 annonces de pige, 9 contacts liés (propriétaires
-- et retours de campagne) et 3 échanges.
--
-- !!! PROJET DE TEST UNIQUEMENT (« Immo CRM - test »). Ne jamais lancer sur le projet réel. !!!
--
-- Ce que l'on y trouve pour les essais de I.2 (tracé) et I.3 (reprise) :
--   - un groupe de 6 biens proches (rue de l'Exemple, un bien tous les 12 m environ) : à encercler d'un
--     seul tracé, ou à voir se regrouper à petite échelle ;
--   - un groupe de 2 biens proches (avenue du Test) ;
--   - 4 biens isolés, dans d'autres rues ;
--   - 2 biens en position approximative « centre de la commune » (position_source = 'commune') :
--     ils ne doivent entrer dans aucune zone dessinée (décision D11) ;
--   - 3 biens sans position : ils n'apparaissent pas sur la carte ;
--   - 2 secteurs, 3 quartiers et les rues de ces biens rangées dedans (deux rues restent sans
--     parent) : de quoi essayer la reprise en zones dessinées ;
--   - 6 campagnes (boîtage, porte-à-porte, appels, pige) sur un secteur, un quartier, une rue
--     ou aucune zone, et des contacts qui en viennent.
--
-- Tout est inventé : noms de voies imaginaires, personnes factices, téléphones de la tranche
-- réservée aux fictions (06 39 98), courriels en « .invalid ». Seuls la commune (Oullins, 69600)
-- et les points de la carte sont réels ; aucune adresse n'est envoyée au service d'adresses.
-- Les zones déjà dessinées à la main ne sont pas touchées.
--
-- Garde-fous : le script s'arrête si la base a plusieurs comptes, si elle contient plus de
-- 20 fiches de contact non étiquetées « fictif », ou si le jeu est déjà chargé.
--
-- Pour tout retirer (éditeur SQL de Supabase, projet de test) : voir le bloc « RETRAIT » en bas.

do $jeu$
declare
  marque constant text := 'Bien fictif, créé pour les essais des zones dessinées (Oullins).';
  note constant text := 'Fiche fictive, créée pour les essais des zones dessinées (Oullins).';
  compte uuid;
  sec_nord uuid;
  sec_sud uuid;
  q_lilas uuid;
  q_moulin uuid;
  q_gare uuid;
  c_lilas uuid;
  c_rue uuid;
  c_nord uuid;
  c_gare uuid;
  c_pige uuid;
  c_sans uuid;
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Jeu refusé : la base doit avoir un seul compte.';
  end if;
  select id into compte from auth.users;
  if (select count(*) from public.contacts c where not ('fictif' = any(c.etiquettes))) > 20 then
    raise exception 'Jeu refusé : cette base contient des fiches non fictives. Est-ce bien le projet de test ?';
  end if;
  if exists (select 1 from public.biens b where b.description = marque) then
    raise exception 'Jeu des zones dessinées déjà chargé.';
  end if;

  -- Secteurs et quartiers (les rues naissent avec les biens, plus bas).
  insert into public.zones (user_id, nom, type, commune, notes)
  values (compte, 'Secteur fictif Nord', 'secteur', 'Oullins', note) returning id into sec_nord;
  insert into public.zones (user_id, nom, type, commune, notes)
  values (compte, 'Secteur fictif Sud', 'secteur', 'Oullins', note) returning id into sec_sud;
  insert into public.zones (user_id, nom, type, parent_id, commune, notes)
  values (compte, 'Quartier fictif des Lilas', 'quartier', sec_nord, 'Oullins', note)
  returning id into q_lilas;
  insert into public.zones (user_id, nom, type, parent_id, commune, notes)
  values (compte, 'Quartier fictif du Moulin', 'quartier', sec_nord, 'Oullins', note)
  returning id into q_moulin;
  insert into public.zones (user_id, nom, type, parent_id, commune, notes)
  values (compte, 'Quartier fictif de la Gare', 'quartier', sec_sud, 'Oullins', note)
  returning id into q_gare;

  -- Biens : (adresse, type, statut, prix, surface, pièces, latitude, longitude, source).
  -- Latitude et longitude vides : bien sans position.
  insert into public.biens (
    user_id, adresse, code_postal, ville, type, categorie, statut, prix, surface, pieces,
    description, latitude, longitude, position_source
  )
  select compte, v.adresse, '69600', 'Oullins', v.type,
         case when v.type = 'terrain' then null else 'ancien' end,
         v.statut, v.prix, v.surface, v.pieces, marque, v.lat, v.lon,
         case when v.lat is null then null else v.source end
  from (values
    -- Groupe de 6 biens proches (rue de l'Exemple), un tous les 12 m environ.
    ('2 rue de l''Exemple',  'appartement', 'repere',        195000, 58.0, 3, 45.71600::float8, 4.80400::float8, 'numero'),
    ('4 rue de l''Exemple',  'appartement', 'en_estimation', 210000, 64.0, 3, 45.71610, 4.80412, 'numero'),
    ('6 rue de l''Exemple',  'maison',      'en_mandat',     345000, 110.0, 5, 45.71620, 4.80400, 'numero'),
    ('8 rue de l''Exemple',  'appartement', 'repere',        168000, 44.0, 2, 45.71630, 4.80412, 'numero'),
    ('10 rue de l''Exemple', 'maison',      'en_veille',     null,   95.0, 4, 45.71640, 4.80400, 'numero'),
    ('1 rue de l''Exemple',  'appartement', 'repere',        152000, 41.0, 2, 45.71605, 4.80385, 'numero'),
    -- Groupe de 2 biens proches (avenue du Test).
    ('3 avenue du Test',     'appartement', 'repere',        229000, 72.0, 4, 45.71250, 4.81500, 'numero'),
    ('5 avenue du Test',     'appartement', 'sous_offre',    238000, 75.0, 4, 45.71260, 4.81512, 'numero'),
    -- Biens isolés.
    ('12 rue du Moulin Fictif',       'maison',      'repere', 410000, 140.0, 6, 45.71850, 4.81200, 'rue'),
    ('30 rue du Moulin Fictif',       'appartement', 'repere', 187000, 52.0, 3, 45.71900, 4.81310, 'numero'),
    ('7 rue de la Gare Imaginaire',   'commerce',    'repere', 260000, 85.0, null, 45.71000, 4.81300, 'numero'),
    ('15 chemin des Essais',          'terrain',     'repere', 120000, null, null, 45.70900, 4.80200, 'manuelle'),
    -- Position approximative : le centre de la commune.
    ('1 place de la Démonstration',   'appartement', 'repere', 175000, 50.0, 2, 45.71430, 4.80950, 'commune'),
    ('9 rue du Brouillon',            'maison',      'repere', 298000, 98.0, 4, 45.71430, 4.80950, 'commune'),
    -- Sans position.
    ('14 rue de l''Exemple',          'appartement', 'repere', 205000, 61.0, 3, null::float8, null::float8, null),
    ('7 impasse Fictive',             'maison',      'en_estimation', 330000, 120.0, 5, null, null, null),
    ('22 rue de la Gare Imaginaire',  'appartement', 'repere', 143000, 38.0, 2, null, null, null)
  ) as v (adresse, type, statut, prix, surface, pieces, lat, lon, source);

  -- Rangement des rues (la rue d'un bien est créée par la base) : deux restent sans parent.
  update public.zones set parent_id = q_lilas
  where user_id = compte and type = 'rue' and nom in ('Rue de l''Exemple', 'Impasse Fictive');
  update public.zones set parent_id = q_moulin
  where user_id = compte and type = 'rue' and nom = 'Rue du Moulin Fictif';
  update public.zones set parent_id = q_gare
  where user_id = compte and type = 'rue' and nom = 'Rue de la Gare Imaginaire';
  update public.zones set parent_id = sec_nord
  where user_id = compte and type = 'rue' and nom = 'Avenue du Test';
  update public.zones set parent_id = sec_sud
  where user_id = compte and type = 'rue' and nom = 'Chemin des Essais';

  -- Campagnes.
  insert into public.campagnes (user_id, nom, type, zone_id, date_debut, date_fin, support, exemplaires, objectif, notes)
  values (compte, 'Boîtage fictif - Quartier des Lilas', 'boitage', q_lilas,
          current_date - 45, current_date - 45, 'Flyer fictif « Estimation offerte »', 400,
          '5 appels en retour', note) returning id into c_lilas;
  insert into public.campagnes (user_id, nom, type, zone_id, date_debut, objectif, notes)
  values (compte, 'Porte-à-porte fictif - rue de l''Exemple', 'porte_a_porte',
          (select id from public.zones where user_id = compte and type = 'rue' and nom = 'Rue de l''Exemple'),
          current_date - 10, 'Voir les 6 immeubles du groupe', note) returning id into c_rue;
  insert into public.campagnes (user_id, nom, type, zone_id, date_debut, date_fin, support, exemplaires, notes)
  values (compte, 'Boîtage fictif - Secteur Nord', 'boitage', sec_nord,
          current_date - 20, current_date - 20, 'Lettre fictive « Votre quartier se vend »', 1200, note)
  returning id into c_nord;
  insert into public.campagnes (user_id, nom, type, zone_id, date_debut, objectif, notes)
  values (compte, 'Appels fictifs - Quartier de la Gare', 'appels', q_gare,
          current_date - 5, '20 appels de qualification', note) returning id into c_gare;
  insert into public.campagnes (user_id, nom, type, zone_id, date_debut, notes)
  values (compte, 'Pige fictive - Secteur Sud', 'pige', sec_sud, current_date - 30, note)
  returning id into c_pige;
  insert into public.campagnes (user_id, nom, type, date_debut, support, exemplaires, notes)
  values (compte, 'Boîtage fictif sans zone', 'boitage', current_date - 60, 'Carte fictive', 300, note)
  returning id into c_sans;

  insert into public.annonces_pige (user_id, campagne_id, adresse, ville, zone_id, type_bien, prix, lien, notes)
  values
    (compte, c_pige, '18 chemin des Essais', 'Oullins', null, 'Maison', 365000,
     'https://exemple.invalid/annonce-fictive-1', note),
    (compte, c_pige, '', 'Oullins', q_gare, 'Appartement', 189000,
     'https://exemple.invalid/annonce-fictive-2', note);

  -- Contacts (propriétaires et retours de campagne).
  insert into public.contacts (
    user_id, type, civilite, prenom, nom, telephones, courriels, adresse, code_postal, ville,
    notes, roles, etiquettes, source, source_detail, temperature, campagne_id,
    accord_appel, accord_appel_date, accord_appel_preuve, opposition_demarchage,
    opposition_demarchage_date, client_existant
  )
  select compte, 'personne', v.civ, v.prenom, v.nom,
         array['+3363998' || v.tel], array[lower(v.prenom) || '.' || lower(v.nom_ascii) || '@exemple.invalid'],
         v.adresse, '69600', 'Oullins', note, v.roles,
         array['fictif', 'essai zones'], v.source, 'Origine fictive', v.temperature, v.campagne,
         v.accord, case when v.accord = 'oui' then current_date - 3 end,
         case when v.accord = 'oui' then 'Accord fictif donné au téléphone' else '' end,
         v.opposition, case when v.opposition then current_date - 2 end, v.client
  from (values
    ('mme', 'Camille',    'Fictif',     'Fictif',     '0101', '2 rue de l''Exemple',  '{vendeur}'::text[],             'boitage',       'chaud',  c_lilas, 'inconnu', false, false),
    ('m',   'Dominique',  'Exemple',    'Exemple',    '0102', '4 rue de l''Exemple',  '{vendeur}'::text[],             'porte_a_porte', 'tiede',  c_rue,   'oui',     false, false),
    ('mme', 'Claude',     'Factice',    'Factice',    '0103', '8 rue de l''Exemple',  '{vendeur}'::text[],             'porte_a_porte', 'froid',  c_rue,   'non',     false, false),
    ('m',   'Sacha',      'Inventé',    'Invente',    '0104', '1 rue de l''Exemple',  '{vendeur,acquereur}'::text[],   'boitage',       'tiede',  c_lilas, 'inconnu', false, false),
    ('mme', 'Alix',       'Spécimen',   'Specimen',   '0105', '3 avenue du Test',     '{vendeur}'::text[],             'boitage',       'chaud',  c_nord,  'inconnu', false, false),
    ('m',   'Maxence',    'Postiche',   'Postiche',   '0106', '5 avenue du Test',     '{vendeur}'::text[],             'boitage',       'veille', c_nord,  'inconnu', true,  false),
    ('mme', 'Lou',        'Imaginaire', 'Imaginaire', '0107', '1 place de la Démonstration', '{vendeur}'::text[],      'boitage',       'tiede',  c_sans,  'inconnu', false, true),
    ('m',   'Morgan',     'Fictif',     'Fictif',     '0108', '7 rue de la Gare Imaginaire', '{vendeur}'::text[],      'demande_entrante', 'chaud', c_gare, 'inconnu', false, false),
    ('mme', 'Camille',    'Exemple',    'Exemple',    '0109', '3 impasse Fictive',    '{acquereur}'::text[],           'sphere_personnelle', 'tiede', null::uuid, 'inconnu', false, false)
  ) as v (civ, prenom, nom, nom_ascii, tel, adresse, roles, source, temperature, campagne,
          accord, opposition, client);

  -- Propriétaires.
  insert into public.biens_proprietaires (user_id, bien_id, contact_id)
  select compte, b.id, c.id
  from (values
    ('2 rue de l''Exemple', 'Camille', 'Fictif'),
    ('4 rue de l''Exemple', 'Dominique', 'Exemple'),
    ('6 rue de l''Exemple', 'Dominique', 'Exemple'),
    ('8 rue de l''Exemple', 'Claude', 'Factice'),
    ('1 rue de l''Exemple', 'Sacha', 'Inventé'),
    ('3 avenue du Test', 'Alix', 'Spécimen'),
    ('5 avenue du Test', 'Maxence', 'Postiche'),
    ('1 place de la Démonstration', 'Lou', 'Imaginaire'),
    ('7 rue de la Gare Imaginaire', 'Morgan', 'Fictif')
  ) as l (adresse, prenom, nom)
  join public.biens b on b.user_id = compte and b.description = marque and b.adresse = l.adresse
  join public.contacts c on c.user_id = compte and c.notes = note and c.prenom = l.prenom and c.nom = l.nom;

  -- Échanges.
  insert into public.activites (user_id, type, compte_rendu, date_activite, heure, bien_id)
  select compte, 'porte_a_porte', 'Échange fictif, créé pour les essais des zones dessinées.',
         current_date - e.jours, '10:30', b.id
  from (values ('2 rue de l''Exemple', 9), ('6 rue de l''Exemple', 8), ('3 avenue du Test', 25))
       as e (adresse, jours)
  join public.biens b on b.user_id = compte and b.description = marque and b.adresse = e.adresse;
end
$jeu$;

select
  (select count(*) from public.biens where description like 'Bien fictif, créé pour les essais des zones dessinées%') as biens,
  (select count(*) from public.biens where description like 'Bien fictif, créé pour les essais des zones dessinées%' and latitude is null) as sans_position,
  (select count(*) from public.biens where description like 'Bien fictif, créé pour les essais des zones dessinées%' and position_source = 'commune') as position_commune,
  (select count(*) from public.zones where type in ('secteur', 'quartier', 'rue')) as zones_anciennes,
  (select count(*) from public.campagnes) as campagnes,
  (select count(*) from public.contacts) as contacts,
  (select count(*) from public.biens_proprietaires) as proprietaires;

-- RETRAIT (éditeur SQL de Supabase, projet de test) : efface ce jeu et rien d'autre. À lancer
-- dans cet ordre ; les liens propriétaires et les échanges partent avec les biens.
--   delete from public.annonces_pige where notes like 'Fiche fictive, créée pour les essais des zones dessinées%';
--   delete from public.biens where description = 'Bien fictif, créé pour les essais des zones dessinées (Oullins).';
--   delete from public.contacts where notes = 'Fiche fictive, créée pour les essais des zones dessinées (Oullins).';
--   delete from public.campagnes where notes = 'Fiche fictive, créée pour les essais des zones dessinées (Oullins).';
--   delete from public.zones where type in ('rue', 'quartier') and commune = 'Oullins';
--   delete from public.zones where type = 'secteur' and notes = 'Fiche fictive, créée pour les essais des zones dessinées (Oullins).';
-- Alternative : « Vider le projet de test… » dans Réglages efface tout, y compris ce jeu.
