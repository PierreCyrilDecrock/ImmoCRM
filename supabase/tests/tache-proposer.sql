-- Test de la tâche « Proposer ce bien » après la vente (migration 0067).
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  compte uuid;
  v_contact uuid;
  v_bien uuid;
  v_autre uuid;
  v_mandat uuid;
  v_achat uuid;
  v_texte text;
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

    insert into public.contacts (nom, telephones) values ('Testproposer', '{06 39 98 00 91}')
      returning id into v_contact;
    insert into public.biens (type, categorie, adresse, ville, prix)
    values ('maison', 'ancien', '7 rue Testproposer', 'Villefictive', 250000)
      returning id into v_bien;
    insert into public.biens (type, categorie, adresse, ville, prix)
    values ('maison', 'ancien', '8 rue Testproposer', 'Villefictive', 200000)
      returning id into v_autre;
    insert into public.mandats (bien_id, type, numero, date_signature, date_debut, duree_mois,
      date_fin, prix_vente, honoraires_pourcentage)
    select b, 'simple', 'T-67-' || left(b::text, 4), j - 30, j - 30, 6, j + 150, 250000, 4
      from unnest(array[v_bien, v_autre]) b;
    select id into v_mandat from public.mandats where bien_id = v_bien;
    insert into public.projets_acquereurs (contact_id) values (v_contact) returning id into v_achat;

    perform public.proposer_bien_correspondant(v_achat, v_bien,
      'Proposer 7 rue Testproposer à Testproposer', 'Correspond à 90 % à sa recherche.');
    perform public.proposer_bien_correspondant(v_achat, v_autre,
      'Proposer 8 rue Testproposer à Testproposer', 'Correspond à 80 % à sa recherche.');
    insert into public.taches (titre, motif, categorie, echeance, contact_id, bien_id,
      projet_acquereur_id)
    values ('Proposer un café', 'Écrite à la main', 'relance', j, v_contact, v_bien, v_achat);

    update public.biens set statut = 'sous_offre' where id = v_bien;
    select etat into v_texte from public.taches where titre like 'Proposer 7 rue%';
    verifs := verifs || jsonb_build_object('pas', 'Sous offre : la tâche reste à faire',
      'obtenu', v_texte, 'ok', v_texte = 'a_faire');

    update public.mandats set etat = 'vendu', etat_le = j where id = v_mandat;
    select statut into v_texte from public.biens where id = v_bien;
    verifs := verifs || jsonb_build_object('pas', 'La vente passe le bien « Vendu »',
      'obtenu', v_texte, 'ok', v_texte = 'vendu');
    select etat || ', ' || (cloturee_le is not null)::text into v_texte
      from public.taches where titre like 'Proposer 7 rue%';
    verifs := verifs || jsonb_build_object('pas', 'Vendu : la tâche est annulée',
      'obtenu', v_texte, 'ok', v_texte = 'annulee, true');
    select etat into v_texte from public.taches where titre = 'Proposer un café';
    verifs := verifs || jsonb_build_object('pas', 'Une tâche écrite à la main reste à faire',
      'obtenu', v_texte, 'ok', v_texte = 'a_faire');
    select etat into v_texte from public.taches where titre like 'Proposer 8 rue%';
    verifs := verifs || jsonb_build_object('pas', 'La tâche d''un autre bien reste à faire',
      'obtenu', v_texte, 'ok', v_texte = 'a_faire');

    raise exception 'FIN_DU_TEST';
  exception when others then
    if sqlerrm <> 'FIN_DU_TEST' then erreur := sqlerrm; end if;
  end;

  if erreur is not null then
    verifs := verifs || jsonb_build_object('pas', 'Erreur', 'obtenu', erreur, 'ok', false);
  end if;
  perform set_config('immocrm.test_proposer', verifs::text, false);
end;
$test$;

select
  case when (v ->> 'ok')::boolean then 'OK' else 'ÉCHEC' end as resultat,
  v ->> 'pas' as verification,
  v ->> 'obtenu' as obtenu
from jsonb_array_elements(current_setting('immocrm.test_proposer')::jsonb) v;
