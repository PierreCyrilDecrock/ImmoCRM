-- Étape 4.6 : fiches inactives, anonymisation, usage de Supabase et résumé du matin, rejoués
-- dans la base.
--
-- Mode d'emploi : sur le PROJET DE TEST seulement, coller tout ce fichier dans l'éditeur SQL
-- de Supabase (SQL Editor), cliquer sur « Run », lire le tableau affiché. Résultat attendu :
-- « OK » sur chaque ligne.
--
-- Le test ne laisse aucune trace : tout ce qu'il crée est annulé à la fin, qu'il réussisse
-- ou non. Il se met à la place du compte connecté (le premier compte du projet) et suit deux
-- fiches fictives :
--   - « Octave Testancien », prospect sans échange depuis 2022 (une estimation au journal,
--     une relance oubliée) : il paraît dans les fiches inactives, puis est anonymisé ;
--   - « Rose Testcliente », acquéreuse d'une vente en cours, et « Maître Testnotaire », son
--     notaire, sans échange depuis 2022 : il paraît à part (client ayant une vente), et
--     leur anonymisation est refusée.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_prospect uuid;
  v_cliente uuid;
  v_notaire uuid;
  v_transaction uuid;
  v_tache uuid;
  v_vendeur uuid;
  v_bien uuid;
  v_pa uuid;
  v_pv uuid;
  v_mandat uuid;
  v_offre uuid;
  jeton text;
  resume jsonb;
  n integer;
  t text;
  avant_activites integer;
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

    -- 1. Un prospect fictif dont le dernier échange date de septembre 2022.
    insert into public.contacts (prenom, nom, telephones, courriels, adresse, code_postal, ville,
      notes, roles, source, source_detail, temperature, collecte_date, collecte_origine)
    values ('Octave', 'Testancien', '{06 39 98 99 01}', '{octave.testancien@example.invalid}',
      '1 rue des Essais', '00000', 'Villefictive', 'Projet de vente un jour (fictif).',
      '{vendeur}', 'boitage', 'Boîtage de printemps (fictif)', 'froid', date '2022-06-01',
      'Rencontre fictive')
    returning id into v_prospect;
    insert into public.activites (type, compte_rendu, date_activite, contact_id)
    values ('estimation', 'Maison estimée 250 k€ (fictif).', date '2022-09-01', v_prospect);
    insert into public.taches (titre, motif, categorie, echeance, contact_id)
    values ('Rappeler Octave Testancien', 'Voir s''il vend (fictif).', 'relance',
      date '2022-12-01', v_prospect);

    select count(*) into n from public.fiches_inactives((j - interval '36 months')::date, 500) f
    where f.id = v_prospect and f.ventes = 0 and f.dernier_contact_le = date '2022-09-01';
    verifs := verifs || jsonb_build_object('pas', '1. Prospect inactif depuis plus de 3 ans listé',
      'obtenu', n || ' fiche', 'ok', n = 1);

    select count(*) into n from public.fiches_inactives((j - interval '60 months')::date, 500) f
    where f.id = v_prospect;
    verifs := verifs || jsonb_build_object('pas', '1. Absent avec une durée de 5 ans',
      'obtenu', n || ' fiche', 'ok', n = 0);

    -- 2. Une vente en cours : ses clients sont traités à part, jamais anonymisés.
    insert into public.contacts (prenom, nom, telephones, roles, source, temperature)
    values ('Rose', 'Testcliente', '{06 39 98 99 02}', '{acquereur}', 'demande_entrante',
      'chaud')
    returning id into v_cliente;
    insert into public.contacts (civilite, prenom, nom, roles, collecte_date)
    values ('m', 'Maître', 'Testnotaire', '{notaire}', date '2022-01-15')
    returning id into v_notaire;
    insert into public.contacts (prenom, nom, roles, source, temperature)
    values ('Paul', 'Testvendeur', '{vendeur}', 'pige', 'chaud')
    returning id into v_vendeur;
    insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces)
    values ('2 rue des Essais', '00000', 'Villefictive', 'maison', 'ancien', 90, 4)
    returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id)
    values (v_vendeur, v_bien) returning id into v_pv;
    update public.projets_vendeurs
    set etape = 'suivi', motif_vente = 'Mutation', echeance_souhaitee = j + 90,
      estimation_basse = 240000, estimation_haute = 255000, estimation_le = j - 31,
      avis_remis_le = j - 31
    where id = v_pv;
    select id into v_mandat from public.signer_mandat(v_pv, 'simple', j - 30, 250000,
      'T-4601', j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 10000, null,
      'vendeur', false, false, '');
    insert into public.projets_acquereurs (contact_id, etape, origine, types_biens,
      secteurs, budget_min, budget_max, surface_min, pieces_min, financement)
    values (v_cliente, 'qualification', 'portail', '{maison}', '{Villefictive}', 220000,
      260000, 80, 3, 'pret')
    returning id into v_pa;
    insert into public.biens_proposes (projet_acquereur_id, bien_id) values (v_pa, v_bien);
    update public.projets_acquereurs set etape = 'visites' where id = v_pa;
    select id into v_tache from public.planifier_visite(v_pa, v_bien, j, '09:00');
    perform public.boucler_tache(v_tache, 'visite', null, '', null, null, null, 'relance',
      null, null, '', null, false, 'Jardin', 'Cuisine', 'fort', 'offre', 'interesse');
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_pa, v_bien, 245000, j) returning id into v_offre;
    select id into v_transaction from public.accepter_offre(v_offre, j);
    update public.transactions set notaire_acquereur_id = v_notaire where id = v_transaction;

    select count(*) into n from public.fiches_inactives((j - interval '36 months')::date, 500) f
    where f.id = v_notaire and f.ventes = 1 and f.vente_en_cours;
    verifs := verifs || jsonb_build_object('pas', '2. Notaire inactif d''une vente : listé à part',
      'obtenu', n || ' fiche', 'ok', n = 1);

    begin
      perform public.anonymiser_contact(v_notaire);
      t := 'anonymisée';
    exception when others then
      get stacked diagnostics t = message_text;
    end;
    verifs := verifs || jsonb_build_object('pas', '2. Anonymisation refusée (vente en cours)',
      'obtenu', t, 'ok', t like 'Cette fiche a une vente en cours%');

    begin
      perform public.anonymiser_contact(v_cliente);
      t := 'anonymisée';
    exception when others then
      get stacked diagnostics t = message_text;
    end;
    verifs := verifs || jsonb_build_object('pas', '2. Acquéreuse : anonymisation refusée',
      'obtenu', t, 'ok', t like 'Cette fiche a une vente en cours%');

    -- 3. Anonymiser le prospect : données personnelles effacées, statistiques gardées.
    select count(*) into avant_activites from public.activites where contact_id = v_prospect;
    perform public.anonymiser_contact(v_prospect);

    select count(*) into n from public.contacts
    where id = v_prospect and nom = 'Fiche anonymisée' and prenom = '' and telephones = '{}'
      and courriels = '{}' and adresse = '' and ville = '' and notes = '' and source_detail = ''
      and collecte_origine = '' and anonymise_le is not null and archived_at is not null;
    verifs := verifs || jsonb_build_object('pas', '3. Identité et coordonnées effacées',
      'obtenu', n || ' fiche', 'ok', n = 1);

    select count(*) into n from public.contacts
    where id = v_prospect and source = 'boitage' and roles = '{vendeur}'
      and temperature = 'froid' and collecte_date = date '2022-06-01'
      and dernier_contact_le = date '2022-09-01';
    verifs := verifs || jsonb_build_object('pas', '3. Source, rôle, température et dates gardés',
      'obtenu', n || ' fiche', 'ok', n = 1);

    select count(*) into n from public.activites
    where contact_id = v_prospect and type = 'estimation' and compte_rendu = ''
      and date_activite = date '2022-09-01';
    verifs := verifs || jsonb_build_object('pas', '3. Journal gardé (type, date), compte rendu effacé',
      'obtenu', n || ' / ' || avant_activites || ' activité(s)', 'ok', n = avant_activites and n = 1);

    select count(*) into n from public.taches
    where contact_id = v_prospect and etat = 'annulee' and motif = ''
      and titre not like '%Testancien%';
    verifs := verifs || jsonb_build_object('pas', '3. Relance oubliée annulée, titre effacé',
      'obtenu', n || ' tâche', 'ok', n = 1);

    select count(*) into n from public.contacts
    where id = v_prospect and recherche like '%testancien%';
    verifs := verifs || jsonb_build_object('pas', '3. Le nom ne se retrouve plus par la recherche',
      'obtenu', n || ' fiche', 'ok', n = 0);

    select count(*) into n from public.fiches_inactives((j - interval '36 months')::date, 500) f
    where f.id = v_prospect;
    verifs := verifs || jsonb_build_object('pas', '3. Fiche anonymisée sortie de la liste',
      'obtenu', n || ' fiche', 'ok', n = 0);

    -- 4. Usage de Supabase : lisible par le compte connecté.
    select count(*) into n from public.usage_supabase() u where u.base_octets > 0;
    verifs := verifs || jsonb_build_object('pas', '4. Taille de la base lisible',
      'obtenu', n || ' ligne', 'ok', n = 1);

    -- 5. Rappel du matin : le compte ne lit pas le résumé lui-même.
    begin
      perform public.preparer_rappel_matin(repeat('a', 64));
      t := 'autorisé';
    exception when insufficient_privilege then
      t := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', '5. Résumé du matin interdit au compte connecté',
      'obtenu', t, 'ok', t = 'refusé');

    insert into public.rappel_matin (actif, heure) values (true, '07:30')
    on conflict (user_id) do update set actif = true;
    insert into public.taches (titre, categorie, echeance, heure)
    values ('Rendez-vous de test (fictif)', 'rendez_vous', j, '10:00');

    -- 6. La fonction d'envoi, avec un jeton tiré comme par la tâche planifiée.
    reset role;
    jeton := encode(extensions.gen_random_bytes(32), 'hex');
    insert into prive.rappel_matin_jetons (jeton, user_id, essai) values (jeton, compte, true);
    resume := public.preparer_rappel_matin(jeton);
    verifs := verifs || jsonb_build_object('pas', '6. Résumé du matin lu avec le jeton',
      'obtenu', coalesce(resume ->> 'relances', 'rien') || ' relance(s), '
        || coalesce(jsonb_array_length(resume -> 'rendez_vous'), 0) || ' rendez-vous, '
        || coalesce(resume ->> 'alertes_urgentes', '?') || ' alerte(s) urgente(s)',
      'ok', resume is not null
        and resume -> 'rendez_vous' @> '[{"heure": "10:00", "categorie": "rendez_vous"}]');
    verifs := verifs || jsonb_build_object('pas', '6. Aucun titre ni nom dans le résumé',
      'obtenu', case when (resume - 'destinataire')::text ~ '(fictif|Test)'
        then 'un titre ou un nom paraît' else 'rien de confidentiel' end,
      'ok', (resume - 'destinataire')::text !~ '(fictif|Test)');
    verifs := verifs || jsonb_build_object('pas', '6. Jeton à usage unique',
      'obtenu', coalesce(public.preparer_rappel_matin(jeton)::text, 'refusé'),
      'ok', public.preparer_rappel_matin(jeton) is null);
    perform public.noter_rappel_matin(jeton, '');
    select count(*) into n from public.rappel_matin where user_id = compte and derniere_erreur = '';
    verifs := verifs || jsonb_build_object('pas', '6. Résultat de l''envoi noté',
      'obtenu', n || ' ligne', 'ok', n = 1);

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
  perform set_config('immocrm.test_inactives', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_inactives')::jsonb)
  as r(pas text, obtenu text, ok boolean);
