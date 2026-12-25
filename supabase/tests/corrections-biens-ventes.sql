-- Test des migrations 0054 à 0056 (corrections « biens et ventes ») : offre acceptée sans
-- recherche complète, avenant de prix, checklist décochée, échéances de vente, tâche de
-- qualification.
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
  v_acheteur2 uuid;
  v_bien uuid;
  v_bien2 uuid;
  v_pv uuid;
  v_pv2 uuid;
  v_pa uuid;
  v_pa2 uuid;
  v_mandat uuid;
  v_offre uuid;
  v_offre2 uuid;
  v_transaction uuid;
  v_tache uuid;
  v_qualif uuid;
  v_echeance uuid;
  v_ligne uuid;
  n integer;
  d date;
  texte text;
  erreur text;
  verifs jsonb := '[]'::jsonb;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : créez d''abord le compte de test.';
  end if;

  begin
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);
    set local role authenticated;

    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Vera', 'Zzessai', '{06 00 00 00 91}', '{vendeur}', 'pige') returning id into v_vendeur;
    insert into public.biens (adresse, code_postal, ville, type, categorie, surface, pieces)
    values ('99 rue Zzessai', '69600', 'Oullins', 'maison', 'ancien', 100, 4) returning id into v_bien;
    insert into public.projets_vendeurs (contact_id, bien_id, etape, motif_vente, echeance_souhaitee,
      estimation_basse, estimation_haute, estimation_le, avis_remis_le)
    values (v_vendeur, v_bien, 'suivi', 'Mutation', j + 90, 290000, 310000, j, j) returning id into v_pv;
    select id into v_mandat from public.signer_mandat(v_pv, 'simple', j, 300000,
      'ZZ-001', j, 3::smallint, (j + interval '3 months')::date, false, 15000, 5,
      'vendeur', false, false, '');

    -- 1. Une ligne de mise en vente cochée puis décochée ne laisse aucune tâche « faite ».
    select id into v_ligne from public.mandats_checklist
    where mandat_id = v_mandat and controle is null and echeance_le is not null
    order by rang limit 1;
    for i in 1..2 loop
      update public.mandats_checklist set faite_le = j where id = v_ligne;
      update public.mandats_checklist set faite_le = null where id = v_ligne;
    end loop;
    select count(*) filter (where etat = 'faite') || ' faite, '
        || count(*) filter (where etat = 'a_faire') || ' à faire'
      into texte from public.taches where mandat_checklist_id = v_ligne;
    verifs := verifs || jsonb_build_object('pas', 'Ligne décochée : aucune tâche « faite », une à faire',
      'obtenu', texte, 'ok', texte = '0 faite, 1 à faire');

    -- 2. Avenant de prix : le pourcentage suit le montant des honoraires.
    insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix)
    values (v_mandat, 'prix', j, 250000);
    select honoraires_pourcentage::text into texte from public.mandats where id = v_mandat;
    verifs := verifs || jsonb_build_object('pas', 'Avenant à 250 000 € : 15 000 € = 6 %',
      'obtenu', texte || ' %', 'ok', texte::numeric = 6);

    erreur := null;
    begin
      insert into public.mandats_avenants (mandat_id, nature, date_avenant, nouveau_prix)
      values (v_mandat, 'prix', j, 10000);
    exception when others then erreur := sqlerrm;
    end;
    verifs := verifs || jsonb_build_object('pas', 'Avenant sous le montant des honoraires : refusé',
      'obtenu', coalesce(erreur, 'accepté'), 'ok', erreur like '%honoraires%');

    -- 3. Une demande entrante : visite, puis offre acceptée sans recherche complète.
    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Noa', 'Zzessai', '{06 00 00 00 92}', '{acquereur}', 'demande_entrante')
    returning id into v_acheteur;
    insert into public.projets_acquereurs (contact_id, origine, bien_origine_id)
    values (v_acheteur, 'portail', v_bien) returning id into v_pa;
    insert into public.taches (titre, categorie, echeance, contact_id, projet_acquereur_id)
    values ('Qualifier la demande de Noa Zzessai', 'relance', j, v_acheteur, v_pa)
    returning id into v_qualif;

    select id into v_tache from public.planifier_visite(v_pa, v_bien, j, '09:00');
    perform public.boucler_tache(v_tache, 'visite', null, '', null, null, null, 'relance',
      null, null, '', null, false, '', '', 'fort', 'offre', 'interesse');
    select etat into texte from public.taches where id = v_qualif;
    verifs := verifs || jsonb_build_object('pas', 'Visite consignée : « Qualifier la demande » est retirée',
      'obtenu', texte, 'ok', texte = 'annulee');

    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_pa, v_bien, 245000, j) returning id into v_offre;
    erreur := null;
    begin
      select id into v_transaction from public.accepter_offre(v_offre, j);
    exception when others then erreur := sqlerrm;
    end;
    select p.etat || ', ' || coalesce(t.sans_pret::text, 'aucune vente') into texte
    from public.projets_acquereurs p
    left join public.transactions t on t.projet_acquereur_id = p.id
    where p.id = v_pa;
    verifs := verifs || jsonb_build_object('pas', 'Offre acceptée sans budget ni financement notés',
      'obtenu', coalesce(erreur, texte), 'ok', texte = 'gagne, false');

    -- 4. Échéances de la vente : accord de prêt, date limite effacée puis ressaisie.
    update public.transactions set etape = 'compromis', compromis_le = j, pret_limite_le = j + 45
    where id = v_transaction;
    select id into v_echeance from public.transactions_echeances
    where transaction_id = v_transaction and nature = 'obtention_pret' and archived_at is null;

    update public.transactions_echeances set faite_le = j where id = v_echeance;
    select accord_pret_le into d from public.transactions where id = v_transaction;
    verifs := verifs || jsonb_build_object('pas', 'Échéance du prêt cochée : l''accord de prêt est noté',
      'obtenu', coalesce(d::text, 'non noté'), 'ok', d = j);

    update public.transactions_echeances set faite_le = null where id = v_echeance;
    select accord_pret_le into d from public.transactions where id = v_transaction;
    select count(*) filter (where etat = 'faite') || ' faite, '
        || count(*) filter (where etat = 'a_faire') || ' à faire'
      into texte from public.taches where transaction_echeance_id = v_echeance;
    verifs := verifs || jsonb_build_object('pas', 'Échéance décochée : accord retiré, aucune tâche « faite »',
      'obtenu', coalesce(d::text, 'aucun accord') || ', ' || texte,
      'ok', d is null and texte = '0 faite, 1 à faire');

    update public.transactions set pret_limite_le = null where id = v_transaction;
    select count(*) into n from public.transactions_echeances
    where transaction_id = v_transaction and nature = 'obtention_pret' and archived_at is null;
    select count(*) into n from public.taches
    where transaction_echeance_id = v_echeance and etat = 'a_faire';
    verifs := verifs || jsonb_build_object('pas', 'Date de prêt effacée : plus de tâche à faire',
      'obtenu', n || ' tâche(s)', 'ok', n = 0);

    update public.transactions set pret_limite_le = j + 50 where id = v_transaction;
    select count(*) into n from public.transactions_echeances
    where transaction_id = v_transaction and nature = 'obtention_pret' and archived_at is null
      and echeance_le = j + 50;
    verifs := verifs || jsonb_build_object('pas', 'Date de prêt ressaisie : l''échéance revient',
      'obtenu', n || ' échéance(s)', 'ok', n = 1);

    -- 5. Vente annulée : le projet revient dans le pipeline, à l'étape que ses critères permettent.
    erreur := null;
    begin
      update public.transactions
      set etat = 'annulee', annulee_le = j, motif_annulation = 'autre'
      where id = v_transaction;
    exception when others then erreur := sqlerrm;
    end;
    select etat || ', ' || etape into texte from public.projets_acquereurs where id = v_pa;
    verifs := verifs || jsonb_build_object('pas', 'Vente annulée : retour à « Demande » (budget inconnu)',
      'obtenu', coalesce(erreur, texte), 'ok', texte = 'actif, demande');

    -- 6. Visite consignée sans bien proposé : l'offre s'accepte quand même.
    insert into public.contacts (prenom, nom, telephones, roles, source)
    values ('Lou', 'Zzessai', '{06 00 00 00 93}', '{acquereur}', 'demande_entrante')
    returning id into v_acheteur2;
    insert into public.projets_acquereurs (contact_id, origine, budget_max)
    values (v_acheteur2, 'appel', 320000) returning id into v_pa2;
    insert into public.activites (contact_id, type, projet_acquereur_id, bien_id)
    values (v_acheteur2, 'visite', v_pa2, v_bien);
    insert into public.offres (projet_acquereur_id, bien_id, montant, offre_le)
    values (v_pa2, v_bien, 240000, j) returning id into v_offre2;
    erreur := null;
    begin
      select id into v_transaction from public.accepter_offre(v_offre2, j);
    exception when others then erreur := sqlerrm;
    end;
    select count(*) into n from public.biens_proposes
    where projet_acquereur_id = v_pa2 and bien_id = v_bien and archived_at is null;
    verifs := verifs || jsonb_build_object('pas', 'Visite sans bien proposé : offre acceptée, bien ajouté',
      'obtenu', coalesce(erreur, n || ' bien proposé'), 'ok', erreur is null and n = 1);

    update public.transactions
    set etat = 'annulee', annulee_le = j, motif_annulation = 'autre'
    where id = v_transaction;
    select etat || ', ' || etape into texte from public.projets_acquereurs where id = v_pa2;
    verifs := verifs || jsonb_build_object('pas', 'Vente annulée : retour à « Qualification »',
      'obtenu', texte, 'ok', texte = 'actif, qualification');

    raise exception using errcode = 'ZZ999';
  exception
    when sqlstate 'ZZ999' then null;
    when others then
      verifs := verifs || jsonb_build_object('pas', 'Scénario interrompu', 'obtenu', sqlerrm, 'ok', false);
  end;
  perform set_config('test.verifs', verifs::text, false);
end
$test$;

select v ->> 'pas' as verification, v ->> 'obtenu' as obtenu,
  case when (v ->> 'ok')::boolean then 'OK' else 'ÉCHEC' end as resultat
from jsonb_array_elements(current_setting('test.verifs')::jsonb) v;
