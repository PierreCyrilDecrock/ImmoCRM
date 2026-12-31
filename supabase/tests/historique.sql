-- Test de l'historique (phase J ; migration 0060, étape J.1) : règle du jour, événements
-- multiples, origine, suppression, anonymisation, fusion, écriture directe refusée.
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
  v_tache uuid;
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
    -- dans une autre table (ce que feront J.2 et J.3).
    create trigger a_historique_essai after insert or update on public.projets_vendeurs
      for each row execute function public.noter_historique('contact_id', 'sans_creation',
        'evenement:essai_sortie:etat,motif_perte:etape');
    create trigger a_historique_essai after insert or update on public.biens_proposes
      for each row execute function public.noter_historique(
        'projet_acquereur_id>projets_acquereurs', 'creation', 'evenement:essai_reaction:reaction');
    perform set_config('request.jwt.claims', jeton, true);
    set local role authenticated;
    insert into public.biens (type, adresse, ville) values ('maison', '1 rue Testhistorique', 'Villefictive')
      returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id) values (c2, v_bien)
      returning id into v_projet;
    update public.projets_vendeurs set etape = 'decouverte' where id = v_projet;
    update public.projets_vendeurs set etat = 'perdu', motif_perte = 'abandon' where id = v_projet;
    select count(*), string_agg(nouvelle::text, ' ; ') into n, texte
      from public.historique where objet_id = v_projet and champ = 'essai_sortie' and contact_id = c2;
    verifs := verifs || jsonb_build_object('pas', 'Groupe : l''étape accompagne, sans créer de ligne',
      'obtenu', texte, 'ok', n = 1
        and texte::jsonb = '{"etat": "perdu", "etape": "decouverte", "motif_perte": "abandon"}');
    insert into public.projets_acquereurs (contact_id) values (c2) returning id into v_achat;
    insert into public.biens_proposes (projet_acquereur_id, bien_id, reaction)
      values (v_achat, v_bien, 'interesse');
    select count(*) into n from public.historique
      where objet = 'biens_proposes' and champ = 'essai_reaction' and contact_id = c2;
    verifs := verifs || jsonb_build_object('pas', 'Bien proposé : rattaché à la personne du projet',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- 9. Suppression définitive : plus rien, même chez les autres ni en cascade.
    insert into public.contacts (nom, telephones, recommande_par_id)
    values ('Testrecommande', '{06 39 98 00 62}', c2) returning id into c3;
    insert into public.taches (titre, categorie, echeance, contact_id, projet_vendeur_id)
    values ('Relance fictive', 'relance', j + 1, c2, v_projet);
    perform public.supprimer_contact_definitivement(c2);
    select count(*) into n from public.historique h where h::text like '%' || c2 || '%'
      or h.objet_id in (v_projet, v_achat) or h.champ = 'essai_reaction';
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
    select a.motif_vente || ' | ' || a.agences_consultees || ' | ' || b.motif_vente || ' | '
        || p.criteres_indispensables || p.criteres_souhaites into texte
      from public.projets_vendeurs a, public.projets_vendeurs b, public.projets_acquereurs p
      where a.id = v_projet and b.id = v_projet_tot and p.id = v_achat;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : motif de vente, agences et critères effacés',
      'obtenu', texte, 'ok', texte = 'Effacé (fiche anonymisée) |  |  | ');

    -- 12. Restauration d'une sauvegarde : déclencheurs suspendus, rien n'est noté.
    reset role;
    set local session_replication_role = replica;
    insert into public.contacts (user_id, nom, telephones, temperature)
    values (compte, 'Testrestaure', '{06 39 98 00 65}', 'chaud') returning id into c3;
    update public.contacts set temperature = 'froid' where id = c3;
    set local session_replication_role = origin;
    select count(*) into n from public.historique where objet_id = c3;
    verifs := verifs || jsonb_build_object('pas', 'Restauration : aucune ligne créée',
      'obtenu', n || ' ligne', 'ok', n = 0);

    -- 13. Remise à zéro du projet de test (annulée elle aussi à la fin).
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
