-- Échéances d'une vente et tâche de qualification d'une demande.
--   1. Décocher une échéance rouvre sa tâche, au lieu d'en laisser une « faite » et d'en créer
--      une nouvelle.
--   2. L'échéance « Obtention du prêt » cochée note l'accord de prêt sur la vente ; décochée,
--      elle le retire.
--   3. Effacer la date limite de prêt retire l'échéance et sa tâche ; la ressaisir la recrée.
--   4. La tâche « Qualifier la demande » est retirée dès qu'une visite est consignée, ou que
--      le projet dépasse l'étape « Demande ».

-- ---------------------------------------------------------------------------
-- 1 et 2. L'échéance change (même déclencheur qu'en 0023).
-- ---------------------------------------------------------------------------
create or replace function public.transactions_echeances_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  active boolean := new.faite_le is null and new.archived_at is null;
begin
  if tg_op = 'INSERT' then
    perform public.planifier_tache_echeance(new.id);
    return null;
  end if;

  if new.archived_at is not null and old.archived_at is null then
    update public.taches set etat = 'annulee', cloturee_le = now()
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  elsif new.faite_le is not null and old.faite_le is null then
    update public.taches set etat = 'faite', cloturee_le = now()
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null;
  elsif active and (old.faite_le is not null or old.archived_at is not null) then
    -- Échéance décochée : la tâche que la coche avait close est rouverte.
    if old.faite_le is not null then
      update public.taches set etat = 'a_faire', cloturee_le = null
      where id = (
          select id from public.taches
          where transaction_echeance_id = new.id and user_id = new.user_id
            and etat = 'faite' and archived_at is null
          order by cloturee_le desc
          limit 1
        )
        and exists (
          select 1 from public.transactions
          where id = new.transaction_id and etat = 'en_cours' and archived_at is null
        )
        and not exists (
          select 1 from public.taches
          where transaction_echeance_id = new.id and user_id = new.user_id
            and etat = 'a_faire' and archived_at is null
        );
    end if;
    perform public.planifier_tache_echeance(new.id);
  elsif active then
    update public.taches
    set echeance = new.echeance_le, titre = left(new.libelle, 200)
    where transaction_echeance_id = new.id and user_id = new.user_id
      and etat = 'a_faire' and archived_at is null
      and (echeance <> new.echeance_le or titre <> left(new.libelle, 200));
  end if;

  -- L'accord de prêt de la vente suit son échéance.
  if new.nature = 'obtention_pret' and new.archived_at is null then
    if new.faite_le is not null and old.faite_le is null then
      update public.transactions set accord_pret_le = new.faite_le
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and accord_pret_le is null and not sans_pret and compromis_le <= new.faite_le;
    elsif new.faite_le is null and old.faite_le is not null then
      update public.transactions set accord_pret_le = null
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and accord_pret_le = old.faite_le and etape in ('compromis', 'financement');
    end if;
  end if;

  -- La vente garde les mêmes dates que son échéancier.
  if new.archived_at is null and new.echeance_le <> old.echeance_le then
    if new.nature = 'obtention_pret' then
      update public.transactions set pret_limite_le = new.echeance_le
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and pret_limite_le is distinct from new.echeance_le;
    elsif new.nature = 'acte' then
      update public.transactions set acte_prevu_le = new.echeance_le
      where id = new.transaction_id and user_id = new.user_id and etat = 'en_cours'
        and acte_prevu_le is distinct from new.echeance_le;
    end if;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. La vente change (même déclencheur qu'en 0051, plus la date limite de prêt effacée).
-- ---------------------------------------------------------------------------
create or replace function public.transactions_echeancier_suivre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  if tg_op = 'INSERT' then
    perform public.generer_pieces_transaction(new.id);
    perform public.generer_echeancier_transaction(new.id);
    return null;
  end if;

  if new.compromis_le is not null and old.compromis_le is null then
    perform public.generer_echeancier_transaction(new.id);
  end if;

  -- Signature ou notification corrigée : la fin du délai de rétractation suit.
  if old.compromis_le is not null and new.compromis_le is not null
     and (new.compromis_le, new.notification_le)
       is distinct from (old.compromis_le, old.notification_le) then
    update public.transactions_echeances
    set echeance_le = public.jour_ouvrable(coalesce(new.notification_le, new.compromis_le) + 10)
    where transaction_id = new.id and user_id = new.user_id and nature = 'retractation'
      and faite_le is null and archived_at is null;
  end if;

  -- Date limite de prêt effacée : l'échéance non tenue est retirée. Ressaisie : elle revient.
  if old.pret_limite_le is not null and new.pret_limite_le is null and new.etat = 'en_cours' then
    update public.transactions_echeances set archived_at = now()
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null;
  end if;
  if old.pret_limite_le is null and new.pret_limite_le is not null and new.etat = 'en_cours'
     and old.compromis_le is not null and new.compromis_le is not null and not new.sans_pret
     and not exists (
       select 1 from public.transactions_echeances
       where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
         and archived_at is null
     ) then
    insert into public.transactions_echeances
      (user_id, transaction_id, nature, libelle, echeance_le, faite_le)
    values (new.user_id, new.id, 'obtention_pret', 'Obtention du prêt', new.pret_limite_le,
      new.accord_pret_le);
  end if;

  -- Dates modifiées sur la vente : l'échéance non tenue suit.
  if new.pret_limite_le is not null and new.pret_limite_le is distinct from old.pret_limite_le then
    update public.transactions_echeances set echeance_le = new.pret_limite_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null and echeance_le <> new.pret_limite_le;
  end if;
  if new.acte_prevu_le is not null and new.acte_prevu_le is distinct from old.acte_prevu_le then
    update public.transactions_echeances set echeance_le = new.acte_prevu_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null and echeance_le <> new.acte_prevu_le;
  end if;

  -- Ce qui est fait sur la vente coche l'échéance.
  if new.etape in ('financement', 'acte', 'honoraires')
     and old.etape in ('offre_acceptee', 'compromis') then
    update public.transactions_echeances set faite_le = aujourdhui
    where transaction_id = new.id and user_id = new.user_id and nature = 'retractation'
      and faite_le is null and archived_at is null;
  end if;
  if new.accord_pret_le is not null and old.accord_pret_le is null then
    update public.transactions_echeances set faite_le = new.accord_pret_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'obtention_pret'
      and faite_le is null and archived_at is null;
  end if;
  if new.sans_pret and not old.sans_pret then
    update public.transactions_echeances set archived_at = now()
    where transaction_id = new.id and user_id = new.user_id
      and nature in ('depot_pret', 'obtention_pret') and faite_le is null and archived_at is null;
  end if;
  if new.acte_le is not null and old.acte_le is null then
    update public.transactions_echeances set faite_le = new.acte_le
    where transaction_id = new.id and user_id = new.user_id and nature = 'acte'
      and faite_le is null and archived_at is null;
  end if;

  -- Vente terminée ou archivée : les tâches des échéances restantes sont annulées.
  if (new.etat <> 'en_cours' or new.archived_at is not null)
     and old.etat = 'en_cours' and old.archived_at is null then
    update public.taches ta set etat = 'annulee', cloturee_le = now()
    from public.transactions_echeances e
    where e.transaction_id = new.id and e.user_id = new.user_id
      and ta.transaction_echeance_id = e.id and ta.user_id = new.user_id
      and ta.etat = 'a_faire' and ta.archived_at is null;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. La tâche « Qualifier la demande » (créée à la saisie d'une demande entrante).
-- ---------------------------------------------------------------------------
create or replace function public.retirer_tache_qualification(p_projet uuid)
returns void
language sql
set search_path = ''
as $$
  update public.taches set etat = 'annulee', cloturee_le = now()
  where projet_acquereur_id = p_projet and etat = 'a_faire' and archived_at is null
    and titre like 'Qualifier la demande %';
$$;

comment on function public.retirer_tache_qualification(uuid) is
  'Retire la tâche « Qualifier la demande » encore à faire d''un projet d''achat.';

revoke all on function public.retirer_tache_qualification(uuid) from public, anon;
grant execute on function public.retirer_tache_qualification(uuid) to authenticated;

create or replace function public.activites_retirer_qualification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.retirer_tache_qualification(new.projet_acquereur_id);
  return null;
end;
$$;

comment on function public.activites_retirer_qualification() is
  'Déclencheur : une visite consignée rend la qualification de la demande sans objet.';

revoke all on function public.activites_retirer_qualification() from public, anon, authenticated;

create trigger activites_retirer_qualification
  after insert on public.activites
  for each row
  when (new.type = 'visite' and new.projet_acquereur_id is not null)
  execute function public.activites_retirer_qualification();

create or replace function public.projets_acquereurs_retirer_qualification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.retirer_tache_qualification(new.id);
  return null;
end;
$$;

comment on function public.projets_acquereurs_retirer_qualification() is
  'Déclencheur : un projet sorti de l''étape « Demande » n''a plus de demande à qualifier.';

revoke all on function public.projets_acquereurs_retirer_qualification()
  from public, anon, authenticated;

create trigger projets_acquereurs_retirer_qualification
  after update of etape, etat on public.projets_acquereurs
  for each row
  when ((old.etape = 'demande' and new.etape <> 'demande')
        or (old.etat <> 'gagne' and new.etat = 'gagne'))
  execute function public.projets_acquereurs_retirer_qualification();
