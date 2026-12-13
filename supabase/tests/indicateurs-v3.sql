-- Recette de la version 3 : chaque indicateur vérifié contre un jeu fictif connu.
--
-- Mode d'emploi : sur le PROJET DE TEST seulement, coller tout ce fichier dans l'éditeur SQL
-- de Supabase (SQL Editor), cliquer sur « Run », lire le tableau affiché. Résultat attendu :
-- « OK » sur chaque ligne (colonnes « obtenu » et « attendu » identiques).
--
-- Le test ne laisse aucune trace : tout ce qu'il crée est annulé à la fin, qu'il réussisse ou
-- non. Pour que les chiffres ne dépendent pas des fiches déjà présentes, il crée un compte
-- temporaire, vide, se met à sa place (les règles d'accès par ligne ne lui montrent que ses
-- propres fiches), y saisit le jeu ci-dessous, puis lit chaque fonction du pilotage. Les
-- automatisations de ce compte sont coupées : seules les tâches saisies ici existent.
--
-- Les dates suivent le jour réel : « J » est aujourd'hui (jour de Paris), « L » le lundi de la
-- semaine en cours. Tout l'effort « de la semaine dernière » tombe entre L-7 et L-1.
--
-- Les résultats attendus, écrits à côté de chaque vérification, ont été calculés à la main à
-- partir de ce jeu ; le détail du calcul est dans docs/recette-v3.md, section 2.
--
-- Le jeu (noms, adresses et ville inventés ; « Fauxville », code postal 99999) :
--   Contacts
--     C1 Anne Fauxpige        pige, créée L-7, accord d'appel « oui », vendeuse de B1
--     C2 Bruno Fauxporte      porte-à-porte, créé L-6, campagne K1 (porte « 5 », contact créé)
--     C3 Chloé Fauxboitage    boitage, créée L-5, campagne K2, température veille, propriétaire de B6
--     C4 Denis Fauxboitage    boitage, créé L (cette semaine), campagne K2
--     C5 Emma Fauxsphere      sphère personnelle, créée J-400, propriétaire de B5, prescriptrice de C6
--     C6 Fabien Fauxreco      recommandation (par C5), créé L-4, vendeur de B2
--     C7 Gaëlle Fauxdemande   demande entrante, créée L-3 à 9 h, rappelée L-3 à 9 h 45
--     C8 Hugo Fauxacheteur    réseaux sociaux et site, créé L-3 ; projet d'achat reçu J-30 à
--                             10 h, rappelé J-30 à 14 h ; offre sur B2
--     C9 Inès Fauxnotaire     notaire, sans origine, créée L-2
--   Zones : secteur S1 > quartier Q1 > rues R1 (rue des Faux-Essais) et R2 (avenue des Fictions)
--   Biens, tous à Fauxville
--     B1 5 rue des Faux-Essais       en mandat (M1), placé
--     B2 7 bis rue des Faux-Essais   sous offre (M2, vente V1), placé
--     B3 3 rue des Faux-Essais       repéré, placé ; porte « 3 » frappée, « pas intéressé »
--     B4 1 rue des Faux-Essais       repéré, placé ; porte « 1 » frappée, « absent »
--     B5 2 avenue des Fictions       en veille (C5), placé
--     B6 4 avenue des Fictions       repéré, placé ; propriétaire C3 en veille
--     B7 6 avenue des Fictions       retiré, pas placé
--     B8 8 avenue des Fictions       repéré, pas placé
--   Projets de vente : PV1 (C1, B1) estimé J-45, mandat M1 simple signé J-40, 10 000 € ;
--     PV2 (C6, B2) estimé L-4, mandat M2 exclusif signé L-20, 300 000 € à 5 % ;
--     PV3 (C2, B8) estimé J-30, perdu « vente entre particuliers ».
--   Compte rendu au vendeur : M2 en a reçu un J-3 ; M1 aucun depuis son début (J-40).
--   Vente V1 : B2 proposé à C8 L-13, visité L-12, offre L-10 acceptée L-9, honoraires
--     15 000 €, part 10 500 €, acte prévu J+60.
--   Campagnes : K1 porte-à-porte sur R1 (5 portes) ; K2 boitage 200 exemplaires ;
--     K3 pige (2 annonces, dont une de C1 rappelée aujourd'hui : rendez-vous).
--   Tâches saisies : C1 échéance J-2 (en retard), C6 J+3, C8 J+1.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  l date := date_trunc('week', (now() at time zone 'Europe/Paris')::date)::date;
  compte uuid := gen_random_uuid();
  c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid; c6 uuid; c7 uuid; c8 uuid; c9 uuid;
  b1 uuid; b2 uuid; b3 uuid; b4 uuid; b5 uuid; b6 uuid; b7 uuid; b8 uuid;
  r1 uuid; r2 uuid; q1 uuid; s1 uuid;
  pv1 uuid; pv2 uuid; pv3 uuid; pa1 uuid;
  m1 uuid; m2 uuid; o1 uuid; v1 uuid;
  k1 uuid; k2 uuid; k3 uuid; a1 uuid;
  carte jsonb;
  t text;
  verifs jsonb := '[]'::jsonb;
  erreur text;
begin
  begin
    -- Compte temporaire (annulé à la fin avec tout le reste).
    insert into auth.users (id, instance_id, aud, role, email)
    values (compte, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'recette-v3@exemple.invalid');

    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);
    set local role authenticated;

    -- Automatisations coupées : aucune tâche ne s'ajoute d'office.
    insert into public.reglages (automatisations) values (jsonb_build_object(
      'relance_suivante', jsonb_build_object('active', false),
      'estimation_realisee', jsonb_build_object('active', false),
      'visite_terminee', jsonb_build_object('active', false),
      'checklist_mise_en_vente', jsonb_build_object('active', false),
      'compte_rendu_vendeur', jsonb_build_object('active', false),
      'alertes_mandat', jsonb_build_object('active', false),
      'echeancier_compromis', jsonb_build_object('active', false),
      'acte_signe', jsonb_build_object('active', false),
      'revue_sans_action', jsonb_build_object('active', false)));

    -- Zones : secteur et quartier (les rues naissent avec les biens).
    insert into public.zones (type, nom, commune) values ('secteur', 'Secteur Recette', 'Fauxville')
    returning id into s1;
    insert into public.zones (type, nom, commune, parent_id)
    values ('quartier', 'Quartier Recette', 'Fauxville', s1) returning id into q1;

    -- Campagnes.
    -- (K1 reçoit sa rue une fois les biens saisis.)
    insert into public.campagnes (nom, type, date_debut) values ('Porte-à-porte recette', 'porte_a_porte', l - 7)
    returning id into k1;
    insert into public.campagnes (nom, type, date_debut, support, exemplaires)
    values ('Boitage recette', 'boitage', l - 7, 'Flyer fictif', 200) returning id into k2;
    insert into public.campagnes (nom, type, date_debut) values ('Pige recette', 'pige', l - 7)
    returning id into k3;

    -- Contacts.
    insert into public.contacts (prenom, nom, roles, source, temperature, accord_appel,
      accord_appel_date, accord_appel_preuve, created_at)
    values ('Anne', 'Fauxpige', '{vendeur}', 'pige', 'chaud', 'oui', l - 7, 'Accord oral (fictif)',
      (l - 7 + time '10:00') at time zone 'Europe/Paris')
    returning id into c1;
    insert into public.contacts (prenom, nom, roles, source, temperature, campagne_id, created_at)
    values ('Bruno', 'Fauxporte', '{vendeur}', 'porte_a_porte', 'tiede', k1,
      (l - 6 + time '10:00') at time zone 'Europe/Paris')
    returning id into c2;
    insert into public.contacts (prenom, nom, source, temperature, campagne_id, created_at)
    values ('Chloé', 'Fauxboitage', 'boitage', 'veille', k2,
      (l - 5 + time '10:00') at time zone 'Europe/Paris')
    returning id into c3;
    insert into public.contacts (prenom, nom, source, temperature, campagne_id, created_at)
    values ('Denis', 'Fauxboitage', 'boitage', 'froid', k2,
      (l + time '08:00') at time zone 'Europe/Paris')
    returning id into c4;
    insert into public.contacts (prenom, nom, roles, source, temperature, created_at)
    values ('Emma', 'Fauxsphere', '{prescripteur}', 'sphere_personnelle', 'veille',
      (j - 400 + time '10:00') at time zone 'Europe/Paris')
    returning id into c5;
    insert into public.contacts (prenom, nom, roles, source, temperature, recommande_par_id, created_at)
    values ('Fabien', 'Fauxreco', '{vendeur}', 'recommandation', 'chaud', c5,
      (l - 4 + time '10:00') at time zone 'Europe/Paris')
    returning id into c6;
    insert into public.contacts (prenom, nom, roles, source, temperature, created_at)
    values ('Gaëlle', 'Fauxdemande', '{acquereur}', 'demande_entrante', 'tiede',
      (l - 3 + time '09:00') at time zone 'Europe/Paris')
    returning id into c7;
    insert into public.contacts (prenom, nom, roles, source, temperature, created_at)
    values ('Hugo', 'Fauxacheteur', '{acquereur}', 'reseaux_sociaux_site', 'chaud',
      (l - 3 + time '11:00') at time zone 'Europe/Paris')
    returning id into c8;
    insert into public.contacts (prenom, nom, roles, created_at)
    values ('Inès', 'Fauxnotaire', '{notaire}', (l - 2 + time '10:00') at time zone 'Europe/Paris')
    returning id into c9;

    -- Biens (la rue est créée et rattachée par la base).
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('5 rue des Faux-Essais', '99999', 'Fauxville', 'maison', 'ancien', 'repere', 45.71, 4.81, 'numero')
    returning id into b1;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('7 bis rue des Faux-Essais', '99999', 'Fauxville', 'appartement', 'ancien', 'repere', 45.711, 4.811, 'numero')
    returning id into b2;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('3 rue des Faux-Essais', '99999', 'Fauxville', 'maison', 'ancien', 'repere', 45.712, 4.812, 'numero')
    returning id into b3;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('1 rue des Faux-Essais', '99999', 'Fauxville', 'maison', 'ancien', 'repere', 45.713, 4.813, 'numero')
    returning id into b4;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('2 avenue des Fictions', '99999', 'Fauxville', 'maison', 'ancien', 'en_veille', 45.714, 4.814, 'rue')
    returning id into b5;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut, latitude, longitude, position_source)
    values ('4 avenue des Fictions', '99999', 'Fauxville', 'terrain', null, 'repere', 45.715, 4.815, 'manuelle')
    returning id into b6;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut)
    values ('6 avenue des Fictions', '99999', 'Fauxville', 'maison', 'ancien', 'retire')
    returning id into b7;
    insert into public.biens (adresse, code_postal, ville, type, categorie, statut)
    values ('8 avenue des Fictions', '99999', 'Fauxville', 'appartement', 'ancien', 'repere')
    returning id into b8;
    select zone_id into r1 from public.biens where id = b1;
    select zone_id into r2 from public.biens where id = b5;
    update public.zones set parent_id = q1 where id in (r1, r2);
    update public.campagnes set zone_id = r1 where id = k1;

    insert into public.biens_proprietaires (bien_id, contact_id) values
      (b1, c1), (b2, c6), (b5, c5), (b6, c3);

    -- Projets de vente, mandats, compte rendu.
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente,
      echeance_souhaitee, estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (c1, b1, 'suivi', 'Mutation (fictif)', j + 90, 190000, 210000, j - 45, j - 45)
    returning id into pv1;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente,
      echeance_souhaitee, estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (c6, b2, 'suivi', 'Agrandissement (fictif)', j + 90, 290000, 310000, l - 4, l - 4)
    returning id into pv2;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente,
      echeance_souhaitee, estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (c2, b8, 'suivi', 'Succession (fictif)', j + 90, 150000, 170000, j - 30, j - 30)
    returning id into pv3;
    update public.projets_vendeurs set etat = 'perdu', motif_perte = 'vente_particuliers'
    where id = pv3;

    select id into m1 from public.signer_mandat(pv1, 'simple', j - 40, 200000, 'R3-001', j - 40,
      3::smallint, ((j - 40) + interval '3 months')::date, false, 10000, null, 'vendeur', false,
      false, '');
    select id into m2 from public.signer_mandat(pv2, 'exclusif', l - 20, 300000, 'R3-002', l - 20,
      3::smallint, ((l - 20) + interval '3 months')::date, false, null, 5, 'vendeur', false,
      false, '');
    insert into public.mandats_comptes_rendus (mandat_id, envoye_le, canal, texte, depuis)
    values (m2, (j - 3 + time '18:00') at time zone 'Europe/Paris', 'courriel',
      'Compte rendu fictif.', l - 20);

    -- Projet d'achat, offre acceptée : la vente V1.
    insert into public.projets_acquereurs (contact_id, etape, origine, types_biens, secteurs,
      budget_min, budget_max, financement, recue_le)
    values (c8, 'qualification', 'site', '{appartement}', '{Fauxville}', 250000, 320000, 'pret',
      (j - 30 + time '10:00') at time zone 'Europe/Paris')
    returning id into pa1;
    insert into public.biens_proposes (projet_acquereur_id, bien_id, propose_le, reaction)
    values (pa1, b2, l - 13, 'interesse');
    insert into public.activites (type, date_activite, duree, contact_id, bien_id, projet_acquereur_id)
    values ('visite', l - 12, 30, c8, b2, pa1);
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (pa1, b2, 295000, l - 10) returning id into o1;
    select id into v1 from public.accepter_offre(o1, l - 9);
    update public.transactions set honoraires_prevus = 15000, honoraires_part = 10500,
      acte_prevu_le = j + 60
    where id = v1;

    -- Le journal de la semaine dernière (L-7 à L-1).
    insert into public.activites (type, date_activite, duree, contact_id) values
      ('appel', l - 7, 10, c1),                 -- prospection : le projet de C1 naît aujourd'hui
      ('appel', l - 6, 5, c1),
      ('appel', l - 6, 15, c9);                 -- notaire : suivi
    insert into public.activites (type, date_activite, duree, contact_id, campagne_id, zone_id,
      porte_numero, porte_resultat) values
      ('porte_a_porte', l - 6, 5, null, k1, r1, '1', 'absent'),
      ('porte_a_porte', l - 6, 5, null, k1, r1, '3', 'pas_interesse'),
      ('porte_a_porte', l - 6, 5, c2, k1, r1, '5', 'contact_cree'),
      ('porte_a_porte', l - 6, 5, null, k1, r1, '7 bis', 'a_revoir');
    insert into public.activites (type, date_activite, duree, contact_id, bien_id, projet_vendeur_id)
    values ('estimation', l - 4, 60, c6, b2, pv2);
    insert into public.activites (type, date_activite, duree, bien_id) values
      ('visite', l - 3, 30, b1),
      ('visite', l - 3, 30, b1);
    insert into public.activites (type, date_activite, heure, contact_id)
    values ('appel', l - 3, '09:45', c7);       -- prospection, sans durée
    insert into public.activites (type, date_activite, compte_rendu) values
      ('note', l - 2, 'Note sans durée (fictive).');
    insert into public.activites (type, date_activite, duree, compte_rendu) values
      ('document', l - 2, 10, 'Document envoyé (fictif).');
    insert into public.activites (type, date_activite, duree, heure, contact_id, projet_acquereur_id)
    values ('appel', l - 2, 5, '15:00', c8, pa1);
    -- La réponse à la demande de C8, il y a 30 jours.
    insert into public.activites (type, date_activite, heure, duree, contact_id)
    values ('appel', j - 30, '14:00', 5, c8);

    -- Cette semaine (lundi L).
    insert into public.activites (type, date_activite, duree, contact_id) values ('appel', l, 5, c4);
    insert into public.activites (type, date_activite, duree, campagne_id, zone_id, porte_numero,
      porte_resultat) values ('porte_a_porte', l, 2, k1, r1, '9', 'absent');

    -- Pige : deux annonces, l'une appelée aujourd'hui (C1 a un projet : c'est du suivi).
    insert into public.annonces_pige (campagne_id, adresse, ville, prix, contact_id)
    values (k3, '5 rue des Faux-Essais', 'Fauxville', 210000, c1) returning id into a1;
    insert into public.annonces_pige (campagne_id, adresse, ville, prix)
    values (k3, '10 avenue des Fictions', 'Fauxville', 180000);
    perform public.pige_noter_appel(a1, 'rendez_vous', j + 2, 'Rendez-vous pris (fictif).');

    -- Tâches saisies.
    insert into public.taches (titre, categorie, echeance, contact_id) values
      ('Rappeler Anne (fictif)', 'relance', j - 2, c1),
      ('Rappeler Fabien (fictif)', 'relance', j + 3, c6),
      ('Rappeler Hugo (fictif)', 'relance', j + 1, c8);

    -- -----------------------------------------------------------------------
    -- Vérifications
    -- -----------------------------------------------------------------------

    -- Effort (effort_hebdomadaire) : semaine dernière.
    select format('%s appels, %s portes, %s contacts, %s estimations', e.appels, e.portes,
      e.contacts, e.estimations) into t
    from public.effort_hebdomadaire(12) e where e.semaine = l - 7;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Effort, semaine dernière', t,
      '3 appels, 4 portes, 7 contacts, 1 estimations'));
    select format('prospection %s, rendez-vous %s, visites %s, suivi %s, administratif %s, sans durée %s',
      e.minutes_prospection, e.minutes_rendez_vous, e.minutes_visites, e.minutes_suivi,
      e.minutes_administratif, e.sans_duree) into t
    from public.effort_hebdomadaire(12) e where e.semaine = l - 7;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Temps, semaine dernière (minutes)', t,
      'prospection 35, rendez-vous 60, visites 60, suivi 20, administratif 10, sans durée 1'));
    select format('%s appels, %s portes, %s contacts, %s estimations', e.appels, e.portes,
      e.contacts, e.estimations) into t
    from public.effort_hebdomadaire(12) e where e.semaine = l;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Effort, semaine en cours', t,
      '1 appels, 1 portes, 1 contacts, 0 estimations'));
    select format('prospection %s, suivi %s, sans durée %s', e.minutes_prospection,
      e.minutes_suivi, e.sans_duree) into t
    from public.effort_hebdomadaire(12) e where e.semaine = l;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Temps, semaine en cours (minutes)', t,
      'prospection 7, suivi 0, sans durée 1'));
    select format('%s semaines, %s vides', count(*), count(*) filter (where e.appels + e.portes
      + e.contacts + e.estimations = 0)) into t
    from public.effort_hebdomadaire(12) e;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Effort : 12 semaines sans trou', t,
      '12 semaines, 9 vides'));

    -- Objectifs (objectifs_donnees_reelles).
    select format('première J%s, début J-12 mois %s, %s contacts, %s estimations, %s mandats, %s ventes',
      o.premiere_donnee - j, case when o.debut = (j - interval '12 months')::date then 'oui' else 'non' end,
      o.contacts, o.estimations, o.mandats, o.ventes) into t
    from public.objectifs_donnees_reelles() o;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Objectifs : données réelles', t,
      'première J-400, début J-12 mois oui, 8 contacts, 1 estimations, 2 mandats, 1 ventes'));

    -- Transformation et revenu (pilotage_dossiers).
    select string_agg(format('%s %s', p.genre, p.nombre_lignes), ', ' order by p.genre) into t
    from (select genre, count(*) as nombre_lignes from public.pilotage_dossiers() group by genre) p;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Pilotage : lignes par genre', t,
      'mandat 2, offre 1, projet_vendeur 3, vente 1, visites 2'));
    select string_agg(format('%s %s %s', p.personne, p.etat, coalesce(p.motif, '-')), ', '
      order by p.personne) into t
    from public.pilotage_dossiers() p where p.genre = 'projet_vendeur';
    verifs := verifs || jsonb_build_array(jsonb_build_array('Pilotage : projets de vente', t,
      'Anne Fauxpige gagne -, Bruno Fauxporte perdu vente_particuliers, Fabien Fauxreco gagne -'));
    select string_agg(format('%s %s %s € vendu=%s', p.type, p.etat, p.honoraires, p.vendu::text), ', '
      order by p.le) into t
    from public.pilotage_dossiers() p where p.genre = 'mandat';
    verifs := verifs || jsonb_build_array(jsonb_build_array('Pilotage : mandats (honoraires)', t,
      'simple actif 10000 € vendu=false, exclusif actif 15000 € vendu=true'));
    select format('%s, honoraires %s, part %s, acte J+%s, offre L%s, mandat L%s, vendeur %s',
      p.etat, p.honoraires, p.part, p.prevu_le - j, p.le - l, p.mandat_le - l, p.personne) into t
    from public.pilotage_dossiers() p where p.genre = 'vente';
    verifs := verifs || jsonb_build_array(jsonb_build_array('Pilotage : vente', t,
      'en_cours, honoraires 15000, part 10500, acte J+60, offre L-9, mandat L-20, vendeur Fabien Fauxreco'));
    select format('%s visites, bien %s', p.nombre, p.titre) into t
    from public.pilotage_dossiers() p where p.genre = 'visites' and p.bien_id = b1;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Pilotage : visites groupées', t,
      '2 visites, bien 5 rue des Faux-Essais, Fauxville'));

    -- Sources (sur les 60 derniers jours).
    select string_agg(format('%s %s/%s/%s/%s', s.source, s.contacts, s.mandats, s.ventes,
      s.honoraires), ', ' order by s.source) into t
    from public.sources_prospection(j - 60, j) s;
    verifs := verifs || jsonb_build_array(jsonb_build_array(
      'Sources : contacts/mandats/ventes/honoraires', t,
      'boitage 2/0/0/0, demande_entrante 1/0/0/0, non_renseignee 1/0/0/0, pige 1/1/0/0, '
      || 'porte_a_porte 1/0/0/0, recommandation 1/1/1/10500, reseaux_sociaux_site 1/0/0/0'));
    select string_agg(format('%s %s min', d.personne,
      round(extract(epoch from d.repondu_le - d.recue_le) / 60)), ', ' order by d.personne) into t
    from public.demandes_entrantes_delais(j - 60, j) d;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Sources : délai de première réponse', t,
      'Gaëlle Fauxdemande 45 min, Hugo Fauxacheteur 240 min'));
    select string_agg(format('%s → %s : %s mandat, %s vente, remercié %s', r.prescripteur,
      r.personne, r.mandats, r.ventes, r.remercie::text), ', ') into t
    from public.recommandations() r;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Sources : recommandations', t,
      'Emma Fauxsphere → Fabien Fauxreco : 1 mandat, 1 vente, remercié false'));

    -- Hygiène (les trois compteurs, comme les lit l'application).
    select format('%s sans prochaine action, %s en retard, %s vendeur(s) : %s depuis J%s',
      (select count(*) from public.contacts where archived_at is null and prochaine_action_le is null),
      (select count(*) from public.taches where archived_at is null and etat = 'a_faire' and echeance < j),
      (select count(*) from public.vendeurs_sans_compte_rendu(15)),
      (select string_agg(vendeur, ', ') from public.vendeurs_sans_compte_rendu(15)),
      (select min(dernier_le) - j from public.vendeurs_sans_compte_rendu(15))) into t;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Hygiène', t,
      '6 sans prochaine action, 1 en retard, 1 vendeur(s) : Anne Fauxpige depuis J-40'));

    -- Revue du vendredi (revue_dossiers) : dossiers en cours.
    select string_agg(format('%s %s', r.genre, r.personne), ', ' order by r.genre, r.personne) into t
    from public.revue_dossiers() r;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Revue : dossiers en cours', t,
      'vente Fabien Fauxreco'));

    -- Zones (zones_synthese).
    select format('%s biens %s, %s contacts, %s mandats, %s ventes, dernière action J%s %s',
      z.biens, z.par_statut, z.contacts, z.mandats, z.ventes, z.derniere_action_le - j,
      z.derniere_action_type) into t
    from public.zones_synthese() z where z.zone_id = r1;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Zone : rue des Faux-Essais', t,
      '4 biens {"repere": 2, "en_mandat": 1, "sous_offre": 1}, 3 contacts, 2 mandats, 1 ventes, '
      || 'dernière action J0 appel'));
    select format('%s biens %s, %s contacts, %s mandats, %s ventes, dernière action %s',
      z.biens, z.par_statut, z.contacts, z.mandats, z.ventes,
      coalesce(z.derniere_action_le::text, 'aucune')) into t
    from public.zones_synthese() z where z.zone_id = r2;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Zone : avenue des Fictions', t,
      '4 biens {"repere": 2, "retire": 1, "en_veille": 1}, 3 contacts, 0 mandats, 0 ventes, '
      || 'dernière action aucune'));
    select format('quartier %s biens, %s contacts, %s mandats, %s ventes ; secteur %s biens, %s contacts',
      q.biens, q.contacts, q.mandats, q.ventes, s.biens, s.contacts) into t
    from public.zones_synthese() q, public.zones_synthese() s
    where q.zone_id = q1 and s.zone_id = s1;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Zones : quartier et secteur cumulent', t,
      'quartier 8 biens, 6 contacts, 2 mandats, 1 ventes ; secteur 8 biens, 6 contacts'));
    select string_agg(format('%s%s', z.adresse_numero, z.adresse_suffixe), ' ' order by
      z.adresse_numero, z.adresse_suffixe) into t
    from public.zone_rue_biens(r1) z;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Zone : numéros de la rue', t,
      '1 3 5 7bis'));

    -- Campagnes (campagnes_bilan).
    select format('%s portes (absent %s, pas intéressé %s, à revoir %s, contact créé %s), %s contacts, dernière L%s',
      c.portes, c.portes_absent, c.portes_pas_interesse, c.portes_a_revoir, c.portes_contact_cree,
      c.contacts, c.derniere_activite_le - l) into t
    from public.campagnes_bilan() c where c.campagne_id = k1;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Campagne porte-à-porte', t,
      '5 portes (absent 2, pas intéressé 1, à revoir 1, contact créé 1), 1 contacts, dernière L0'));
    select format('%s contacts, %s exemplaires, %s estimations, %s mandats', c.contacts,
      k.exemplaires, c.estimations, c.mandats) into t
    from public.campagnes_bilan() c join public.campagnes k on k.id = c.campagne_id
    where c.campagne_id = k2;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Campagne de boitage', t,
      '2 contacts, 200 exemplaires, 0 estimations, 0 mandats'));
    select format('%s annonces, %s rendez-vous, %s appels', c.annonces, c.rendez_vous, c.appels) into t
    from public.campagnes_bilan() c where c.campagne_id = k3;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Campagne de pige', t,
      '2 annonces, 1 rendez-vous, 1 appels'));

    -- Carte (carte_biens) : statut de chaque bien placé, dernier échange, propriétaire en veille
    -- (huitième élément, migration 0042).
    carte := public.carte_biens();
    select string_agg(format('%s %s %s%s', b.adresse, p->>3,
      coalesce('L' || ((p->>6)::date - l)::text, 'jamais'),
      case when (p->>7)::boolean then ' propriétaire en veille' else '' end), ', '
      order by b.adresse) into t
    from jsonb_array_elements(carte->'points') p
    join public.biens b on b.id = (p->>0)::uuid;
    verifs := verifs || jsonb_build_array(jsonb_build_array('Carte : points (statut, dernier échange)', t,
      '1 rue des Faux-Essais repere jamais, '
      || '2 avenue des Fictions en_veille jamais propriétaire en veille, '
      || '3 rue des Faux-Essais repere L-6, '
      || '4 avenue des Fictions repere jamais propriétaire en veille, '
      || '5 rue des Faux-Essais en_mandat L' || (j - l) || ', '
      || '7 bis rue des Faux-Essais sous_offre L-4'));
    verifs := verifs || jsonb_build_array(jsonb_build_array('Carte : biens à placer',
      carte->>'a_placer', '2'));

    raise exception using errcode = 'IC999', message = 'annulation du test';
  exception
    when sqlstate 'IC999' then null;
    when others then
      get stacked diagnostics erreur = message_text;
      verifs := verifs || jsonb_build_array(jsonb_build_array('Arrêt du scénario', erreur, ''));
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.test_indicateurs', verifs::text, false);
end
$test$;

select r->>0 as verification, r->>1 as obtenu, r->>2 as attendu,
  case when r->>1 is not distinct from r->>2 then 'OK' else 'ÉCHEC' end as verdict
from jsonb_array_elements(current_setting('immocrm.test_indicateurs')::jsonb) r;
