-- Prospect fictif inactif (étape 4.6) — PROJET DE TEST UNIQUEMENT.
--
-- Ajoute « Octave Testancien », prospect fictif dont le dernier échange date de
-- septembre 2022 (une estimation au journal), pour vérifier à la main la page
-- Plus → Fiches inactives et l'anonymisation. Données clairement fausses.
-- Sans effet s'il existe déjà. À coller dans l'éditeur SQL du projet de test.

do $prospect$
declare
  compte uuid;
  v_id uuid;
begin
  select id into compte from auth.users order by created_at limit 1;
  if compte is null then
    raise exception 'Aucun compte dans ce projet : créez d''abord le compte de connexion.';
  end if;
  if exists (select 1 from public.contacts where nom = 'Testancien' and user_id = compte) then
    raise notice 'Le prospect fictif existe déjà.';
    return;
  end if;

  perform set_config('request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', compte)::text, true);
  set local role authenticated;

  insert into public.contacts (prenom, nom, telephones, courriels, adresse, code_postal, ville,
    notes, roles, source, source_detail, temperature, collecte_date, collecte_origine)
  values ('Octave', 'Testancien', '{06 39 98 99 01}', '{octave.testancien@example.invalid}',
    '1 rue des Essais', '00000', 'Villefictive', 'Projet de vente un jour (fictif).',
    '{vendeur}', 'boitage', 'Boîtage de printemps (fictif)', 'froid', date '2022-06-01',
    'Rencontre fictive')
  returning id into v_id;
  insert into public.activites (type, compte_rendu, date_activite, contact_id)
  values ('estimation', 'Maison estimée 250 k€ (fictif).', date '2022-09-01', v_id);

  reset role;
end
$prospect$;

select prenom, nom, dernier_contact_le from public.contacts where nom = 'Testancien';
