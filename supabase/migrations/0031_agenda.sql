-- 0031_agenda
-- Synchronisation de l'agenda (étape 2.9). Sens unique : du CRM vers l'agenda du téléphone.
--   1. Table « agenda_flux » : une ligne par compte, qui porte le jeton secret du flux
--      d'agenda (64 caractères hexadécimaux, 256 bits tirés au hasard par la base) et
--      l'adresse du site, pour les liens vers les fiches. Lecture seule pour le compte
--      connecté : le jeton ne se choisit pas, il se tire.
--   2. Fonctions « regenerer_jeton_agenda » (crée ou remplace le jeton : l'ancien lien cesse
--      aussitôt de fonctionner) et « couper_flux_agenda » (plus aucun lien ne fonctionne).
--   3. Fonction « flux_agenda » : les rendez-vous du compte dont le jeton est donné, réservée
--      à la fonction Supabase « agenda » (Edge Function) ; ni un visiteur ni un compte
--      connecté ne peuvent l'appeler. Elle ne renvoie que le strict nécessaire : titre,
--      catégorie, date, heure, durée, lieu, lien vers la fiche. Ni motif, ni téléphone, ni
--      courriel, ni note.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Table « agenda_flux »
-- ---------------------------------------------------------------------------
create table public.agenda_flux (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Vide : flux coupé, aucun lien ne fonctionne.
  jeton text
    constraint agenda_flux_jeton_format check (jeton is null or jeton ~ '^[0-9a-f]{64}$'),
  jeton_cree_le timestamptz,
  -- Adresse publique du site (https://…/ImmoCRM/), pour les liens « Ouvrir la fiche ».
  adresse_site text not null default ''
    constraint agenda_flux_adresse_site_format
      check (adresse_site = '' or (adresse_site ~ '^https?://\S+$' and char_length(adresse_site) <= 300)),
  -- Dernière lecture du flux par un agenda (à 5 minutes près) : montre que l'abonnement marche.
  derniere_lecture_le timestamptz,

  constraint agenda_flux_une_ligne_par_utilisateur unique (user_id),
  constraint agenda_flux_jeton_date check ((jeton is null) = (jeton_cree_le is null))
);

comment on table public.agenda_flux is
  'Flux d''agenda (abonnement du téléphone) : le jeton secret du lien, une ligne par compte.';
comment on column public.agenda_flux.jeton is
  'Jeton secret du lien d''abonnement (64 caractères hexadécimaux). Vide : flux coupé.';
comment on column public.agenda_flux.adresse_site is
  'Adresse publique du site, pour les liens vers les fiches dans les rendez-vous.';
comment on column public.agenda_flux.derniere_lecture_le is
  'Dernière lecture du flux par un agenda, à 5 minutes près.';

create unique index agenda_flux_jeton_idx on public.agenda_flux (jeton) where jeton is not null;

create trigger agenda_flux_maj_updated_at
  before update on public.agenda_flux
  for each row execute function public.maj_updated_at();

-- Lecture seule pour le compte connecté : le jeton change par les fonctions ci-dessous.
revoke all on table public.agenda_flux from public, anon, authenticated;
grant select on table public.agenda_flux to authenticated;

alter table public.agenda_flux enable row level security;

create policy agenda_flux_lecture_proprietaire on public.agenda_flux
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Régénérer ou couper le flux. S'exécutent avec les droits du propriétaire de la base
-- (la table n'accepte aucune écriture directe), mais seulement pour le compte connecté.
-- ---------------------------------------------------------------------------
create or replace function public.regenerer_jeton_agenda(p_adresse_site text)
returns public.agenda_flux
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  adresse text := coalesce(btrim(p_adresse_site), '');
  resultat public.agenda_flux;
begin
  if compte is null then
    raise exception 'Connectez-vous pour créer le lien d''agenda.' using errcode = '42501';
  end if;
  if adresse <> '' and (adresse !~ '^https?://\S+$' or char_length(adresse) > 300) then
    raise exception 'Adresse du site incorrecte.' using errcode = '22023';
  end if;

  insert into public.agenda_flux (user_id, jeton, jeton_cree_le, adresse_site)
  values (compte, encode(extensions.gen_random_bytes(32), 'hex'), now(), adresse)
  on conflict (user_id) do update
    set jeton = excluded.jeton,
        jeton_cree_le = excluded.jeton_cree_le,
        adresse_site = excluded.adresse_site,
        derniere_lecture_le = null
  returning * into resultat;

  return resultat;
end;
$$;

comment on function public.regenerer_jeton_agenda(text) is
  'Tire un nouveau jeton pour le flux d''agenda du compte connecté : l''ancien lien cesse de fonctionner.';

revoke all on function public.regenerer_jeton_agenda(text) from public, anon;
grant execute on function public.regenerer_jeton_agenda(text) to authenticated;

create or replace function public.couper_flux_agenda()
returns public.agenda_flux
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  resultat public.agenda_flux;
begin
  if compte is null then
    raise exception 'Connectez-vous pour couper le flux d''agenda.' using errcode = '42501';
  end if;

  update public.agenda_flux
    set jeton = null, jeton_cree_le = null, derniere_lecture_le = null
    where user_id = compte
    returning * into resultat;

  return resultat;
end;
$$;

comment on function public.couper_flux_agenda() is
  'Coupe le flux d''agenda du compte connecté : plus aucun lien ne fonctionne.';

revoke all on function public.couper_flux_agenda() from public, anon;
grant execute on function public.couper_flux_agenda() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Le flux lui-même : les rendez-vous (tâches avec une heure) du compte dont le jeton est
-- donné, des 30 derniers jours et à venir, ni annulés ni archivés. Un jeton inconnu, coupé
-- ou mal formé renvoie null, sans dire pourquoi.
-- Le lieu suit la règle de l'écran Aujourd'hui : le lieu saisi, sinon l'adresse du bien,
-- sinon celle du contact. Réservée à la fonction Supabase « agenda » (rôle service_role).
-- ---------------------------------------------------------------------------
create or replace function public.flux_agenda(p_jeton text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.agenda_flux;
  rendez_vous jsonb;
begin
  if p_jeton is null or p_jeton !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select * into f from public.agenda_flux where jeton = p_jeton;
  if not found then
    return null;
  end if;

  update public.agenda_flux
    set derniere_lecture_le = now()
    where id = f.id
      and (derniere_lecture_le is null or derniere_lecture_le < now() - interval '5 minutes');

  select coalesce(jsonb_agg(to_jsonb(r) order by r.echeance, r.heure), '[]'::jsonb)
    into rendez_vous
  from (
    select
      t.id,
      t.titre,
      t.categorie,
      t.echeance,
      to_char(t.heure, 'HH24:MI') as heure,
      t.duree,
      t.etat,
      t.updated_at,
      case
        when btrim(t.lieu) <> '' then btrim(t.lieu)
        when b.id is not null and btrim(b.adresse) <> '' then concat_ws(', ',
          nullif(btrim(b.adresse), ''),
          nullif(btrim(b.complement), ''),
          nullif(btrim(concat_ws(' ', nullif(btrim(b.code_postal), ''), nullif(btrim(b.ville), ''))), ''))
        when c.id is not null and btrim(c.adresse) <> '' then concat_ws(', ',
          nullif(btrim(c.adresse), ''),
          nullif(btrim(concat_ws(' ', nullif(btrim(c.code_postal), ''), nullif(btrim(c.ville), ''))), ''))
        else ''
      end as lieu,
      case
        when b.id is not null then 'biens/' || b.id
        when c.id is not null then 'contacts/' || c.id
        else null
      end as fiche
    from public.taches t
    left join public.biens b on b.id = t.bien_id and b.user_id = t.user_id
    left join public.contacts c on c.id = t.contact_id and c.user_id = t.user_id
    where t.user_id = f.user_id
      and t.heure is not null
      and t.archived_at is null
      and t.etat <> 'annulee'
      and t.echeance >= (now() at time zone 'Europe/Paris')::date - 30
    order by t.echeance, t.heure
    limit 2000
  ) r;

  return jsonb_build_object('adresse_site', f.adresse_site, 'rendez_vous', rendez_vous);
end;
$$;

comment on function public.flux_agenda(text) is
  'Rendez-vous du compte dont le jeton est donné (strict nécessaire, sans motif ni téléphone). Réservée à la fonction Supabase « agenda ».';

revoke all on function public.flux_agenda(text) from public, anon, authenticated;
grant execute on function public.flux_agenda(text) to service_role;

-- Rendez-vous d'un compte par date (flux d'agenda).
create index if not exists taches_rendez_vous_idx
  on public.taches (user_id, echeance)
  where heure is not null and archived_at is null;
