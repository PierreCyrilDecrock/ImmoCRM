-- Test des listes de propositions (étape J.4, migration 0063) : motif de la vente, points
-- négatifs d'une visite, raison d'un refus, motif et origine d'un prix, prix effacé, ancienne
-- version du site (texte sans choix), anonymisation.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_vendeur uuid;
  v_acheteur uuid;
  v_bien uuid;
  v_projet uuid;
  v_achat uuid;
  v_propose uuid;
  v_tache uuid;
  v_visite uuid;
  v_mandat uuid;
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

  begin
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);
    set local role authenticated;

    insert into public.contacts (nom, telephones) values ('Testvendeurj4', '{06 39 98 00 71}')
      returning id into v_vendeur;
    insert into public.contacts (nom, telephones) values ('Testacheteurj4', '{06 39 98 00 72}')
      returning id into v_acheteur;
    insert into public.biens (type, categorie, adresse, ville, prix)
    values ('maison', 'ancien', '4 rue Testlistes', 'Villefictive', 300000) returning id into v_bien;

    -- 1. Le motif de la vente.
    insert into public.projets_vendeurs (contact_id, bien_id, etape)
    values (v_vendeur, v_bien, 'decouverte') returning id into v_projet;
    begin
      update public.projets_vendeurs set etape = 'estimation', echeance_souhaitee = j + 90
        where id = v_projet;
      texte := 'accepté';
    exception when check_violation then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Estimation sans motif', 'obtenu', texte,
      'ok', texte = 'refusé');
    update public.projets_vendeurs set etape = 'estimation', echeance_souhaitee = j + 90,
      motif_vente_choix = 'succession' where id = v_projet;
    select motif_vente_choix || ' « ' || motif_vente || ' »' into texte
      from public.projets_vendeurs where id = v_projet;
    verifs := verifs || jsonb_build_object('pas', 'Estimation avec un choix, sans précision',
      'obtenu', texte, 'ok', texte = 'succession «  »');
    begin
      update public.projets_vendeurs set motif_vente_choix = 'inconnu' where id = v_projet;
      texte := 'accepté';
    exception when check_violation then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Motif hors de la liste', 'obtenu', texte,
      'ok', texte = 'refusé');
    -- L'ancienne version du site n'envoie que le texte.
    update public.projets_vendeurs set motif_vente = 'Achat d’un autre bien' where id = v_projet;
    select motif_vente_choix || ' « ' || motif_vente || ' »' into texte
      from public.projets_vendeurs where id = v_projet;
    verifs := verifs || jsonb_build_object('pas', 'Ancien site : un raccourci devient le choix',
      'obtenu', texte, 'ok', texte = 'achat_autre_bien «  »');
    update public.projets_vendeurs set motif_vente_choix = null, motif_vente = 'Départ fictif'
      where id = v_projet;
    select motif_vente_choix || ' « ' || motif_vente || ' »' into texte
      from public.projets_vendeurs where id = v_projet;
    verifs := verifs || jsonb_build_object('pas', 'Ancien site : un autre texte reste en précision',
      'obtenu', texte, 'ok', texte = 'autre « Départ fictif »');
    select nouvelle ->> 'motif_vente_choix', count(*) over () into texte, n
      from public.historique where objet_id = v_projet and champ = 'motif_vente';
    verifs := verifs || jsonb_build_object('pas', 'Historique : le motif suit le choix, une ligne par jour',
      'obtenu', texte || ', ' || n || ' ligne', 'ok', texte = 'autre' and n = 1);

    -- 2. Le prix : origine et motif. Les lignes d'une même opération ont la même heure : elles
    -- sont espacées pour garder leur ordre.
    perform public.changer_prix_bien(v_bien, 290000, 'demande_vendeur', ' Accord fictif ');
    update public.projets_vendeurs set estimation_basse = 270000, estimation_haute = 290000,
      avis_remis_le = j where id = v_projet;
    select id into v_mandat from public.signer_mandat(v_projet, 'simple', j, 280000,
      p_numero => 'T-J4', p_date_debut => j, p_date_fin => j + 90);
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix, motif_prix, details)
    values (v_mandat, 'prix', j, 270000, 'retours_visites', 'Détail fictif');
    select string_agg(prix || ' ' || origine || ' ' || coalesce(motif, '-') || ' ' || motif_detail,
        ' ; ' order by prix desc) into texte
      from public.biens_prix where bien_id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'Prix : origine, motif et précision',
      'obtenu', texte, 'ok', texte = '300000 bien -  ; 290000 bien demande_vendeur Accord fictif ; '
        || '280000 mandat -  ; 270000 avenant retours_visites Détail fictif');
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix)
    values (v_mandat, 'prix', j, 265000);
    select coalesce(motif, '-') || motif_detail into texte from public.biens_prix
      where bien_id = v_bien and prix = 265000;
    verifs := verifs || jsonb_build_object('pas', 'Avenant sans motif : rien ne reste du précédent',
      'obtenu', texte, 'ok', texte = '-');
    begin
      insert into public.mandats_avenants (mandat_id, nature, date_avenant, details, motif_prix)
      values (v_mandat, 'autre', j, 'Essai fictif', 'autre');
      texte := 'accepté';
    exception when check_violation then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Motif de prix sur un avenant sans prix',
      'obtenu', texte, 'ok', texte = 'refusé');

    -- 3. Une correction n'est jamais une baisse, ni pour les nouveautés, ni pour les acquéreurs.
    insert into public.projets_acquereurs (contact_id, origine, etape, budget_max, types_biens,
      secteurs, financement)
    values (v_acheteur, 'appel', 'selection', 400000, '{maison}', '{Villefictive}', 'pret')
      returning id into v_achat;
    reset role;
    update public.biens_prix set created_at = now() - interval '20 days' - prix * interval '1 second'
      where bien_id = v_bien;
    update public.mandats set date_signature = j - 60, date_debut = j - 60 where id = v_mandat;
    set local role authenticated;
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix)
    values (v_mandat, 'prix', j, 350000);
    reset role;
    update public.biens_prix set created_at = now() - interval '2 hours'
      where bien_id = v_bien and prix = 350000;
    set local role authenticated;
    insert into public.biens_proposes (projet_acquereur_id, bien_id) values (v_achat, v_bien)
      returning id into v_propose;
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix, motif_prix)
    values (v_mandat, 'prix', j, 255000, 'correction_erreur');
    reset role;
    update public.biens_prix set created_at = now() - interval '1 hour'
      where bien_id = v_bien and prix = 255000;
    set local role authenticated;
    select count(*) into n from public.rapprochements_nouveaux(j) where bien_id = v_bien;
    select count(*) into m from public.acquereurs_correspondants(v_bien)
      where projet_acquereur_id = v_achat;
    select prix_propose || ', ' || (select count(*) from public.historique
        where objet_id = v_propose and champ = 'proposition') || ' ligne' into texte
      from public.biens_proposes where id = v_propose;
    verifs := verifs || jsonb_build_object('pas', 'Correction de 350 000 à 255 000 : pas une baisse',
      'obtenu', n || ' nouveauté, ' || m || ' acquéreur à reprendre ; proposé à ' || texte,
      'ok', n = 0 and m = 0 and texte = '255000, 1 ligne');
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix, motif_prix)
    values (v_mandat, 'prix', j, 250000, 'sans_offre');
    select string_agg(evenement || ' ' || ancien_prix || ' ' || prix_propose, ', ') into texte
      from public.rapprochements_nouveaux(j) where bien_id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'Vraie baisse ensuite : comparée au prix corrigé',
      'obtenu', texte, 'ok', texte = 'baisse 255000 255000');
    -- Un prix tapé trop bas, puis corrigé : l'erreur ne reste pas une baisse.
    reset role;
    update public.biens_prix set created_at = now() - interval '20 days' where bien_id = v_bien
      and prix = 250000;
    delete from public.biens_prix where bien_id = v_bien and prix in (350000, 255000);
    set local role authenticated;
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix)
    values (v_mandat, 'prix', j, 25000);
    reset role;
    update public.biens_prix set created_at = now() - interval '1 hour'
      where bien_id = v_bien and prix = 25000;
    set local role authenticated;
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix, motif_prix)
    values (v_mandat, 'prix', j, 251000, 'correction_erreur');
    select count(*) into n from public.rapprochements_nouveaux(j) where bien_id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'Prix tapé trop bas puis corrigé : aucune baisse',
      'obtenu', n || ' nouveauté', 'ok', n = 0);

    -- 4. Visite et refus.
    insert into public.taches (titre, categorie, echeance, heure, contact_id, bien_id, projet_acquereur_id)
    values ('Visite fictive', 'visite', j, '09:00', v_acheteur, v_bien, v_achat) returning id into v_tache;
    perform public.boucler_tache(p_id => v_tache, p_type => 'visite',
      p_visite_points_negatifs_choix => '{prix_trop_eleve,bruit}', p_visite_points_negatifs => 'Rue passante',
      p_reaction_bien => 'refuse', p_raison_refus_choix => '{bruit}', p_raison_refus => 'Rue passante',
      p_sans_prochaine_action => true);
    select id, array_to_string(visite_points_negatifs_choix, '+') || ' ' || visite_points_negatifs
      into v_visite, texte from public.activites
      where projet_acquereur_id = v_achat and type = 'visite';
    select reaction || ' ' || array_to_string(raison_refus_choix, '+') || ' ' || raison_refus into essai
      from public.biens_proposes where id = v_propose;
    verifs := verifs || jsonb_build_object('pas', 'Visite consignée : points négatifs et refus',
      'obtenu', texte || ' ; ' || essai, 'ok', texte = 'prix_trop_eleve+bruit Rue passante'
        and essai = 'refuse bruit Rue passante');
    select array_to_string(array(select jsonb_array_elements_text(nouvelle -> 'raison_refus_choix')), '+')
        || ' ' || origine into texte from public.historique
      where objet_id = v_propose and champ = 'reaction' order by change_le desc limit 1;
    verifs := verifs || jsonb_build_object('pas', 'Historique : le refus garde les choix',
      'obtenu', texte, 'ok', texte = 'bruit echange');
    select count(*) into n from public.taches where contact_id = v_acheteur and etat = 'a_faire'
      and automatisation_cle like 'visite_terminee:%:compte_rendu';
    verifs := verifs || jsonb_build_object('pas', 'Des points cochés closent la demande de compte rendu',
      'obtenu', n || ' demande restante', 'ok', n = 0);
    -- L'ancienne version du site change la réaction, ou le type de l'échange, sans connaître les choix.
    update public.biens_proposes set reaction = 'interesse', raison_refus = '' where id = v_propose;
    update public.activites set type = 'appel', visite_points_negatifs = '', visite_points_positifs = '',
      visite_interet = null, visite_suite = null where id = v_visite;
    select cardinality(p.raison_refus_choix) + cardinality(a.visite_points_negatifs_choix) into n
      from public.biens_proposes p, public.activites a where p.id = v_propose and a.id = v_visite;
    verifs := verifs || jsonb_build_object('pas', 'Ancien site : refus levé, visite devenue un appel',
      'obtenu', n || ' choix restant', 'ok', n = 0);
    update public.biens_proposes set reaction = 'refuse', raison_refus = 'Quartier' where id = v_propose;
    update public.activites set type = 'visite', visite_points_negatifs = 'Cuisine fictive'
      where id = v_visite;
    select array_to_string(p.raison_refus_choix, '+') || ' « ' || p.raison_refus || ' » ; '
        || array_to_string(a.visite_points_negatifs_choix, '+') || ' « ' || a.visite_points_negatifs || ' »'
      into texte from public.biens_proposes p, public.activites a
      where p.id = v_propose and a.id = v_visite;
    verifs := verifs || jsonb_build_object('pas', 'Ancien site : refus et visite en texte seul',
      'obtenu', texte, 'ok', texte = 'quartier «  » ; autre « Cuisine fictive »');
    begin
      update public.biens_proposes set raison_refus_choix = '{bruit,inconnu}' where id = v_propose;
      texte := 'accepté';
    exception when check_violation then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Raison hors de la liste', 'obtenu', texte,
      'ok', texte = 'refusé');

    -- 5. Prix effacé d'un bien (ligne 56).
    insert into public.biens (type, adresse, ville, prix)
    values ('maison', '5 rue Testlistes', 'Villefictive', 200000) returning id into v_bien;
    update public.biens set prix = 190000 where id = v_bien;
    update public.biens set prix = null where id = v_bien;
    update public.biens set prix = 195000 where id = v_bien;
    select count(*), string_agg(ancienne::text || ' > ' || nouvelle::text || ' ' || genre, ', ')
      into n, texte from public.historique where objet_id = v_bien and champ = 'prix';
    select count(*) into m from public.biens_prix where bien_id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'Prix effacé : noté une fois ; biens_prix garde les trois prix',
      'obtenu', texte || ' ; ' || m || ' prix',
      'ok', n = 1 and m = 3 and texte = '190000 > null evenement');

    -- 6. Anonymisation : les précisions partent, les choix restent, sauf le motif de la vente.
    insert into public.projets_vendeurs (contact_id, bien_id, etape, echeance_souhaitee,
      motif_vente_choix, motif_vente)
    values (v_acheteur, v_bien, 'estimation', j + 90, 'separation', 'Secret motif')
      returning id into v_projet;
    perform public.changer_prix_bien(v_bien, 180000, 'autre', 'Secret prix');
    update public.biens_proposes set raison_refus_choix = '{bruit}', raison_refus = 'Secret refus'
      where id = v_propose;
    update public.activites set visite_points_negatifs_choix = '{bruit}',
      visite_points_negatifs = 'Secret visite' where id = v_visite;
    perform public.anonymiser_contact(v_acheteur);
    select v.motif_vente_choix || ' « ' || v.motif_vente || ' » ; ' || array_to_string(p.raison_refus_choix, '+')
        || p.raison_refus || ' ; ' || array_to_string(a.visite_points_negatifs_choix, '+')
        || a.visite_points_negatifs || ' ; ' || h.motif || h.motif_detail into texte
      from public.projets_vendeurs v, public.biens_proposes p, public.activites a, public.biens_prix h
      where v.id = v_projet and p.id = v_propose and a.id = v_visite
        and h.bien_id = v_bien and h.prix = 180000;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : précisions effacées, « Autre » pour le motif',
      'obtenu', texte, 'ok', texte = 'autre «  » ; bruit ; bruit ; autre');
    select count(*) filter (where h::text ilike '%secret%' or h::text like '%separation%'),
        count(*) filter (where nouvelle -> 'raison_refus_choix' = '["bruit"]') into n, m
      from public.historique h where contact_id = v_acheteur;
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : l''historique suit',
      'obtenu', n || ' texte restant, ' || m || ' refus gardés', 'ok', n = 0 and m > 0);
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
  perform set_config('immocrm.test_listes', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_listes')::jsonb)
  as r (pas text, obtenu text, ok boolean);
