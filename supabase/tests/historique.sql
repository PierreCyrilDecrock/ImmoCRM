-- Test de l'historique (phase J ; migrations 0060 à 0063, étapes J.1 à J.4) : règle du jour,
-- événements multiples, origine, suppression, anonymisation, fusion, écriture directe refusée,
-- biens, projets de vente et d'achat, biens proposés, mandats, ventes, tâches, alertes, pige,
-- zones, campagnes, objectifs et réglages.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  jeton text;
  c1 uuid;
  c2 uuid;
  c3 uuid;
  v_garde uuid;
  v_absorbe uuid;
  v_bien uuid;
  v_projet uuid;
  v_projet_tot uuid;
  v_achat uuid;
  v_achat2 uuid;
  v_propose uuid;
  v_mandat uuid;
  v_offre uuid;
  v_vente uuid;
  v_tache uuid;
  v_ligne uuid;
  v_zone uuid;
  v_campagne uuid;
  v_annonce uuid;
  n integer;
  m integer;
  texte text;
  essai text;
  verifs jsonb := '[]'::jsonb;
  erreur text;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : le test a besoin du compte de connexion.';
  end if;
  jeton := json_build_object('role', 'authenticated', 'sub', compte)::text;

  begin
    perform set_config('request.jwt.claims', jeton, true);
    set local role authenticated;

    -- 1. Création : les valeurs de départ, et elles seules.
    insert into public.contacts (nom, roles, source, source_detail, temperature, telephones)
    values ('Testhistorique', '{vendeur}', 'pige', 'Détail fictif', 'froid', '{06 39 98 00 60}')
    returning id into c1;
    select string_agg(champ, ', ' order by champ),
        count(*) filter (where ancienne is not null or origine <> 'fiche' or contact_id <> c1
          or jour <> j)
      into texte, n
      from public.historique where objet = 'contacts' and objet_id = c1;
    verifs := verifs || jsonb_build_object('pas', 'Création : les valeurs remplies, sans ancienne valeur',
      'obtenu', texte, 'ok', texte = 'roles, source, temperature' and n = 0);

    -- 2. Événement : une ligne par changement, même le même jour.
    update public.contacts set temperature = 'tiede' where id = c1;
    update public.contacts set temperature = 'chaud' where id = c1;
    update public.contacts set temperature = 'froid' where id = c1;
    select count(*), string_agg(nouvelle #>> '{}', ' > ' order by change_le) into n, texte
      from public.historique
      where objet_id = c1 and champ = 'temperature' and ancienne is not null;
    verifs := verifs || jsonb_build_object('pas', 'Trois températures dans la journée : trois lignes',
      'obtenu', texte, 'ok', n = 3 and texte = 'tiede > chaud > froid');

    update public.contacts set notes = 'Note fictive', temperature = 'froid' where id = c1;
    select count(*) into m from public.historique where objet_id = c1;
    verifs := verifs || jsonb_build_object('pas', 'Une note, ou la même valeur : rien',
      'obtenu', m || ' lignes en tout', 'ok', m = 6);

    -- 3. Valeur : la règle du jour. Le passé se simule en reculant la date des lignes.
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = c1;
    set local role authenticated;
    update public.contacts set source = 'boitage' where id = c1;
    update public.contacts set source = 'recommandation', source_detail = 'Voisin fictif' where id = c1;
    select count(*), string_agg((ancienne ->> 'source') || ' > ' || (nouvelle ->> 'source')
        || ' (' || (nouvelle ->> 'source_detail') || ')', ' ; ') into n, texte
      from public.historique where objet_id = c1 and champ = 'source' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Valeur : première ancienne, dernière nouvelle',
      'obtenu', texte, 'ok', n = 1 and texte = 'pige > recommandation (Voisin fictif)');
    select count(*) into n from public.historique where objet_id = c1 and champ = 'source';
    verifs := verifs || jsonb_build_object('pas', 'Valeur : une ligne par jour',
      'obtenu', n || ' lignes sur deux jours', 'ok', n = 2);
    update public.contacts set source = 'pige', source_detail = 'Détail fictif' where id = c1;
    select count(*) into n from public.historique
      where objet_id = c1 and champ = 'source' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Valeur revenue au départ : la ligne disparaît',
      'obtenu', n || ' ligne', 'ok', n = 0);
    reset role;
    insert into public.historique (user_id, objet, objet_id, champ, genre, nouvelle, change_le)
    values (compte, 'contacts', c1, 'essai', 'evenement', '1', '2026-06-30 22:30:00+00')
    returning jour::text into texte;
    delete from public.historique where objet_id = c1 and champ = 'essai';
    set local role authenticated;
    verifs := verifs || jsonb_build_object('pas', 'Le jour est celui de Paris (0 h 30)',
      'obtenu', texte, 'ok', texte = '2026-07-01');

    -- 4. Accord d'appel, opposition, client existant, archivage.
    update public.contacts set accord_appel = 'oui', accord_appel_date = j,
      accord_appel_preuve = 'Preuve fictive' where id = c1;
    update public.contacts set accord_appel = 'inconnu', accord_appel_date = null,
      accord_appel_preuve = '' where id = c1;
    select count(*), max(ancienne ->> 'accord_appel_preuve') filter (
        where ancienne ->> 'accord_appel' = 'oui' and nouvelle ->> 'accord_appel' = 'inconnu'
          and ancienne ->> 'accord_appel_date' = j::text)
      into n, texte
      from public.historique where objet_id = c1 and champ = 'accord_appel';
    verifs := verifs || jsonb_build_object('pas', 'Accord repassé à « inconnu » : ancien accord et preuve gardés',
      'obtenu', texte, 'ok', n = 2 and texte = 'Preuve fictive');
    update public.contacts set opposition_demarchage = true, opposition_demarchage_date = j,
      client_existant = true, archived_at = now() where id = c1;
    update public.contacts set archived_at = null where id = c1;
    select string_agg(champ || ' ' || nb, ', ' order by champ) into texte from (
      select champ, count(*) as nb from public.historique
      where objet_id = c1 and champ in ('opposition_demarchage', 'client_existant', 'archived_at')
      group by champ) x;
    verifs := verifs || jsonb_build_object('pas', 'Opposition, client existant, archivage et retour',
      'obtenu', texte,
      'ok', texte = 'archived_at 2, client_existant 1, opposition_demarchage 1');

    -- 5. Prochaine action et origine.
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Relance fictive', 'relance', j + 3, c1) returning id into v_tache;
    select string_agg(nouvelle #>> '{}' || ' ' || origine, ', ') into texte
      from public.historique where objet_id = c1 and champ = 'prochaine_action_le';
    verifs := verifs || jsonb_build_object('pas', 'Prochaine action : calculée par la base',
      'obtenu', texte, 'ok', texte = (j + 3)::text || ' automatisation');
    perform public.boucler_tache(p_id => v_tache, p_type => 'appel', p_resultat => 'joint',
      p_temperature => 'chaud', p_sans_prochaine_action => true);
    select string_agg(champ || ' ' || origine, ', ' order by champ) into texte
      from public.historique
      where objet_id = c1 and jour = j and champ in ('temperature', 'prochaine_action_le', 'sans_prochaine_action_le');
    verifs := verifs || jsonb_build_object('pas', 'Échange qui clôt une tâche : origine « échange »',
      'obtenu', texte, 'ok', texte = 'sans_prochaine_action_le echange, temperature echange');
    perform public.changer_temperature_echange(c1, 'veille');
    update public.contacts set temperature = 'tiede' where id = c1;
    select string_agg(nouvelle #>> '{}' || ' ' || origine, ', ' order by change_le) into texte
      from public.historique where objet_id = c1 and jour = j and champ = 'temperature';
    verifs := verifs || jsonb_build_object('pas', 'Échange sans tâche, puis fiche : chacun son origine',
      'obtenu', texte, 'ok', texte = 'chaud echange, veille echange, tiede fiche');

    -- 6. Fiche antérieure à la mise en service : aucun passé inventé.
    insert into public.contacts (nom, telephones, temperature)
    values ('Testancien', '{06 39 98 00 61}', 'froid') returning id into c2;
    reset role;
    delete from public.historique where contact_id = c2;
    set local role authenticated;
    update public.contacts set temperature = 'chaud' where id = c2;
    select count(*), min(ancienne #>> '{}') into n, texte
      from public.historique where objet_id = c2;
    verifs := verifs || jsonb_build_object('pas', 'Fiche déjà présente : seulement le changement',
      'obtenu', n || ' ligne, ancienne « ' || texte || ' »', 'ok', n = 1 and texte = 'froid');

    -- 7. Écriture directe refusée au propriétaire lui-même.
    foreach essai in array array[
      format('insert into public.historique (user_id, objet, objet_id, champ, genre, nouvelle) values (%L, ''contacts'', %L, ''temperature'', ''evenement'', ''"chaud"'')', compte, c1),
      'update public.historique set nouvelle = ''"chaud"''',
      'delete from public.historique',
      'truncate public.historique',
      'select prive.historique_vide(null)'
    ] loop
      begin
        execute essai;
        texte := 'réussi';
      exception
        when insufficient_privilege then texte := 'refus';
        when others then texte := sqlerrm;
      end;
      verifs := verifs || jsonb_build_object('pas', 'Propriétaire : ' || left(essai, 34) || '…',
        'obtenu', texte, 'ok', texte = 'refus');
    end loop;
    reset role;
    select string_agg(p.proname, ', ') into texte from pg_catalog.pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.proname in ('noter_historique', 'historique_fusion_contact',
          'historique_anonymiser_contact', 'historique_supprimer_contact')
        and (has_function_privilege('authenticated', p.oid, 'execute')
          or has_function_privilege('anon', p.oid, 'execute'));
    verifs := verifs || jsonb_build_object('pas', 'Fonctions qui écrivent : non appelables',
      'obtenu', coalesce(texte, 'aucune ouverte'), 'ok', texte is null);
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', gen_random_uuid())::text, true);
    set local role authenticated;
    select count(*) into n from public.historique;
    reset role;
    verifs := verifs || jsonb_build_object('pas', 'Un autre compte ne lit rien',
      'obtenu', n || ' ligne', 'ok', n = 0);
    set local role anon;
    begin
      select count(*) into n from public.historique;
      texte := n || ' ligne';
    exception when insufficient_privilege then texte := 'refus';
    end;
    reset role;
    verifs := verifs || jsonb_build_object('pas', 'Un visiteur sans session : refus',
      'obtenu', texte, 'ok', texte = 'refus');

    -- 8. Le déclencheur commun sur d'autres tables : groupe, accompagnement, personne lue
    -- dans une autre table.
    perform set_config('request.jwt.claims', jeton, true);
    set local role authenticated;
    insert into public.biens (type, adresse, ville) values ('maison', '1 rue Testhistorique', 'Villefictive')
      returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id) values (c2, v_bien)
      returning id into v_projet;
    update public.projets_vendeurs set etape = 'decouverte' where id = v_projet;
    update public.projets_vendeurs set etat = 'perdu', motif_perte = 'abandon' where id = v_projet;
    select count(*), string_agg(nouvelle::text, ' ; ') into n, texte
      from public.historique where objet_id = v_projet and champ = 'sortie' and contact_id = c2
        and ancienne is not null;
    verifs := verifs || jsonb_build_object('pas', 'Groupe : l''étape accompagne, sans créer de ligne',
      'obtenu', texte, 'ok', n = 1
        and texte::jsonb @> '{"etat": "perdu", "etape": "decouverte", "motif_perte": "abandon"}');
    insert into public.projets_acquereurs (contact_id) values (c2) returning id into v_achat;
    insert into public.biens_proposes (projet_acquereur_id, bien_id, reaction)
      values (v_achat, v_bien, 'interesse') returning id into v_propose;
    select count(*) into n from public.historique
      where objet_id = v_propose and champ = 'reaction' and contact_id = c2;
    verifs := verifs || jsonb_build_object('pas', 'Bien proposé : rattaché à la personne du projet',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- 9. Suppression définitive : plus rien, même chez les autres ni en cascade.
    insert into public.contacts (nom, telephones, recommande_par_id)
    values ('Testrecommande', '{06 39 98 00 62}', c2) returning id into c3;
    insert into public.taches (titre, categorie, echeance, contact_id, projet_vendeur_id)
    values ('Relance fictive', 'relance', j + 1, c2, v_projet);
    perform public.supprimer_contact_definitivement(c2);
    select count(*) into n from public.historique h where h::text like '%' || c2 || '%'
      or h.objet_id in (v_projet, v_achat, v_propose);
    select count(*) into m from public.historique
      where objet_id = c3 and champ = 'recommande_par_id';
    verifs := verifs || jsonb_build_object('pas', 'Suppression définitive : aucune ligne, aucune trace',
      'obtenu', n || ' ligne, ' || m || ' chez la personne recommandée', 'ok', n = 0 and m = 0);

    -- 10. Fusion : l'historique suit la fiche gardée, chaque suite reste distincte.
    insert into public.contacts (nom, telephones, temperature, etiquettes, source_detail)
    values ('Testgarde', '{06 39 98 00 63}', 'froid', '{fictif}', 'Secret garde')
    returning id into v_garde;
    insert into public.contacts (nom, telephones, temperature, etiquettes, recommande_par_id)
    values ('Testabsorbe', '{06 39 98 00 64}', 'chaud', '{secret-absorbe}', c1)
    returning id into v_absorbe;
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Relance fictive', 'relance', j + 5, v_absorbe);
    perform public.fusionner_contacts(v_garde, v_absorbe,
      (select to_jsonb(c) || '{"temperature": "chaud"}' from public.contacts c where c.id = v_garde));
    select count(*) filter (where contact_id = v_absorbe),
        count(*) filter (where contact_id = v_garde and objet_id = v_absorbe)
      into n, m from public.historique;
    verifs := verifs || jsonb_build_object('pas', 'Fusion : tout est rattaché à la fiche gardée',
      'obtenu', n || ' ligne oubliée, ' || m || ' rattachées', 'ok', n = 0 and m = 4);
    select string_agg(distinct champ, ', ' order by champ) into texte from public.historique
      where contact_id = v_garde and origine = 'fusion';
    verifs := verifs || jsonb_build_object('pas', 'Fusion : origine « fusion »',
      'obtenu', texte, 'ok', texte = 'archived_at, prochaine_action_le, temperature');

    -- 11. Anonymisation, sur une fiche qui en a absorbé une autre.
    update public.contacts set accord_appel = 'oui', accord_appel_date = j,
      accord_appel_preuve = 'Secret preuve' where id = v_garde;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente,
      echeance_souhaitee, agences_consultees)
    values (v_garde, v_bien, 'estimation', 'Secret motif', j + 90, 'Secret agence')
    returning id into v_projet;
    insert into public.biens (type, adresse, ville) values ('maison', '2 rue Testhistorique', 'Villefictive')
      returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id, motif_vente)
    values (v_garde, v_bien, 'Secret motif') returning id into v_projet_tot;
    insert into public.projets_acquereurs (contact_id, criteres_indispensables, criteres_souhaites)
    values (v_garde, 'Secret critère', 'Secret souhait') returning id into v_achat;
    select count(*) into n from public.historique where contact_id = v_garde;
    perform public.anonymiser_contact(v_garde);
    select count(*), count(*) filter (where h::text ilike '%secret%' or h::text like '%' || c1 || '%')
      into m, texte from public.historique h where contact_id = v_garde;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : textes effacés, aucune ligne ajoutée ni perdue',
      'obtenu', texte || ' texte restant, ' || n || ' puis ' || m || ' lignes',
      'ok', texte = '0' and n = m);
    select count(*) into n from public.historique
      where contact_id = v_garde and champ = 'accord_appel'
        and nouvelle ->> 'accord_appel' = 'oui' and nouvelle ->> 'accord_appel_date' = j::text;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : l''accord et sa date restent',
      'obtenu', n || ' ligne', 'ok', n = 1);
    select a.motif_vente || a.motif_vente_choix || ' | ' || a.agences_consultees || ' | ' || b.motif_vente || coalesce(b.motif_vente_choix, '') || ' | '
        || p.criteres_indispensables || p.criteres_souhaites into texte
      from public.projets_vendeurs a, public.projets_vendeurs b, public.projets_acquereurs p
      where a.id = v_projet and b.id = v_projet_tot and p.id = v_achat;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : motif de vente, agences et critères effacés',
      'obtenu', texte, 'ok', texte = 'autre |  |  | ');

    -- 12. Biens (étape J.2, migration 0061).
    insert into public.contacts (nom, telephones) values ('Testvendeurj2', '{06 39 98 00 66}')
      returning id into c2;
    insert into public.biens (type, adresse, ville, statut, prix, dpe_classe, dpe_valeur, dpe_date)
    values ('maison', '3 rue Testhistorique', 'Villefictive', 'repere', 300000, 'E', 280, j - 900)
      returning id into v_bien;
    select string_agg(champ || ' ' || genre, ', ' order by champ) into texte from public.historique
      where objet = 'biens' and objet_id = v_bien and ancienne is null and contact_id is null;
    verifs := verifs || jsonb_build_object('pas', 'Bien créé : statut et DPE de départ, sans personne ni prix',
      'obtenu', texte, 'ok', texte = 'dpe valeur, statut evenement');
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_bien;
    set local role authenticated;
    update public.biens set dpe_classe = 'C', dpe_valeur = 170, dpe_date = j where id = v_bien;
    update public.biens set dpe_classe = 'B', dpe_valeur = 90 where id = v_bien;
    update public.biens set prix = 290000, ges_classe = 'A' where id = v_bien;
    select string_agg(champ || ' ' || coalesce(ancienne ->> (champ || '_classe'), 'vide') || '>'
        || (nouvelle ->> (champ || '_classe')) || ' ' || coalesce(nouvelle ->> (champ || '_valeur'), '-'),
        ', ' order by champ) into texte
      from public.historique where objet_id = v_bien and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Bien : DPE et GES, une ligne par jour ; le prix reste à part',
      'obtenu', texte, 'ok', texte = 'dpe E>B 90, ges vide>A -');
    update public.biens set statut = 'en_veille' where id = v_bien;
    update public.biens set statut = 'en_estimation' where id = v_bien;
    update public.biens set archived_at = now() where id = v_bien;
    update public.biens set archived_at = null where id = v_bien;
    select string_agg(nouvelle #>> '{}', ' > ' order by change_le) filter (where champ = 'statut'),
        count(*) filter (where champ = 'archived_at') into texte, n
      from public.historique where objet_id = v_bien and origine = 'fiche' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Bien : chaque statut, archivage et retour',
      'obtenu', texte || ' ; ' || n || ' archivages', 'ok', texte = 'en_veille > en_estimation' and n = 2);

    -- 13. Projet de vente : passages, valeurs, sortie et reprise.
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente, echeance_souhaitee)
    values (c2, v_bien, 'decouverte', 'Mutation fictive', j + 90) returning id into v_projet;
    update public.projets_vendeurs set etape = 'estimation' where id = v_projet;
    update public.projets_vendeurs set etape = 'suivi', estimation_basse = 280000,
      estimation_haute = 300000, estimation_le = j, avis_remis_le = j, prix_espere = 320000
      where id = v_projet;
    select string_agg((ancienne #>> '{}') || ' > ' || (nouvelle #>> '{}'), ', ' order by change_le)
      into texte from public.historique
      where objet_id = v_projet and champ = 'etape' and contact_id = c2 and ancienne is not null;
    verifs := verifs || jsonb_build_object('pas', 'Découverte, Estimation, Suivi : deux passages',
      'obtenu', texte, 'ok', texte = 'decouverte > estimation, estimation > suivi');
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_projet;
    set local role authenticated;
    update public.projets_vendeurs set estimation_basse = 270000, estimation_haute = 290000,
      prix_espere = 310000, avis_remis_le = j - 1, motif_vente = 'Retraite fictive',
      echeance_souhaitee = j + 120, agences_consultees = 'Agence fictive', mandat_ailleurs = true,
      mandat_ailleurs_fin = j + 30 where id = v_projet;
    select string_agg(champ, ', ' order by champ), count(*) filter (where ancienne is null)
      into texte, n from public.historique
      where objet_id = v_projet and genre = 'valeur' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Projet de vente : les valeurs suivies',
      'obtenu', texte, 'ok', n = 0 and texte = 'agences_consultees, avis_remis_le, '
        || 'echeance_souhaitee, estimation, mandat_ailleurs, motif_vente, prix_espere');
    select ancienne::text || ' ; ' || nouvelle::text into texte from public.historique
      where objet_id = v_projet and champ = 'estimation' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Estimation : bas, haut et date ensemble',
      'obtenu', texte, 'ok', texte = jsonb_build_object('estimation_basse', 280000,
          'estimation_haute', 300000, 'estimation_le', j)::text || ' ; ' || jsonb_build_object(
          'estimation_basse', 270000, 'estimation_haute', 290000, 'estimation_le', j)::text);

    perform public.sortir_projet_vendeur(v_projet, 'perdu', p_motif_perte => 'abandon',
      p_motif_perte_detail => 'Secret perte');
    update public.projets_vendeurs set etat = 'actif', motif_perte = null, motif_perte_detail = ''
      where id = v_projet;
    select count(*), string_agg((nouvelle ->> 'etat') || ' ' || coalesce(nouvelle ->> 'motif_perte', '-')
        || ' (avant : ' || coalesce(ancienne ->> 'motif_perte', '-') || ') en '
        || (nouvelle ->> 'etape'), ', ' order by change_le)
      into n, texte from public.historique
      where objet_id = v_projet and champ = 'sortie' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Perdu puis repris : motif et étape gardés',
      'obtenu', texte, 'ok', n = 2
        and texte = 'perdu abandon (avant : -) en suivi, actif - (avant : abandon) en suivi');
    perform public.sortir_projet_vendeur(v_projet, 'a_recontacter', p_recontacter_le => j + 60);
    update public.projets_vendeurs set etat = 'actif', recontacter_le = null where id = v_projet;
    select ancienne ->> 'recontacter_le' into texte from public.historique
      where objet_id = v_projet and champ = 'sortie' order by change_le desc limit 1;
    verifs := verifs || jsonb_build_object('pas', 'À recontacter puis repris : la date de rappel reste',
      'obtenu', texte, 'ok', texte = (j + 60)::text);

    -- 14. Mandat signé : la base change le projet et le bien, une seule fois chacun.
    select id into v_mandat from public.signer_mandat(v_projet, 'simple', j, 300000,
      p_numero => 'T-J2', p_date_debut => j, p_date_fin => j + 90, p_honoraires_montant => 9000);
    select string_agg(objet || ' ' || champ || ' ' || origine, ', ' order by objet, champ) into texte
      from public.historique
      where nouvelle = '"mandat_signe"' and objet_id = v_projet
        or nouvelle = '"en_mandat"' and objet_id = v_bien
        or nouvelle ->> 'etat' = 'gagne' and objet_id = v_projet;
    verifs := verifs || jsonb_build_object('pas', 'Mandat signé : trois lignes « automatisation »',
      'obtenu', texte, 'ok', texte = 'biens statut automatisation, '
        || 'projets_vendeurs etape automatisation, projets_vendeurs sortie automatisation');
    update public.projets_vendeurs set prix_espere = 305000 where id = v_projet;
    select origine into texte from public.historique
      where objet_id = v_projet and champ = 'prix_espere' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Après la signature, l''origine redevient « fiche »',
      'obtenu', texte, 'ok', texte = 'fiche');

    -- 15. Projet d'achat : recherche, réactions, proposition.
    insert into public.contacts (nom, telephones) values ('Testacheteurj2', '{06 39 98 00 67}')
      returning id into c3;
    insert into public.projets_acquereurs (contact_id, origine, budget_max, types_biens, secteurs,
      financement)
    values (c3, 'appel', 250000, '{maison}', '{Villefictive}', 'pret') returning id into v_achat;
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_achat;
    set local role authenticated;
    update public.projets_acquereurs set budget_min = 200000, budget_max = 280000,
      secteurs = '{Villefictive,Bourgfictif}', types_biens = '{maison,appartement}',
      categories_biens = '{ancien}', surface_min = 80, pieces_min = 4, urgence = 'moins_3_mois',
      financement = 'comptant', accord_principe = true, apport = 40000, bien_a_vendre = true
      where id = v_achat;
    select string_agg(champ, ', ' order by champ),
        max((ancienne ->> 'budget_max') || '>' || (nouvelle ->> 'budget_max')) filter (where champ = 'budget')
      into texte, essai from public.historique
      where objet_id = v_achat and jour = j and genre = 'valeur' and contact_id = c3;
    verifs := verifs || jsonb_build_object('pas', 'Projet d''achat : les valeurs suivies',
      'obtenu', texte || ' ; ' || essai, 'ok', essai = '250000>280000'
        and texte = 'accord_principe, apport, bien_a_vendre, budget, categories_biens, '
          || 'financement, pieces_min, secteurs, surface_min, types_biens, urgence');
    update public.projets_acquereurs set etape = 'selection' where id = v_achat;
    perform public.proposer_bien_correspondant(v_achat, v_bien);
    update public.biens_proposes set reaction = 'interesse' where projet_acquereur_id = v_achat
      returning id into v_propose;
    insert into public.taches (titre, categorie, echeance, heure, contact_id, bien_id, projet_acquereur_id)
    values ('Visite fictive', 'visite', j, '09:00', c3, v_bien, v_achat) returning id into v_tache;
    perform public.boucler_tache(p_id => v_tache, p_type => 'visite', p_reaction_bien => 'refuse',
      p_raison_refus => 'Secret refus', p_sans_prochaine_action => true);
    select string_agg((nouvelle ->> 'reaction') || ' ' || origine, ' > ' order by change_le),
        max(nouvelle ->> 'raison_refus') into texte, essai from public.historique
      where objet_id = v_propose and champ = 'reaction' and contact_id = c3;
    verifs := verifs || jsonb_build_object('pas', '« Intéressé » puis « refusé » après visite : les deux',
      'obtenu', texte || ' (' || essai || ')',
      'ok', texte = 'interesse fiche > refuse echange' and essai = 'Secret refus');
    update public.biens set prix = 280000 where id = v_bien;
    perform public.proposer_bien_correspondant(v_achat, v_bien);
    select count(*), string_agg(nouvelle ->> 'prix_propose', ' > ' order by change_le) into n, texte
      from public.historique where objet_id = v_propose and champ = 'proposition';
    verifs := verifs || jsonb_build_object('pas', 'Reproposé après une baisse : les deux propositions',
      'obtenu', texte, 'ok', n = 2 and texte = '300000 > 280000');
    perform public.sortir_projet_acquereur(v_achat, 'perdu', p_motif_perte => 'autre',
      p_motif_perte_detail => 'Secret perte');
    update public.projets_acquereurs set etat = 'actif', motif_perte = null, motif_perte_detail = ''
      where id = v_achat;
    select string_agg((nouvelle ->> 'etat') || ' en ' || (nouvelle ->> 'etape'), ', ' order by change_le)
      into texte from public.historique
      where objet_id = v_achat and champ = 'sortie' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Projet d''achat perdu puis repris',
      'obtenu', texte, 'ok', texte = 'perdu en selection, actif en selection');

    -- 16. Offre acceptée, vente annulée, mandat résilié : la base, une seule fois.
    insert into public.projets_acquereurs (contact_id) values (c3) returning id into v_achat2;
    insert into public.activites (type, contact_id, bien_id, projet_acquereur_id)
      values ('visite', c3, v_bien, v_achat2);
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
      values (v_achat2, v_bien, 275000, j) returning id into v_offre;
    reset role;
    delete from public.historique where objet_id in (v_achat2, v_bien);
    set local role authenticated;
    select id into v_vente from public.accepter_offre(v_offre, j);
    select string_agg(objet || ' ' || champ || ' ' || origine, ', ' order by objet, champ) into texte
      from public.historique where objet_id in (v_achat2, v_bien)
        or objet_id in (select id from public.biens_proposes where projet_acquereur_id = v_achat2);
    select count(*) into n from public.historique where objet_id = v_achat2 and champ = 'sortie'
      and nouvelle ->> 'offre_bien_id' = v_bien::text and nouvelle ->> 'offre_le' = j::text;
    verifs := verifs || jsonb_build_object('pas', 'Offre acceptée : une ligne « automatisation » par changement',
      'obtenu', texte, 'ok', n = 1 and texte = 'biens statut automatisation, '
        || 'biens_proposes proposition automatisation, biens_proposes reaction automatisation, '
        || 'projets_acquereurs etape automatisation, projets_acquereurs sortie automatisation');
    reset role;
    delete from public.historique where objet_id in (v_achat2, v_bien);
    set local role authenticated;
    update public.transactions set etat = 'annulee', annulee_le = j, motif_annulation = 'autre',
      motif_annulation_detail = 'Annulation fictive' where id = v_vente;
    select string_agg(objet || ' ' || champ || ' ' || origine || ' '
        || coalesce(nouvelle ->> 'etat', nouvelle #>> '{}'), ', ' order by objet, champ) into texte
      from public.historique where objet_id in (v_achat2, v_bien);
    verifs := verifs || jsonb_build_object('pas', 'Vente annulée : projet repris et bien remis en mandat',
      'obtenu', texte, 'ok', texte = 'biens statut automatisation en_mandat, projets_acquereurs '
        || 'etape automatisation demande, projets_acquereurs sortie automatisation actif');
    update public.mandats set etat = 'resilie', etat_le = j where id = v_mandat;
    select string_agg((nouvelle #>> '{}') || ' ' || origine, ', ' order by change_le) into texte
      from public.historique where objet_id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'Mandat résilié : bien en veille',
      'obtenu', texte, 'ok', texte = 'en_mandat automatisation, en_veille automatisation');
    update public.projets_acquereurs set archived_at = now() where id = v_achat2;
    update public.projets_vendeurs set archived_at = now() where id = v_projet;
    select count(*) into n from public.historique
      where objet_id in (v_achat2, v_projet) and champ = 'archived_at';
    verifs := verifs || jsonb_build_object('pas', 'Projets archivés',
      'obtenu', n || ' lignes', 'ok', n = 2);

    -- 17. Vie privée des projets : anonymisation, puis suppression.
    select count(*) into n from public.historique h
      where contact_id = c3 and h::text ilike '%secret%';
    perform public.anonymiser_contact(c3);
    select count(*) into m from public.historique h
      where contact_id = c3 and h::text ilike '%secret%';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : raisons et détails de perte effacés',
      'obtenu', n || ' textes puis ' || m, 'ok', n > 0 and m = 0);
    perform public.supprimer_contact_definitivement(c2);
    select count(*) filter (where contact_id = c2 or objet_id = v_projet),
        count(*) filter (where objet_id = v_bien) into n, m from public.historique;
    verifs := verifs || jsonb_build_object('pas', 'Suppression : le projet part, l''histoire du bien reste',
      'obtenu', n || ' ligne, ' || m || ' pour le bien', 'ok', n = 0 and m = 2);

    -- 18. Mandats (étape J.3, migration 0062).
    insert into public.contacts (nom, telephones) values ('Testvendeurj3', '{06 39 98 00 68}')
      returning id into c1;
    insert into public.contacts (nom, telephones) values ('Testacheteurj3', '{06 39 98 00 69}')
      returning id into c2;
    insert into public.biens (type, adresse, ville, prix)
    values ('maison', '4 rue Testhistorique', 'Villefictive', 300000) returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente, echeance_souhaitee,
      estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (c1, v_bien, 'suivi', 'Mutation fictive', j + 90, 290000, 310000, j - 50, j - 45)
      returning id into v_projet;
    select id into v_mandat from public.signer_mandat(v_projet, 'simple', j - 40, 300000,
      p_numero => 'T-J3', p_date_debut => j - 40, p_duree_mois => 6::smallint,
      p_date_fin => j + 140, p_honoraires_montant => 12000, p_honoraires_pourcentage => 4,
      p_hors_etablissement => true, p_notes => 'Secret mandat');
    select string_agg(champ, ', ' order by champ), count(*) filter (where ancienne is not null
        or genre <> 'valeur' or origine <> 'fiche' or contact_id is not null)
      into texte, n from public.historique where objet = 'mandats' and objet_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', 'Mandat signé : les valeurs de départ, sans personne',
      'obtenu', texte, 'ok', n = 0
        and texte = 'date_signature, dates, honoraires, hors_etablissement, type');
    select count(*) into n from public.historique
      where objet = 'mandats_checklist' and origine = 'automatisation' and champ = 'echeance_le'
        and objet_id in (select id from public.mandats_checklist where mandat_id = v_mandat);
    verifs := verifs || jsonb_build_object('pas', 'Mise en vente : les échéances d''origine',
      'obtenu', n || ' lignes', 'ok', n > 0);
    reset role;
    update public.historique set change_le = change_le - interval '1 day'
      where objet in ('mandats', 'mandats_checklist');
    set local role authenticated;
    update public.mandats set honoraires_montant = 1000, honoraires_pourcentage = 0.33
      where id = v_mandat;
    update public.mandats set honoraires_montant = 10000, honoraires_pourcentage = 3.33
      where id = v_mandat;
    select count(*), string_agg((ancienne ->> 'honoraires_montant') || ' > '
        || (nouvelle ->> 'honoraires_montant'), ', ') into n, texte
      from public.historique where objet_id = v_mandat and champ = 'honoraires' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Honoraires baissés : l''ancien montant reste',
      'obtenu', texte, 'ok', n = 1 and texte = '12000 > 10000');
    update public.mandats set type = 'exclusif', date_signature = j - 39, date_debut = j - 39,
      duree_mois = 3, date_fin = j + 51, reconduction = true, demande_expresse = true,
      demande_expresse_le = j where id = v_mandat;
    select string_agg(champ, ', ' order by champ), max(ancienne ->> 'date_fin') filter (where champ = 'dates')
      into texte, essai from public.historique where objet_id = v_mandat and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Mandat modifié : type, dates, reconduction, demande expresse',
      'obtenu', texte, 'ok', essai = (j + 140)::text and texte = 'date_signature, dates, '
        || 'demande_expresse, honoraires, reconduction, type');
    reset role;
    delete from public.historique where objet_id = v_mandat;
    set local role authenticated;
    insert into public.mandats_avenants (mandat_id, nature, nouveau_prix, date_avenant)
      values (v_mandat, 'prix', 290000, j);
    insert into public.mandats_avenants (mandat_id, nature, nouvelle_date_fin, date_avenant)
      values (v_mandat, 'prolongation', j + 100, j);
    select honoraires_pourcentage::text || ', fin ' || date_fin into texte
      from public.mandats where id = v_mandat;
    select count(*) into n from public.historique where objet_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', 'Avenants : appliqués, mais pas notés une deuxième fois',
      'obtenu', texte || ' ; ' || n || ' ligne', 'ok', n = 0 and texte = '3.45, fin ' || (j + 100));
    select id into v_ligne from public.mandats_checklist
      where mandat_id = v_mandat and controle is null and echeance_le is not null
      order by rang limit 1;
    select echeance_le::text into essai from public.mandats_checklist where id = v_ligne;
    update public.mandats_checklist set echeance_le = j + 20 where id = v_ligne;
    update public.mandats_checklist set faite_le = j where id = v_ligne;
    update public.mandats_checklist set faite_le = null, note = 'Secret' where id = v_ligne;
    select string_agg(champ || ' ' || coalesce(ancienne #>> '{}', 'vide') || '>'
        || coalesce(nouvelle #>> '{}', 'vide'), ', ' order by change_le) into texte
      from public.historique where objet_id = v_ligne and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Mise en vente : échéance déplacée, étape cochée puis décochée',
      'obtenu', texte, 'ok', texte = 'echeance_le ' || essai || '>' || (j + 20)
        || ', faite_le vide>' || j || ', faite_le ' || j || '>vide');

    -- 19. Ventes : dates de l'acte et du prêt, notées une seule fois entre la vente et son
    -- échéancier. La suite d'une date se lit sur les deux, dans l'ordre.
    insert into public.projets_acquereurs (contact_id) values (c2) returning id into v_achat;
    insert into public.activites (type, contact_id, bien_id, projet_acquereur_id)
      values ('visite', c2, v_bien, v_achat);
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
      values (v_achat, v_bien, 285000, j - 30) returning id into v_offre;
    select id into v_vente from public.accepter_offre(v_offre, j - 30, p_honoraires_prevus => 9000,
      p_honoraires_part => 6000, p_compromis_prevu_le => j - 21);
    select string_agg(champ || ' ' || genre || ' ' || origine, ', ' order by champ) into texte
      from public.historique where objet_id = v_vente and ancienne is null and contact_id is null;
    verifs := verifs || jsonb_build_object('pas', 'Vente ouverte : les valeurs de départ',
      'obtenu', texte, 'ok', texte = 'compromis_prevu_le evenement fiche, etape evenement fiche, '
        || 'honoraires_part valeur fiche, honoraires_prevus valeur fiche, prix_vente valeur fiche');
    update public.transactions set etape = 'compromis', compromis_le = j - 20,
      notification_le = j - 19, acte_prevu_le = j + 60 where id = v_vente;
    update public.transactions set acte_prevu_le = j + 70 where id = v_vente;
    update public.transactions set acte_prevu_le = j + 80 where id = v_vente;
    select string_agg(coalesce(ancienne #>> '{}', 'vide') || '>' || (nouvelle #>> '{}') || ' ' || origine,
        ', ' order by change_le) into texte
      from public.historique where objet_id = v_vente and champ = 'acte_prevu_le'
        or champ = 'echeance_le' and objet_id in (select id from public.transactions_echeances
          where transaction_id = v_vente and nature = 'acte');
    verifs := verifs || jsonb_build_object('pas', 'Acte repoussé deux fois : les trois dates, une fois chacune',
      'obtenu', texte, 'ok', texte = format('vide>%s fiche, %s>%s fiche, %s>%s fiche',
        j + 60, j + 60, j + 70, j + 70, j + 80));
    select string_agg((ancienne #>> '{}') || '>' || (nouvelle #>> '{}') || ' ' || origine, ', '
        order by change_le) into texte
      from public.historique where objet = 'taches' and champ = 'echeance' and objet_id in (
        select t.id from public.taches t join public.transactions_echeances e
          on e.id = t.transaction_echeance_id
        where e.transaction_id = v_vente and e.nature = 'acte');
    verifs := verifs || jsonb_build_object('pas', 'La tâche de l''acte suit : reports « automatisation »',
      'obtenu', texte, 'ok', texte = format('%s>%s automatisation, %s>%s automatisation',
        j + 60, j + 70, j + 70, j + 80));
    select id into v_ligne from public.transactions_echeances
      where transaction_id = v_vente and nature = 'obtention_pret';
    select echeance_le::text into essai from public.transactions_echeances where id = v_ligne;
    update public.transactions_echeances set echeance_le = j + 35 where id = v_ligne;
    update public.transactions set pret_limite_le = null where id = v_vente;
    update public.transactions set pret_limite_le = j + 42 where id = v_vente;
    select string_agg(coalesce(ancienne #>> '{}', 'vide') || '>' || coalesce(nouvelle #>> '{}', 'vide')
        || ' ' || origine, ', ' order by change_le) into texte
      from public.historique where objet_id = v_vente and champ = 'pret_limite_le'
        or champ = 'echeance_le' and objet_id in (select id from public.transactions_echeances
          where transaction_id = v_vente and nature = 'obtention_pret');
    verifs := verifs || jsonb_build_object('pas', 'Prêt : date calculée, repoussée, effacée, remise',
      'obtenu', texte, 'ok', texte = format(
        'vide>%s automatisation, %s>%s fiche, %s>vide fiche, vide>%s fiche',
        essai, essai, j + 35, j + 35, j + 42));
    update public.transactions set notification_le = j - 18 where id = v_vente;
    select max(origine) filter (where champ = 'echeance_le'),
        count(*) filter (where champ = 'compromis' and ancienne ->> 'notification_le' = (j - 19)::text)
      into texte, n from public.historique
      where objet_id = v_vente or ancienne is not null and objet_id in (
        select id from public.transactions_echeances
        where transaction_id = v_vente and nature = 'retractation');
    verifs := verifs || jsonb_build_object('pas', 'Notification corrigée : notée, et le délai suit tout seul',
      'obtenu', n || ' ligne, échéance ' || texte, 'ok', n = 1 and texte = 'automatisation');

    update public.transactions set etape = 'offre_acceptee' where id = v_vente;
    update public.transactions set etape = 'compromis' where id = v_vente;
    select string_agg(nouvelle ->> 'etape', ' > ' order by change_le) into texte
      from public.historique where objet_id = v_vente and champ = 'etape';
    verifs := verifs || jsonb_build_object('pas', 'Étapes : un retour en arrière reste',
      'obtenu', texte, 'ok', texte = 'offre_acceptee > compromis > offre_acceptee > compromis');
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_vente;
    set local role authenticated;
    update public.transactions set prix_vente = 280000, honoraires_prevus = 8000,
      honoraires_part = 5000, honoraires_encaissement_prevu_le = j + 90, sans_pret = true,
      vigilance_fonds_le = j, vigilance_fonds_note = 'Secret vigilance' where id = v_vente;
    update public.transactions set vigilance_fonds_le = null where id = v_vente;
    select string_agg(champ || ' ' || coalesce(ancienne #>> '{}', 'vide'), ', ' order by champ, change_le),
        count(*) filter (where h::text ilike '%secret%')
      into texte, n from public.historique h where objet_id = v_vente and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Vente : prévisions d''origine, sans prêt, vigilance sans sa note',
      'obtenu', texte, 'ok', n = 0 and texte = 'honoraires_encaissement_prevu_le vide, '
        || 'honoraires_part 6000, honoraires_prevus 9000, prix_vente 285000, sans_pret false, '
        || 'vigilance_fonds_le vide, vigilance_fonds_le ' || j);
    insert into public.transactions_pieces (transaction_id, rang, libelle)
      values (v_vente, 90, 'Pièce fictive') returning id into v_ligne;
    update public.transactions_pieces set recue_le = j where id = v_ligne;
    update public.transactions_pieces set recue_le = null, note = 'Secret' where id = v_ligne;
    select string_agg(coalesce(nouvelle #>> '{}', 'vide'), ' > ' order by change_le) into texte
      from public.historique where objet_id = v_ligne;
    verifs := verifs || jsonb_build_object('pas', 'Pièce reçue puis décochée',
      'obtenu', texte, 'ok', texte = j || ' > vide');
    update public.transactions set etape = 'honoraires', acte_le = j where id = v_vente;
    update public.transactions set etat = 'vendue', honoraires_encaisses = 8000,
      honoraires_encaisses_le = j where id = v_vente;
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_vente;
    set local role authenticated;
    update public.transactions set honoraires_encaisses = 7500 where id = v_vente;
    select string_agg((ancienne ->> 'honoraires_encaisses') || ' > '
        || (nouvelle ->> 'honoraires_encaisses'), ', ') into texte
      from public.historique where objet_id = v_vente and champ = 'encaissement' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Encaissement corrigé : l''ancien montant reste',
      'obtenu', texte, 'ok', texte = '8000 > 7500');
    -- La vente close : une date changée sur elle seule est notée sur elle.
    update public.transactions set acte_prevu_le = j + 81 where id = v_vente;
    select count(*) into n from public.historique
      where objet_id = v_vente and champ = 'acte_prevu_le' and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Échéance déjà tenue : la date de la vente est notée',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- 20. Tâches : reports, clôture, réouverture ; ce que la base déplace.
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Relance fictive', 'relance', j, c1) returning id into v_tache;
    update public.taches set echeance = j + 1 where id = v_tache;
    update public.taches set echeance = j + 3 where id = v_tache;
    update public.taches set echeance = j + 7, motif = 'Secret motif' where id = v_tache;
    select string_agg((ancienne #>> '{}') || ' ' || origine, ', ' order by change_le),
        count(*) filter (where contact_id = c1) into texte, n
      from public.historique where objet = 'taches' and objet_id = v_tache;
    verifs := verifs || jsonb_build_object('pas', 'Tâche reportée trois fois : la date d''origine et chaque report',
      'obtenu', texte, 'ok', n = 3
        and texte = format('%s fiche, %s fiche, %s fiche', j, j + 1, j + 3));
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    perform public.boucler_tache(p_id => v_tache, p_type => 'appel', p_resultat => 'joint',
      p_sans_prochaine_action => true);
    select string_agg((nouvelle ->> 'etat') || ' ' || origine, ' > ' order by change_le),
        count(*) filter (where nouvelle ->> 'etat' = 'a_faire'
          and ancienne ->> 'cloturee_le' is not null) into texte, n
      from public.historique where objet_id = v_tache and champ = 'etat';
    verifs := verifs || jsonb_build_object('pas', 'Tâche faite, rouverte, puis close par un échange',
      'obtenu', texte, 'ok', n = 1 and texte = 'faite fiche > a_faire fiche > faite echange');

    -- 21. Alertes : une alerte sur une personne part avec elle.
    insert into public.alertes_reportees (cle, jusqu_au, motif)
      values ('contact-' || c1, j + 7, 'reportee') returning id into v_ligne;
    update public.alertes_reportees set jusqu_au = j where id = v_ligne;
    update public.alertes_reportees set jusqu_au = j + 1, motif = 'traitee' where id = v_ligne;
    select string_agg((nouvelle ->> 'motif') || ' ' || (nouvelle ->> 'jusqu_au'), ', ' order by change_le),
        count(*) filter (where contact_id = c1 and nouvelle ->> 'cle' = 'contact-' || c1)
      into texte, n from public.historique where objet_id = v_ligne;
    verifs := verifs || jsonb_build_object('pas', 'Alerte reportée, annulée, puis traitée : tout est noté',
      'obtenu', texte, 'ok', n = 3
        and texte = format('reportee %s, reportee %s, traitee %s', j + 7, j, j + 1));
    insert into public.alertes_reportees (cle, jusqu_au, motif)
      values ('export', j + 7, 'traitee') returning id into v_ligne;
    select count(*) into n from public.historique where objet_id = v_ligne and contact_id is null;
    verifs := verifs || jsonb_build_object('pas', 'Alerte sans personne',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- 22. Pige : chaque appel garde sa réponse, reliée au journal.
    insert into public.zones (nom, commune, type, contour) values ('Zone Testhistorique', 'Villefictive',
      'zone', '{"type":"Polygon","coordinates":[[[4.80,45.70],[4.81,45.70],[4.81,45.71],[4.80,45.70]]]}')
      returning id into v_zone;
    insert into public.campagnes (nom, type, date_debut, exemplaires, objectif, zone_id)
      values ('Campagne Testhistorique', 'pige', j, 500, 'Objectif fictif', v_zone)
      returning id into v_campagne;
    update public.contacts set accord_appel = 'oui', accord_appel_date = j,
      accord_appel_preuve = 'Preuve fictive' where id = c1;
    insert into public.annonces_pige (adresse, prix, contact_id, campagne_id)
      values ('5 rue Testhistorique', 250000, c1, v_campagne) returning id into v_annonce;
    reset role;
    update public.historique set change_le = change_le - interval '1 day'
      where objet_id in (v_annonce, v_zone, v_campagne);
    set local role authenticated;
    perform public.pige_noter_appel(v_annonce, 'sans_reponse', null, 'Secret appel');
    perform public.pige_noter_appel(v_annonce, 'sans_reponse');
    perform public.pige_noter_appel(v_annonce, 'rendez_vous', j + 4);
    update public.annonces_pige set rappel_le = j + 5 where id = v_annonce;
    select string_agg((h.nouvelle ->> 'appels') || ' ' || (h.nouvelle ->> 'reponse') || ' '
        || coalesce(a.resultat, '-'), ', ' order by h.change_le), count(distinct h.activite_id)
      into texte, n from public.historique h left join public.activites a on a.id = h.activite_id
      where h.objet_id = v_annonce and h.champ = 'appel' and h.contact_id = c1 and h.jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Pige : deux réponses identiques, un rendez-vous, un rappel déplacé',
      'obtenu', texte || ' ; ' || n || ' appels du journal', 'ok', n = 3
        and texte = '1 sans_reponse pas_de_reponse, 2 sans_reponse pas_de_reponse, '
          || '3 rendez_vous joint, 3 rendez_vous -');
    update public.annonces_pige set prix = 240000, notes = 'Secret pige' where id = v_annonce;
    update public.annonces_pige set prix = 235000, archived_at = now() where id = v_annonce;
    update public.annonces_pige set archived_at = null where id = v_annonce;
    select string_agg(champ || ' ' || coalesce(ancienne #>> '{}', 'vide'), ', ' order by champ)
        filter (where champ = 'prix'), count(*) filter (where champ = 'archived_at')
      into texte, n from public.historique
      where objet_id = v_annonce and jour = j and contact_id is null;
    verifs := verifs || jsonb_build_object('pas', 'Pige : prix, retrait et retour, sans la personne',
      'obtenu', texte || ' ; ' || n || ' retraits et retours', 'ok', texte = 'prix 250000' and n = 2);

    -- 23. Zones et campagnes.
    update public.zones set contour =
      '{"type":"Polygon","coordinates":[[[4.80,45.70],[4.82,45.70],[4.82,45.72],[4.80,45.70]]]}'
      where id = v_zone;
    update public.zones set notes = 'Secret', archived_at = now() where id = v_zone;
    update public.zones set archived_at = null where id = v_zone;
    select string_agg(champ, ', ' order by champ), max(ancienne #>> '{coordinates,0,1,0}')
      into texte, essai from public.historique where objet_id = v_zone and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Zone : l''ancien contour, retrait et retour',
      'obtenu', texte || ' ; ' || essai,
      'ok', texte = 'archived_at, archived_at, contour' and essai::numeric = 4.81);
    update public.campagnes set date_debut = j + 1, date_fin = j + 10, exemplaires = 800,
      objectif = 'Autre objectif', archived_at = now() where id = v_campagne;
    update public.campagnes set archived_at = null where id = v_campagne;
    select string_agg(champ, ', ' order by champ), max(ancienne #>> '{}') filter (where champ = 'exemplaires')
      into texte, essai from public.historique where objet_id = v_campagne and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Campagne : dates, exemplaires, objectif, retrait et retour',
      'obtenu', texte || ' ; ' || essai, 'ok', essai = '500'
        and texte = 'archived_at, archived_at, dates, exemplaires, objectif');

    -- 24. Gestion : objectifs, échéances, réglages, tri des fiches inactives.
    insert into public.objectifs (annee, honoraires_vises, honoraire_moyen, taux_contacts_estimations,
      taux_estimations_mandats, taux_mandats_ventes)
      values (2099, 50000, 5000, 10, 50, 70) returning id into v_ligne;
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_ligne;
    set local role authenticated;
    update public.objectifs set honoraires_vises = 60000, honoraire_moyen = 6000,
      taux_contacts_estimations = 11, taux_estimations_mandats = 51, taux_mandats_ventes = 71,
      effort_contacts = 20, effort_appels = 30, effort_portes = 40, effort_estimations = 2
      where id = v_ligne;
    select count(*), max(ancienne #>> '{}') filter (where champ = 'honoraires_vises') into n, texte
      from public.historique where objet_id = v_ligne and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Objectifs : les neuf valeurs',
      'obtenu', n || ' lignes, honoraires visés avant : ' || texte, 'ok', n = 9 and texte = '50000');
    insert into public.echeances_pro (nature, libelle, fin_le) values ('rcp', 'Assurance fictive', j + 30)
      returning id into v_ligne;
    reset role;
    update public.historique set change_le = change_le - interval '1 day' where objet_id = v_ligne;
    set local role authenticated;
    update public.echeances_pro set fin_le = j + 395, note = 'Secret' where id = v_ligne;
    select string_agg((ancienne #>> '{}') || '>' || (nouvelle #>> '{}'), ', ') into texte
      from public.historique where objet_id = v_ligne and jour = j;
    verifs := verifs || jsonb_build_object('pas', 'Assurance renouvelée : l''ancienne date de fin',
      'obtenu', texte, 'ok', texte = (j + 30) || '>' || (j + 395));

    insert into public.reglages (user_id) values (compte) on conflict (user_id) do nothing;
    select id into v_ligne from public.reglages where user_id = compte;
    update public.reglages set relance_chaud = '3j', relance_tiede = '3s', relance_froid = '3m',
      relance_veille = '9m', automatisations = '{}', inactives_mois = 36,
      formation_heures_objectif = 14, tri_inactives_le = j - 100 where id = v_ligne;
    reset role;
    delete from public.historique where objet_id = v_ligne;
    set local role authenticated;
    update public.reglages set apparence = '{"theme":"foret"}', nom_affiche = 'Nom fictif',
      dernier_export_le = now() where id = v_ligne;
    select count(*) into n from public.historique where objet_id = v_ligne;
    update public.reglages set relance_chaud = '4j', relance_tiede = '4s', relance_froid = '4m',
      relance_veille = '10m', automatisations = '{"compte_rendu_vendeur":{"active":false}}',
      inactives_mois = 24, formation_heures_objectif = 20 where id = v_ligne;
    select string_agg(champ, ', ' order by champ) into texte
      from public.historique where objet_id = v_ligne;
    verifs := verifs || jsonb_build_object('pas', 'Réglages : les sept valeurs suivies, jamais l''apparence',
      'obtenu', n || ' puis ' || texte, 'ok', n = 0 and texte = 'automatisations, '
        || 'formation_heures_objectif, inactives_mois, relance_chaud, relance_froid, '
        || 'relance_tiede, relance_veille');
    insert into public.contacts (nom, telephones, collecte_date)
      values ('Testinactif', '{06 39 98 00 70}', j - 1500) returning id into c3;
    insert into public.contacts (nom, telephones, collecte_date)
      values ('Testinactif', '{06 39 98 00 71}', j - 1500) returning id into v_garde;
    select count(*) into m from public.fiches_inactives((j - interval '24 months')::date, 500);
    update public.reglages set tri_inactives_le = j - 1 where id = v_ligne;
    reset role;
    update public.historique set change_le = change_le - interval '1 day'
      where objet_id = v_ligne and champ = 'tri';
    set local role authenticated;
    perform public.anonymiser_contact(c3);
    -- Celles déjà anonymisées plus haut comptent aussi : le tri précédent date d'hier.
    select count(*)::text into essai from public.contacts
      where anonymise_le >= now() - interval '1 day' and fusionne_dans_id is null;
    update public.reglages set tri_inactives_le = j where id = v_ligne;
    select string_agg((ancienne ->> 'tri_inactives_le') || '>' || (nouvelle ->> 'tri_inactives_le'),
        ', ' order by change_le),
        count(*) filter (where nouvelle ->> 'tri_inactives_le' = (j - 1)::text
          and (nouvelle ->> 'restantes')::integer = m
          or nouvelle ->> 'tri_inactives_le' = j::text
          and nouvelle ->> 'anonymisees' = essai
          and (nouvelle ->> 'restantes')::integer = m - 1)
      into texte, n from public.historique where objet_id = v_ligne and champ = 'tri';
    verifs := verifs || jsonb_build_object('pas', 'Fiches inactives : chaque tri, ses fiches anonymisées et restantes',
      'obtenu', texte || ' ; ' || n || ' justes', 'ok', n = 2
        and texte = format('%s>%s, %s>%s', j - 100, j - 1, j - 1, j));

    -- 25. Vie privée : ce qui part avec la personne, ce qui reste.
    select count(*) into n from public.historique h where h::text ilike '%secret%'
      and objet not in ('contacts', 'projets_vendeurs', 'projets_acquereurs', 'biens_proposes');
    verifs := verifs || jsonb_build_object('pas', 'Aucune note recopiée dans l''historique',
      'obtenu', n || ' ligne', 'ok', n = 0);
    select count(distinct objet) into m from public.historique
      where contact_id = c1 and objet in ('taches', 'alertes_reportees', 'annonces_pige');
    -- La vente close protège la fiche : le test la retire d'abord.
    reset role;
    delete from public.transactions where id = v_vente;
    set local role authenticated;
    perform public.supprimer_contact_definitivement(c1);
    select count(*), count(*) filter (where objet = 'annonces_pige' and champ = 'prix')
      into n, texte from public.historique h
      where h::text like '%' || c1 || '%' or objet_id = v_tache
        or objet = 'annonces_pige' and objet_id = v_annonce and champ <> 'archived_at';
    verifs := verifs || jsonb_build_object('pas', 'Suppression : tâches, alertes et réponses partent, le prix de l''annonce reste',
      'obtenu', m || ' tables avant ; ' || n || ' lignes, dont ' || texte || ' prix',
      'ok', m = 3 and n = 2 and texte = '2');

    -- 26. Restauration d'une sauvegarde : déclencheurs suspendus, rien n'est noté.
    reset role;
    set local session_replication_role = replica;
    insert into public.contacts (user_id, nom, telephones, temperature)
    values (compte, 'Testrestaure', '{06 39 98 00 65}', 'chaud') returning id into c3;
    update public.contacts set temperature = 'froid' where id = c3;
    set local session_replication_role = origin;
    select count(*) into n from public.historique where objet_id = c3;
    verifs := verifs || jsonb_build_object('pas', 'Restauration : aucune ligne créée',
      'obtenu', n || ' ligne', 'ok', n = 0);

    -- 27. Remise à zéro du projet de test (annulée elle aussi à la fin).
    set local role authenticated;
    perform public.vider_donnees_test();
    select count(*) into n from public.historique;
    verifs := verifs || jsonb_build_object('pas', 'Remise à zéro : historique vidé',
      'obtenu', n || ' ligne', 'ok', n = 0);
    reset role;

    raise exception using errcode = 'IC999', message = 'annulation du test';
  exception
    when sqlstate 'IC999' then null;
    when others then erreur := sqlerrm;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  if erreur is not null then
    verifs := verifs || jsonb_build_object('pas', 'Déroulement', 'obtenu', erreur, 'ok', false);
  end if;
  perform set_config('immocrm.test_historique', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_historique')::jsonb)
  as r (pas text, obtenu text, ok boolean);
