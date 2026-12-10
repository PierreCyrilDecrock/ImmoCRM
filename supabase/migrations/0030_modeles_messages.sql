-- Étape 2.8 — Modèles de messages.
--
-- Le CRM prépare les messages ; il n'envoie jamais rien. Un modèle est un texte avec des
-- variables entre accolades ({prénom}, {adresse du bien}, {heure du rendez-vous}…), rempli
-- dans l'application avec les données de la fiche, relu, puis ouvert dans l'application de SMS
-- ou de messagerie du téléphone. L'envoi consigné est une activité « sms » ou « courriel » du
-- journal, avec le texte : aucune table de plus pour l'historique.
--
--   1. Table « modeles_messages » : nom, canal (sms ou courriel), objet, texte, usage (le
--      modèle de départ dont il vient, pour le proposer d'office depuis une tâche) et
--      prospection (un contact qui a refusé le démarchage ne se le voit pas proposer).
--   2. Modèles de départ : « modeles_messages_conseilles » (la liste), « initialiser_modeles_
--      messages » (au premier besoin, pour un compte qui n'a encore aucun modèle) et
--      « retablir_modele_message » (Réglages : revenir au texte conseillé).

-- ---------------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------------

create table public.modeles_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  nom text not null check (char_length(btrim(nom)) between 1 and 80),
  canal text not null default 'sms' check (canal in ('sms', 'courriel')),
  objet text not null default '' check (char_length(objet) <= 200),
  texte text not null check (char_length(btrim(texte)) between 1 and 4000),
  usage text check (
    usage in (
      'confirmation_visite',
      'rappel_rendez_vous',
      'avis_valeur',
      'compte_rendu_vendeur',
      'proposition_bien',
      'avis_client',
      'recommandation',
      'nouvelles'
    )
  ),
  prospection boolean not null default false
);

comment on table public.modeles_messages is
  'Modèles de messages (SMS ou courriel) avec variables, préremplis puis relus avant envoi.';
comment on column public.modeles_messages.usage is
  'Le modèle de départ dont il vient : sert à le proposer d''office depuis une tâche. Vide : modèle créé par l''utilisateur.';
comment on column public.modeles_messages.prospection is
  'Message de prospection : jamais proposé à un contact qui a refusé le démarchage.';

create index modeles_messages_user_id_idx on public.modeles_messages (user_id);

create trigger modeles_messages_maj_updated_at
  before update on public.modeles_messages
  for each row execute function public.maj_updated_at();

revoke all on table public.modeles_messages from public, anon, authenticated;
grant select, insert, update on table public.modeles_messages to authenticated;

alter table public.modeles_messages enable row level security;

create policy modeles_messages_lecture_proprietaire on public.modeles_messages
  for select to authenticated using ((select auth.uid()) = user_id);
create policy modeles_messages_creation_proprietaire on public.modeles_messages
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy modeles_messages_modification_proprietaire on public.modeles_messages
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 2. Modèles de départ
-- ---------------------------------------------------------------------------

-- Les huit modèles conseillés, dans l'ordre de la vie d'un dossier. Textes modifiables dans
-- Réglages → Modèles ; « Revenir au texte conseillé » reprend ceux-ci.
create or replace function public.modeles_messages_conseilles()
returns table (
  rang integer,
  usage text,
  nom text,
  canal text,
  objet text,
  texte text,
  prospection boolean
)
language sql
immutable
set search_path = ''
as $$
  select * from (values
    (1, 'confirmation_visite', 'Confirmation de visite', 'sms', '',
      'Bonjour {prénom}, je vous confirme la visite du bien situé {adresse du bien}, '
      || '{date du rendez-vous} à {heure du rendez-vous}. En cas d’empêchement, merci de me '
      || 'prévenir. À bientôt, {signature}',
      false),
    (2, 'rappel_rendez_vous', 'Rappel de rendez-vous', 'sms', '',
      'Bonjour {prénom}, je vous rappelle notre rendez-vous {date du rendez-vous} à '
      || '{heure du rendez-vous}, {lieu du rendez-vous}. À bientôt, {signature}',
      false),
    (3, 'avis_valeur', 'Envoi de l’avis de valeur', 'courriel', 'Avis de valeur — {adresse du bien}',
      'Bonjour {prénom},' || chr(10) || chr(10)
      || 'Merci pour votre accueil. Vous trouverez ci-joint l’avis de valeur de votre bien situé '
      || '{adresse du bien}.' || chr(10) || chr(10)
      || 'Je reste à votre disposition pour en parler de vive voix et répondre à vos questions.'
      || chr(10) || chr(10) || 'Bien cordialement,' || chr(10) || '{signature}',
      false),
    (4, 'compte_rendu_vendeur', 'Compte rendu au vendeur', 'sms', 'Point sur la vente — {adresse du bien}',
      'Bonjour {prénom},' || chr(10) || chr(10)
      || 'Voici le point sur la vente de votre bien, {adresse du bien}, depuis le '
      || '{début de la période}.' || chr(10) || chr(10)
      || '{bilan des visites}' || chr(10) || chr(10)
      || '{évolution proposée}' || chr(10) || chr(10)
      || 'Je reste à votre disposition.' || chr(10) || '{signature}',
      false),
    (5, 'proposition_bien', 'Proposition d’un bien', 'sms', '',
      'Bonjour {prénom}, un bien pourrait vous intéresser : {type du bien} à {ville du bien}, '
      || '{surface}, {prix}. Souhaitez-vous le visiter ? {signature}',
      false),
    (6, 'avis_client', 'Demande d’avis client', 'sms', '',
      'Bonjour {prénom}, j’espère que tout se passe bien depuis la signature. Votre avis compte '
      || 'beaucoup : accepteriez-vous de dire en quelques mots ce que vous avez pensé de mon '
      || 'accompagnement ? Merci d’avance, {signature}',
      false),
    (7, 'recommandation', 'Demande de recommandation', 'sms', '',
      'Bonjour {prénom}, ce fut un plaisir de vous accompagner. Si une personne de votre '
      || 'entourage envisage de vendre ou d’acheter, je l’accompagnerai avec le même soin : '
      || 'n’hésitez pas à lui transmettre mon contact. Merci, {signature}',
      true),
    (8, 'nouvelles', 'Prise de nouvelles', 'sms', '',
      'Bonjour {prénom}, je prends de vos nouvelles : comment allez-vous ? Votre projet '
      || 'immobilier a-t-il évolué ? Je reste disponible si besoin. {signature}',
      true)
  ) as m (rang, usage, nom, canal, objet, texte, prospection);
$$;

comment on function public.modeles_messages_conseilles() is
  'Les modèles de messages conseillés (étape 2.8).';

revoke all on function public.modeles_messages_conseilles() from public, anon;
grant execute on function public.modeles_messages_conseilles() to authenticated;

-- Donne les modèles conseillés au compte connecté s'il n'a encore aucun modèle (même archivé :
-- des modèles retirés ne reviennent pas tout seuls). Renvoie le nombre de modèles créés.
create or replace function public.initialiser_modeles_messages()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  nb integer := 0;
begin
  if compte is null then
    raise exception 'Connectez-vous pour lire les modèles.' using errcode = '42501';
  end if;
  if exists (select 1 from public.modeles_messages mm where mm.user_id = compte) then
    return 0;
  end if;
  insert into public.modeles_messages (user_id, nom, canal, objet, texte, usage, prospection)
  select compte, c.nom, c.canal, c.objet, c.texte, c.usage, c.prospection
  from public.modeles_messages_conseilles() c
  order by c.rang;
  get diagnostics nb = row_count;
  return nb;
end;
$$;

comment on function public.initialiser_modeles_messages() is
  'Crée les modèles de messages conseillés d''un compte qui n''en a encore aucun.';

revoke all on function public.initialiser_modeles_messages() from public, anon;
grant execute on function public.initialiser_modeles_messages() to authenticated;

-- Réglages : remet un modèle de départ à son texte conseillé (nom, canal, objet, texte,
-- prospection). Un modèle créé par l'utilisateur n'en a pas.
create or replace function public.retablir_modele_message(p_id uuid)
returns setof public.modeles_messages
language plpgsql
set search_path = ''
as $$
declare
  modele public.modeles_messages%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Connectez-vous pour modifier les modèles.' using errcode = '42501';
  end if;
  select * into modele from public.modeles_messages mm
  where mm.id = p_id and mm.user_id = auth.uid();
  if not found then
    raise exception 'Ce modèle est introuvable.' using errcode = 'P0002';
  end if;
  if modele.usage is null then
    raise exception 'Ce modèle a été créé par vous : il n’a pas de texte conseillé.'
      using errcode = '22023';
  end if;
  return query
  update public.modeles_messages mm
  set nom = c.nom, canal = c.canal, objet = c.objet, texte = c.texte,
    prospection = c.prospection
  from public.modeles_messages_conseilles() c
  where mm.id = p_id and c.usage = modele.usage
  returning mm.*;
end;
$$;

comment on function public.retablir_modele_message(uuid) is
  'Remet un modèle de message de départ à son texte conseillé.';

revoke all on function public.retablir_modele_message(uuid) from public, anon;
grant execute on function public.retablir_modele_message(uuid) to authenticated;
