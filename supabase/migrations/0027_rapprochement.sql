-- 0027_rapprochement
-- Rapprochement acquéreurs-biens (étape 2.7) : proposer le bon bien à la bonne personne.
-- Le calcul se fait dans la base, pour rester rapide quand les fiches se comptent par milliers.
--   1. Nouvelle règle d'automatisation « rapprochement » (Réglages → Automatisations) : active
--      ou non, marge de budget en % (5 conseillés) et nombre de jours pendant lesquels un bien
--      entré en mandat ou baissé de prix reste dans le bloc Nouveautés (14 conseillés).
--   2. Table « biens_proposes » : nouvelle colonne « prix_propose », le prix du bien au moment
--      où il a été proposé (rempli par la base). Un bien déjà proposé ou refusé n'est reproposé
--      que si son prix est passé sous ce prix.
--   3. Fonction « rapprochement_score » : un bien face à un projet acquéreur. Critères : type
--      (et type secondaire), secteur, budget (avec la marge), surface, pièces, critères
--      indispensables (cherchés dans la description du bien). Chaque critère est rempli,
--      proche, inconnu, non rempli ou indifférent ; le score (0 à 100) pèse les critères
--      renseignés. Un critère non rempli écarte le bien. Même calcul, testé, dans
--      src/features/rapprochement/score.ts.
--   4. « acquereurs_correspondants » (fiche Bien), « biens_correspondants » (projet acquéreur),
--      « rapprochements_nouveaux » (bloc Nouveautés de l'écran Aujourd'hui).
--   5. « proposer_bien_correspondant » : le bien entre dans la sélection de l'acquéreur (ou y
--      est reproposé après une baisse de prix) et une tâche de contact est créée pour le jour.
-- Aucune donnée existante n'est supprimée. Conventions : voir docs/donnees.md.

-- ---------------------------------------------------------------------------
-- 1. La règle « rapprochement ».
-- ---------------------------------------------------------------------------
create or replace function public.regle_automatisation_connue(p_regle text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_regle in (
    'relance_suivante', 'estimation_realisee', 'visite_terminee', 'checklist_mise_en_vente',
    'compte_rendu_vendeur', 'alertes_mandat', 'echeancier_compromis', 'acte_signe',
    'revue_sans_action', 'rapprochement'
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Le prix au moment de la proposition.
-- ---------------------------------------------------------------------------
alter table public.biens_proposes add column prix_propose integer
  constraint biens_proposes_prix_propose_positif check (prix_propose >= 0);

comment on column public.biens_proposes.prix_propose is
  'Prix du bien quand il a été proposé (rempli par la base). Sous ce prix, le bien peut être reproposé.';

-- Les propositions déjà enregistrées : le prix affiché à ce moment-là, sinon le prix actuel.
update public.biens_proposes bp
  set prix_propose = coalesce(
    (select h.prix from public.biens_prix h
     where h.bien_id = bp.bien_id and h.user_id = bp.user_id and h.created_at <= bp.created_at
     order by h.created_at desc limit 1),
    (select b.prix from public.biens b where b.id = bp.bien_id and b.user_id = bp.user_id)
  )
  where prix_propose is null;

create or replace function public.biens_proposes_noter_prix()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.prix_propose is null then
    select b.prix into new.prix_propose
    from public.biens b
    where b.id = new.bien_id and b.user_id = new.user_id;
  end if;
  return new;
end;
$$;

comment on function public.biens_proposes_noter_prix() is
  'Déclencheur : note le prix du bien au moment où il est proposé.';

revoke all on function public.biens_proposes_noter_prix() from public, anon, authenticated;

create trigger biens_proposes_noter_prix
  before insert on public.biens_proposes
  for each row execute function public.biens_proposes_noter_prix();

-- ---------------------------------------------------------------------------
-- 3. Le score d'un bien pour un projet acquéreur.
-- Résultat : { "score": 0 à 100, "retenu": booléen, "criteres": [ { "cle", "etat",
-- "poids", "texte"? } ] }. États : rempli, proche, inconnu, non_rempli, indifferent.
-- Poids : type 20, secteur 20, budget 30, surface 10, pièces 10, indispensables 10 (partagés
-- entre eux). Rempli compte entier, proche et inconnu pour moitié, non rempli pour rien ;
-- un critère indifférent ne compte pas.
-- ---------------------------------------------------------------------------
create or replace function public.rapprochement_score(
  b public.biens,
  p public.projets_acquereurs,
  p_marge integer
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  criteres jsonb := '[]'::jsonb;
  etat text;
  type_ok boolean;
  categorie text;
  lieu text;
  ville text;
  secteur text;
  surface numeric;
  items text[] := '{}';
  item text;
  texte text;
  gagne numeric := 0;
  total numeric := 0;
  c jsonb;
begin
  -- Type et type secondaire (un terrain n'a pas de type secondaire).
  type_ok := cardinality(p.types_biens) = 0 or b.type = any (p.types_biens);
  categorie := case
    when cardinality(p.categories_biens) = 0 or b.type = 'terrain' then 'ok'
    when b.categorie is null then 'inconnu'
    when b.categorie = any (p.categories_biens) then 'ok'
    else 'non'
  end;
  etat := case
    when cardinality(p.types_biens) = 0 and cardinality(p.categories_biens) = 0 then 'indifferent'
    when not type_ok or categorie = 'non' then 'non_rempli'
    when categorie = 'inconnu' then 'inconnu'
    else 'rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'type', 'etat', etat, 'poids', 20);

  -- Secteur : un secteur cité dans la commune, le code postal ou l'adresse (début de mot) ;
  -- la commune du bien citée dans le secteur (« Oullins centre ») : proche.
  if cardinality(p.secteurs) = 0 then
    etat := 'indifferent';
  else
    etat := 'non_rempli';
    lieu := ' ' || public.normaliser_recherche(concat_ws(' ', b.ville, b.code_postal, b.adresse));
    ville := public.normaliser_recherche(b.ville);
    foreach secteur in array p.secteurs loop
      secteur := public.normaliser_recherche(secteur);
      continue when secteur = '';
      if position(' ' || secteur in lieu) > 0 then
        etat := 'rempli';
        exit;
      elsif ville <> '' and position(' ' || ville in ' ' || secteur) > 0 then
        etat := 'proche';
      end if;
    end loop;
  end if;
  criteres := criteres || jsonb_build_object('cle', 'secteur', 'etat', etat, 'poids', 20);

  -- Budget, avec la marge de négociation.
  etat := case
    when p.budget_max is null then 'indifferent'
    when b.prix is null then 'inconnu'
    when b.prix <= p.budget_max then
      case when p.budget_min is not null and b.prix < p.budget_min then 'proche' else 'rempli' end
    when b.prix <= p.budget_max * (1 + greatest(coalesce(p_marge, 0), 0) / 100.0) then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'budget', 'etat', etat, 'poids', 30);

  -- Surface (celle du terrain pour un terrain) : 10 % de moins reste proche.
  surface := case when b.type = 'terrain' then b.surface_terrain else b.surface end;
  etat := case
    when p.surface_min is null then 'indifferent'
    when surface is null then 'inconnu'
    when surface >= p.surface_min then 'rempli'
    when surface >= p.surface_min * 0.9 then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'surface', 'etat', etat, 'poids', 10);

  -- Pièces (sans objet pour un terrain) : une de moins reste proche.
  etat := case
    when p.pieces_min is null or b.type = 'terrain' then 'indifferent'
    when b.pieces is null then 'inconnu'
    when b.pieces >= p.pieces_min then 'rempli'
    when b.pieces = p.pieces_min - 1 then 'proche'
    else 'non_rempli'
  end;
  criteres := criteres || jsonb_build_object('cle', 'pieces', 'etat', etat, 'poids', 10);

  -- Critères indispensables : une ligne par critère (séparés par une virgule, un point-virgule,
  -- un « + », un « / » ou un retour à la ligne ; 10 au plus). Trouvé dans la description du
  -- bien : rempli ; sinon : à vérifier (inconnu). Jamais éliminatoire.
  foreach item in array regexp_split_to_array(p.criteres_indispensables, '[\n,;+/]+') loop
    item := btrim(item);
    continue when char_length(item) < 2;
    items := items || item;
    exit when cardinality(items) = 10;
  end loop;
  if cardinality(items) > 0 then
    texte := ' ' || public.normaliser_recherche(b.description);
    foreach item in array items loop
      criteres := criteres || jsonb_build_object(
        'cle', 'indispensable',
        'texte', item,
        'etat', case
          when position(' ' || public.normaliser_recherche(item) in texte) > 0 then 'rempli'
          else 'inconnu'
        end,
        'poids', 10.0 / cardinality(items)
      );
    end loop;
  end if;

  for c in select * from jsonb_array_elements(criteres) loop
    continue when c ->> 'etat' = 'indifferent';
    total := total + (c ->> 'poids')::numeric;
    gagne := gagne + (c ->> 'poids')::numeric * case c ->> 'etat'
      when 'rempli' then 1 when 'non_rempli' then 0 else 0.5 end;
  end loop;

  return jsonb_build_object(
    'score', case when total = 0 then 100 else round(100 * gagne / total)::integer end,
    'retenu', not jsonb_path_exists(criteres, '$[*] ? (@.etat == "non_rempli")'),
    'criteres', criteres
  );
end;
$$;

comment on function public.rapprochement_score(public.biens, public.projets_acquereurs, integer) is
  'Rapprochement d''un bien et d''un projet acquéreur : score de 0 à 100, retenu ou non, et état de chaque critère.';

revoke all on function public.rapprochement_score(public.biens, public.projets_acquereurs, integer)
  from public, anon;
grant execute on function public.rapprochement_score(public.biens, public.projets_acquereurs, integer)
  to authenticated;

-- La marge de budget réglée (en %), 5 par défaut.
create or replace function public.rapprochement_marge()
returns integer
language sql
stable
set search_path = ''
as $$
  select public.automatisation_delai((select auth.uid()), 'rapprochement', 'marge', 5);
$$;

comment on function public.rapprochement_marge() is
  'Marge de budget du rapprochement, en pourcentage (réglage « rapprochement », 5 par défaut).';

revoke all on function public.rapprochement_marge() from public, anon;
grant execute on function public.rapprochement_marge() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Les listes.
-- Projets retenus : actifs, non archivés, avec un budget. Un bien déjà dans la sélection
-- (proposé, intéressé, à visiter ou refusé) en est écarté, sauf si son prix est passé sous le
-- prix auquel il a été proposé (« reproposition »).
-- ---------------------------------------------------------------------------
create or replace function public.acquereurs_correspondants(
  p_bien uuid,
  p_limite integer default 50
)
returns table (
  projet_acquereur_id uuid,
  contact_id uuid,
  score integer,
  criteres jsonb,
  prix_propose integer
)
language sql
stable
set search_path = ''
as $$
  with bien as (
    select * from public.biens where id = p_bien and archived_at is null
  ),
  calcul as (
    select p.id, p.contact_id, bp.prix_propose,
           public.rapprochement_score(b, p, public.rapprochement_marge()) as r
    from bien b
    join public.projets_acquereurs p
      on p.user_id = b.user_id and p.etat = 'actif' and p.archived_at is null
         and p.budget_max is not null
    left join public.biens_proposes bp
      on bp.projet_acquereur_id = p.id and bp.bien_id = b.id and bp.archived_at is null
    where bp.id is null or b.prix < bp.prix_propose
  )
  select id, contact_id, (r ->> 'score')::integer, r -> 'criteres', prix_propose
  from calcul
  where (r ->> 'retenu')::boolean
  order by (r ->> 'score')::integer desc, id
  limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;

comment on function public.acquereurs_correspondants(uuid, integer) is
  'Fiche Bien : les projets acquéreurs actifs auxquels le bien correspond, du meilleur score au moins bon.';

revoke all on function public.acquereurs_correspondants(uuid, integer) from public, anon;
grant execute on function public.acquereurs_correspondants(uuid, integer) to authenticated;

-- Projet acquéreur : les biens en mandat qui lui correspondent.
create or replace function public.biens_correspondants(
  p_projet uuid,
  p_limite integer default 50
)
returns table (
  bien_id uuid,
  score integer,
  criteres jsonb,
  prix_propose integer
)
language sql
stable
set search_path = ''
as $$
  with projet as (
    select * from public.projets_acquereurs
    where id = p_projet and archived_at is null and etat = 'actif' and budget_max is not null
  ),
  calcul as (
    select b.id, bp.prix_propose,
           public.rapprochement_score(b, p, public.rapprochement_marge()) as r
    from projet p
    join public.biens b
      on b.user_id = p.user_id and b.statut = 'en_mandat' and b.archived_at is null
    left join public.biens_proposes bp
      on bp.projet_acquereur_id = p.id and bp.bien_id = b.id and bp.archived_at is null
    where bp.id is null or b.prix < bp.prix_propose
  )
  select id, (r ->> 'score')::integer, r -> 'criteres', prix_propose
  from calcul
  where (r ->> 'retenu')::boolean
  order by (r ->> 'score')::integer desc, id
  limit least(greatest(coalesce(p_limite, 50), 1), 200);
$$;

comment on function public.biens_correspondants(uuid, integer) is
  'Projet acquéreur actif : les biens en mandat qui lui correspondent, du meilleur score au moins bon.';

revoke all on function public.biens_correspondants(uuid, integer) from public, anon;
grant execute on function public.biens_correspondants(uuid, integer) to authenticated;

-- Bloc Nouveautés : les biens entrés en mandat ou baissés de prix depuis peu (14 jours
-- conseillés, réglables) et les acquéreurs à qui les proposer. Rien si la règle est
-- désactivée. « total » : le nombre de lignes avant la limite.
create or replace function public.rapprochements_nouveaux(
  p_aujourdhui date,
  p_limite integer default 30
)
returns table (
  bien_id uuid,
  evenement text,
  evenement_le date,
  ancien_prix integer,
  projet_acquereur_id uuid,
  contact_id uuid,
  score integer,
  prix_propose integer,
  total bigint
)
language sql
stable
set search_path = ''
as $$
  with reglage as (
    select (select auth.uid()) as uid,
           p_aujourdhui - public.automatisation_delai(
             (select auth.uid()), 'rapprochement', 'jours', 14
           ) as depuis
    where public.automatisation_active((select auth.uid()), 'rapprochement')
  ),
  -- Entrée en mandat : la signature d'un mandat actif.
  mandats as (
    select m.bien_id, 'mandat'::text as evenement, m.date_signature as le, null::integer as ancien
    from public.mandats m, reglage r
    where m.etat = 'actif' and m.archived_at is null and m.date_signature >= r.depuis
  ),
  -- Baisse de prix : un prix noté sous le précédent.
  prix as (
    select h.bien_id, h.prix, h.created_at,
           lag(h.prix) over (partition by h.bien_id order by h.created_at) as precedent
    from public.biens_prix h, reglage r
    where h.created_at >= (r.depuis - 400)::timestamp
  ),
  baisses as (
    select distinct on (x.bien_id)
           x.bien_id, 'baisse'::text, (x.created_at at time zone 'Europe/Paris')::date, x.precedent
    from prix x, reglage r
    where x.precedent is not null and x.prix < x.precedent
      and (x.created_at at time zone 'Europe/Paris')::date >= r.depuis
    order by x.bien_id, x.created_at desc
  ),
  -- Un événement par bien : le plus récent.
  evenements as (
    select distinct on (e.bien_id) e.*
    from (select * from mandats union all select * from baisses) e
    join public.biens b on b.id = e.bien_id and b.statut = 'en_mandat' and b.archived_at is null
    order by e.bien_id, e.le desc, e.evenement
  ),
  lignes as (
    select e.bien_id, e.evenement, e.le, e.ancien, c.projet_acquereur_id, c.contact_id,
           c.score, c.prix_propose
    from evenements e
    cross join lateral public.acquereurs_correspondants(e.bien_id, 200) c
  )
  select bien_id, evenement, le, ancien, projet_acquereur_id, contact_id, score, prix_propose,
         count(*) over ()
  from lignes
  order by le desc, bien_id, score desc, projet_acquereur_id
  limit least(greatest(coalesce(p_limite, 30), 1), 200);
$$;

comment on function public.rapprochements_nouveaux(date, integer) is
  'Écran Aujourd''hui, bloc Nouveautés : biens récemment entrés en mandat ou baissés de prix, et les acquéreurs à qui les proposer.';

revoke all on function public.rapprochements_nouveaux(date, integer) from public, anon;
grant execute on function public.rapprochements_nouveaux(date, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Proposer un bien correspondant : sélection et tâche de contact, en une opération.
-- ---------------------------------------------------------------------------
create or replace function public.proposer_bien_correspondant(
  p_projet uuid,
  p_bien uuid,
  p_titre text default null,
  p_motif text default ''
)
returns setof public.taches
language plpgsql
set search_path = ''
as $$
declare
  p public.projets_acquereurs;
  b public.biens;
  bp public.biens_proposes;
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  select * into p from public.projets_acquereurs where id = p_projet and archived_at is null;
  if not found then
    raise exception 'Projet introuvable.' using errcode = 'P0002';
  end if;
  if p.etat <> 'actif' then
    raise exception 'Ce projet d''achat n''est plus en cours : rouvrez-le avant de lui proposer un bien.'
      using errcode = '22023';
  end if;
  select * into b from public.biens where id = p_bien and archived_at is null;
  if not found then
    raise exception 'Bien introuvable.' using errcode = 'P0002';
  end if;
  if b.statut <> 'en_mandat' then
    raise exception 'Un bien se propose une fois le mandat signé.' using errcode = '22023';
  end if;

  select * into bp from public.biens_proposes
  where projet_acquereur_id = p_projet and bien_id = p_bien and archived_at is null;
  if not found then
    insert into public.biens_proposes (user_id, projet_acquereur_id, bien_id, prix_propose)
    values (p.user_id, p_projet, p_bien, b.prix);
  elsif b.prix is not null and bp.prix_propose is not null and b.prix < bp.prix_propose then
    -- Reproposé après une baisse de prix : la réponse précédente est remise à zéro.
    update public.biens_proposes
      set propose_le = aujourdhui, prix_propose = b.prix, reaction = null, raison_refus = ''
      where id = bp.id;
  else
    raise exception 'Ce bien est déjà dans la sélection de cet acquéreur.' using errcode = '22023';
  end if;

  return query
    insert into public.taches (
      user_id, titre, motif, categorie, echeance, contact_id, bien_id, projet_acquereur_id
    )
    values (
      p.user_id,
      left(coalesce(nullif(btrim(p_titre), ''), 'Proposer le bien : ' || b.adresse), 200),
      left(coalesce(p_motif, ''), 2000),
      'relance',
      aujourdhui,
      p.contact_id,
      p_bien,
      p.id
    )
    returning *;
end;
$$;

comment on function public.proposer_bien_correspondant(uuid, uuid, text, text) is
  'Propose un bien à un acquéreur : il entre dans la sélection (ou y est reproposé après une baisse de prix) et une tâche de contact est créée pour le jour.';

revoke all on function public.proposer_bien_correspondant(uuid, uuid, text, text) from public, anon;
grant execute on function public.proposer_bien_correspondant(uuid, uuid, text, text)
  to authenticated;
