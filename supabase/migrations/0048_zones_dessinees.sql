-- 0048_zones_dessinees
-- Zones dessinées (phase I, étape I.1) : un contour pour chaque zone, et la base sait en
-- permanence quels biens sont dedans. Rien ne change encore à l'écran : les rues, quartiers et
-- secteurs d'avant continuent de fonctionner tels quels pendant toute la reprise.
--   1. Table « zones » : nouveau type « zone » ; colonnes « contour » (GeoJSON Polygon, un seul
--      anneau fermé de longitude puis latitude) et « contour_a_valider ». Une zone dessinée n'a
--      pas de zone parente. Le déclencheur « zones_verifier » laisse un secteur ou un quartier
--      passer au type « zone » (ses enfants sont alors détachés : leur « parent_id » devient
--      vide) et refuse tout contour mal formé, avec un message en français.
--   2. Fonctions « contour_valide » (le contrôle d'un contour) et « point_dans_contour » (un
--      point est-il dans un contour ?) : pures, sans extension. La règle des bords est écrite
--      dans docs/zones-dessinees.md : le contour compte comme dedans.
--   3. Table « zone_biens » (compte, zone, bien) : les biens actifs placés qui sont dans le
--      contour d'une zone dessinée active. Lecture seule pour le compte ; écrite uniquement
--      par les fonctions de la base.
--   4. Fonctions « recalculer_zone » et « recalculer_bien » et leurs déclencheurs : à la
--      création ou à la modification d'un contour, à l'archivage d'une zone ; à la création
--      d'un bien, au changement de sa position ou de son archivage. Un bien sans position
--      n'est dans aucune zone.
--   5. « zones_synthese » : une zone dessinée se lit par « zone_biens » ; rues, quartiers et
--      secteurs : inchangé (mêmes colonnes en sortie).
--   6. Fonction « zone_rues » : les rues dont au moins un bien placé est dans la zone.
--   7. Fonction « zone_apercu » : le décompte d'un contour pas encore enregistré (biens, rues,
--      contacts, mandats, zones qui se chevauchent), pour le tracé en direct de l'étape I.2.
--   8. « vider_donnees_test » vide aussi « zone_biens ».
-- Aucune donnée existante n'est modifiée ni supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. Deux segments se touchent-ils ? (outil de « contour_valide »)
-- ---------------------------------------------------------------------------
-- Vrai quand les segments (x1,y1)-(x2,y2) et (x3,y3)-(x4,y4) se croisent ou se touchent, même
-- par une extrémité ou en se recouvrant.
create or replace function public.segments_se_touchent(
  x1 double precision, y1 double precision, x2 double precision, y2 double precision,
  x3 double precision, y3 double precision, x4 double precision, y4 double precision
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  d1 double precision := (x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3);
  d2 double precision := (x4 - x3) * (y2 - y3) - (y4 - y3) * (x2 - x3);
  d3 double precision := (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
  d4 double precision := (x2 - x1) * (y4 - y1) - (y2 - y1) * (x4 - x1);
begin
  if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0))
     and ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)) then
    return true;
  end if;
  -- Une extrémité posée sur l'autre segment (points alignés, dans son rectangle).
  if d1 = 0 and x1 between least(x3, x4) and greatest(x3, x4)
     and y1 between least(y3, y4) and greatest(y3, y4) then return true; end if;
  if d2 = 0 and x2 between least(x3, x4) and greatest(x3, x4)
     and y2 between least(y3, y4) and greatest(y3, y4) then return true; end if;
  if d3 = 0 and x3 between least(x1, x2) and greatest(x1, x2)
     and y3 between least(y1, y2) and greatest(y1, y2) then return true; end if;
  if d4 = 0 and x4 between least(x1, x2) and greatest(x1, x2)
     and y4 between least(y1, y2) and greatest(y1, y2) then return true; end if;
  return false;
end;
$$;

comment on function public.segments_se_touchent(double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) is
  'Outil de contour_valide : deux segments se croisent-ils ou se touchent-ils ?';

revoke all on function public.segments_se_touchent(double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) from public, anon;
grant execute on function public.segments_se_touchent(double precision, double precision, double precision, double precision, double precision, double precision, double precision, double precision) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Contrôle d'un contour
-- ---------------------------------------------------------------------------
-- Rend le message d'erreur (en français) d'un contour mal formé, ou rien s'il est valide ou
-- absent. Un contour valide est un GeoJSON « Polygon » à un seul anneau, de positions
-- [longitude, latitude], fermé (dernière position = première), de 3 sommets distincts au moins
-- et 500 au plus, dont les côtés ne se croisent pas et qui entoure une surface.
create or replace function public.contour_valide(p_contour jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  anneau jsonb;
  pos jsonb;
  n integer;
  i integer;
  j integer;
  xs double precision[] := '{}';
  ys double precision[] := '{}';
  lon numeric;
  lat numeric;
  aire double precision := 0;
begin
  if p_contour is null then
    return null;
  end if;
  if jsonb_typeof(p_contour) <> 'object'
     or p_contour ->> 'type' is distinct from 'Polygon'
     or jsonb_typeof(p_contour -> 'coordinates') is distinct from 'array'
     or jsonb_array_length(p_contour -> 'coordinates') <> 1
     or jsonb_typeof(p_contour -> 'coordinates' -> 0) is distinct from 'array' then
    return 'Le tracé n''est pas un contour valide.';
  end if;

  anneau := p_contour -> 'coordinates' -> 0;
  n := jsonb_array_length(anneau);
  if n > 501 then
    return 'Le tracé a trop de points (500 au plus).';
  end if;

  for i in 0 .. n - 1 loop
    pos := anneau -> i;
    if jsonb_typeof(pos) <> 'array' or jsonb_array_length(pos) <> 2 then
      return 'Le tracé n''est pas un contour valide.';
    end if;
  end loop;

  if n < 4 or (anneau -> 0) <> (anneau -> (n - 1))
     or (select count(distinct e) from jsonb_array_elements(anneau) e) < 3 then
    return 'Posez au moins trois points.';
  end if;

  for i in 0 .. n - 1 loop
    pos := anneau -> i;
    if jsonb_typeof(pos -> 0) <> 'number' or jsonb_typeof(pos -> 1) <> 'number' then
      return 'Un point du tracé est hors de la carte.';
    end if;
    lon := (pos ->> 0)::numeric;
    lat := (pos ->> 1)::numeric;
    if lon < -180 or lon > 180 or lat < -90 or lat > 90 then
      return 'Un point du tracé est hors de la carte.';
    end if;
    xs := xs || lon::double precision;
    ys := ys || lat::double precision;
  end loop;

  -- Côtés numérotés de 1 à n-1 : le côté k va de la position k à la position k+1. Deux côtés
  -- voisins (et le premier avec le dernier) partagent un sommet : ils ne sont pas comparés.
  for i in 1 .. n - 2 loop
    for j in i + 2 .. n - 1 loop
      continue when i = 1 and j = n - 1;
      if public.segments_se_touchent(
           xs[i], ys[i], xs[i + 1], ys[i + 1], xs[j], ys[j], xs[j + 1], ys[j + 1]) then
        return 'Le tracé se croise : retouchez-le pour que les côtés ne se coupent pas.';
      end if;
    end loop;
  end loop;

  for i in 1 .. n - 1 loop
    aire := aire + xs[i] * ys[i + 1] - xs[i + 1] * ys[i];
  end loop;
  if aire = 0 then
    return 'Le tracé n''entoure aucune surface.';
  end if;
  return null;
end;
$$;

comment on function public.contour_valide(jsonb) is
  'Contrôle d''un contour GeoJSON Polygon : rend le message d''erreur en français, ou rien si le contour est valide ou absent.';

revoke all on function public.contour_valide(jsonb) from public, anon;
grant execute on function public.contour_valide(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Un point est-il dans un contour ?
-- ---------------------------------------------------------------------------
-- Le contour est un polygone plan en (longitude, latitude), sans projection. Règle des bords
-- (docs/zones-dessinees.md) : un point sur un sommet ou sur un côté est DANS la zone ; sinon
-- tir de rayon vers la droite, nombre impair de côtés coupés = dedans. Un point sans position,
-- ou un contour vide ou invalide : faux. Tout est en « double precision » ; le code
-- TypeScript de l'étape I.2 fait les mêmes calculs dans le même ordre.
create or replace function public.point_dans_contour(
  p_latitude double precision,
  p_longitude double precision,
  p_contour jsonb
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  anneau jsonb;
  n integer;
  i integer;
  dedans boolean := false;
  xi double precision;
  yi double precision;
  xj double precision;
  yj double precision;
begin
  if p_latitude is null or p_longitude is null or p_contour is null then
    return false;
  end if;
  if jsonb_typeof(p_contour) <> 'object' or p_contour ->> 'type' is distinct from 'Polygon' then
    return false;
  end if;
  anneau := p_contour #> '{coordinates,0}';
  if anneau is null or jsonb_typeof(anneau) <> 'array' then
    return false;
  end if;
  n := jsonb_array_length(anneau);
  if n < 4 then
    return false;
  end if;

  xj := (anneau -> 0 ->> 0)::double precision;
  yj := (anneau -> 0 ->> 1)::double precision;
  for i in 1 .. n - 1 loop
    xi := xj;
    yi := yj;
    xj := (anneau -> i ->> 0)::double precision;
    yj := (anneau -> i ->> 1)::double precision;
    -- Sur un côté (ou un sommet) : dedans.
    if abs((xj - xi) * (p_latitude - yi) - (yj - yi) * (p_longitude - xi)) <= 1e-12
       and p_longitude between least(xi, xj) and greatest(xi, xj)
       and p_latitude between least(yi, yj) and greatest(yi, yj) then
      return true;
    end if;
    if (yi > p_latitude) <> (yj > p_latitude)
       and p_longitude < (xj - xi) * (p_latitude - yi) / (yj - yi) + xi then
      dedans := not dedans;
    end if;
  end loop;
  return dedans;
end;
$$;

comment on function public.point_dans_contour(double precision, double precision, jsonb) is
  'Un point (latitude, longitude) est-il dans un contour GeoJSON Polygon ? Le contour compte comme dedans. Faux sans position ou sans contour valide.';

revoke all on function public.point_dans_contour(double precision, double precision, jsonb) from public, anon;
grant execute on function public.point_dans_contour(double precision, double precision, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Table « zones » : type « zone », contour, contour à valider
-- ---------------------------------------------------------------------------
alter table public.zones drop constraint zones_type_connu;
alter table public.zones
  add constraint zones_type_connu check (type in ('secteur', 'quartier', 'rue', 'zone')),
  add column contour jsonb,
  add column contour_a_valider boolean not null default false,
  add constraint zones_zone_sans_parent check (type <> 'zone' or parent_id is null);

comment on column public.zones.type is
  'secteur, quartier, rue, ou zone (zone dessinée, avec un contour).';
comment on column public.zones.contour is
  'Contour de la zone : GeoJSON Polygon, un seul anneau fermé de positions [longitude, latitude]. Vide pour une rue. Contrôlé par la base (contour_valide).';
comment on column public.zones.contour_a_valider is
  'Vrai quand le contour est une proposition de la reprise pas encore validée : la zone n''a alors aucun bien et n''est pas dessinée.';

-- Déclencheur : calcule la clé, garde l'arbre cohérent et contrôle le contour. Un secteur n'a
-- pas de parent ; un quartier est dans un secteur ; une rue est dans un quartier ou un secteur ;
-- une zone dessinée n'est dans aucune zone et ne contient aucune zone. Un secteur ou un
-- quartier peut devenir une zone : ses enfants sont alors détachés (leur parent devient vide).
-- Une zone qui contient des sous-zones ou des biens ne change pas de type et ne s'archive pas.
create or replace function public.zones_verifier()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  type_parent text;
  erreur text;
begin
  new.nom := btrim(regexp_replace(new.nom, '\s+', ' ', 'g'));
  new.commune := btrim(regexp_replace(new.commune, '\s+', ' ', 'g'));
  new.cle := public.cle_voie(new.nom) || '|' || public.normaliser_recherche(new.commune);

  if tg_op = 'UPDATE' then
    if old.type = 'zone' and new.type <> 'zone' then
      raise exception 'Une zone dessinée garde son type.' using errcode = '22023';
    end if;
    if old.type = 'rue' and new.type = 'zone' then
      raise exception 'Une rue ne devient pas une zone.' using errcode = '22023';
    end if;
    if new.type = 'zone' and old.type <> 'zone' then
      -- Passage d'un secteur ou d'un quartier au type « zone » : plus de parent, plus d'enfants.
      update public.zones z set parent_id = null
      where z.parent_id = new.id and z.user_id = new.user_id;
      new.parent_id := null;
    end if;
  end if;

  if new.type = 'zone' and new.parent_id is not null then
    raise exception 'Une zone dessinée ne se range dans aucune autre zone.' using errcode = '22023';
  end if;
  if new.type = 'rue' and new.contour is not null then
    raise exception 'Une rue n''a pas de contour.' using errcode = '22023';
  end if;
  if new.type = 'zone' and new.contour is null and not new.contour_a_valider then
    raise exception 'Une zone dessinée a besoin d''un contour.' using errcode = '22023';
  end if;
  if new.contour is not null and (tg_op = 'INSERT' or new.contour is distinct from old.contour) then
    erreur := public.contour_valide(new.contour);
    if erreur is not null then
      raise exception '%', erreur using errcode = '22023';
    end if;
  end if;

  if new.parent_id is not null and new.archived_at is null then
    select z.type into type_parent
    from public.zones z
    where z.id = new.parent_id and z.user_id = new.user_id and z.archived_at is null;
    if type_parent is null then
      raise exception 'La zone choisie pour la contenir n''existe plus.' using errcode = '22023';
    end if;
    if type_parent = 'zone' then
      raise exception 'Une zone dessinée ne contient aucune autre zone.' using errcode = '22023';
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
  'Déclencheur : calcule la clé d''une zone, garde l''arbre secteur, quartier, rue cohérent, laisse un secteur ou un quartier devenir une zone dessinée et contrôle le contour.';

-- ---------------------------------------------------------------------------
-- 5. Table « zone_biens » : les biens dans le contour d'une zone dessinée
-- ---------------------------------------------------------------------------
create table public.zone_biens (
  user_id uuid not null references auth.users (id) on delete cascade,
  zone_id uuid not null,
  bien_id uuid not null,
  constraint zone_biens_pkey primary key (zone_id, bien_id),
  constraint zone_biens_zone_fk
    foreign key (user_id, zone_id) references public.zones (user_id, id) on delete cascade,
  constraint zone_biens_bien_fk
    foreign key (user_id, bien_id) references public.biens (user_id, id) on delete cascade
);

comment on table public.zone_biens is
  'Appartenance calculée : un bien actif placé est dans le contour d''une zone dessinée active. Jamais écrite par l''application : tenue par les déclencheurs de la base.';

create index zone_biens_zone_idx on public.zone_biens (user_id, zone_id);
create index zone_biens_bien_idx on public.zone_biens (user_id, bien_id);

-- Les biens placés, pour retrouver vite ceux d'un rectangle (recalcul d'une zone).
create index biens_position_idx
  on public.biens (user_id, latitude, longitude)
  where latitude is not null and archived_at is null;

-- Lecture seule pour le compte : aucune écriture, même de son propre compte.
revoke all on table public.zone_biens from public, anon, authenticated;
grant select on table public.zone_biens to authenticated;

alter table public.zone_biens enable row level security;

create policy zone_biens_lecture_proprietaire on public.zone_biens
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 6. Recalcul de l'appartenance
-- ---------------------------------------------------------------------------
-- Une zone dessinée active, au contour validé, a une ligne par bien actif placé dans son
-- contour. Les biens du rectangle qui entoure le contour sont lus d'abord (index), puis testés
-- exactement. Ces fonctions écrivent dans « zone_biens » : elles s'exécutent avec les droits
-- du propriétaire de la base et ne sont appelables que par les déclencheurs.
create or replace function public.recalculer_zone(p_zone uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  z public.zones;
  min_lon double precision;
  max_lon double precision;
  min_lat double precision;
  max_lat double precision;
begin
  delete from public.zone_biens zb where zb.zone_id = p_zone;

  select * into z from public.zones where id = p_zone;
  if not found or z.type <> 'zone' or z.archived_at is not null
     or z.contour_a_valider or z.contour is null then
    return;
  end if;

  select min((e ->> 0)::double precision), max((e ->> 0)::double precision),
         min((e ->> 1)::double precision), max((e ->> 1)::double precision)
    into min_lon, max_lon, min_lat, max_lat
  from jsonb_array_elements(z.contour #> '{coordinates,0}') e;

  insert into public.zone_biens (user_id, zone_id, bien_id)
  select z.user_id, z.id, b.id
  from public.biens b
  where b.user_id = z.user_id
    and b.archived_at is null
    and b.latitude between min_lat and max_lat
    and b.longitude between min_lon and max_lon
    and public.point_dans_contour(b.latitude, b.longitude, z.contour);
end;
$$;

comment on function public.recalculer_zone(uuid) is
  'Recalcule les biens d''une zone dessinée (zone_biens). Appelée par les déclencheurs seulement.';

revoke all on function public.recalculer_zone(uuid) from public, anon, authenticated;

create or replace function public.recalculer_bien(p_bien uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.biens;
begin
  delete from public.zone_biens zb where zb.bien_id = p_bien;

  select * into b from public.biens where id = p_bien;
  if not found or b.archived_at is not null or b.latitude is null or b.longitude is null then
    return;
  end if;

  insert into public.zone_biens (user_id, zone_id, bien_id)
  select b.user_id, z.id, b.id
  from public.zones z
  where z.user_id = b.user_id
    and z.type = 'zone'
    and z.archived_at is null
    and not z.contour_a_valider
    and z.contour is not null
    and public.point_dans_contour(b.latitude, b.longitude, z.contour);
end;
$$;

comment on function public.recalculer_bien(uuid) is
  'Recalcule les zones dessinées qui contiennent un bien (zone_biens). Appelée par les déclencheurs seulement.';

revoke all on function public.recalculer_bien(uuid) from public, anon, authenticated;

create or replace function public.zones_recalculer_biens()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalculer_zone(new.id);
  return null;
end;
$$;

comment on function public.zones_recalculer_biens() is
  'Déclencheur : une zone dessinée créée, retouchée ou archivée recalcule ses biens.';

revoke all on function public.zones_recalculer_biens() from public, anon, authenticated;

create trigger zones_recalculer_creation
  after insert on public.zones
  for each row when (new.type = 'zone')
  execute function public.zones_recalculer_biens();

create trigger zones_recalculer_modification
  after update on public.zones
  for each row
  when (
    old.contour is distinct from new.contour
    or old.type is distinct from new.type
    or old.contour_a_valider is distinct from new.contour_a_valider
    or (old.archived_at is null) is distinct from (new.archived_at is null)
  )
  execute function public.zones_recalculer_biens();

create or replace function public.biens_recalculer_zones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalculer_bien(new.id);
  return null;
end;
$$;

comment on function public.biens_recalculer_zones() is
  'Déclencheur : un bien créé, déplacé ou archivé recalcule les zones dessinées qui le contiennent.';

revoke all on function public.biens_recalculer_zones() from public, anon, authenticated;

create trigger biens_recalculer_zones_creation
  after insert on public.biens
  for each row when (new.latitude is not null and new.archived_at is null)
  execute function public.biens_recalculer_zones();

create trigger biens_recalculer_zones_modification
  after update on public.biens
  for each row
  when (
    old.latitude is distinct from new.latitude
    or old.longitude is distinct from new.longitude
    or (old.archived_at is null) is distinct from (new.archived_at is null)
  )
  execute function public.biens_recalculer_zones();

-- ---------------------------------------------------------------------------
-- 7. Synthèse des zones : une zone dessinée se lit par « zone_biens »
-- ---------------------------------------------------------------------------
-- Mêmes colonnes en sortie. Pour une rue, un quartier ou un secteur : inchangé (sous-zones
-- comprises). Pour une zone dessinée : ses biens sont ceux de « zone_biens » ; biens par
-- statut, contacts liés, dernière action, mandats et ventes en découlent comme avant. Les
-- chiffres de deux zones qui se chevauchent ne s'additionnent pas.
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
  -- Les biens d'une rue, d'un quartier ou d'un secteur : par la rue du bien et l'arbre.
  -- Les biens d'une zone dessinée : par « zone_biens » (le contour fait foi, sans arbre).
  biens_zone as (
    select a.ancetre, b.id as bien_id, b.statut
    from arbre a
    join public.biens b on b.zone_id = a.zone and b.archived_at is null
    union all
    select zb.zone_id, b.id, b.statut
    from public.zone_biens zb
    join public.zones z on z.id = zb.zone_id and z.type = 'zone' and z.archived_at is null
    join public.biens b on b.id = zb.bien_id and b.archived_at is null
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
-- 8. Les rues d'une zone dessinée
-- ---------------------------------------------------------------------------
-- Les rues dont au moins un bien actif placé est dans la zone, avec leur nombre de biens dans
-- la zone et leur nombre de biens en tout. L'ordre est fait par l'application.
create or replace function public.zone_rues(p_zone uuid)
returns table (
  rue_id uuid,
  nom text,
  commune text,
  biens_dans_la_zone integer,
  biens_de_la_rue integer
)
language sql
stable
set search_path = ''
as $$
  select
    r.id,
    r.nom,
    r.commune,
    count(*)::integer,
    (select count(*)::integer from public.biens bt
      where bt.zone_id = r.id and bt.archived_at is null)
  from public.zone_biens zb
  join public.biens b on b.id = zb.bien_id and b.archived_at is null
  join public.zones r on r.id = b.zone_id and r.type = 'rue' and r.archived_at is null
  where zb.zone_id = p_zone
  group by r.id, r.nom, r.commune;
$$;

comment on function public.zone_rues(uuid) is
  'Les rues dont au moins un bien placé est dans la zone dessinée, avec leur nombre de biens dans la zone.';

revoke all on function public.zone_rues(uuid) from public, anon, authenticated;
grant execute on function public.zone_rues(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Décompte d'un contour pas encore enregistré
-- ---------------------------------------------------------------------------
-- Pour le tracé en direct : biens actifs placés dans le contour, rues touchées, contacts liés
-- (comptés comme « zones_synthese » : propriétaires, vendeurs d'un projet, personnes d'un
-- échange noté sur un bien de la zone), mandats signés, et zones dessinées qui se chevauchent
-- avec leur nombre de biens en commun. Un contour mal formé est refusé avec son message.
create or replace function public.zone_apercu(p_contour jsonb)
returns table (
  biens integer,
  rues integer,
  contacts integer,
  mandats integer,
  chevauchements jsonb
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  erreur text;
  min_lon double precision;
  max_lon double precision;
  min_lat double precision;
  max_lat double precision;
begin
  if p_contour is null then
    raise exception 'Posez au moins trois points.' using errcode = '22023';
  end if;
  erreur := public.contour_valide(p_contour);
  if erreur is not null then
    raise exception '%', erreur using errcode = '22023';
  end if;

  select min((e ->> 0)::double precision), max((e ->> 0)::double precision),
         min((e ->> 1)::double precision), max((e ->> 1)::double precision)
    into min_lon, max_lon, min_lat, max_lat
  from jsonb_array_elements(p_contour #> '{coordinates,0}') e;

  return query
  with dedans as (
    select b.id as bien_id, b.zone_id as rue_id
    from public.biens b
    where b.archived_at is null
      and b.latitude between min_lat and max_lat
      and b.longitude between min_lon and max_lon
      and public.point_dans_contour(b.latitude, b.longitude, p_contour)
  ),
  personnes as (
    select bp.contact_id
    from dedans d
    join public.biens_proprietaires bp on bp.bien_id = d.bien_id and bp.archived_at is null
    union
    select pv.contact_id
    from dedans d
    join public.projets_vendeurs pv on pv.bien_id = d.bien_id and pv.archived_at is null
    union
    select ac.contact_id
    from dedans d
    join public.activites ac on ac.bien_id = d.bien_id and ac.archived_at is null
    where ac.contact_id is not null
  ),
  chevauche as (
    select z.id as zone_id, z.nom, count(*)::integer as communs
    from dedans d
    join public.zone_biens zb on zb.bien_id = d.bien_id
    join public.zones z on z.id = zb.zone_id and z.archived_at is null
    group by z.id, z.nom
  )
  select
    (select count(*) from dedans)::integer,
    (select count(distinct d.rue_id) from dedans d where d.rue_id is not null)::integer,
    (select count(*) from personnes pe
      join public.contacts c on c.id = pe.contact_id and c.archived_at is null)::integer,
    (select count(*) from dedans d
      join public.mandats m on m.bien_id = d.bien_id and m.archived_at is null)::integer,
    coalesce(
      (select jsonb_agg(
         jsonb_build_object('zone_id', ch.zone_id, 'nom', ch.nom, 'biens_communs', ch.communs)
         order by ch.communs desc, ch.nom)
       from chevauche ch),
      '[]'::jsonb
    );
end;
$$;

comment on function public.zone_apercu(jsonb) is
  'Décompte d''un contour pas encore enregistré : biens, rues, contacts, mandats dedans, et zones dessinées qui se chevauchent.';

revoke all on function public.zone_apercu(jsonb) from public, anon, authenticated;
grant execute on function public.zone_apercu(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Vider le projet de test : l'appartenance aussi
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
  delete from public.formations where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.echeances_pro where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.trajets where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.depenses where user_id = compte;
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
  delete from public.annonces_pige where user_id = compte;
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
  delete from public.campagnes where user_id = compte;
  get diagnostics nb = row_count; total := total + nb;
  delete from public.zone_biens where user_id = compte;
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
