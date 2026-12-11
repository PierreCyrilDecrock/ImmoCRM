-- Recette de la version 2 : un dossier complet rejoué dans la base, de bout en bout.
--
-- Mode d'emploi : sur le PROJET DE TEST seulement, coller tout ce fichier dans l'éditeur SQL
-- de Supabase (SQL Editor), cliquer sur « Run », lire le tableau affiché. Résultat attendu :
-- « OK » sur chaque ligne.
--
-- Le test ne laisse aucune trace : tout ce qu'il crée est annulé à la fin, qu'il réussisse
-- ou non. Il se met à la place du compte connecté (le premier compte du projet) et suit le
-- dossier fictif de « Lucien Testvendeur » et « Inès Testacheteur » :
-- premier contact vendeur → estimation → mandat (signé hors établissement) → mise en vente
-- → demande acquéreur → rapprochement → visite → offre → compromis → financement → acte
-- → honoraires → veille client. À chaque pas, il vérifie les tâches créées, annulées et les
-- alertes de l'écran Aujourd'hui.
--
-- Les dates de la base suivent le jour réel : le mandat est signé il y a 30 jours, l'offre
-- acceptée il y a 25 jours et le compromis signé il y a 22 jours, pour que le délai de
-- rétractation de l'acquéreur soit fini et que le financement puisse suivre.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_vendeur uuid;
  v_acquereur uuid;
  v_bien uuid;
  v_pv uuid;
  v_pa uuid;
  v_mandat uuid;
  v_offre uuid;
  v_transaction uuid;
  v_tache uuid;
  n integer;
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

    -- 1. Premier contact vendeur, son bien et son projet de vente.
    insert into public.contacts (prenom, nom, telephones, roles, source, temperature)
    values ('Lucien', 'Testvendeur', '{06 00 00 00 91}', '{vendeur}', 'pige', 'chaud')
    returning id into v_vendeur;
    insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces,
      description, dpe_classe, ges_classe)
    values ('91 rue des Essais', '69600', 'Oullins', 'maison', 'ancien', 110, 5,
      'Maison avec jardin et garage (fictif).', 'D', 'C')
    returning id into v_bien;
    insert into public.biens_proprietaires (bien_id, contact_id) values (v_bien, v_vendeur);
    insert into public.projets_vendeurs (contact_id, bien_id)
    values (v_vendeur, v_bien) returning id into v_pv;

    -- 2. Estimation réalisée : la tâche d'estimation cochée crée J+2 et J+7.
    insert into public.taches (titre, categorie, echeance, contact_id, bien_id, projet_vendeur_id)
    values ('Estimation (test)', 'estimation', j, v_vendeur, v_bien, v_pv)
    returning id into v_tache;
    perform public.boucler_tache(v_tache, 'estimation', null, 'Valeur 300 à 320 k€ (fictif).');
    select count(*) into n from public.taches
    where projet_vendeur_id = v_pv and automatisation = 'estimation_realisee'
      and etat = 'a_faire' and echeance in (j + 2, j + 7);
    verifs := verifs || jsonb_build_object('pas', '2. Estimation : avis J+2 et rappel J+7',
      'obtenu', n || ' tâche(s)', 'ok', n = 2);

    update public.projets_vendeurs
    set etape = 'suivi', motif_vente = 'Mutation', echeance_souhaitee = j + 90,
      estimation_basse = 300000, estimation_haute = 320000, estimation_le = j, avis_remis_le = j
    where id = v_pv;

    -- 3. Mandat signé hors établissement il y a 30 jours.
    select id into v_mandat from public.signer_mandat(v_pv, 'exclusif', j - 30, 315000,
      'T-0091', j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 15000, null, 'vendeur', true, false, '');
    select count(*) into n from public.mandats_checklist where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '3. Mandat : checklist de mise en vente',
      'obtenu', n || ' ligne(s)', 'ok', n = 6);
    select count(*) into n from public.taches
    where projet_vendeur_id = v_pv and automatisation = 'estimation_realisee' and etat = 'annulee';
    verifs := verifs || jsonb_build_object('pas', '3. Mandat : suivi d''estimation annulé',
      'obtenu', n || ' tâche(s) annulée(s)', 'ok', n = 2);
    select count(*) into n from public.taches
    where compte_rendu_mandat_id = v_mandat and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', '3. Mandat : compte rendu au vendeur prévu',
      'obtenu', n || ' tâche(s)', 'ok', n = 1);
    select count(*) into n from public.biens where id = v_bien and statut = 'en_mandat';
    verifs := verifs || jsonb_build_object('pas', '3. Mandat : bien « En mandat »',
      'obtenu', n || ' bien', 'ok', n = 1);

    -- 4. Mise en vente : une étape en retard apparaît dans les alertes.
    select count(*) into n from public.mandats_checklist_en_retard(j + 20) where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '4. Mise en vente en retard signalée',
      'obtenu', n || ' alerte', 'ok', n = 1);
    select count(*) into n from public.mandats_a_echeance(j + 50) where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '4. Mandat à échéance signalé (sans vente)',
      'obtenu', n || ' alerte', 'ok', n = 1);

    -- 5. Demande acquéreur qualifiée : le rapprochement la trouve.
    insert into public.contacts (prenom, nom, telephones, roles, source, temperature)
    values ('Inès', 'Testacheteur', '{06 00 00 00 92}', '{acquereur}', 'demande_entrante', 'chaud')
    returning id into v_acquereur;
    insert into public.projets_acquereurs (contact_id, etape, origine, types_biens,
      secteurs, budget_min, budget_max, surface_min, pieces_min, financement)
    values (v_acquereur, 'qualification', 'portail', '{maison}', '{Oullins}', 280000, 320000,
      100, 4, 'pret')
    returning id into v_pa;
    select count(*) into n from public.acquereurs_correspondants(v_bien, 50) r
    where r.projet_acquereur_id = v_pa;
    verifs := verifs || jsonb_build_object('pas', '5. Rapprochement : l''acquéreur correspond au bien',
      'obtenu', n || ' ligne', 'ok', n = 1);
    perform public.proposer_bien_correspondant(v_pa, v_bien);
    update public.projets_acquereurs set etape = 'visites' where id = v_pa;

    -- 6. Visite faite : compte rendu à chaud fait d'office, rappel de l'acquéreur à J+1.
    select id into v_tache from public.planifier_visite(v_pa, v_bien, j, '09:00');
    perform public.boucler_tache(v_tache, 'visite', null, '', null, null, null, 'relance',
      null, null, '', null, false, 'Jardin', 'Cuisine', 'fort', 'offre', 'interesse');
    select count(*) into n from public.taches
    where projet_acquereur_id = v_pa and automatisation = 'visite_terminee'
      and etat = 'a_faire' and echeance = j + 1;
    verifs := verifs || jsonb_build_object('pas', '6. Visite : rappel de l''acquéreur J+1',
      'obtenu', n || ' tâche', 'ok', n = 1);

    -- 7. Offre acceptée il y a 25 jours : la vente s'ouvre, le suivi de visite s'arrête.
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_pa, v_bien, 305000, j - 26) returning id into v_offre;
    select id into v_transaction from public.accepter_offre(v_offre, j - 25);
    select count(*) into n from public.taches
    where projet_acquereur_id = v_pa and automatisation = 'visite_terminee' and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', '7. Offre acceptée : suivi de visite annulé',
      'obtenu', n || ' tâche(s) restante(s)', 'ok', n = 0);
    select count(*) into n from public.biens where id = v_bien and statut = 'sous_offre';
    verifs := verifs || jsonb_build_object('pas', '7. Offre acceptée : bien « Sous offre »',
      'obtenu', n || ' bien', 'ok', n = 1);
    select count(*) into n from public.mandats_checklist_en_retard(j + 20) where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '7. Offre acceptée : plus de mise en vente en retard',
      'obtenu', n || ' alerte', 'ok', n = 0);
    select count(*) into n from public.mandats_a_echeance(j + 50) where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '7. Offre acceptée : fin de mandat encore signalée',
      'obtenu', n || ' alerte', 'ok', n = 1);

    -- 8. Compromis signé il y a 22 jours : échéancier et ses tâches.
    update public.transactions set etape = 'compromis', compromis_le = j - 22
    where id = v_transaction;
    select count(*) into n from public.transactions_echeances
    where transaction_id = v_transaction and archived_at is null;
    verifs := verifs || jsonb_build_object('pas', '8. Compromis : échéancier créé',
      'obtenu', n || ' échéance(s)', 'ok', n = 4);
    select count(*) into n from public.taches t
    join public.transactions_echeances e on e.id = t.transaction_echeance_id
    where e.transaction_id = v_transaction and t.etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', '8. Compromis : une tâche par échéance',
      'obtenu', n || ' tâche(s)', 'ok', n = 4);
    select count(*) into n from public.mandats_a_echeance(j + 50) where mandat_id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', '8. Compromis : fin de mandat plus signalée',
      'obtenu', n || ' alerte', 'ok', n = 0);

    -- 9. Financement : accord de prêt.
    update public.transactions set etape = 'financement' where id = v_transaction;
    update public.transactions set etape = 'acte', accord_pret_le = j - 2 where id = v_transaction;
    select count(*) into n from public.transactions_echeances
    where transaction_id = v_transaction and nature = 'obtention_pret' and faite_le is not null;
    verifs := verifs || jsonb_build_object('pas', '9. Financement : obtention du prêt tenue',
      'obtenu', n || ' échéance', 'ok', n = 1);

    -- 10. Acte signé : mandat et bien vendus, veille client et ses huit tâches.
    update public.transactions set etape = 'honoraires', acte_le = j where id = v_transaction;
    select count(*) into n from public.mandats where id = v_mandat and etat = 'vendu';
    verifs := verifs || jsonb_build_object('pas', '10. Acte : mandat « vendu »',
      'obtenu', n || ' mandat', 'ok', n = 1);
    select count(*) into n from public.biens where id = v_bien and statut = 'vendu';
    verifs := verifs || jsonb_build_object('pas', '10. Acte : bien « Vendu »',
      'obtenu', n || ' bien', 'ok', n = 1);
    select count(*) into n from public.taches
    where contact_id in (v_vendeur, v_acquereur) and automatisation = 'acte_signe'
      and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', '10. Acte : avis, recommandation, nouvelles, anniversaire',
      'obtenu', n || ' tâche(s)', 'ok', n = 8);
    select count(*) into n from public.contacts
    where id in (v_vendeur, v_acquereur) and temperature = 'veille';
    verifs := verifs || jsonb_build_object('pas', '10. Acte : vendeur et acquéreur en veille client',
      'obtenu', n || ' contact(s)', 'ok', n = 2);
    select count(*) into n from public.taches
    where (compte_rendu_mandat_id = v_mandat
        or mandat_checklist_id in (select id from public.mandats_checklist where mandat_id = v_mandat))
      and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', '10. Acte : tâches du mandat closes',
      'obtenu', n || ' tâche(s) restante(s)', 'ok', n = 0);

    -- 11. Honoraires encaissés : la vente est close.
    update public.transactions set etat = 'vendue', honoraires_encaisses_le = j
    where id = v_transaction;
    select count(*) into n from public.transactions where id = v_transaction and etat = 'vendue';
    verifs := verifs || jsonb_build_object('pas', '11. Honoraires encaissés : vente « Vendue »',
      'obtenu', n || ' vente', 'ok', n = 1);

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
  perform set_config('immocrm.test_dossier', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_dossier')::jsonb)
  as r(pas text, obtenu text, ok boolean);
