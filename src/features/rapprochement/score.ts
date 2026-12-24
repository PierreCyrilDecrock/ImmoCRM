import { formaterPrix, formaterSurface } from '../../lib/nombres'
import { normaliserRecherche } from '../../lib/recherche'

/**
 * Rapprochement acquéreurs-biens (étape 2.7) : un bien face à un projet acquéreur.
 *
 * La base fait le calcul (fonction `rapprochement_score`, migration 0027) pour rester rapide
 * avec beaucoup de fiches ; cette fonction en est le miroir exact, testé : mêmes critères, mêmes
 * poids, mêmes états. Toute évolution se fait des deux côtés.
 *
 * Critères : type (et type secondaire), secteur, budget (avec la marge réglable), surface,
 * pièces, critères indispensables. Chacun est rempli, proche, inconnu (information absente du
 * bien, ou critère à vérifier), non rempli ou indifférent (l'acquéreur ne l'a pas précisé).
 * Un critère non rempli écarte le bien ; les autres font le score.
 */

export type EtatCritere = 'rempli' | 'proche' | 'inconnu' | 'non_rempli' | 'indifferent'
export type CleCritere = 'type' | 'secteur' | 'budget' | 'surface' | 'pieces' | 'indispensable'

export type Critere = {
  cle: CleCritere
  etat: EtatCritere
  poids: number
  /** Le critère indispensable tel que l'acquéreur l'a écrit. */
  texte?: string
}

export type Rapprochement = {
  /** De 0 à 100. */
  score: number
  /** Aucun critère non rempli : le bien peut être proposé. */
  retenu: boolean
  criteres: Critere[]
}

/** Ce que le calcul lit d'un bien. */
export type BienRapproche = {
  type: string
  categorie: string | null
  prix: number | null
  surface: number | null
  surface_terrain: number | null
  pieces: number | null
  adresse: string
  code_postal: string
  ville: string
  description: string
}

/** Ce que le calcul lit d'un projet acquéreur. */
export type RechercheRapprochee = {
  types_biens: string[]
  categories_biens: string[]
  secteurs: string[]
  budget_min: number | null
  budget_max: number | null
  surface_min: number | null
  pieces_min: number | null
  criteres_indispensables: string
}

/** Marge de budget conseillée, en % (réglable dans Réglages → Automatisations). */
export const MARGE_CONSEILLEE = 5

export const POIDS: Record<CleCritere, number> = {
  type: 20,
  secteur: 20,
  budget: 30,
  surface: 10,
  pieces: 10,
  indispensable: 10,
}

/** Au plus 10 critères indispensables sont cherchés. */
export const MAX_INDISPENSABLES = 10

/** Rempli compte entier, proche et inconnu pour moitié, non rempli pour rien. */
const FACTEURS: Record<Exclude<EtatCritere, 'indifferent'>, number> = {
  rempli: 1,
  proche: 0.5,
  inconnu: 0.5,
  non_rempli: 0,
}

/** Les critères indispensables, un par morceau (virgule, point-virgule, +, /, retour à la ligne). */
export function decouperIndispensables(texte: string): string[] {
  return texte
    .split(/[\n,;+/]+/)
    .map((morceau) => morceau.trim())
    .filter((morceau) => morceau.length >= 2)
    .slice(0, MAX_INDISPENSABLES)
}

/** Vrai si `cherche` apparaît dans `texte` au début d'un mot (textes normalisés). */
function citeEnDebutDeMot(texte: string, cherche: string): boolean {
  return ` ${texte}`.includes(` ${cherche}`)
}

function etatType(bien: BienRapproche, recherche: RechercheRapprochee): EtatCritere {
  if (recherche.types_biens.length === 0 && recherche.categories_biens.length === 0) {
    return 'indifferent'
  }
  const typeOk = recherche.types_biens.length === 0 || recherche.types_biens.includes(bien.type)
  const categorie =
    recherche.categories_biens.length === 0 || bien.type === 'terrain'
      ? 'ok'
      : bien.categorie === null
        ? 'inconnu'
        : recherche.categories_biens.includes(bien.categorie)
          ? 'ok'
          : 'non'
  if (!typeOk || categorie === 'non') return 'non_rempli'
  return categorie === 'inconnu' ? 'inconnu' : 'rempli'
}

/** Les mots qui commencent un nom de voie (textes normalisés). */
const TYPES_VOIE = 'rue|route|avenue|chemin|boulevard|cours|chaussee|allee|impasse|voie|passage'

/**
 * « Route de Lyon » mène à Lyon, elle n'y est pas : ce qui suit « route de », « rue d’ »… est
 * marqué pour ne plus passer pour la commune du bien.
 */
function masquerDirections(adresse: string): string {
  return ` ${adresse}`.replace(new RegExp(` (${TYPES_VOIE}) (de|d) `, 'g'), ' $1 $2 #').trim()
}

function etatSecteur(bien: BienRapproche, recherche: RechercheRapprochee): EtatCritere {
  if (recherche.secteurs.length === 0) return 'indifferent'
  const lieu = normaliserRecherche([bien.ville, bien.code_postal, bien.adresse].join(' '))
  const lieuSansDirections = normaliserRecherche(
    [bien.ville, bien.code_postal, masquerDirections(normaliserRecherche(bien.adresse))].join(' '),
  )
  // Un secteur qui nomme lui-même une voie (« route de Lyon ») se cherche dans l'adresse entière.
  const nommeUneVoie = new RegExp(`^(${TYPES_VOIE})( |$)`)
  const ville = normaliserRecherche(bien.ville)
  let etat: EtatCritere = 'non_rempli'
  for (const brut of recherche.secteurs) {
    const secteur = normaliserRecherche(brut)
    if (secteur === '') continue
    if (citeEnDebutDeMot(nommeUneVoie.test(secteur) ? lieu : lieuSansDirections, secteur)) {
      return 'rempli'
    }
    // La commune du bien citée dans le secteur (« Oullins centre ») : proche.
    if (ville !== '' && citeEnDebutDeMot(secteur, ville)) etat = 'proche'
  }
  return etat
}

function etatBudget(
  bien: BienRapproche,
  recherche: RechercheRapprochee,
  marge: number,
): EtatCritere {
  const { budget_max: max, budget_min: min } = recherche
  if (max === null) return 'indifferent'
  if (bien.prix === null) return 'inconnu'
  if (bien.prix <= max) return min !== null && bien.prix < min ? 'proche' : 'rempli'
  return bien.prix <= max * (1 + Math.max(marge, 0) / 100) ? 'proche' : 'non_rempli'
}

/** La surface qui compte : celle du terrain pour un terrain. */
export function surfaceRapprochee(bien: BienRapproche): number | null {
  return bien.type === 'terrain' ? bien.surface_terrain : bien.surface
}

function etatSurface(bien: BienRapproche, recherche: RechercheRapprochee): EtatCritere {
  if (recherche.surface_min === null) return 'indifferent'
  const surface = surfaceRapprochee(bien)
  if (surface === null) return 'inconnu'
  if (surface >= recherche.surface_min) return 'rempli'
  return surface >= recherche.surface_min * 0.9 ? 'proche' : 'non_rempli'
}

function etatPieces(bien: BienRapproche, recherche: RechercheRapprochee): EtatCritere {
  if (recherche.pieces_min === null || bien.type === 'terrain') return 'indifferent'
  if (bien.pieces === null) return 'inconnu'
  if (bien.pieces >= recherche.pieces_min) return 'rempli'
  return bien.pieces === recherche.pieces_min - 1 ? 'proche' : 'non_rempli'
}

/** Le rapprochement d'un bien et d'une recherche, comme le calcule la base. */
export function rapprocher(
  bien: BienRapproche,
  recherche: RechercheRapprochee,
  marge: number = MARGE_CONSEILLEE,
): Rapprochement {
  const criteres: Critere[] = [
    { cle: 'type', etat: etatType(bien, recherche), poids: POIDS.type },
    { cle: 'secteur', etat: etatSecteur(bien, recherche), poids: POIDS.secteur },
    { cle: 'budget', etat: etatBudget(bien, recherche, marge), poids: POIDS.budget },
    { cle: 'surface', etat: etatSurface(bien, recherche), poids: POIDS.surface },
    { cle: 'pieces', etat: etatPieces(bien, recherche), poids: POIDS.pieces },
  ]
  const indispensables = decouperIndispensables(recherche.criteres_indispensables)
  const description = normaliserRecherche(bien.description)
  for (const texte of indispensables) {
    criteres.push({
      cle: 'indispensable',
      texte,
      // Trouvé dans la description : rempli ; sinon, à vérifier. Jamais éliminatoire.
      etat: citeEnDebutDeMot(description, normaliserRecherche(texte)) ? 'rempli' : 'inconnu',
      poids: POIDS.indispensable / indispensables.length,
    })
  }
  return { ...noter(criteres), criteres }
}

/** Le score et la décision, d'après l'état des critères. */
export function noter(criteres: readonly Critere[]): { score: number; retenu: boolean } {
  let total = 0
  let gagne = 0
  for (const critere of criteres) {
    if (critere.etat === 'indifferent') continue
    total += critere.poids
    gagne += critere.poids * FACTEURS[critere.etat]
  }
  return {
    score: total === 0 ? 100 : Math.round((100 * gagne) / total),
    retenu: !criteres.some((critere) => critere.etat === 'non_rempli'),
  }
}

// ---------------------------------------------------------------------------
// Lecture de la base et affichage
// ---------------------------------------------------------------------------

const ETATS: readonly EtatCritere[] = ['rempli', 'proche', 'inconnu', 'non_rempli', 'indifferent']
const CLES: readonly CleCritere[] = [
  'type',
  'secteur',
  'budget',
  'surface',
  'pieces',
  'indispensable',
]

/** Les critères renvoyés par la base (JSON) ; ce qui n'est pas lisible est laissé de côté. */
export function lireCriteres(json: unknown): Critere[] {
  if (!Array.isArray(json)) return []
  return json.flatMap((brut: unknown): Critere[] => {
    if (typeof brut !== 'object' || brut === null) return []
    const { cle, etat, poids, texte } = brut as Record<string, unknown>
    if (!CLES.includes(cle as CleCritere) || !ETATS.includes(etat as EtatCritere)) return []
    return [
      {
        cle: cle as CleCritere,
        etat: etat as EtatCritere,
        poids: typeof poids === 'number' ? poids : Number(poids) || 0,
        ...(typeof texte === 'string' ? { texte } : {}),
      },
    ]
  })
}

const NOMS: Record<CleCritere, string> = {
  type: 'Type',
  secteur: 'Secteur',
  budget: 'Budget',
  surface: 'Surface',
  pieces: 'Pièces',
  indispensable: 'Indispensable',
}

/**
 * Un critère en quelques mots, pour une pastille : « Budget : 3 % au-dessus », « Balcon :
 * à vérifier ». Les critères indifférents ne sont pas affichés (`null`).
 */
export function libelleCritere(
  critere: Critere,
  contexte: { bien: BienRapproche; recherche: RechercheRapprochee },
): string | null {
  if (critere.etat === 'indifferent') return null
  const { bien, recherche } = contexte
  const nom =
    critere.cle === 'indispensable' ? (critere.texte ?? NOMS.indispensable) : NOMS[critere.cle]
  if (critere.cle === 'indispensable') {
    return critere.etat === 'rempli' ? `${nom} : cité dans l’annonce` : `${nom} : à vérifier`
  }
  if (critere.etat === 'inconnu') return `${nom} : non renseigné`
  if (critere.cle === 'budget' && critere.etat === 'proche' && bien.prix !== null) {
    const max = recherche.budget_max
    if (max !== null && bien.prix > max) {
      return `Budget : ${Math.ceil(((bien.prix - max) / max) * 100)} % au-dessus`
    }
    return 'Budget : sous le minimum'
  }
  if (critere.cle === 'budget' && bien.prix !== null && recherche.budget_max !== null) {
    return `Budget : ${formaterPrix(recherche.budget_max)} au plus`
  }
  if (critere.cle === 'surface' && recherche.surface_min !== null) {
    const surface = surfaceRapprochee(bien)
    return critere.etat === 'proche' && surface !== null
      ? `Surface : ${formaterSurface(surface)} pour ${formaterSurface(recherche.surface_min)}`
      : `Surface : ${formaterSurface(recherche.surface_min)} au moins`
  }
  if (critere.cle === 'pieces' && recherche.pieces_min !== null) {
    return critere.etat === 'proche'
      ? `Pièces : une de moins (${recherche.pieces_min} voulues)`
      : `Pièces : ${recherche.pieces_min} au moins`
  }
  if (critere.cle === 'secteur' && critere.etat === 'proche') return 'Secteur : même commune'
  return nom
}

/** Genre de la pastille d'un critère : vert rempli, orange proche, gris à vérifier. */
export function genreCritere(etat: EtatCritere): 'succes' | 'alerte' | 'neutre' {
  if (etat === 'rempli') return 'succes'
  if (etat === 'proche') return 'alerte'
  return 'neutre'
}
