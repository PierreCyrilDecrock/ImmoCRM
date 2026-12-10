-- 0026_automatisations_parametres
-- Ajustement de l'étape 2.6 : les fonctions « automatiser_visite » et « automatiser_acte »
-- recevaient une ligne entière (tâche, vente). L'interface de programmation de Supabase
-- présente une telle fonction comme une colonne calculée de la table, qu'une simple lecture
-- pourrait déclencher. Elles reçoivent désormais l'identifiant de la ligne ; le reste est
-- inchangé. Aucune donnée n'est modifiée. Conventions : voir docs/donnees.md.

drop function public.automatiser_visite(public.taches);
drop function public.automatiser_acte(public.transactions);

-- Visite terminée : demander le compte rendu à chaud (le jour même), puis rappeler
-- l'acquéreur à J+1. La clé tient à la tâche de visite.
create or replace function public.automatiser_visite(p_tache_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  p_tache public.taches;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  select * into p_tache from public.taches where id = p_tache_id;
  if not found or p_tache.contact_id is null then
    return;
  end if;
  perform public.creer_tache_automatique(
    p_tache.user_id, 'visite_terminee', p_tache.id || ':compte_rendu',
    'Recueillir le compte rendu de la visite',
    'Visite terminée : notez à chaud les points positifs, les points négatifs et l''intérêt de l''acquéreur. Le compte rendu saisi clôt cette tâche.',
    'relance', 1,
    aujourdhui + public.automatisation_delai(p_tache.user_id, 'visite_terminee', 'compte_rendu', 0),
    p_tache.contact_id, p_tache.bien_id, p_tache.projet_vendeur_id, p_tache.projet_acquereur_id
  );
  perform public.creer_tache_automatique(
    p_tache.user_id, 'visite_terminee', p_tache.id || ':rappel_acquereur',
    'Rappeler l''acquéreur après la visite',
    'Visite terminée : rappelez l''acquéreur pour connaître sa décision.',
    'relance', 2,
    aujourdhui + public.automatisation_delai(p_tache.user_id, 'visite_terminee', 'rappel_acquereur', 1),
    p_tache.contact_id, p_tache.bien_id, p_tache.projet_vendeur_id, p_tache.projet_acquereur_id
  );
end;
$$;

comment on function public.automatiser_visite(uuid) is
  'Règle « Visite terminée » : compte rendu à chaud et rappel de l''acquéreur, sans doublon.';

revoke all on function public.automatiser_visite(uuid) from public, anon;
grant execute on function public.automatiser_visite(uuid) to authenticated;

-- Acte signé : avis client, recommandation, nouvelles à 6 mois et anniversaire, pour le
-- vendeur et l'acquéreur ; les clients passent en veille client.
create or replace function public.automatiser_acte(p_transaction_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  p_transaction public.transactions;
  u uuid;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  acte date;
  vendeur uuid;
  acquereur uuid;
  co_acquereur uuid;
  partie record;
begin
  select * into p_transaction from public.transactions where id = p_transaction_id;
  if not found then
    return;
  end if;
  u := p_transaction.user_id;
  acte := p_transaction.acte_le;
  if acte is null or not public.automatisation_active(u, 'acte_signe') then
    return;
  end if;

  select pv.contact_id into vendeur
  from public.projets_vendeurs pv
  where pv.user_id = u and pv.id = coalesce(
    p_transaction.projet_vendeur_id,
    (select m.projet_vendeur_id from public.mandats m
     where m.id = p_transaction.mandat_id and m.user_id = u)
  );
  select pa.contact_id, pa.co_acquereur_id into acquereur, co_acquereur
  from public.projets_acquereurs pa
  where pa.id = p_transaction.projet_acquereur_id and pa.user_id = u;

  for partie in
    select c.id, c.role, c.projet_vendeur, c.projet_acquereur
    from (values
      (vendeur, 'vendeur', p_transaction.projet_vendeur_id, null::uuid),
      (acquereur, 'acquereur', null::uuid, p_transaction.projet_acquereur_id)
    ) as c(id, role, projet_vendeur, projet_acquereur)
    where c.id is not null
  loop
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':avis_client',
      'Demander un avis client',
      'Acte signé : demandez au client de laisser un avis sur votre accompagnement. Le message part de vous, après relecture.',
      'relance', 2,
      greatest(acte + public.automatisation_delai(u, 'acte_signe', 'avis_client', 7), aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':recommandation',
      'Demander une recommandation',
      'Acte signé : demandez au client s''il connaît quelqu''un qui vend ou achète.',
      'relance', 2,
      greatest(acte + public.automatisation_delai(u, 'acte_signe', 'recommandation', 30), aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':nouvelles',
      'Prendre des nouvelles du client',
      'Acte signé : quelques mois après la vente, prenez des nouvelles du client.',
      'relance', 3,
      greatest(
        (acte + make_interval(months => public.automatisation_delai(u, 'acte_signe', 'nouvelles', 6)))::date,
        aujourdhui
      ),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
    perform public.creer_tache_automatique(
      u, 'acte_signe', p_transaction.id || ':' || partie.id || ':anniversaire',
      case partie.role
        when 'vendeur' then 'Anniversaire de la vente : prendre des nouvelles'
        else 'Anniversaire de l''achat : prendre des nouvelles'
      end,
      'Acte signé il y a un an : un appel pour l''anniversaire entretient la relation.',
      'relance', 3,
      greatest((acte + interval '1 year')::date, aujourdhui),
      partie.id, p_transaction.bien_id, partie.projet_vendeur, partie.projet_acquereur
    );
  end loop;

  -- Les clients passent en veille client.
  update public.contacts
  set temperature = 'veille', client_existant = true
  where user_id = u and id in (vendeur, acquereur, co_acquereur)
    and (temperature is distinct from 'veille' or not client_existant);
end;
$$;

comment on function public.automatiser_acte(uuid) is
  'Règle « Acte signé » : avis client, recommandation, nouvelles à 6 mois et anniversaire pour le vendeur et l''acquéreur ; les clients passent en veille client. Sans doublon.';

revoke all on function public.automatiser_acte(uuid) from public, anon;
grant execute on function public.automatiser_acte(uuid) to authenticated;

create or replace function public.taches_automatiser_faite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.categorie = 'estimation' then
    perform public.automatiser_estimation(
      new.user_id, (now() at time zone 'Europe/Paris')::date, new.contact_id, new.bien_id,
      new.projet_vendeur_id
    );
  elsif new.categorie = 'visite' then
    perform public.automatiser_visite(new.id);
  end if;
  return null;
end;
$$;

create or replace function public.transactions_automatiser_acte()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.automatiser_acte(new.id);
  return null;
end;
$$;
