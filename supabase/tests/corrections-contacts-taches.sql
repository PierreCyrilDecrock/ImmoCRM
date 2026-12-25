-- Test des migrations 0057 à 0059 (corrections sur les contacts et les tâches) : dernier échange
-- sans les notes, série rouverte, fiche archivée.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_note uuid;
  v_archive uuid;
  v_autre uuid;
  v_double uuid;
  v_bien uuid;
  v_pv uuid;
  v_mandat uuid;
  v_tache uuid;
  v_suivante uuid;
  v_troisieme uuid;
  v_faite uuid;
  v_temoin uuid;
  n integer;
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

    -- 0057 : une note n'est pas un échange.
    insert into public.contacts (nom, telephones, source)
    values ('Testnote', '{06 00 00 00 57}', 'pige') returning id into v_note;
    insert into public.activites (type, compte_rendu, contact_id)
    values ('note', 'Note fictive', v_note);
    select count(*) into n from public.dernieres_activites(array[v_note]);
    verifs := verifs || jsonb_build_object('pas', 'Une note seule : aucun échange',
      'obtenu', n || ' ligne(s)', 'ok', n = 0);
    insert into public.activites (type, compte_rendu, contact_id, date_activite)
    values ('appel', 'Appel fictif', v_note, j - 3);
    select type into texte from public.dernieres_activites(array[v_note]);
    verifs := verifs || jsonb_build_object('pas', 'Un appel puis une note : l''appel',
      'obtenu', texte, 'ok', texte = 'appel');

    -- 0058 : rouvrir une occurrence retire les suivantes. Les dates de création et de clôture
    -- sont écartées à la main : ici tout se passe dans une seule transaction.
    insert into public.taches (titre, categorie, echeance, recurrence, recurrence_ancre)
    values ('Série témoin fictive', 'relance', j, 'mois', j) returning id into v_temoin;
    update public.taches set created_at = now() - interval '9 days' where id = v_temoin;

    insert into public.taches (titre, categorie, echeance, recurrence, recurrence_ancre)
    values ('Série fictive', 'relance', j, 'mois', j) returning id into v_tache;
    update public.taches set created_at = now() - interval '8 days' where id = v_tache;
    select id into v_suivante from public.cloturer_tache(v_tache, 'faite', j + 31, 1);
    update public.taches set cloturee_le = now() - interval '2 days' where id = v_tache;
    update public.taches set created_at = now() - interval '2 days' where id = v_suivante;
    select id into v_troisieme from public.cloturer_tache(v_suivante, 'faite', j + 62, 2);
    update public.taches set cloturee_le = now() - interval '1 day' where id = v_suivante;
    update public.taches set created_at = now() - interval '1 day' where id = v_troisieme;
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select etat into texte from public.taches where id = v_troisieme;
    verifs := verifs || jsonb_build_object('pas', 'Série rouverte : l''occurrence à venir retirée',
      'obtenu', texte, 'ok', texte = 'annulee');
    select etat into texte from public.taches where id = v_suivante;
    verifs := verifs || jsonb_build_object('pas', 'Série rouverte : l''occurrence faite gardée',
      'obtenu', texte, 'ok', texte = 'faite');
    select etat into texte from public.taches where id = v_temoin;
    verifs := verifs || jsonb_build_object('pas', 'Série rouverte : les autres séries intactes',
      'obtenu', texte, 'ok', texte = 'a_faire');

    -- La suivante dont on a changé la date (la série repart d'elle) est retirée aussi.
    insert into public.taches (titre, categorie, echeance, recurrence, recurrence_ancre)
    values ('Autre série fictive', 'relance', j, 'semaine', j) returning id into v_tache;
    update public.taches set created_at = now() - interval '7 days' where id = v_tache;
    select id into v_suivante from public.cloturer_tache(v_tache, 'annulee', j + 7, 1);
    update public.taches set cloturee_le = now() - interval '3 days' where id = v_tache;
    update public.taches
    set created_at = now() - interval '3 days', echeance = j + 9, recurrence_ancre = j + 9,
      recurrence_rang = 0
    where id = v_suivante;
    update public.taches set etat = 'a_faire', cloturee_le = null where id = v_tache;
    select etat into texte from public.taches where id = v_suivante;
    verifs := verifs || jsonb_build_object('pas', 'Série rouverte : suivante redatée retirée',
      'obtenu', texte, 'ok', texte = 'annulee');

    -- 0059 : archiver une fiche annule ce qui restait à faire.
    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Vera', 'Testarchivee', '{06 00 00 00 58}', '{vendeur}', 'pige')
    returning id into v_archive;
    insert into public.contacts (nom, telephones, source)
    values ('Testautre', '{06 00 00 00 59}', 'pige') returning id into v_autre;
    insert into public.biens (adresse, code_postal, ville, type, prix)
    values ('59 rue des Essais', '69600', 'Oullins', 'maison', 250000) returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente,
      echeance_souhaitee, estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (v_archive, v_bien, 'suivi', 'Mutation', j + 90, 240000, 260000, j, j)
    returning id into v_pv;
    select id into v_mandat from public.signer_mandat(v_pv, 'exclusif', j - 30, 250000,
      'T-0059', j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 12000, null,
      'vendeur', true, false, 'Note de mandat fictive');
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Rappeler (fictif)', 'relance', j, v_archive) returning id into v_tache;
    insert into public.taches (titre, categorie, echeance, contact_id, recurrence,
      recurrence_ancre)
    values ('Nouvelles (fictif)', 'relance', j, v_archive, 'mois', j)
    returning id into v_suivante;
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Déjà faite (fictif)', 'relance', j, v_archive) returning id into v_faite;
    perform public.cloturer_tache(v_faite, 'faite');
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Autre fiche (fictif)', 'relance', j, v_autre) returning id into v_temoin;

    update public.contacts set archived_at = now() where id = v_archive;
    select count(*) into n from public.taches
    where contact_id = v_archive and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Fiche archivée : plus rien à faire',
      'obtenu', n || ' tâche(s)', 'ok', n = 0);
    select count(*) into n from public.taches
    where id in (v_tache, v_suivante) and etat = 'annulee';
    verifs := verifs || jsonb_build_object('pas', 'Fiche archivée : tâches annulées, pas effacées',
      'obtenu', n || ' annulée(s)', 'ok', n = 2);
    select etat into texte from public.taches where id = v_faite;
    verifs := verifs || jsonb_build_object('pas', 'Fiche archivée : la tâche faite reste faite',
      'obtenu', texte, 'ok', texte = 'faite');
    select etat into texte from public.taches where id = v_temoin;
    verifs := verifs || jsonb_build_object('pas', 'Fiche archivée : les autres fiches intactes',
      'obtenu', texte, 'ok', texte = 'a_faire');

    update public.contacts set archived_at = null where id = v_archive;
    select count(*) into n from public.taches
    where compte_rendu_mandat_id = v_mandat and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Fiche restaurée : compte rendu reprévu',
      'obtenu', n || ' tâche(s)', 'ok', n = 1);
    select count(*) into n from public.taches where id = v_tache and etat = 'annulee';
    verifs := verifs || jsonb_build_object('pas', 'Fiche restaurée : le reste reste annulé',
      'obtenu', n || ' annulée', 'ok', n = 1);

    -- La fusion déplace les tâches avant d'archiver la fiche absorbée : elles restent à faire.
    insert into public.contacts (nom, telephones, source)
    values ('Testdouble', '{06 00 00 00 60}', 'pige') returning id into v_double;
    insert into public.taches (titre, categorie, echeance, contact_id)
    values ('Du double (fictif)', 'relance', j, v_double) returning id into v_tache;
    perform public.fusionner_contacts(v_autre, v_double,
      (select to_jsonb(c) from public.contacts c where c.id = v_autre));
    select etat into texte from public.taches where id = v_tache and contact_id = v_autre;
    verifs := verifs || jsonb_build_object('pas', 'Fusion : la tâche suit la fiche gardée',
      'obtenu', coalesce(texte, 'absente'), 'ok', texte is not distinct from 'a_faire');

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
