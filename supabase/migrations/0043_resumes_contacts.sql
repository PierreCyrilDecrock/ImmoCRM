-- 0043_resumes_contacts
-- Résumé d'une fiche avant un appel (étape 4.2).
--   1. Table « resumes_contacts » : le dernier résumé d'un contact, une ligne par contact.
--      L'application ne fait appel à aucun service extérieur : elle prépare une demande
--      (le « prompt ») que l'utilisateur copie dans l'assistant d'IA de son choix, puis il
--      colle la réponse, enregistrée ici telle quelle. Le résumé garde la liste des activités
--      fournies à l'IA (« activites_ids », dans l'ordre des repères A1, A2…) et l'état du
--      journal à ce moment-là (nombre d'activités, archives comprises, et date de la dernière
--      modification) : si le journal a changé depuis, le résumé est « dépassé ».
--   2. Règles d'accès par ligne : lecture, création et modification par le propriétaire.
--      Pas d'archivage (une ligne par contact, remplacée à chaque nouveau résumé) ni de droit
--      de suppression : la suppression définitive d'un contact emporte son résumé (cascade),
--      tout comme « vider_donnees_test », qui supprime les contacts.
--   3. Fusion de deux contacts : rien à changer. Le résumé de la fiche absorbée reste avec
--      elle (archivée, telle qu'elle était) ; celui de la fiche gardée devient « dépassé »,
--      puisque les activités transférées changent son journal.
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

create table public.resumes_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  contact_id uuid not null,
  texte text not null
    constraint resumes_contacts_texte_renseigne check (btrim(texte) <> '')
    constraint resumes_contacts_texte_longueur check (char_length(texte) <= 4000),
  activites_ids uuid[] not null default '{}'
    constraint resumes_contacts_activites_nombre check (cardinality(activites_ids) <= 100),
  activites_nombre integer not null default 0
    constraint resumes_contacts_activites_nombre_positif check (activites_nombre >= 0),
  activites_maj_le timestamptz,

  constraint resumes_contacts_un_par_contact unique (user_id, contact_id),
  constraint resumes_contacts_contact_fk
    foreign key (user_id, contact_id)
    references public.contacts (user_id, id)
    on delete cascade
);

comment on table public.resumes_contacts is
  'Dernier résumé d''un contact avant un appel, rédigé par une IA choisie par l''utilisateur à partir d''une demande préparée par l''application, puis collé ici. Une ligne par contact.';
comment on column public.resumes_contacts.texte is
  'Le résumé tel qu''il a été collé : cinq lignes (qui, projet, où on en est, promis, à aborder).';
comment on column public.resumes_contacts.activites_ids is
  'Activités du journal fournies à l''IA, dans l''ordre des repères A1, A2… cités par le résumé.';
comment on column public.resumes_contacts.activites_nombre is
  'Nombre d''activités du contact (retirées comprises) quand la demande a été préparée.';
comment on column public.resumes_contacts.activites_maj_le is
  'Dernière modification d''une activité du contact quand la demande a été préparée. Vide : aucune activité.';

create index resumes_contacts_user_id_idx on public.resumes_contacts (user_id);

create trigger resumes_contacts_maj_updated_at
  before update on public.resumes_contacts
  for each row execute function public.maj_updated_at();

revoke all on table public.resumes_contacts from public, anon, authenticated;
grant select, insert, update on table public.resumes_contacts to authenticated;

alter table public.resumes_contacts enable row level security;

create policy resumes_contacts_lecture_proprietaire on public.resumes_contacts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy resumes_contacts_creation_proprietaire on public.resumes_contacts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy resumes_contacts_modification_proprietaire on public.resumes_contacts
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
