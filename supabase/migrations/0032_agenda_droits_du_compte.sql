-- 0032_agenda_droits_du_compte
-- Correction de 0031 (étape 2.9) : « regenerer_jeton_agenda » et « couper_flux_agenda »
-- s'exécutaient avec les droits du propriétaire de la base (alerte de sécurité Supabase
-- « Signed-In Users Can Execute SECURITY DEFINER Function »). Elles s'exécutent désormais
-- avec les droits du compte connecté, sous ses règles d'accès par ligne.
--   1. Le compte connecté peut créer et modifier SA ligne de « agenda_flux » (règles par
--      action, comme toute table).
--   2. Un déclencheur garde la main sur le jeton : quelle que soit la valeur envoyée, la base
--      tire elle-même un nouveau jeton au hasard (256 bits). Envoyer « vide » coupe le flux.
--      Personne ne peut donc choisir un jeton facile à deviner.
-- Aucune donnée existante n'est modifiée ni supprimée.

-- ---------------------------------------------------------------------------
-- 1. Droits et règles d'accès
-- ---------------------------------------------------------------------------
grant insert, update on table public.agenda_flux to authenticated;

create policy agenda_flux_creation_proprietaire on public.agenda_flux
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy agenda_flux_modification_proprietaire on public.agenda_flux
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Le jeton se tire, il ne se choisit pas
-- ---------------------------------------------------------------------------
create or replace function public.agenda_flux_tirer_jeton()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.jeton is distinct from old.jeton then
    if new.jeton is null then
      new.jeton_cree_le := null;
    else
      new.jeton := encode(extensions.gen_random_bytes(32), 'hex');
      new.jeton_cree_le := now();
    end if;
    new.derniere_lecture_le := null;
  else
    -- Sans changement de jeton, sa date de création ne bouge pas.
    new.jeton_cree_le := old.jeton_cree_le;
  end if;
  return new;
end;
$$;

comment on function public.agenda_flux_tirer_jeton() is
  'Déclencheur : tout nouveau jeton du flux d''agenda est tiré au hasard par la base (256 bits).';

revoke all on function public.agenda_flux_tirer_jeton() from public, anon, authenticated;

create trigger agenda_flux_tirer_jeton
  before insert or update on public.agenda_flux
  for each row execute function public.agenda_flux_tirer_jeton();

-- ---------------------------------------------------------------------------
-- 3. Les deux fonctions, avec les droits du compte connecté
-- ---------------------------------------------------------------------------
create or replace function public.regenerer_jeton_agenda(p_adresse_site text)
returns public.agenda_flux
language plpgsql
security invoker
set search_path = ''
as $$
declare
  adresse text := coalesce(btrim(p_adresse_site), '');
  resultat public.agenda_flux;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour créer le lien d''agenda.' using errcode = '42501';
  end if;
  if adresse <> '' and (adresse !~ '^https?://\S+$' or char_length(adresse) > 300) then
    raise exception 'Adresse du site incorrecte.' using errcode = '22023';
  end if;

  -- « nouveau » n'est qu'une demande : le déclencheur le remplace par un jeton tiré au hasard.
  insert into public.agenda_flux (jeton, adresse_site)
  values ('nouveau', adresse)
  on conflict (user_id) do update
    set jeton = 'nouveau', adresse_site = excluded.adresse_site
  returning * into resultat;

  return resultat;
end;
$$;

create or replace function public.couper_flux_agenda()
returns public.agenda_flux
language plpgsql
security invoker
set search_path = ''
as $$
declare
  resultat public.agenda_flux;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour couper le flux d''agenda.' using errcode = '42501';
  end if;

  update public.agenda_flux
    set jeton = null
    where user_id = auth.uid()
    returning * into resultat;

  return resultat;
end;
$$;
