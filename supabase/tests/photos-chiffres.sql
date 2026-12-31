-- Test des photos régulières des chiffres (étape J.6, migration 0065) : une seule photo par
-- genre, période et objet ; aucune période inventée ; rien ne se modifie ; aucun texte ; rien
-- d'orphelin ; chiffres figés avec la revue du vendredi.
--
-- Mode d'emploi : coller tout ce fichier dans l'éditeur SQL du projet de TEST et lire le
-- tableau affiché. Toutes les données sont fictives, et tout est annulé à la fin du scénario :
-- rien ne reste dans la base. Résultat attendu : « OK » sur chaque ligne.

do $test$
declare
  j date := (now() at time zone 'Europe/Paris')::date;
  lundi date := date_trunc('week', (now() at time zone 'Europe/Paris'))::date;
  premier date := date_trunc('month', (now() at time zone 'Europe/Paris'))::date;
  compte uuid;
  autre uuid := gen_random_uuid();
  v_zone uuid;
  v_zone2 uuid;
  n integer;
  texte text;
  essai record;
  verifs jsonb := '[]'::jsonb;
  erreur text;
  contour jsonb := '{"type": "Polygon", "coordinates":
    [[[4.80, 45.70], [4.81, 45.70], [4.81, 45.71], [4.80, 45.71], [4.80, 45.70]]]}';
  hygiene jsonb := '{"sans_action": 3, "en_retard": 2, "vendeurs": 1}';
  comptes jsonb := '{"biens": 4, "contacts": 3, "mandats": 1, "ventes": 0}';
  figes jsonb := '{"effort": {"appels": 12, "portes": 30, "contacts": 4, "estimations": 1},
    "objectifs": {"appels": 40, "portes": null, "contacts": 10, "estimations": 1},
    "hygiene": {"sans_action": 3, "en_retard": 2, "vendeurs": 1}}';
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : le test a besoin du compte de connexion.';
  end if;

  begin
    -- Place nette, le temps du test : les photos déjà prises cette semaine gêneraient.
    delete from public.photos_chiffres where user_id = compte;
    delete from public.revues where user_id = compte and semaine = lundi;

    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);
    set local role authenticated;

    insert into public.zones (type, nom, contour) values ('zone', 'Zone Testphotos 1', contour)
      returning id into v_zone;
    insert into public.zones (type, nom, contour) values ('zone', 'Zone Testphotos 2', contour)
      returning id into v_zone2;

    -- 1. Une seule photo par genre, période et objet.
    insert into public.photos_chiffres (genre, periode, chiffres) values ('hygiene', lundi, hygiene);
    begin
      insert into public.photos_chiffres (genre, periode, chiffres) values ('hygiene', lundi, hygiene);
      texte := 'accepté';
    exception when unique_violation then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Deux photos de la même semaine',
      'obtenu', texte, 'ok', texte = 'refusé');
    insert into public.photos_chiffres (genre, periode, chiffres)
      values ('hygiene', lundi, '{"sans_action": 99, "en_retard": 99, "vendeurs": 99}')
      on conflict (user_id, genre, periode, zone_id) do nothing;
    select string_agg(chiffres ->> 'sans_action', ',') into texte
      from public.photos_chiffres where genre = 'hygiene';
    verifs := verifs || jsonb_build_object('pas', 'Deuxième appareil : la première photo reste',
      'obtenu', texte, 'ok', texte = '3');
    insert into public.photos_chiffres (genre, periode, zone_id, chiffres)
      values ('zone', premier, v_zone, comptes), ('zone', premier, v_zone2, comptes);
    insert into public.photos_chiffres (genre, periode, zone_id, chiffres)
      values ('zone', premier, v_zone, comptes)
      on conflict (user_id, genre, periode, zone_id) do nothing;
    select count(*) into n from public.photos_chiffres where genre = 'zone';
    verifs := verifs || jsonb_build_object('pas', 'Une photo par zone et par mois',
      'obtenu', n::text, 'ok', n = 2);
    insert into public.photos_chiffres (genre, periode, chiffres) values ('revenu', lundi,
      jsonb_build_object('mois', jsonb_build_array(
        jsonb_build_object('mois', to_char(j, 'YYYY-MM'), 'signe', 9000, 'potentiel', 1200))));

    -- 2. Ce que la base refuse.
    for essai in
      select * from (values
        ('Une semaine passée', 'hygiene', lundi - 7, null::uuid, hygiene),
        ('Une semaine à venir', 'hygiene', lundi + 7, null, hygiene),
        ('Un jour qui n''est pas un lundi', 'revenu', lundi + 1, null,
          '{"mois": [{"mois": "2030-01", "signe": 1, "potentiel": 1}]}'::jsonb),
        ('Un mois passé', 'zone', (premier - interval '1 month')::date, v_zone, comptes),
        ('Une photo de zone sans zone', 'zone', premier, null, comptes),
        ('Une photo d''hygiène avec une zone', 'hygiene', lundi, v_zone, hygiene),
        ('Un genre inconnu', 'autre', lundi, null, hygiene),
        ('Un compteur manquant', 'hygiene', lundi, null, hygiene - 'vendeurs'),
        ('Un compteur vide', 'hygiene', lundi, null, hygiene || '{"vendeurs": null}'),
        ('Un nom dans les compteurs', 'hygiene', lundi, null, hygiene || '{"vendeurs": "Testnom"}'),
        ('Un champ de trop', 'zone', premier, v_zone, comptes || '{"nom": "Testnom"}'),
        ('Un nom dans la prévision', 'revenu', lundi, null,
          '{"mois": [{"mois": "2030-01", "signe": 1, "potentiel": 1, "nom": "Testnom"}]}'),
        ('Un mois sans montant', 'revenu', lundi, null, '{"mois": [{"mois": "2030-01", "signe": 1}]}'),
        ('Une prévision sans mois', 'revenu', lundi, null, '{"mois": []}')
      ) as t(pas, genre, periode, zone_id, chiffres)
    loop
      begin
        -- Sans « on conflict », une photo valide mais déjà prise dirait « doublon » : l'essai
        -- distingue donc bien le refus attendu.
        insert into public.photos_chiffres (genre, periode, zone_id, chiffres)
          values (essai.genre, essai.periode, essai.zone_id, essai.chiffres);
        texte := 'accepté';
      exception
        when unique_violation then texte := 'doublon';
        when check_violation or invalid_parameter_value then texte := 'refusé';
      end;
      verifs := verifs || jsonb_build_object('pas', essai.pas, 'obtenu', texte,
        'ok', texte = 'refusé');
    end loop;

    -- 3. Une photo prise ne se modifie plus, même par son propriétaire.
    begin
      update public.photos_chiffres set chiffres = hygiene;
      texte := 'accepté';
    exception when insufficient_privilege then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Modifier une photo', 'obtenu', texte,
      'ok', texte = 'refusé');
    begin
      delete from public.photos_chiffres;
      texte := 'accepté';
    exception when insufficient_privilege then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Supprimer une photo', 'obtenu', texte,
      'ok', texte = 'refusé');

    -- 4. Un autre compte ne voit rien et n'écrit rien chez vous.
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', autre)::text, true);
    select count(*) into n from public.photos_chiffres;
    verifs := verifs || jsonb_build_object('pas', 'Photos vues par un autre compte',
      'obtenu', n::text, 'ok', n = 0);
    begin
      insert into public.photos_chiffres (user_id, genre, periode, zone_id, chiffres)
        values (compte, 'zone', premier, v_zone, comptes);
      texte := 'accepté';
    exception when insufficient_privilege then texte := 'refusé';
    end;
    verifs := verifs || jsonb_build_object('pas', 'Écrire au nom d''un autre compte',
      'obtenu', texte, 'ok', texte = 'refusé');
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', compte)::text, true);

    -- 5. La revue garde ses chiffres ; la refaire les met à jour ; une ancienne reste valable.
    insert into public.revues (semaine, note) values (lundi, 'Ancienne revue');
    select coalesce(chiffres::text, 'vide') into texte from public.revues where semaine = lundi;
    verifs := verifs || jsonb_build_object('pas', 'Une revue sans chiffres reste acceptée',
      'obtenu', texte, 'ok', texte = 'vide');
    update public.revues set chiffres = figes where semaine = lundi;
    insert into public.objectifs (annee, honoraires_vises, honoraire_moyen,
        taux_contacts_estimations, taux_estimations_mandats, taux_mandats_ventes, effort_appels)
      values (extract(year from j)::integer, 60000, 6000, 10, 40, 50, 40)
      on conflict (user_id, annee) do update set effort_appels = 40;
    update public.objectifs set effort_appels = 55 where annee = extract(year from j)::integer;
    select chiffres #>> '{objectifs,appels}' into texte from public.revues where semaine = lundi;
    verifs := verifs || jsonb_build_object('pas', 'Objectif modifié ensuite : la revue ne bouge pas',
      'obtenu', texte, 'ok', texte = '40');
    for essai in
      select * from (values
        ('Revue : un nom dans les chiffres', jsonb_set(figes, '{hygiene,vendeurs}', '"Testnom"')),
        ('Revue : une partie manquante', figes - 'objectifs'),
        ('Revue : une partie de trop', figes || '{"notes": {}}'),
        ('Revue : une liste au lieu de chiffres', '[]'::jsonb)
      ) as t(pas, chiffres)
    loop
      begin
        update public.revues set chiffres = essai.chiffres where semaine = lundi;
        texte := 'accepté';
      exception when check_violation then texte := 'refusé';
      end;
      verifs := verifs || jsonb_build_object('pas', essai.pas, 'obtenu', texte,
        'ok', texte = 'refusé');
    end loop;

    -- 6. Zone archivée : ses photos restent. Zone supprimée : elles partent.
    update public.zones set archived_at = now() where id = v_zone;
    select count(*) into n from public.photos_chiffres where zone_id = v_zone;
    verifs := verifs || jsonb_build_object('pas', 'Zone archivée : ses photos restent',
      'obtenu', n::text, 'ok', n = 1);
    reset role;
    delete from public.zones where id = v_zone;
    select count(*) into n from public.photos_chiffres
      where user_id = compte and genre = 'zone';
    verifs := verifs || jsonb_build_object('pas', 'Zone supprimée : ses photos partent, pas les autres',
      'obtenu', n::text, 'ok', n = 1);

    -- 7. Compte supprimé : aucune ligne orpheline.
    insert into auth.users (id) values (autre);
    perform set_config('request.jwt.claims',
      json_build_object('role', 'authenticated', 'sub', autre)::text, true);
    set local role authenticated;
    insert into public.photos_chiffres (genre, periode, chiffres) values ('hygiene', lundi, hygiene);
    reset role;
    delete from auth.users where id = autre;
    select count(*) into n from public.photos_chiffres where user_id = autre;
    verifs := verifs || jsonb_build_object('pas', 'Compte supprimé : ses photos partent',
      'obtenu', n::text, 'ok', n = 0);

    -- 8. Remise à zéro du projet de test.
    if exists (select 1 from prive.projet_de_test) then
      perform set_config('request.jwt.claims',
        json_build_object('role', 'authenticated', 'sub', compte)::text, true);
      set local role authenticated;
      perform public.vider_donnees_test();
      reset role;
      select count(*) into n from public.photos_chiffres where user_id = compte;
      verifs := verifs || jsonb_build_object('pas', 'Remise à zéro : plus aucune photo',
        'obtenu', n::text, 'ok', n = 0);
    end if;

    raise exception using errcode = 'IC999', message = 'annulation du test';
  exception
    when sqlstate 'IC999' then null;
    when others then
      get stacked diagnostics erreur = message_text;
      verifs := verifs || jsonb_build_object('pas', 'Scénario interrompu', 'obtenu', erreur,
        'ok', false);
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('immocrm.test_photos', verifs::text, false);
end
$test$;

select r.pas as verification, r.obtenu, case when r.ok then 'OK' else 'ÉCHEC' end as verdict
from jsonb_to_recordset(current_setting('immocrm.test_photos')::jsonb) as r(
  pas text, obtenu text, ok boolean
);
