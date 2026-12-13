-- 0039_zones
-- Zones de prospection (étape 3.5).
--   1. Fonctions « decouper_adresse » et « cle_voie » : le numéro et la voie d'une adresse
--      (« 12 bis rue des Lilas » → 12, « bis », « Rue des Lilas »), et la forme de la voie
--      qui sert à reconnaître une même rue (« av. Jean-Jaurès » = « Avenue Jean Jaurès »).
--   2. Table « zones » : un secteur, un quartier ou une rue, rangés en arbre (une rue dans
--      un quartier ou un secteur, un quartier dans un secteur), avec la commune et des notes.
--   3. Rattachement des biens : colonnes « zone_id » (la rue du bien), « adresse_numero » et
--      « adresse_suffixe », tenues par la base. Chaque bien créé, ou dont l'adresse change,
--      est rattaché à sa rue ; la rue est créée si elle n'existe pas encore. Les biens déjà
--      saisis sont rattachés une fois, par cette migration (ce qui crée leurs rues).
--   4. Fonction « zones_synthese » : pour chaque zone, ses biens connus par statut, ses
--      contacts liés, sa dernière action, ses mandats et ses ventes, sous-zones comprises.
--   5. Fonction « zone_rue_biens » : les biens d'une rue, avec leur dernier échange.
--   6. « vider_donnees_test » vide aussi les zones.
-- Aucune fiche de personne n'est créée à partir d'une adresse : seulement des rues.
-- Aucune donnée existante n'est modifiée ni supprimée, en dehors des trois colonnes ajoutées
-- aux biens. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Numéro et voie d'une adresse
-- ---------------------------------------------------------------------------

-- « 12 bis, rue des Lilas » → (12, 'bis', 'Rue des Lilas') ; « 3-5 place X » → (3, '', …) ;
-- « Chemin des Vignes » → (null, '', 'Chemin des Vignes'). Le suffixe est en minuscules :
-- bis, ter, quater, quinquies, ou une lettre (a à h). La voie prend une majuscule.
create or replace function public.decouper_adresse(p_adresse text)
returns table (numero integer, suffixe text, voie text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  propre text := btrim(regexp_replace(coalesce(p_adresse, ''), '\s+', ' ', 'g'));
  morceaux text[];
  reste text;
begin
  morceaux := regexp_match(
    propre,
    '^(\d{1,5})(?:\s*[-/à]\s*\d{1,5})?\s*(bis|ter|quater|quinquies|[a-h])?\y[\s,.]*(.*)$',
    'i'
  );
  if morceaux is null then
    numero := null;
    suffixe := '';
    reste := propre;
  else
    numero := morceaux[1]::integer;
    suffixe := lower(coalesce(morceaux[2], ''));
    reste := btrim(morceaux[3]);
    -- Une adresse faite d'un seul numéro : la voie reste l'adresse entière.
    if reste = '' then
      reste := propre;
      numero := null;
      suffixe := '';
    end if;
  end if;
  voie := upper(left(reste, 1)) || substr(reste, 2);
  return next;
end;
$$;

comment on function public.decouper_adresse(text) is
  'Numéro, suffixe (bis, ter…) et voie d''une adresse : « 12 bis rue des Lilas » → 12, bis, Rue des Lilas.';

revoke all on function public.decouper_adresse(text) from public, anon;
grant execute on function public.decouper_adresse(text) to authenticated;

-- La forme d'une voie qui sert à reconnaître une même rue : minuscules, sans accent, sans
-- ponctuation, le type de voie abrégé écrit en entier (av → avenue, bd → boulevard…), et
-- st, ste écrits saint, sainte.
create or replace function public.cle_voie(p_voie text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  mots text[];
  premier text;
begin
  mots := regexp_split_to_array(
    public.normaliser_recherche(translate(coalesce(p_voie, ''), '.,;:()"', '       ')),
    ' '
  );
  if coalesce(array_length(mots, 1), 0) = 0 or mots[1] = '' then
    return '';
  end if;
  premier := case mots[1]
    when 'r' then 'rue'
    when 'av' then 'avenue'
    when 'ave' then 'avenue'
    when 'bd' then 'boulevard'
    when 'bld' then 'boulevard'
    when 'bvd' then 'boulevard'
    when 'boul' then 'boulevard'
    when 'pl' then 'place'
    when 'ch' then 'chemin'
    when 'che' then 'chemin'
    when 'chem' then 'chemin'
    when 'imp' then 'impasse'
    when 'all' then 'allee'
    when 'rte' then 'route'
    when 'sq' then 'square'
    when 'crs' then 'cours'
    when 'pass' then 'passage'
    when 'mte' then 'montee'
    when 'qu' then 'quai'
    else mots[1]
  end;
  mots[1] := premier;
  return array_to_string(array(
    select case m when 'st' then 'saint' when 'ste' then 'sainte' else m end
    from unnest(mots) with ordinality as u (m, rang)
    order by rang
  ), ' ');
end;
$$;

comment on function public.cle_voie(text) is
  'Forme d''une voie pour reconnaître une même rue : « av. St-Exupéry » et « Avenue Saint Exupery » donnent « avenue saint exupery ».';

revoke all on function public.cle_voie(text) from public, anon;
grant execute on function public.cle_voie(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Table « zones »
-- ---------------------------------------------------------------------------
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  nom text not null
    constraint zones_nom_renseigne check (btrim(nom) <> '')
    constraint zones_nom_longueur check (char_length(nom) <= 160),
  type text not null
    constraint zones_type_connu check (type in ('secteur', 'quartier', 'rue')),
  parent_id uuid,
  commune text not null default ''
    constraint zones_commune_longueur check (char_length(commune) <= 80),
  notes text not null default ''
    constraint zones_notes_longueur check (char_length(notes) <= 5000),

  -- Clé de reconnaissance « voie|commune », calculée par la base.
  cle text not null default '',

  constraint zones_user_id_id_unique unique (user_id, id),
  constraint zones_pas_sa_propre_parente check (parent_id <> id),
  constraint zones_parent_fk
    foreign key (user_id, parent_id)
    references public.zones (user_id, id)
);

comment on table public.zones is
  'Zones de prospection : secteurs, quartiers et rues, rangés en arbre. Les rues naissent avec les biens.';
comment on column public.zones.type is 'secteur, quartier ou rue.';
comment on column public.zones.parent_id is
  'Zone qui la contient : un secteur pour un quartier ; un quartier ou un secteur pour une rue.';
comment on column public.zones.commune is 'Commune de la zone (celle des biens, pour une rue).';
comment on column public.zones.cle is
  'Clé de reconnaissance d''une rue : sa voie et sa commune, sans accent ni abréviation. Calculée par la base.';

create index zones_user_id_idx on public.zones (user_id);
create index zones_parent_idx on public.zones (user_id, parent_id) where parent_id is not null;
-- Une rue n'existe qu'une fois par commune.
create unique index zones_rue_unique
  on public.zones (user_id, cle) where type = 'rue' and archived_at is null;

create trigger zones_maj_updated_at
  before update on public.zones
  for each row execute function public.maj_updated_at();

-- Déclencheur : calcule la clé et garde l'arbre cohérent. Un secteur n'a pas de parent ; un
-- quartier est dans un secteur ; une rue est dans un quartier ou un secteur. Une zone qui
-- contient des sous-zones ou des biens ne change pas de type et ne s'archive pas.
create or replace function public.zones_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  type_parent text;
begin
  new.nom := btrim(regexp_replace(new.nom, '\s+', ' ', 'g'));
  new.commune := btrim(regexp_replace(new.commune, '\s+', ' ', 'g'));
  new.cle := public.cle_voie(new.nom) || '|' || public.normaliser_recherche(new.commune);

  if new.parent_id is not null and new.archived_at is null then
    select z.type into type_parent
    from public.zones z
    where z.id = new.parent_id and z.user_id = new.user_id and z.archived_at is null;
    if type_parent is null then
      raise exception 'La zone choisie pour la contenir n''existe plus.' using errcode = '22023';
    end if;
    if new.type = 'secteur'
       or (new.type = 'quartier' and type_parent <> 'secteur')
       or (new.type = 'rue' and type_parent = 'rue') then
      raise exception '%', case new.type
          when 'secteur' then 'Un secteur ne se range dans aucune autre zone.'
          when 'quartier' then 'Un quartier se range dans un secteur.'
          else 'Une rue se range dans un quartier ou un secteur.'
        end
        using errcode = '22023';
    end if;
  end if;

  if tg_op = 'UPDATE' and (
       new.type <> old.type or (new.archived_at is not null and old.archived_at is null)
     ) then
    if exists (
      select 1 from public.zones z
      where z.parent_id = new.id and z.user_id = new.user_id and z.archived_at is null
    ) then
      raise exception '%', case
          when new.type <> old.type then 'Cette zone contient d''autres zones : son type ne peut plus changer.'
          else 'Cette zone contient d''autres zones : sortez-les d''abord.'
        end
        using errcode = '22023';
    end if;
    if exists (
      select 1 from public.biens b
      where b.zone_id = new.id and b.user_id = new.user_id and b.archived_at is null
    ) then
      raise exception '%', case
          when new.type <> old.type then 'Cette rue a des biens : elle reste une rue.'
          else 'Cette rue a des biens : elle ne peut pas être retirée.'
        end
        using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

comment on function public.zones_verifier() is
  'Déclencheur : calcule la clé d''une zone et garde l''arbre secteur, quartier, rue cohérent.';

revoke all on function public.zones_verifier() from public, anon, authenticated;

create trigger zones_verifier
  before insert or update on public.zones
  for each row execute function public.zones_verifier();

revoke all on table public.zones from public, anon, authenticated;
grant select, insert, update on table public.zones to authenticated;

alter table public.zones enable row level security;

create policy zones_lecture_proprietaire on public.zones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy zones_creation_proprietaire on public.zones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy zones_modification_proprietaire on public.zones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Rattachement des biens à leur rue
-- ---------------------------------------------------------------------------
alter table public.biens
  add column zone_id uuid,
  add column adresse_numero integer,
  add column adresse_suffixe text not null default '',
  add constraint biens_zone_fk
    foreign key (user_id, zone_id)
    references public.zones (user_id, id);

comment on column public.biens.zone_id is
  'Rue du bien, retrouvée ou créée par la base à partir de l''adresse.';
comment on column public.biens.adresse_numero is
  'Numéro dans la voie, tiré de l''adresse par la base (vide : pas de numéro).';
comment on column public.biens.adresse_suffixe is
  'Suffixe du numéro (bis, ter, une lettre), tiré de l''adresse par la base.';

create index biens_zone_idx on public.biens (user_id, zone_id) where zone_id is not null;

-- La rue d'une adresse, retrouvée ou créée. Une ville vide retrouve la rue du même nom dans
-- n'importe quelle commune (la plus ancienne). S'exécute avec les droits du compte connecté :
-- les règles d'accès par ligne de « zones » s'appliquent (aucune rue pour un autre compte).
create or replace function public.rue_de_l_adresse(p_user uuid, p_voie text, p_ville text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  commune text := btrim(regexp_replace(coalesce(p_ville, ''), '\s+', ' ', 'g'));
  cle_v text := public.cle_voie(p_voie);
  cle_complete text;
  rue uuid;
begin
  if cle_v = '' then
    return null;
  end if;
  cle_complete := cle_v || '|' || public.normaliser_recherche(commune);

  if commune = '' then
    select z.id into rue from public.zones z
    where z.user_id = p_user and z.type = 'rue' and z.archived_at is null
      and split_part(z.cle, '|', 1) = cle_v
    order by z.created_at, z.id
    limit 1;
  else
    select z.id into rue from public.zones z
    where z.user_id = p_user and z.type = 'rue' and z.archived_at is null
      and z.cle = cle_complete;
  end if;
  if rue is not null then
    return rue;
  end if;

  insert into public.zones (user_id, nom, type, commune)
  values (p_user, p_voie, 'rue', commune)
  on conflict (user_id, cle) where type = 'rue' and archived_at is null do nothing
  returning id into rue;

  if rue is null then
    -- Créée au même instant par un autre enregistrement : on la relit.
    select z.id into rue from public.zones z
    where z.user_id = p_user and z.type = 'rue' and z.archived_at is null
      and z.cle = cle_complete;
  end if;
  return rue;
end;
$$;

comment on function public.rue_de_l_adresse(uuid, text, text) is
  'La rue (zone) d''une voie dans une commune : retrouvée, ou créée si elle n''existe pas.';

revoke all on function public.rue_de_l_adresse(uuid, text, text) from public, anon;
grant execute on function public.rue_de_l_adresse(uuid, text, text) to authenticated;

-- Déclencheur : à la création d'un bien, et quand son adresse ou sa ville change, tire le
-- numéro de l'adresse et rattache le bien à sa rue. Ce que l'application enverrait dans ces
-- trois colonnes est ignoré.
create or replace function public.biens_rattacher_rue()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  d record;
begin
  if tg_op = 'UPDATE'
     and new.adresse is not distinct from old.adresse
     and new.ville is not distinct from old.ville then
    new.zone_id := old.zone_id;
    new.adresse_numero := old.adresse_numero;
    new.adresse_suffixe := old.adresse_suffixe;
    -- Rue retirée entre-temps : le bien en retrouve (ou en crée) une.
    if new.zone_id is not null or new.archived_at is not null then
      return new;
    end if;
  end if;

  select * into d from public.decouper_adresse(new.adresse);
  new.adresse_numero := d.numero;
  new.adresse_suffixe := d.suffixe;
  new.zone_id := public.rue_de_l_adresse(new.user_id, d.voie, new.ville);
  return new;
end;
$$;

comment on function public.biens_rattacher_rue() is
  'Déclencheur : rattache un bien à sa rue (créée au besoin) et note son numéro dans la voie.';

revoke all on function public.biens_rattacher_rue() from public, anon, authenticated;

create trigger biens_rattacher_rue
  before insert or update on public.biens
  for each row execute function public.biens_rattacher_rue();

-- Les biens déjà saisis sont rattachés une fois. Leur date de modification ne bouge pas.
alter table public.biens disable trigger biens_maj_updated_at;
update public.biens set zone_id = null where zone_id is null;
alter table public.biens enable trigger biens_maj_updated_at;

-- ---------------------------------------------------------------------------
-- 4. Synthèse des zones
-- ---------------------------------------------------------------------------
-- Pour chaque zone active, sous-zones comprises (un quartier compte les biens de ses rues,
-- un secteur ceux de ses quartiers et de ses rues) :
--   - biens : nombre de biens connus actifs ; par_statut : leur nombre par statut ;
--   - contacts : contacts liés, comptés une fois : propriétaires, vendeurs d'un projet sur
--     un bien de la zone, personnes d'un échange noté sur un bien de la zone ;
--   - derniere_action_le, derniere_action_type : l'échange le plus récent noté sur un bien
--     de la zone ou avec l'un de ses propriétaires ;
--   - mandats : mandats signés sur un bien de la zone ; ventes : offres acceptées (ventes
--     non annulées).
create or replace function public.zones_synthese()
returns table (
  zone_id uuid,
  biens integer,
  par_statut jsonb,
  contacts integer,
  derniere_action_le date,
  derniere_action_type text,
  mandats integer,
  ventes integer
)
language sql
stable
set search_path = ''
as $$
  with recursive
  arbre (ancetre, zone) as (
    select z.id, z.id from public.zones z where z.archived_at is null
    union all
    select a.ancetre, z.id
    from arbre a
    join public.zones z on z.parent_id = a.zone and z.archived_at is null
  ),
  biens_zone as (
    select a.ancetre, b.id as bien_id, b.statut
    from arbre a
    join public.biens b on b.zone_id = a.zone and b.archived_at is null
  ),
  statuts as (
    select s.ancetre, jsonb_object_agg(s.statut, s.nombre) as par_statut, sum(s.nombre)::integer as biens
    from (
      select bz.ancetre, bz.statut, count(*)::integer as nombre
      from biens_zone bz group by 1, 2
    ) s
    group by 1
  ),
  proprietaires as (
    select bz.ancetre, bz.bien_id, bp.contact_id
    from biens_zone bz
    join public.biens_proprietaires bp on bp.bien_id = bz.bien_id and bp.archived_at is null
  ),
  personnes as (
    select p.ancetre, p.contact_id from proprietaires p
    union
    select bz.ancetre, pv.contact_id
    from biens_zone bz
    join public.projets_vendeurs pv on pv.bien_id = bz.bien_id and pv.archived_at is null
    union
    select bz.ancetre, ac.contact_id
    from biens_zone bz
    join public.activites ac on ac.bien_id = bz.bien_id and ac.archived_at is null
    where ac.contact_id is not null
  ),
  liees as (
    select pe.ancetre, count(*)::integer as nombre
    from personnes pe
    join public.contacts c on c.id = pe.contact_id and c.archived_at is null
    group by 1
  ),
  actions as (
    select distinct on (x.ancetre) x.ancetre, x.date_activite, x.type
    from (
      select bz.ancetre, ac.date_activite, ac.heure, ac.type
      from biens_zone bz
      join public.activites ac on ac.bien_id = bz.bien_id and ac.archived_at is null
      union all
      select p.ancetre, ac.date_activite, ac.heure, ac.type
      from proprietaires p
      join public.activites ac on ac.contact_id = p.contact_id and ac.archived_at is null
    ) x
    order by x.ancetre, x.date_activite desc, x.heure desc
  ),
  signes as (
    select bz.ancetre, count(*)::integer as nombre
    from biens_zone bz
    join public.mandats m on m.bien_id = bz.bien_id and m.archived_at is null
    group by 1
  ),
  vendus as (
    select bz.ancetre, count(*)::integer as nombre
    from biens_zone bz
    join public.transactions t
      on t.bien_id = bz.bien_id and t.archived_at is null and t.etat <> 'annulee'
    group by 1
  )
  select
    z.id,
    coalesce(s.biens, 0),
    coalesce(s.par_statut, '{}'::jsonb),
    coalesce(l.nombre, 0),
    ac.date_activite,
    ac.type,
    coalesce(si.nombre, 0),
    coalesce(v.nombre, 0)
  from public.zones z
  left join statuts s on s.ancetre = z.id
  left join liees l on l.ancetre = z.id
  left join actions ac on ac.ancetre = z.id
  left join signes si on si.ancetre = z.id
  left join vendus v on v.ancetre = z.id
  where z.archived_at is null;
$$;

comment on function public.zones_synthese() is
  'Zones de prospection : pour chaque zone, sous-zones comprises, biens par statut, contacts liés, dernière action, mandats et ventes.';

revoke all on function public.zones_synthese() from public, anon, authenticated;
grant execute on function public.zones_synthese() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Les biens d'une rue
-- ---------------------------------------------------------------------------
-- Chaque bien actif de la rue avec son numéro et son dernier échange : le plus récent noté
-- sur le bien ou avec l'un de ses propriétaires (notes comprises). L'ordre des numéros est
-- fait par l'application.
create or replace function public.zone_rue_biens(p_zone uuid)
returns table (
  bien_id uuid,
  adresse text,
  complement text,
  etage smallint,
  ville text,
  type text,
  statut text,
  adresse_numero integer,
  adresse_suffixe text,
  dernier_echange_le date,
  dernier_echange_type text,
  dernier_echange_texte text
)
language sql
stable
set search_path = ''
as $$
  select
    b.id, b.adresse, b.complement, b.etage, b.ville, b.type, b.statut,
    b.adresse_numero, b.adresse_suffixe,
    e.date_activite, e.type, left(e.compte_rendu, 160)
  from public.biens b
  left join lateral (
    select ac.date_activite, ac.type, ac.compte_rendu
    from public.activites ac
    where ac.archived_at is null
      and (
        ac.bien_id = b.id
        or ac.contact_id in (
          select bp.contact_id from public.biens_proprietaires bp
          where bp.bien_id = b.id and bp.archived_at is null
        )
      )
    order by ac.date_activite desc, ac.heure desc, ac.created_at desc
    limit 1
  ) e on true
  where b.zone_id = p_zone and b.archived_at is null;
$$;

comment on function public.zone_rue_biens(uuid) is
  'Les biens actifs d''une rue, avec leur numéro dans la voie et leur dernier échange.';

revoke all on function public.zone_rue_biens(uuid) from public, anon, authenticated;
grant execute on function public.zone_rue_biens(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Vider le projet de test : les zones aussi
-- ---------------------------------------------------------------------------
create or replace function public.vider_donnees_test()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  compte uuid := auth.uid();
  nb integer;
  total integer := 0;
begin
  if compte is null then
    raise exception 'Connectez-vous pour vider les données.' using errcode = '42501';
  end if;
  if not exists (select 1 from prive.projet_de_test) then
    raise exception 'Les données ne peuvent être vidées que sur le projet de test.'
      using errcode = '22023';
  end if;

  -- Des tables qui dépendent des autres vers les fiches principales.
  delete from public.priorites_du_jour where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.transactions where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.offres where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats_comptes_rendus where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.taches where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats_avenants where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.mandats where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_proposes where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.activites where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.appels_sans_accord where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_proprietaires where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.projets_acquereurs where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.projets_vendeurs where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_photos where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens_prix where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.contacts where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.biens where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.zones where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;

  return total;
end;
$$;

comment on function public.vider_donnees_test() is
  'Projet de test seulement : supprime toutes les fiches du compte connecté (sauf ses réglages). Refuse d''agir sans la marque prive.projet_de_test.';

revoke all on function public.vider_donnees_test() from public, anon;
grant execute on function public.vider_donnees_test() to authenticated;
