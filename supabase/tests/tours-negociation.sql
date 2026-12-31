-- Test des tours de négociation d'une offre (étape J.5, migration 0064) : ordre et auteurs,
-- correction du jour, réponse définitive, acceptation au dernier montant, ancienne version du
-- site, anonymisation, suppression.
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
  v_bien2 uuid;
  v_projet uuid;
  v_achat uuid;
  v_offre uuid;
  v_simple uuid;
  v_ancien uuid;
  v_refus uuid;
  v_tour uuid;
  v_vente uuid;
  n integer;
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

    insert into public.contacts (nom, telephones) values ('Testvendeurj5', '{06 39 98 00 81}')
      returning id into v_vendeur;
    insert into public.contacts (nom, telephones) values ('Testacheteurj5', '{06 39 98 00 82}')
      returning id into v_acheteur;
    insert into public.biens (type, categorie, adresse, ville, prix)
    values ('maison', 'ancien', '5 rue Testtours', 'Villefictive', 250000) returning id into v_bien;
    insert into public.biens (type, categorie, adresse, ville, prix)
    values ('maison', 'ancien', '6 rue Testtours', 'Villefictive', 200000) returning id into v_bien2;
    insert into public.mandats (bien_id, type, numero, date_signature, date_debut, duree_mois,
      date_fin, prix_vente, honoraires_pourcentage)
    select b, 'simple', 'T-J5-' || left(b::text, 4), j - 30, j - 30, 6, j + 150, 250000, 4
      from unnest(array[v_bien, v_bien2]) b;
    insert into public.projets_acquereurs (contact_id) values (v_acheteur) returning id into v_achat;
    insert into public.activites (type, date_activite, contact_id, bien_id, projet_acquereur_id)
    values ('visite', j - 12, v_acheteur, v_bien, v_achat);

    -- 1. L'offre est le premier tour.
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le, conditions)
    values (v_achat, v_bien, 230000, j - 10, 'Prêt fictif') returning id into v_offre;
    select string_agg(rang || ' ' || auteur || ' ' || montant || ' ' || conditions, ' ; ') into texte
      from public.offres_tours where offre_id = v_offre;
    verifs := verifs || jsonb_build_object('pas', 'L''offre est le premier tour', 'obtenu', texte,
      'ok', texte = '1 acquereur 230000 Prêt fictif');

    -- 2. Les auteurs alternent, les dates se suivent.
    begin
      insert into public.offres_tours (offre_id, auteur, montant, tour_le)
        values (v_offre, 'acquereur', 232000, j - 9);
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Deux tours de suite du même auteur',
      'obtenu', texte, 'ok', texte like 'Le dernier tour vient déjà de l''acquéreur%');
    begin
      insert into public.offres_tours (offre_id, auteur, montant, tour_le)
        values (v_offre, 'vendeur', 245000, j - 11);
      texte := 'accepté';
    exception when invalid_parameter_value then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Un tour daté avant le précédent',
      'obtenu', texte, 'ok', texte = 'Les dates des tours se suivent.');
    begin
      insert into public.offres_tours (offre_id, auteur, montant, tour_le)
        values (v_offre, 'vendeur', 245000, j + 1);
      texte := 'accepté';
    exception when invalid_parameter_value then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Un tour daté dans le futur',
      'obtenu', texte, 'ok', texte like '%futur.');

    -- 3. Les colonnes de l'offre suivent chaque tour.
    insert into public.offres_tours (offre_id, auteur, montant, tour_le, details)
      values (v_offre, 'vendeur', 246000, j - 8, 'Demande fictive');
    select etat || ' ' || montant || ' ' || contre_montant || ' ' || (contre_le = j - 8) || ' '
      || details into texte from public.offres where id = v_offre;
    verifs := verifs || jsonb_build_object('pas', 'Deuxième tour : contre-proposition',
      'obtenu', texte, 'ok', texte = 'contre_proposition 230000 246000 true Demande fictive');
    insert into public.offres_tours (offre_id, auteur, montant, tour_le)
      values (v_offre, 'acquereur', 238000, j - 6) returning id into v_tour;
    select etat || ' ' || montant || ' ' || contre_montant || ' ' || (offre_le = j - 10) || ' '
      || conditions into texte from public.offres where id = v_offre;
    verifs := verifs || jsonb_build_object('pas', 'Troisième tour : nouvelle offre, même date de départ',
      'obtenu', texte, 'ok', texte = 'en_cours 238000 246000 true Prêt fictif');

    -- 4. La correction : le jour même seulement, sans changer d'auteur.
    update public.offres_tours set montant = 239000 where id = v_tour;
    select montant::text into texte from public.offres where id = v_offre;
    verifs := verifs || jsonb_build_object('pas', 'Correction le jour même : l''offre suit',
      'obtenu', texte, 'ok', texte = '239000');
    begin
      update public.offres_tours set auteur = 'vendeur' where id = v_tour;
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Changer l''auteur', 'obtenu', texte,
      'ok', texte like 'Un tour ne change ni%');
    begin
      update public.offres_tours set tour_le = j - 9 where id = v_tour;
      texte := 'accepté';
    exception when invalid_parameter_value then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Correction qui passe avant le tour précédent',
      'obtenu', texte, 'ok', texte = 'Les dates des tours se suivent.');
    -- Le tour vieillit d'un jour, déclencheurs suspendus.
    reset role;
    alter table public.offres_tours disable trigger offres_tours_verifier;
    update public.offres_tours set created_at = created_at - interval '1 day' where id = v_tour;
    alter table public.offres_tours enable trigger offres_tours_verifier;
    set local role authenticated;
    begin
      update public.offres_tours set montant = 240000 where id = v_tour;
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Correction le lendemain', 'obtenu', texte,
      'ok', texte = 'Un tour ne se corrige que le jour de sa saisie.');
    begin
      update public.offres set montant = 200000 where id = v_offre;
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Montant changé sur l''offre, sans tour',
      'obtenu', texte, 'ok', texte like 'Les montants%');

    -- 5. Quatre tours, puis acceptation : la vente s'ouvre au dernier montant.
    insert into public.offres_tours (offre_id, auteur, montant, tour_le)
      values (v_offre, 'vendeur', 242000, j - 4);
    begin
      perform public.accepter_offre(v_offre, j - 5);
      texte := 'accepté';
    exception when invalid_parameter_value then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Acceptation datée avant le dernier tour',
      'obtenu', texte, 'ok', texte like 'La réponse suit le dernier tour%');
    select id, prix_vente || ' ' || honoraires_prevus into v_vente, texte
      from public.accepter_offre(v_offre, j - 3);
    verifs := verifs || jsonb_build_object('pas', 'Quatre tours, puis vente au dernier montant',
      'obtenu', texte, 'ok', texte = '242000 9680');
    select string_agg(rang || ' ' || auteur || ' ' || montant, ' ; ' order by rang) into texte
      from public.offres_tours where offre_id = v_offre;
    verifs := verifs || jsonb_build_object('pas', 'Les quatre tours sont gardés', 'obtenu', texte,
      'ok', texte = '1 acquereur 230000 ; 2 vendeur 246000 ; 3 acquereur 239000 ; 4 vendeur 242000');
    begin
      insert into public.offres_tours (offre_id, auteur, montant, tour_le)
        values (v_offre, 'acquereur', 241000, j);
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Un tour après l''acceptation', 'obtenu', texte,
      'ok', texte like 'Cette offre a déjà sa réponse%');
    begin
      update public.offres_tours set montant = 243000 where offre_id = v_offre and rang = 4;
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Une correction après l''acceptation',
      'obtenu', texte, 'ok', texte like 'Cette offre a sa réponse%');

    -- 6. Une offre simple, acceptée tout de suite.
    update public.transactions set etat = 'annulee', annulee_le = j, motif_annulation = 'autre',
      motif_annulation_detail = 'Essai fictif' where id = v_vente;
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_achat, v_bien, 236000, j) returning id into v_simple;
    select prix_vente::text into texte from public.accepter_offre(v_simple, j);
    verifs := verifs || jsonb_build_object('pas', 'Offre simple acceptée tout de suite',
      'obtenu', texte, 'ok', texte = '236000');
    update public.transactions set etat = 'annulee', annulee_le = j, motif_annulation = 'autre',
      motif_annulation_detail = 'Essai fictif' where offre_id = v_simple;

    -- 7. L'ancienne version du site écrit la contre-proposition sur l'offre.
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_achat, v_bien2, 180000, j - 2) returning id into v_ancien;
    update public.offres set etat = 'contre_proposition', contre_montant = 195000,
      contre_le = j - 1, details = 'Ancien site' where id = v_ancien;
    select string_agg(rang || ' ' || auteur || ' ' || montant || ' ' || details, ' ; ' order by rang)
      into texte from public.offres_tours where offre_id = v_ancien;
    verifs := verifs || jsonb_build_object('pas', 'Ancien site : la contre-proposition devient un tour',
      'obtenu', texte, 'ok', texte = '1 acquereur 180000  ; 2 vendeur 195000 Ancien site');
    update public.offres set etat = 'refusee', reponse_le = j, details = 'Raison fictive'
      where id = v_ancien;
    select o.details || ' / ' || t.details into texte from public.offres o
      join public.offres_tours t on t.offre_id = o.id and t.rang = 2 where o.id = v_ancien;
    verifs := verifs || jsonb_build_object('pas', 'La raison du refus n''efface pas le détail du tour',
      'obtenu', texte, 'ok', texte = 'Raison fictive / Ancien site');
    begin
      insert into public.offres_tours (offre_id, auteur, montant, tour_le)
        values (v_ancien, 'acquereur', 190000, j);
      texte := 'accepté';
    exception when check_violation then texte := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Un tour après un refus', 'obtenu', texte,
      'ok', texte like 'Cette offre a déjà sa réponse%');
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le, etat, reponse_le, details)
    values (v_achat, v_bien2, 170000, j, 'refusee', j, 'Trop bas') returning id into v_refus;
    select count(*) into n from public.offres_tours where offre_id = v_refus and details = '';
    verifs := verifs || jsonb_build_object('pas', 'Offre saisie déjà refusée : un seul tour',
      'obtenu', n, 'ok', n = 1);

    -- 8. Anonymisation : les textes partent, les montants et les dates restent.
    perform public.anonymiser_contact(v_acheteur);
    select count(*) filter (where conditions <> '' or details <> '') || ' texte, '
        || count(*) || ' tours, ' || sum(montant) into texte
      from public.offres_tours where offre_id in (v_offre, v_simple, v_ancien, v_refus);
    verifs := verifs || jsonb_build_object('pas', 'Anonymisation : textes effacés, chiffres gardés',
      'obtenu', texte, 'ok', texte = '0 texte, 8 tours, 1738000');

    -- 9. Suppression : les tours partent avec la personne.
    perform public.supprimer_contact_definitivement(v_acheteur);
    select count(*) into n from public.offres_tours
      where offre_id in (v_offre, v_simple, v_ancien, v_refus);
    verifs := verifs || jsonb_build_object('pas', 'Suppression du contact : plus aucun tour',
      'obtenu', n, 'ok', n = 0);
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
  perform set_config('immocrm.test_tours', verifs::text, false);
end
$test$;

select r.pas, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_tours')::jsonb)
  as r (pas text, obtenu text, ok boolean);
