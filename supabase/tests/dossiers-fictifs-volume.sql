-- Essai de volume de la version 2 : 200 mandats et 50 ventes fictifs, sur les 30 000 contacts
-- de l'essai de volume (contacts-fictifs-volume.sql, à lancer avant), pour mesurer le temps
-- d'affichage de l'écran Aujourd'hui (étape 2.10).
--
-- !!! PROJET DE TEST UNIQUEMENT (« Immo CRM - test »). Ne jamais lancer sur le projet réel. !!!
--
-- Tout est inventé et reconnaissable : biens « rue de l'Essai de volume », code postal 00000,
-- ville « Fictiville », mandats numérotés « VOL-001 » à « VOL-200 ». Les vendeurs et les
-- acquéreurs sont pris parmi les contacts étiquetés « essai de volume ».
--
-- Les mandats sont variés pour que chaque alerte ait de quoi s'afficher : signés depuis un
-- an jusqu'à aujourd'hui (fins de mandat échues, à 15 et à 30 jours), un sur dix signé hors
-- établissement ces vingt derniers jours ; la base crée elle-même leurs checklists de mise en
-- vente et leurs tâches (dont beaucoup en retard). Les ventes ont leur compromis signé depuis
-- 0 à 49 jours : la base crée leur échéancier (rétractation, prêt, acte).
--
-- Garde-fous : le script s'arrête si la base a plusieurs comptes, si l'essai de volume des
-- contacts n'est pas chargé, ou si celui-ci l'est déjà.
--
-- Pour retirer ces dossiers (éditeur SQL de Supabase, projet de test) :
--   delete from public.transactions where notes = 'essai de volume';
--   delete from public.projets_acquereurs where notes = 'essai de volume';
--   delete from public.taches where bien_id in (select id from public.biens where ville = 'Fictiville');
--   delete from public.mandats where notes = 'essai de volume';
--   delete from public.projets_vendeurs where notes = 'essai de volume';
--   delete from public.biens where ville = 'Fictiville';

do $volume$
declare
  proprietaire uuid;
  aujourdhui constant date := (now() at time zone 'Europe/Paris')::date;
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Essai de volume refusé : la base doit avoir un seul compte.';
  end if;
  select id into proprietaire from auth.users;

  if (select count(*) from public.contacts c where 'essai de volume' = any(c.etiquettes)) < 1000 then
    raise exception 'Essai de volume refusé : chargez d''abord contacts-fictifs-volume.sql.';
  end if;
  if exists (select 1 from public.biens where ville = 'Fictiville') then
    raise exception 'Essai de volume des dossiers déjà chargé.';
  end if;

  -- 200 biens, un par mandat.
  create temporary table vol_vendeurs on commit drop as
    select (row_number() over (order by c.id))::integer as rang, c.id as contact_id
    from public.contacts c
    where 'essai de volume' = any(c.etiquettes) and c.type = 'personne'
    order by c.id
    limit 250;

  create temporary table vol_biens on commit drop as
    select v.rang, v.contact_id, gen_random_uuid() as bien_id, gen_random_uuid() as projet_id,
      gen_random_uuid() as mandat_id
    from vol_vendeurs v
    where v.rang <= 200;

  insert into public.biens (id, user_id, adresse, code_postal, ville, type, statut, prix, surface, pieces)
  select b.bien_id, proprietaire, b.rang || ' rue de l''Essai de volume', '00000', 'Fictiville',
    case when b.rang % 3 = 0 then 'maison' else 'appartement' end, 'en_mandat',
    150000 + (b.rang * 1373) % 300000, 30 + b.rang % 120, 1 + b.rang % 6
  from vol_biens b;

  insert into public.projets_vendeurs (
    id, user_id, contact_id, bien_id, etape, etat, motif_vente, echeance_souhaitee,
    estimation_basse, estimation_haute, avis_remis_le, mandat_type, mandat_le, notes
  )
  select b.projet_id, proprietaire, b.contact_id, b.bien_id, 'mandat_signe', 'gagne',
    'Motif fictif', aujourdhui + 180, 140000, 160000, aujourdhui - 400,
    case when b.rang % 2 = 0 then 'exclusif' else 'simple' end, aujourdhui, 'essai de volume'
  from vol_biens b;

  -- Signature : de 380 jours avant aujourd'hui à aujourd'hui ; durée 12 mois. Un mandat sur
  -- dix est signé hors établissement il y a 0 à 19 jours.
  insert into public.mandats (
    id, user_id, projet_vendeur_id, bien_id, type, numero, date_signature, date_debut,
    duree_mois, date_fin, prix_vente, honoraires_montant, hors_etablissement, notes
  )
  select b.mandat_id, proprietaire, b.projet_id, b.bien_id,
    case when b.rang % 2 = 0 then 'exclusif' else 'simple' end,
    'VOL-' || lpad(b.rang::text, 3, '0'),
    s.signature, s.signature, 12, (s.signature + interval '12 months')::date,
    150000 + (b.rang * 1373) % 300000, 9000, b.rang % 10 = 0, 'essai de volume'
  from vol_biens b
  cross join lateral (
    select case when b.rang % 10 = 0 then aujourdhui - (b.rang / 10)
                else aujourdhui - ((b.rang * 37) % 380) end as signature
  ) s;

  -- 50 ventes, sur les mandats 1 à 50 (signés hors établissement exclus).
  create temporary table vol_ventes on commit drop as
    select n.*, a.contact_id as acquereur_id, gen_random_uuid() as achat_id
    from (
      select (row_number() over (order by b.rang))::integer as rang_vente, b.*
      from vol_biens b
      where b.rang % 10 <> 0
      order by b.rang
      limit 50
    ) n
    join vol_vendeurs a on a.rang = 200 + n.rang_vente;

  -- Les projets d'achat restent au stade de la demande : ils chargent aussi les Nouveautés.
  insert into public.projets_acquereurs (id, user_id, contact_id, etape, etat, budget_max, notes)
  select v.achat_id, proprietaire, v.acquereur_id, 'demande', 'actif', 400000, 'essai de volume'
  from vol_ventes v;

  insert into public.transactions (
    user_id, mandat_id, bien_id, projet_vendeur_id, projet_acquereur_id, prix_vente,
    honoraires_prevus, etape, offre_acceptee_le, compromis_le, notes
  )
  select proprietaire, v.mandat_id, v.bien_id, v.projet_id, v.achat_id,
    150000 + (v.rang * 1373) % 300000, 9000, 'compromis',
    aujourdhui - (v.rang_vente - 1) - 7, aujourdhui - (v.rang_vente - 1),
    'essai de volume'
  from vol_ventes v;

  -- La base date la checklist de mise en vente à partir d'aujourd'hui : un mandat sur quatre
  -- reçoit des étapes en retard de 12 jours, pour charger l'alerte « Mises en vente en retard ».
  update public.mandats_checklist c set echeance_le = c.echeance_le - 12
  from public.mandats m
  where m.id = c.mandat_id and m.notes = 'essai de volume' and not m.hors_etablissement
    and c.faite_le is null and c.echeance_le is not null and (hashtext(m.id::text) & 3) = 0;
end
$volume$;

analyze public.biens, public.mandats, public.mandats_checklist, public.taches,
  public.transactions, public.transactions_echeances;

select
  (select count(*) from public.contacts) as contacts,
  (select count(*) from public.mandats) as mandats,
  (select count(*) from public.transactions) as transactions,
  (select count(*) from public.taches) as taches;
