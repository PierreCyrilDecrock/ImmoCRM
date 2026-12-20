import { validerTrace, type Contour, type Sommet } from './contour'

/**
 * La reprise des secteurs et des quartiers d'avant en zones dessinées (phase I, étape I.3) :
 * la logique pure. Pour chaque secteur et chaque quartier, un contour est **proposé** (l'enveloppe
 * des biens placés de la zone, élargie de 30 m) ; l'utilisateur le valide, le retouche ou le
 * reporte, rien n'est jamais appliqué sans lui. Une campagne rattachée à une rue donne, par la
 * même méthode, une zone « Rue X » à créer.
 *
 * Les positions sont des sommets `[latitude, longitude]`, comme le tracé de la carte ; le
 * contour GeoJSON (`[longitude, latitude]`) est produit par `traceVersContour`, seule porte
 * entre les deux écritures (voir `contour.ts`).
 */

/** Élargissement de l'enveloppe des biens : décision D6 du plan. */
export const ELARGISSEMENT_METRES = 30

/** En dessous de ce nombre de biens placés, aucun contour n'est proposé : la zone est « à tracer ». */
export const BIENS_PLACES_MIN = 3

/** 1° de latitude, en mètres. 1° de longitude vaut ce nombre fois le cosinus de la latitude. */
const METRES_PAR_DEGRE = 111_320

/** Tolérance de l'alignement : le double de l'aire d'un triangle plat, en m². */
const TOLERANCE_ALIGNEMENT = 1

/** Pas des arcs de l'élargissement : 30° entre deux points d'un coin arrondi. */
const PAS_ARC = Math.PI / 6

type Plan = { x: number; y: number }

/** Passe de `[latitude, longitude]` à des mètres (x vers l'est, y vers le nord), autour de `lat0`. */
function projeter(sommet: Sommet, cosLat0: number): Plan {
  return {
    x: sommet[1] * METRES_PAR_DEGRE * cosLat0,
    y: sommet[0] * METRES_PAR_DEGRE,
  }
}

function deprojeter(point: Plan, cosLat0: number): Sommet {
  return [point.y / METRES_PAR_DEGRE, point.x / (METRES_PAR_DEGRE * cosLat0)]
}

function cosinusMoyen(sommets: readonly Sommet[]): number {
  if (sommets.length === 0) return 1
  const moyenne = sommets.reduce((somme, s) => somme + s[0], 0) / sommets.length
  return Math.max(Math.cos((moyenne * Math.PI) / 180), 1e-6)
}

function produit(o: Plan, a: Plan, b: Plan): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/**
 * L'enveloppe convexe des points : le plus petit contour convexe qui les contient, dans le sens
 * inverse des aiguilles d'une montre (vu avec le nord en haut). Les points en double et les
 * points posés sur un côté ne sont pas des sommets. Moins de trois sommets distincts, ou des
 * points alignés : liste vide (aucune surface).
 */
export function enveloppeConvexe(points: readonly Sommet[]): Sommet[] {
  const cosLat0 = cosinusMoyen(points)
  const uniques = new Map<string, { sommet: Sommet; plan: Plan }>()
  for (const sommet of points) {
    if (!Number.isFinite(sommet[0]) || !Number.isFinite(sommet[1])) continue
    const cle = `${sommet[0]}|${sommet[1]}`
    if (!uniques.has(cle)) uniques.set(cle, { sommet, plan: projeter(sommet, cosLat0) })
  }
  const triees = [...uniques.values()].sort((a, b) => a.plan.x - b.plan.x || a.plan.y - b.plan.y)
  if (triees.length < 3) return []

  const moitie = (liste: readonly { sommet: Sommet; plan: Plan }[]) => {
    const chaine: { sommet: Sommet; plan: Plan }[] = []
    for (const point of liste) {
      for (;;) {
        const n = chaine.length
        const a = chaine[n - 2]
        const b = chaine[n - 1]
        if (a === undefined || b === undefined) break
        if (produit(a.plan, b.plan, point.plan) > TOLERANCE_ALIGNEMENT) break
        chaine.pop()
      }
      chaine.push(point)
    }
    chaine.pop()
    return chaine
  }
  const enveloppe = [...moitie(triees), ...moitie([...triees].reverse())]
  return enveloppe.length < 3 ? [] : enveloppe.map((p) => p.sommet)
}

/**
 * Élargit un contour convexe (celui de `enveloppeConvexe`) de `metres` dans toutes les
 * directions : chaque côté est repoussé vers l'extérieur et chaque coin est arrondi, par
 * paliers de 30°. Un contour convexe reste convexe, donc ses côtés ne se croisent jamais, même
 * pour un triangle très pointu (un angle vif ne dessine pas de pointe). Moins de trois sommets
 * ou un élargissement nul : le contour est rendu tel quel.
 */
export function elargir(contour: readonly Sommet[], metres: number): Sommet[] {
  if (contour.length < 3 || !(metres > 0)) return [...contour]
  const cosLat0 = cosinusMoyen(contour)
  let plan = contour.map((s) => projeter(s, cosLat0))
  // Le sens inverse des aiguilles d'une montre : la normale extérieure d'un côté est à sa droite.
  const aire = plan.reduce((somme, p, i) => {
    const suivant = plan[(i + 1) % plan.length] as Plan
    return somme + (p.x * suivant.y - suivant.x * p.y)
  }, 0)
  if (aire < 0) plan = [...plan].reverse()

  const n = plan.length
  const angleNormale = (de: Plan, vers: Plan) => Math.atan2(-(vers.x - de.x), vers.y - de.y)
  const resultat: Plan[] = []
  for (let i = 0; i < n; i += 1) {
    const avant = plan[(i + n - 1) % n] as Plan
    const sommet = plan[i] as Plan
    const apres = plan[(i + 1) % n] as Plan
    const debut = angleNormale(avant, sommet)
    let ecart = angleNormale(sommet, apres) - debut
    while (ecart < 0) ecart += 2 * Math.PI
    while (ecart >= 2 * Math.PI) ecart -= 2 * Math.PI
    const paliers = Math.max(1, Math.ceil(ecart / PAS_ARC))
    for (let k = 0; k <= paliers; k += 1) {
      const angle = debut + (ecart * k) / paliers
      resultat.push({
        x: sommet.x + metres * Math.cos(angle),
        y: sommet.y + metres * Math.sin(angle),
      })
    }
  }
  return resultat.map((p) => deprojeter(p, cosLat0))
}

/**
 * Le contour proposé pour des biens placés : leur enveloppe élargie de 30 m. `null` quand il
 * y a moins de trois biens, qu'ils sont alignés ou superposés, ou que le résultat ne ferait pas
 * un contour valide (la zone est alors « à tracer »).
 */
export function propositionPourBiens(
  positions: readonly Sommet[],
  metres: number = ELARGISSEMENT_METRES,
): Contour | null {
  if (positions.length < BIENS_PLACES_MIN) return null
  const enveloppe = enveloppeConvexe(positions)
  if (enveloppe.length < 3) return null
  const trace = elargir(enveloppe, metres)
  const controle = validerTrace(trace)
  return controle.ok ? controle.contour : null
}

// ---------------------------------------------------------------------------
// Le plan de reprise
// ---------------------------------------------------------------------------

/** Ce qu'il faut savoir d'une zone pour la reprendre. */
export type ZoneAReprendre = {
  id: string
  nom: string
  type: string
  parent_id: string | null
  commune: string
  archived_at: string | null
}

/** Un bien de la carte (`carte_biens`) : sa position et sa rue. */
export type BienPlace = {
  id: string
  latitude: number
  longitude: number
  /** La rue du bien, ou `null`. */
  zoneId: string | null
  /** Position « au centre de la commune » : le bien ne compte pour aucune zone (D11). */
  approximative?: boolean
}

export type CampagneARattacher = {
  id: string
  nom: string
  zone_id: string | null
  archived_at: string | null
}

/** Pas assez de biens placés, ou des biens alignés (aucune surface à entourer). */
export type RaisonATracer = 'peu_de_biens' | 'alignes'

export type GenreReprise = 'secteur' | 'quartier' | 'rue'

export type ElementReprise = {
  /** Identifiant dans la liste : celui de la zone, ou `rue:<id>` pour une zone à créer. */
  cle: string
  genre: GenreReprise
  /** La zone d'avant (le secteur, le quartier, ou la rue dont on tire la zone). */
  zoneId: string
  /** Le nom de la zone convertie ou créée. */
  nom: string
  commune: string
  /** Un quartier se reprend après son secteur : l'identifiant du secteur encore à convertir. */
  apres: string | null
  /** Les biens placés de la zone d'avant (ceux de ses rues et de ses quartiers). */
  biensPlaces: number
  /** Leurs identifiants. */
  biensIds: string[]
  /** Pourquoi la zone est « à tracer » (sans proposition) ; `null` quand elle a une proposition. */
  raison: RaisonATracer | null
  /** Le contour proposé ; `null` : la zone est « à tracer ». */
  proposition: Contour | null
  /** Les campagnes rattachées à la zone d'avant (elles suivent, ou, pour une rue, sont reportées). */
  campagnes: { id: string; nom: string }[]
}

export type RueRestee = {
  rueId: string
  nom: string
  biensPlaces: number
  campagnes: { id: string; nom: string }[]
}

export type PlanDeReprise = {
  /** Dans l'ordre de l'écran : un secteur puis ses quartiers, les quartiers seuls, les rues. */
  elements: ElementReprise[]
  /** Les rues de moins de trois biens placés : leurs campagnes restent sur la rue. */
  ruesRestees: RueRestee[]
}

function comparerNoms(a: { nom: string }, b: { nom: string }): number {
  return a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' })
}

/**
 * Le plan de la reprise : pour chaque secteur et chaque quartier actif sa proposition ; pour
 * chaque rue qui porte une campagne active et compte trois biens placés au moins, la zone à
 * en tirer (même méthode, au nom de la rue) ; les autres rues portant une campagne sont
 * listées à part, la campagne y reste. Toutes les propositions sont calculées ici, d'un seul
 * coup, **avant** la première conversion : un secteur converti n'aurait plus ses quartiers.
 */
export function planDeReprise(
  zones: readonly ZoneAReprendre[],
  biens: readonly BienPlace[],
  campagnes: readonly CampagneARattacher[],
): PlanDeReprise {
  const actives = zones.filter((z) => z.archived_at === null)
  const parId = new Map(actives.map((z) => [z.id, z]))

  // Les rues sous chaque zone (la zone comprise, si c'est une rue).
  const enfants = new Map<string, ZoneAReprendre[]>()
  for (const zone of actives) {
    if (zone.parent_id === null || !parId.has(zone.parent_id)) continue
    const liste = enfants.get(zone.parent_id) ?? []
    liste.push(zone)
    enfants.set(zone.parent_id, liste)
  }
  const ruesSous = (racine: ZoneAReprendre): Set<string> => {
    const rues = new Set<string>()
    const vues = new Set<string>()
    const aVoir = [racine]
    while (aVoir.length > 0) {
      const courante = aVoir.pop() as ZoneAReprendre
      if (vues.has(courante.id)) continue
      vues.add(courante.id)
      if (courante.type === 'rue') rues.add(courante.id)
      aVoir.push(...(enfants.get(courante.id) ?? []))
    }
    return rues
  }

  const biensParRue = new Map<string, BienPlace[]>()
  for (const bien of biens) {
    if (bien.approximative === true || bien.zoneId === null) continue
    const liste = biensParRue.get(bien.zoneId) ?? []
    liste.push(bien)
    biensParRue.set(bien.zoneId, liste)
  }
  const biensDe = (racine: ZoneAReprendre): BienPlace[] =>
    [...ruesSous(racine)].flatMap((rueId) => biensParRue.get(rueId) ?? [])

  const campagnesActives = campagnes.filter((c) => c.archived_at === null && c.zone_id !== null)
  const campagnesDe = (zoneId: string) =>
    campagnesActives
      .filter((c) => c.zone_id === zoneId)
      .map((c) => ({ id: c.id, nom: c.nom }))
      .sort(comparerNoms)

  const element = (zone: ZoneAReprendre, genre: GenreReprise, apres: string | null) => {
    const places = biensDe(zone)
    const proposition = propositionPourBiens(places.map((b) => [b.latitude, b.longitude] as Sommet))
    const resultat: ElementReprise = {
      cle: genre === 'rue' ? `rue:${zone.id}` : zone.id,
      genre,
      zoneId: zone.id,
      nom: zone.nom,
      commune: zone.commune,
      apres,
      biensPlaces: places.length,
      biensIds: places.map((b) => b.id),
      raison:
        proposition !== null ? null : places.length < BIENS_PLACES_MIN ? 'peu_de_biens' : 'alignes',
      proposition,
      campagnes: campagnesDe(zone.id),
    }
    return resultat
  }

  const secteurs = actives.filter((z) => z.type === 'secteur').sort(comparerNoms)
  const quartiers = actives.filter((z) => z.type === 'quartier').sort(comparerNoms)
  const elements: ElementReprise[] = []
  const placees = new Set<string>()
  for (const secteur of secteurs) {
    elements.push(element(secteur, 'secteur', null))
    for (const quartier of quartiers) {
      if (quartier.parent_id !== secteur.id) continue
      elements.push(element(quartier, 'quartier', secteur.id))
      placees.add(quartier.id)
    }
  }
  for (const quartier of quartiers) {
    if (!placees.has(quartier.id)) elements.push(element(quartier, 'quartier', null))
  }

  // Les rues qui portent une campagne.
  const ruesRestees: RueRestee[] = []
  const rues = actives
    .filter((z) => z.type === 'rue' && campagnesDe(z.id).length > 0)
    .sort(comparerNoms)
  for (const rue of rues) {
    const nombre = (biensParRue.get(rue.id) ?? []).length
    if (nombre < BIENS_PLACES_MIN) {
      ruesRestees.push({
        rueId: rue.id,
        nom: rue.nom,
        biensPlaces: nombre,
        campagnes: campagnesDe(rue.id),
      })
    } else {
      elements.push(element(rue, 'rue', null))
    }
  }
  return { elements, ruesRestees }
}

/** Les éléments du plan qu'on peut reprendre maintenant : un quartier attend son secteur. */
export function attendSonSecteur(
  element: ElementReprise,
  plan: PlanDeReprise,
): ElementReprise | null {
  if (element.apres === null) return null
  return plan.elements.find((e) => e.zoneId === element.apres && e.genre === 'secteur') ?? null
}

/** « 5 zones sur 7 à convertir ». */
export function phraseResteAConvertir(restantes: number, total: number): string {
  const sur = Math.max(total, restantes)
  return `${restantes.toLocaleString('fr-FR')} zone${restantes > 1 ? 's' : ''} sur ${sur.toLocaleString('fr-FR')} à convertir`
}

/** Le décompte d'une proposition, en une ligne : « 6 biens placés · 2 campagnes suivent ». */
export function phraseAvant(element: ElementReprise): string {
  const biens = `${element.biensPlaces.toLocaleString('fr-FR')} bien${element.biensPlaces > 1 ? 's' : ''} placé${element.biensPlaces > 1 ? 's' : ''}`
  const n = element.campagnes.length
  if (n === 0) return biens
  if (element.genre === 'rue') return `${biens} · ${n} campagne${n > 1 ? 's' : ''} à reporter`
  return `${biens} · ${n} campagne${n > 1 ? 's' : ''} ${n > 1 ? 'suivent' : 'suit'}`
}

/** Pourquoi la zone est à tracer, en une phrase. */
export function phraseATracer(raison: RaisonATracer): string {
  return raison === 'peu_de_biens'
    ? 'Moins de trois biens placés : aucun contour ne peut être proposé. Tracez-la vous-même.'
    : 'Les biens sont alignés : aucun contour ne peut être proposé. Tracez-la vous-même.'
}

// ---------------------------------------------------------------------------
// La vignette : le dessin de la proposition, sans fond de carte
// ---------------------------------------------------------------------------

export type DessinVignette = {
  /** Les sommets du contour, `x,y x,y …`, pour un polygone SVG ; `null` sans proposition. */
  contour: string | null
  /** Les biens à dessiner. `propre` : un bien de la zone d'avant ; `dedans` : dans le contour. */
  points: { x: number; y: number; propre: boolean }[]
}

const AUTRES_BIENS_MAX = 300

/**
 * Dessin d'une proposition dans une boîte de `largeur` × `hauteur` : le contour et les biens
 * placés (ceux de la zone d'avant en plein, les autres seulement s'ils sont dans le cadre). Le
 * cadre est celui du contour et des biens de la zone, avec une marge ; l'échelle est la même
 * dans les deux sens (un carré reste un carré). Pur, testé.
 */
export function dessinerVignette(
  contour: Contour | null,
  biens: readonly BienPlace[],
  propres: ReadonlySet<string>,
  largeur = 240,
  hauteur = 150,
): DessinVignette {
  const sommets: Sommet[] =
    contour === null
      ? []
      : contour.coordinates[0].map(([longitude, latitude]) => [latitude, longitude] as Sommet)
  const cadre = [
    ...sommets,
    ...biens.filter((b) => propres.has(b.id)).map((b) => [b.latitude, b.longitude] as Sommet),
  ]
  if (cadre.length === 0) return { contour: null, points: [] }
  const cos = cosinusMoyen(cadre)
  const xs = cadre.map((s) => s[1] * cos)
  const ys = cadre.map((s) => s[0])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const marge = 0.08
  const etendueX = Math.max(maxX - minX, 1e-9)
  const etendueY = Math.max(maxY - minY, 1e-9)
  const echelle = Math.min(
    (largeur * (1 - 2 * marge)) / etendueX,
    (hauteur * (1 - 2 * marge)) / etendueY,
  )
  const decalX = (largeur - etendueX * echelle) / 2
  const decalY = (hauteur - etendueY * echelle) / 2
  const placer = (latitude: number, longitude: number) => ({
    x: Math.round((decalX + (longitude * cos - minX) * echelle) * 10) / 10,
    y: Math.round((hauteur - (decalY + (latitude - minY) * echelle)) * 10) / 10,
  })

  const points: DessinVignette['points'] = []
  let autres = 0
  for (const bien of biens) {
    const propre = propres.has(bien.id)
    if (!propre) {
      if (bien.approximative === true || autres >= AUTRES_BIENS_MAX) continue
      const x = bien.longitude * cos
      if (x < minX || x > maxX || bien.latitude < minY || bien.latitude > maxY) continue
      autres += 1
    }
    points.push({ ...placer(bien.latitude, bien.longitude), propre })
  }
  return {
    contour:
      contour === null
        ? null
        : sommets
            .slice(0, -1)
            .map(([latitude, longitude]) => {
              const { x, y } = placer(latitude, longitude)
              return `${x},${y}`
            })
            .join(' '),
    points,
  }
}

// ---------------------------------------------------------------------------
// « Ne pas reprendre »
// ---------------------------------------------------------------------------

/**
 * Ce que devient la zone refusée, en une ou deux phrases, pour la confirmation. Un secteur ou un
 * quartier est archivé (réversible, rien n'est supprimé) ; une rue n'a aucune zone à créer :
 * elle reste telle quelle, avec ses campagnes.
 */
export function phraseRefus(element: ElementReprise, enfants: number): string[] {
  const n = element.campagnes.length
  const lignes: string[] = []
  if (element.genre === 'rue') {
    lignes.push(
      `Aucune zone ne sera créée pour la rue « ${element.nom} » ; la rue reste telle quelle.`,
    )
    if (n > 0) {
      const liste = element.campagnes.map((c) => c.nom).join(', ')
      lignes.push(
        `${n > 1 ? 'Ses campagnes restent' : 'Sa campagne reste'} sur la rue, comme avant : ${liste}.`,
      )
    }
    lignes.push('Vous pourrez revenir sur ce choix depuis « Zones écartées ».')
    return lignes
  }
  const nom = element.genre === 'secteur' ? 'Le secteur' : 'Le quartier'
  lignes.push(
    `${nom} « ${element.nom} » ne sera pas converti : il est archivé, rien n’est supprimé.`,
  )
  if (enfants > 0) {
    const sous = element.genre === 'secteur' ? 'quartier' : 'rue'
    lignes.push(
      `Ses ${enfants} ${sous}${enfants > 1 ? 's' : ''} en sont détaché${enfants > 1 ? 's' : ''} et restent en place (ils ne seront pas rattachés de nouveau si vous le réintégrez).`,
    )
  }
  if (n > 0) {
    const liste = element.campagnes.map((c) => c.nom).join(', ')
    lignes.push(
      `${n > 1 ? `Ses ${n} campagnes restent rattachées` : 'Sa campagne reste rattachée'} à cette zone archivée : ${liste}. ${n > 1 ? 'Elles gardent' : 'Elle garde'} son nom, avec un avertissement, tant que vous ne la réintégrez pas ou ne changez pas leur zone.`,
    )
  }
  lignes.push('Vous pourrez la réintégrer à tout moment depuis « Zones écartées ».')
  return lignes
}

/** Clé de la mémoire de l'appareil pour les rues dont la zone est refusée (aucune zone à archiver). */
export const CLE_RUES_ECARTEES = 'immocrm.zones-reprise-rues-ecartees'

/** Lit la liste gardée sur l'appareil ; tout ce qui n'est pas une liste de textes est ignoré. */
export function lireRuesEcartees(brut: string | null): Set<string> {
  if (brut === null) return new Set()
  try {
    const valeur: unknown = JSON.parse(brut)
    if (!Array.isArray(valeur)) return new Set()
    return new Set(valeur.filter((v): v is string => typeof v === 'string'))
  } catch {
    return new Set()
  }
}

export function ecrireRuesEcartees(ecartees: ReadonlySet<string>): string {
  return JSON.stringify([...ecartees].sort())
}

/** Sépare les éléments à convertir de ceux dont la rue a été écartée sur cet appareil. */
export function separerEcartees(
  plan: PlanDeReprise,
  ruesEcartees: ReadonlySet<string>,
): { restants: PlanDeReprise; ecartes: ElementReprise[] } {
  const ecartes = plan.elements.filter((e) => e.genre === 'rue' && ruesEcartees.has(e.zoneId))
  return {
    restants: {
      ...plan,
      elements: plan.elements.filter((e) => !ecartes.includes(e)),
    },
    ecartes,
  }
}
