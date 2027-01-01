-- Test de la vie privée (étape J.12, migration 0066) : après une suppression définitive, une
-- anonymisation ou une fusion suivie de l'une des deux, le nom et les textes d'une personne
-- ne se retrouvent dans AUCUNE table.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives et tout est annulé à la fin du scénario.
-- Résultat attendu : « OK » sur chaque ligne.
--
-- Chaque texte du dossier fictif porte le repère « Zorglub ». La recherche lit toutes les
-- colonnes de toutes les tables, celles qui seront ajoutées plus tard comprises.

-- Les tables où le repère (ou un identifiant) se retrouve encore, avec le nombre de lignes.
create or replace function pg_temp.traces(p_repere text)
returns text
language plpgsql
as $$
declare
  t text;
  n integer;
  resultat text := '';
begin
  for t in
    select c.relname from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1
  loop
    execute format('select count(*) from public.%I x where to_jsonb(x)::text ilike $1', t)
      into n using '%' || p_repere || '%';
    if n > 0 then
      resultat := resultat || t || ' ' || n || ', ';
    end if;
  end loop;
  return coalesce(nullif(rtrim(resultat, ', '), ''), 'aucune trace');
end;
$$;

-- Un dossier complet, vendeur et acquéreur, dont chaque texte porte le repère. Renvoie la fiche.
create or replace function pg_temp.dossier(p_numero text)
returns uuid
language plpgsql
as $$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  v_personne uuid;
  v_double uuid;
  v_autre uuid;
  v_bien uuid;
  v_bien2 uuid;
  v_vente uuid;
  v_achat uuid;
  v_mandat uuid;
  v_mandat2 uuid;
  v_projet2 uuid;
  v_offre uuid;
  v_transaction uuid;
  v_tache uuid;
  v_campagne uuid;
  v_annonce uuid;
begin
  insert into public.contacts (prenom, nom, telephones, courriels, adresse, code_postal, ville,
    notes, roles, etiquettes, source, source_detail, temperature, collecte_origine)
  values ('Zorglub', 'Zorglub', '{06 39 98 12 12}', '{zorglub@exemple.invalid}', '1 rue Zorglub',
    '00000', 'Zorglub', 'Zorglub', '{vendeur,acquereur}', '{Zorglub}', 'pige', 'Zorglub', 'froid',
    'Zorglub')
  returning id into v_personne;
  update public.contacts set accord_appel = 'oui', accord_appel_date = j,
    accord_appel_preuve = 'Zorglub' where id = v_personne;
  update public.contacts set accord_appel = 'inconnu', accord_appel_date = null,
    accord_appel_preuve = '', temperature = 'chaud' where id = v_personne;
  insert into public.appels_sans_accord (contact_id, motif, detail, telephone)
  values (v_personne, 'autre', 'Zorglub', '06 39 98 12 12');
  -- Une autre personne, recommandée par la première : son historique garde l'identifiant.
  insert into public.contacts (nom, recommande_par_id) values ('Autrui fictif', v_personne)
  returning id into v_autre;

  -- Côté vente.
  insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces, prix)
  values (p_numero || ' rue des Essais', '00000', 'Villefictive', 'maison', 'ancien', 90, 4, 260000)
  returning id into v_bien;
  insert into public.biens_proprietaires (bien_id, contact_id) values (v_bien, v_personne);
  insert into public.projets_vendeurs (contact_id, bien_id, notes, motif_vente, agences_consultees)
  values (v_personne, v_bien, 'Zorglub', 'Zorglub', 'Zorglub') returning id into v_vente;
  perform public.changer_prix_bien(v_bien, 258000, 'autre', 'Zorglub');
  update public.projets_vendeurs set agences_consultees = 'Encore Zorglub', etape = 'suivi',
    echeance_souhaitee = j + 90, estimation_basse = 240000, estimation_haute = 255000,
    estimation_le = j - 31, avis_remis_le = j - 31 where id = v_vente;
  perform public.sortir_projet_vendeur(v_vente, 'perdu', null, 'autre', 'Zorglub');
  update public.projets_vendeurs set etat = 'actif', motif_perte = null, motif_perte_detail = ''
    where id = v_vente;
  select id into v_mandat from public.signer_mandat(v_vente, 'simple', j - 30, 250000,
    'T-' || p_numero, j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 10000,
    null, 'vendeur', false, false, 'Zorglub');
  insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix, details, motif_prix)
  values (v_mandat, 'prix', j, 240000, 'Zorglub', 'demande_vendeur');
  insert into public.mandats_checklist (mandat_id, libelle, detail, rang)
  values (v_mandat, 'Clés chez Zorglub', 'Zorglub', 90);
  update public.mandats_checklist set note = 'Zorglub' where mandat_id = v_mandat;
  perform public.envoyer_compte_rendu_vendeur(v_mandat, 'courriel', 'Bonjour Zorglub', j - 10, 0);

  -- Tâches et échanges : reliés à la personne, puis reliés seulement à son projet.
  insert into public.taches (titre, motif, lieu, categorie, echeance, contact_id, projet_vendeur_id)
  values ('Rappeler Zorglub', 'Zorglub', 'Zorglub', 'relance', j + 2, v_personne, v_vente)
  returning id into v_tache;
  insert into public.trajets (trajet_le, distance, motif, tache_id) values (j, 12, 'Zorglub', v_tache);
  insert into public.activites (type, compte_rendu, contact_id) values ('appel', 'Zorglub', v_personne);
  insert into public.taches (titre, motif, lieu, categorie, echeance, projet_vendeur_id)
  values ('Dossier Zorglub', 'Zorglub', 'Zorglub', 'relance', j + 3, v_vente)
  returning id into v_tache;
  insert into public.trajets (trajet_le, distance, motif, tache_id) values (j, 12, 'Zorglub', v_tache);
  insert into public.activites (type, compte_rendu, bien_id, projet_vendeur_id)
  values ('note', 'Zorglub', v_bien, v_vente);

  -- Pige.
  insert into public.annonces_pige (adresse, ville, lien, notes, contact_id, prix)
  values ('1 rue Zorglub', 'Villefictive', 'https://exemple.invalid/zorglub', 'Zorglub', v_personne, 250000)
  returning id into v_annonce;
  perform public.pige_noter_appel(v_annonce, 'a_rappeler', j + 4, 'Zorglub');

  -- Côté achat, sur le bien d'un autre : sélection, visite, offre à deux tours, vente annulée.
  insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces)
  values (p_numero || ' avenue des Essais', '00000', 'Villefictive', 'maison', 'ancien', 90, 4)
  returning id into v_bien2;
  insert into public.projets_vendeurs (contact_id, bien_id, motif_vente)
  values (v_autre, v_bien2, 'Mutation') returning id into v_projet2;
  update public.projets_vendeurs set etape = 'suivi', echeance_souhaitee = j + 90,
    estimation_basse = 240000, estimation_haute = 255000, estimation_le = j - 31,
    avis_remis_le = j - 31 where id = v_projet2;
  select id into v_mandat2 from public.signer_mandat(v_projet2, 'simple', j - 30, 250000,
    'U-' || p_numero, j - 30, 3::smallint, ((j - 30) + interval '3 months')::date, false, 10000,
    null, 'vendeur', false, false, '');
  insert into public.projets_acquereurs (contact_id, etape, origine, types_biens, secteurs,
    budget_min, budget_max, surface_min, pieces_min, financement, notes, criteres_indispensables,
    criteres_souhaites)
  values (v_personne, 'qualification', 'portail', '{maison}', '{Villefictive}', 220000, 260000,
    80, 3, 'pret', 'Zorglub', 'Zorglub', 'Zorglub')
  returning id into v_achat;
  insert into public.biens_proposes (projet_acquereur_id, bien_id) values (v_achat, v_bien2);
  update public.projets_acquereurs set etape = 'visites' where id = v_achat;
  select id into v_tache from public.planifier_visite(v_achat, v_bien2, j, '09:00');
  update public.taches set motif = 'Zorglub', lieu = 'Zorglub' where id = v_tache;
  perform public.boucler_tache(p_id => v_tache, p_type => 'visite', p_compte_rendu => 'Zorglub',
    p_sans_prochaine_action => true, p_visite_points_positifs => 'Zorglub',
    p_visite_points_negatifs => 'Zorglub', p_visite_interet => 'faible',
    p_visite_suite => 'reflexion', p_reaction_bien => 'refuse', p_raison_refus => 'Zorglub',
    p_visite_points_negatifs_choix => '{autre}', p_raison_refus_choix => '{autre}');
  insert into public.taches (titre, motif, categorie, echeance, projet_acquereur_id)
  values ('Banque de Zorglub', 'Zorglub', 'relance', j + 3, v_achat);
  insert into public.activites (type, compte_rendu, projet_acquereur_id)
  values ('document', 'Zorglub', v_achat);
  insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le, conditions, details)
  values (v_achat, v_bien2, 240000, j, 'Zorglub', 'Zorglub') returning id into v_offre;
  insert into public.offres_tours (offre_id, auteur, montant, tour_le, conditions, details)
  values (v_offre, 'vendeur', 246000, j, 'Zorglub', 'Zorglub');
  select id into v_transaction from public.accepter_offre(v_offre, j);
  update public.transactions set notes = 'Zorglub', vigilance_fonds_note = 'Zorglub',
    vigilance_fonds_le = j where id = v_transaction;
  insert into public.transactions_pieces (transaction_id, libelle, detail, rang)
  values (v_transaction, 'Jugement Zorglub', 'Zorglub', 90);
  update public.transactions_pieces set note = 'Zorglub' where transaction_id = v_transaction;
  insert into public.transactions_echeances (transaction_id, nature, libelle, echeance_le, note)
  values (v_transaction, 'condition_suspensive', 'Vente de la maison Zorglub', j + 5, 'Zorglub');
  update public.transactions set etat = 'annulee', annulee_le = j, motif_annulation = 'autre',
    motif_annulation_detail = 'Zorglub' where id = v_transaction;

  return v_personne;
end;
$$;

do $test$
declare
  compte uuid;
  v_personne uuid;
  v_garde uuid;
  v_avant text;
  v_texte text;
  v_nb integer;
  v_cas text;
  verifs jsonb := '[]'::jsonb;
  erreur text;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : le test a besoin du compte de connexion.';
  end if;

  foreach v_cas in array array['Suppression', 'Anonymisation', 'Fusion puis suppression',
    'Fusion puis anonymisation'] loop
    begin
      perform set_config('request.jwt.claims',
        json_build_object('role', 'authenticated', 'sub', compte)::text, true);
      set local role authenticated;
      v_personne := pg_temp.dossier('12');
      v_garde := v_personne;
      v_avant := pg_temp.traces('zorglub');
      verifs := verifs || jsonb_build_object('pas', v_cas || ' : le repère est partout avant',
        'obtenu', v_avant, 'ok', array_length(string_to_array(v_avant, ', '), 1) >= 19);

      if v_cas like 'Fusion%' then
        insert into public.contacts (nom, notes, temperature)
        values ('Zorglub le second', 'Zorglub', 'tiede') returning id into v_garde;
        perform public.fusionner_contacts(v_garde, v_personne,
          (select to_jsonb(c) from public.contacts c where id = v_garde));
        select count(*) into v_nb from public.historique where contact_id = v_personne;
        select count(*) into v_texte from public.historique where contact_id = v_garde;
        verifs := verifs || jsonb_build_object('pas', v_cas || ' : tout l''historique suit la fiche gardée',
          'obtenu', v_nb || ' reste, ' || v_texte || ' suivent', 'ok', v_nb = 0 and v_texte::int > 20);
      end if;

      if v_cas like '%uppression' then
        perform public.supprimer_contact_definitivement(v_garde);
      else
        perform public.anonymiser_contact(v_garde);
      end if;

      v_texte := pg_temp.traces('zorglub');
      verifs := verifs || jsonb_build_object('pas', v_cas || ' : nom et textes dans toutes les tables',
        'obtenu', v_texte, 'ok', v_texte = 'aucune trace');
      v_texte := pg_temp.traces('06 39 98 12 12');
      verifs := verifs || jsonb_build_object('pas', v_cas || ' : téléphone dans toutes les tables',
        'obtenu', v_texte, 'ok', v_texte = 'aucune trace');
      if v_cas like '%uppression' then
        v_texte := pg_temp.traces(v_personne::text) || ' / ' || pg_temp.traces(v_garde::text);
        verifs := verifs || jsonb_build_object('pas', v_cas || ' : identifiant dans toutes les tables',
          'obtenu', v_texte, 'ok', v_texte = 'aucune trace / aucune trace');
      else
        select count(*) into v_nb from public.historique
          where contact_id = v_garde and champ in ('etape', 'temperature', 'sortie');
        verifs := verifs || jsonb_build_object('pas', v_cas || ' : étapes, températures et pertes gardées',
          'obtenu', v_nb || ' lignes', 'ok', v_nb >= 6);
      end if;
      raise exception using errcode = 'IC999', message = 'annulation du test';
    exception
      when sqlstate 'IC999' then null;
      when others then
        get stacked diagnostics erreur = message_text;
        verifs := verifs || jsonb_build_object('pas', v_cas || ' : arrêt du scénario', 'obtenu', erreur,
          'ok', false);
    end;
    reset role;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.test_vie_privee', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_vie_privee')::jsonb)
  as r(pas text, obtenu text, ok boolean);
