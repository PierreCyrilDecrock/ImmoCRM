-- Test des migrations 0051 à 0053 (corrections de la relecture) : annulation d'une tâche faite,
-- date de notification du compromis, anonymisation, suppression, rapprochement, mandat signé.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_vendeur uuid;
  v_acquereur uuid;
  v_bien uuid;
  v_bien2 uuid;
  v_pv uuid;
  v_pv2 uuid;
  v_pa uuid;
  v_mandat uuid;
  v_offre uuid;
  v_transaction uuid;
  v_tache uuid;
  v_echeance uuid;
  v_ligne uuid;
  v_annonce uuid;
  v_trajet uuid;
  n integer;
  d date;
  texte text;
  verifs jsonb := '[]'::jsonb;
  erreur text;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : le test a besoin du compte de connexion.';
  end if;

  begin
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);
    set local role authenticated;

    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Vera', 'Testvendeuse', '{06 00 00 00 81}', '{vendeur}', 'pige')
    returning id into v_vendeur;
    insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces, prix)
    values ('12 route de Lyon', '69100', 'Villeurbanne', 'maison', 'ancien', 110, 5, 315000)
    returning id into v_bien;
    insert into public.biens (adresse, code_postal, ville, type)
    values ('2 rue des Essais', '69600', 'Oullins', 'maison')
    returning id into v_bien2;
    insert into public.projets_vendeurs (contact_id, bien_id)
    values (v_vendeur, v_bien) returning id into v_pv;
    insert into public.projets_vendeurs (contact_id, bien_id)
    values (v_vendeur, v_bien2) returning id into v_pv2;

    -- Point 12 : arriver à « Mandat signé » fait passer le bien « En mandat » avec le projet.
    update public.projets_vendeurs
    set etape = 'mandat_signe', etat = 'gagne', motif_vente = 'Mutation', echeance_souhaitee = j + 90,
      estimation_basse = 200000, estimation_haute = 220000, estimation_le = j,
      avis_remis_le = j, mandat_type = 'simple', mandat_le = j
    where id = v_pv2;
    select statut into texte from public.biens where id = v_bien2;
    verifs := verifs || jsonb_build_object('pas', 'Mandat signé : bien « En mandat »',
      'obtenu', texte, 'ok', texte = 'en_mandat');

    update public.projets_vendeurs
    set etape = 'suivi', motif_vente = 'Mutation', echeance_souhaitee = j + 90,
      estimation_basse = 300000, estimation_haute = 320000, estimation_le = j, avis_remis_le = j
    where id = v_pv;
    select id into v_mandat from public.signer_mandat(v_pv, 'exclusif', j - 30, 315000,
      'T-0051', j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 15000, null,
      'vendeur', true, false, 'Note de mandat fictive');

    -- Point 1 : compte rendu au vendeur. Rouvrir la tâche faite ne laisse pas la suivante.
    select id into v_tache from public.taches
    where compte_rendu_mandat_id = v_mandat and etat = 'a_faire';
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select count(*) into n from public.taches
    where compte_rendu_mandat_id = v_mandat and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Annulation : un seul compte rendu à faire',
      'obtenu', n || ' tâche(s)', 'ok', n = 1);

    -- Point 1 : ligne de mise en vente.
    select t.id, t.mandat_checklist_id into v_tache, v_ligne from public.taches t
    join public.mandats_checklist c on c.id = t.mandat_checklist_id
    where c.mandat_id = v_mandat and t.etat = 'a_faire' and c.controle is null
    order by c.rang limit 1;
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select count(*) into n from public.mandats_checklist
    where id = v_ligne and faite_le is null;
    verifs := verifs || jsonb_build_object('pas', 'Annulation : la ligne de mise en vente redevient à faire',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- Point 1 : visite faite puis annulée, les tâches automatiques repartent avec elle.
    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Noa', 'Testacheteur', '{06 00 00 00 82}', '{acquereur}', 'demande_entrante')
    returning id into v_acquereur;
    insert into public.projets_acquereurs (contact_id, etape, origine, types_biens, secteurs,
      budget_max, financement, notes)
    values (v_acquereur, 'qualification', 'portail', '{maison}', '{Lyon}', 320000, 'pret',
      'Note de projet fictive')
    returning id into v_pa;
    select id into v_tache from public.planifier_visite(v_pa, v_bien, j, '09:00');
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select count(*) into n from public.taches
    where projet_acquereur_id = v_pa and automatisation = 'visite_terminee' and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Annulation : suivi de visite retiré',
      'obtenu', n || ' tâche(s)', 'ok', n = 0);
    -- (Avec son compte rendu cette fois : la vente en a besoin plus loin.)
    perform public.boucler_tache(v_tache, 'visite', null, '', null, null, null, 'relance',
      null, null, '', null, false, 'Jardin', 'Cuisine', 'fort', 'offre', 'interesse');
    select count(*) into n from public.taches
    where projet_acquereur_id = v_pa and automatisation = 'visite_terminee'
      and automatisation_cle like 'visite_terminee:' || v_tache || ':rappel%' and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Coché à nouveau : suivi de visite recréé',
      'obtenu', n || ' tâche', 'ok', n = 1);

    -- Point 1 : même règle pour l'estimation.
    insert into public.taches (titre, categorie, echeance, contact_id, bien_id, projet_vendeur_id)
    values ('Estimation (test)', 'estimation', j, v_vendeur, v_bien2, v_pv2)
    returning id into v_tache;
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select count(*) into n from public.taches
    where projet_vendeur_id = v_pv2 and automatisation = 'estimation_realisee' and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Annulation : suivi d''estimation retiré',
      'obtenu', n || ' tâche(s)', 'ok', n = 0);
    perform public.cloturer_tache(v_tache, 'faite');
    select count(*) into n from public.taches
    where projet_vendeur_id = v_pv2 and automatisation = 'estimation_realisee' and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Coché à nouveau : suivi d''estimation recréé',
      'obtenu', n || ' tâche(s)', 'ok', n = 2);

    -- Point 10 : « route de Lyon » à Villeurbanne n'est pas le secteur « Lyon ».
    select c ->> 'etat' into texte
    from public.biens b, public.projets_acquereurs p,
      jsonb_array_elements(public.rapprochement_score(b, p, 5) -> 'criteres') c
    where b.id = v_bien and p.id = v_pa and c ->> 'cle' = 'secteur';
    verifs := verifs || jsonb_build_object('pas', 'Rapprochement : commune dans un nom de rue',
      'obtenu', texte, 'ok', texte = 'non_rempli');
    update public.projets_acquereurs set secteurs = '{route de Lyon}' where id = v_pa;
    select c ->> 'etat' into texte
    from public.biens b, public.projets_acquereurs p,
      jsonb_array_elements(public.rapprochement_score(b, p, 5) -> 'criteres') c
    where b.id = v_bien and p.id = v_pa and c ->> 'cle' = 'secteur';
    verifs := verifs || jsonb_build_object('pas', 'Rapprochement : la rue elle-même reste un secteur',
      'obtenu', texte, 'ok', texte = 'rempli');

    insert into public.biens_proposes (projet_acquereur_id, bien_id, reaction, raison_refus)
    values (v_pa, v_bien2, 'refuse', 'Raison fictive');

    -- Point 2 : la notification notée après coup repousse la fin de rétractation et sa tâche.
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_pa, v_bien, 305000, j - 8) returning id into v_offre;
    select id into v_transaction from public.accepter_offre(v_offre, j - 7);
    update public.transactions set etape = 'compromis', compromis_le = j - 5
    where id = v_transaction;
    update public.transactions set notification_le = j - 2 where id = v_transaction;
    select id, echeance_le into v_echeance, d from public.transactions_echeances
    where transaction_id = v_transaction and nature = 'retractation';
    verifs := verifs || jsonb_build_object('pas', 'Notification : fin de rétractation recalculée',
      'obtenu', d::text, 'ok', d = public.jour_ouvrable(j + 8));
    select count(*) into n from public.taches
    where transaction_echeance_id = v_echeance and etat = 'a_faire'
      and echeance = public.jour_ouvrable(j + 8);
    verifs := verifs || jsonb_build_object('pas', 'Notification : la tâche suit',
      'obtenu', n || ' tâche', 'ok', n = 1);

    -- Point 1 : échéance de vente.
    select id into v_tache from public.taches
    where transaction_echeance_id = v_echeance and etat = 'a_faire';
    perform public.cloturer_tache(v_tache, 'faite');
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select count(*) into n from public.transactions_echeances
    where id = v_echeance and faite_le is null;
    verifs := verifs || jsonb_build_object('pas', 'Annulation : l''échéance redevient à tenir',
      'obtenu', n || ' échéance', 'ok', n = 1);

    -- Point 11 : la base applique la même prorogation que l'application.
    select count(*) into n from pg_catalog.pg_proc
    where oid = 'public.transactions_verifier()'::regprocedure
      and prosrc like '%jour_ouvrable(coalesce(new.notification_le, new.compromis_le) + 10)%';
    verifs := verifs || jsonb_build_object('pas', 'Rétractation : prorogation au jour ouvrable',
      'obtenu', n || ' règle', 'ok', n = 1);

    -- Point 8 : une personne qui a pris part à une vente ne se supprime pas.
    begin
      perform public.supprimer_contact_definitivement(v_vendeur);
      texte := 'supprimée';
    exception when others then
      texte := sqlstate;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Suppression refusée pendant une vente',
      'obtenu', texte, 'ok', texte = '22023');

    -- Point 7 : l'anonymisation efface aussi ces textes.
    update public.transactions
    set notes = 'Note de vente fictive', etat = 'annulee', annulee_le = j,
      motif_annulation = 'autre', motif_annulation_detail = 'Détail fictif'
    where id = v_transaction;
    update public.transactions_echeances set note = 'Note d''échéance fictive'
    where id = v_echeance;
    update public.transactions_pieces set note = 'Note de pièce fictive'
    where transaction_id = v_transaction;
    update public.offres set conditions = 'Condition fictive' where id = v_offre;
    update public.mandats_checklist set note = 'Note de ligne fictive' where id = v_ligne;
    insert into public.mandats_avenants (mandat_id, date_avenant, nature, details)
    values (v_mandat, j, 'autre', 'Avenant fictif');
    insert into public.annonces_pige (adresse, ville, lien, notes, contact_id)
    values ('3 rue des Essais', 'Oullins', 'https://exemple.invalid/annonce', 'Note fictive',
      v_vendeur)
    returning id into v_annonce;
    select id into v_tache from public.taches
    where projet_vendeur_id = v_pv2 and contact_id = v_vendeur limit 1;
    insert into public.trajets (motif, distance, tache_id)
    values ('Visite chez Vera (fictif)', 12, v_tache) returning id into v_trajet;

    perform public.anonymiser_contact(v_vendeur);
    perform public.anonymiser_contact(v_acquereur);

    select count(*) into n from public.annonces_pige
    where id = v_annonce and notes = '' and lien = '' and adresse = 'Adresse effacée';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : annonce de pige',
      'obtenu', n || ' effacée', 'ok', n = 1);
    select count(*) into n from public.trajets
    where id = v_trajet and motif = 'Trajet d’une fiche anonymisée';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : motif du trajet',
      'obtenu', n || ' effacé', 'ok', n = 1);
    select count(*) into n from public.biens_proposes
    where projet_acquereur_id = v_pa and raison_refus <> '';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : réactions aux biens proposés',
      'obtenu', n || ' restante(s)', 'ok', n = 0);
    select count(*) into n from public.mandats where id = v_mandat and notes = '';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : note du mandat',
      'obtenu', n || ' effacée', 'ok', n = 1);
    select count(*) into n from public.mandats_avenants
    where mandat_id = v_mandat and details = 'Anonymisé.';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : avenant',
      'obtenu', n || ' effacé', 'ok', n = 1);
    select count(*) into n from public.mandats_checklist where id = v_ligne and note = '';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : note de mise en vente',
      'obtenu', n || ' effacée', 'ok', n = 1);
    select count(*) into n from public.transactions
    where id = v_transaction and notes = '' and motif_annulation_detail = '';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : notes de la vente',
      'obtenu', n || ' effacées', 'ok', n = 1);
    select
      (select count(*) from public.transactions_echeances
        where transaction_id = v_transaction and note <> '')
      + (select count(*) from public.transactions_pieces
        where transaction_id = v_transaction and note <> '')
      + (select count(*) from public.offres where id = v_offre and conditions <> '')
    into n;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : échéances, pièces, offre',
      'obtenu', n || ' texte(s) restant(s)', 'ok', n = 0);
    select count(*) into n from public.taches
    where contact_id in (v_vendeur, v_acquereur) and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : plus aucune tâche à faire',
      'obtenu', n || ' tâche(s)', 'ok', n = 0);

    raise exception using errcode = 'IC999', message = 'annulation du test';
  exception
    when sqlstate 'IC999' then null;
    when others then
      get stacked diagnostics erreur = message_text;
      verifs := verifs || jsonb_build_object('pas', 'Arrêt du scénario', 'obtenu', erreur,
        'ok', false);
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.test_corrections', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_corrections')::jsonb)
  as r(pas text, obtenu text, ok boolean);
