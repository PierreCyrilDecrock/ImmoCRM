/**
 * Le service public d'adresses françaises (Base Adresse Nationale), interrogé depuis le
 * navigateur pour deux choses : suggérer des adresses pendant la saisie d'un bien, et trouver
 * la position d'un bien sur la carte (étape 3.7).
 *
 * Service : géocodage de la Géoplateforme de l'IGN, qui a repris l'ancienne API Adresse
 * (api-adresse.data.gouv.fr, annoncée fermée fin janvier 2026). Gratuit, sans clé ni
 * inscription, 50 requêtes par seconde au plus depuis une même adresse IP (vérifié le
 * 13/12/2026). Données de la Base Adresse Nationale, sous Licence Ouverte (Etalab).
 *
 * Règle de confidentialité : **seule l'adresse part vers le service** — numéro et voie, code
 * postal, ville. Jamais le complément d'adresse (il peut contenir un nom : « chez M. … »),
 * jamais un nom, un téléphone ou un courriel. `texteAdresse` construit le texte envoyé et en
 * retire ce qui ressemble à un téléphone ou à un courriel ; c'est la seule porte de sortie.
 */

/** Adresse du service de recherche. */
export const URL_RECHERCHE_ADRESSES = 'https://data.geopf.fr/geocodage/search'

/** Le service refuse un texte de moins de 3 caractères ou de plus de 200. */
export const LONGUEUR_MIN_RECHERCHE = 3
export const LONGUEUR_MAX_RECHERCHE = 200

/** Score (de 0 à 1) en dessous duquel une position trouvée n'est pas retenue. */
export const SCORE_MIN_POSITION = 0.5

/** Pause entre deux recherches quand on place plusieurs biens d'affilée (5 par seconde). */
export const PAUSE_ENTRE_RECHERCHES_MS = 200

/** Précision d'une position trouvée par le service ; « manuelle » quand on la place à la main. */
export type SourcePosition = 'numero' | 'rue' | 'commune' | 'manuelle'

export type Position = { latitude: number; longitude: number; source: SourcePosition }

/** Une adresse proposée par le service. */
export type AdresseTrouvee = {
  /** Texte complet, pour la liste : « 12 Rue des Lilas 75012 Paris ». */
  libelle: string
  /** Numéro et voie (ou lieu-dit), pour le champ Adresse : « 12 Rue des Lilas ». */
  adresse: string
  codePostal: string
  ville: string
  position: Position
  /** Confiance du service, de 0 à 1. */
  score: number
}

/** Ce qui est envoyé au service : jamais le complément ni une coordonnée de personne. */
export type AdresseAEnvoyer = { adresse: string; code_postal?: string; ville?: string }

/** Retire ce qui ressemble à un courriel ou à un numéro de téléphone (8 chiffres et plus). */
function sansCoordonneesPersonnelles(texte: string): string {
  return texte
    .replace(/\S+@\S+/g, ' ')
    .replace(/(?:\+\d{1,3}[\s.-]?)?(?:\d[\s.-]?){8,}\d/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Le texte envoyé au service pour une adresse : numéro et voie, puis code postal et ville,
 * sans courriel ni téléphone, coupé à 200 caractères. `null` s'il reste moins de 3
 * caractères (rien n'est envoyé).
 */
export function texteAdresse(adresse: AdresseAEnvoyer): string | null {
  const morceaux = [adresse.adresse, adresse.code_postal ?? '', adresse.ville ?? '']
    .map(sansCoordonneesPersonnelles)
    .filter((morceau) => morceau !== '')
  const texte = morceaux.join(' ').slice(0, LONGUEUR_MAX_RECHERCHE).trim()
  // Le service veut un texte qui commence par une lettre ou un chiffre.
  const propre = texte.replace(/^[^\p{L}\p{N}]+/u, '')
  return propre.length < LONGUEUR_MIN_RECHERCHE ? null : propre
}

/** L'adresse de la requête envoyée au service. */
export function urlRecherche(
  texte: string,
  options: {
    limite: number
    autocompletion: boolean
    pres?: { latitude: number; longitude: number }
  },
): string {
  const parametres = new URLSearchParams({
    q: texte,
    index: 'address',
    limit: String(options.limite),
    autocomplete: options.autocompletion ? '1' : '0',
  })
  if (options.pres !== undefined) {
    parametres.set('lat', options.pres.latitude.toFixed(4))
    parametres.set('lon', options.pres.longitude.toFixed(4))
  }
  return `${URL_RECHERCHE_ADRESSES}?${parametres.toString()}`
}

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur.trim() : ''
}

function nombre(valeur: unknown): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null
}

function objet(valeur: unknown): Record<string, unknown> | null {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : null
}

/** La précision d'un résultat : au numéro, au milieu de la rue, ou au centre de la commune. */
export function sourceDuType(type: string): Exclude<SourcePosition, 'manuelle'> {
  if (type === 'housenumber') return 'numero'
  if (type === 'street') return 'rue'
  return 'commune'
}

/**
 * Lit la réponse du service (un ensemble d'objets GeoJSON). Un résultat incomplet ou hors
 * des bornes de la Terre est écarté ; une réponse inattendue donne une liste vide.
 */
export function lireReponseAdresses(reponse: unknown): AdresseTrouvee[] {
  const racine = objet(reponse)
  const elements = racine !== null && Array.isArray(racine.features) ? racine.features : []
  const trouvees: AdresseTrouvee[] = []
  for (const element of elements) {
    const feature = objet(element)
    const geometrie = objet(feature?.geometry)
    const proprietes = objet(feature?.properties)
    if (geometrie === null || proprietes === null) continue
    const coordonnees = Array.isArray(geometrie.coordinates) ? geometrie.coordinates : []
    const longitude = nombre(coordonnees[0])
    const latitude = nombre(coordonnees[1])
    if (latitude === null || longitude === null) continue
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue
    const type = texte(proprietes.type)
    const voie = texte(proprietes.street) || texte(proprietes.name)
    const numero = texte(proprietes.housenumber)
    const adresse =
      type === 'housenumber' && numero !== '' && voie !== ''
        ? `${numero} ${voie}`
        : texte(proprietes.name) || voie
    if (adresse === '') continue
    trouvees.push({
      libelle: texte(proprietes.label) || adresse,
      adresse,
      codePostal: texte(proprietes.postcode),
      ville: texte(proprietes.city),
      position: { latitude, longitude, source: sourceDuType(type) },
      score: nombre(proprietes.score) ?? 0,
    })
  }
  return trouvees
}

/**
 * La position à retenir pour un bien parmi les réponses : la première, si le service en est
 * assez sûr (score d'au moins 0,5). Sa précision (numéro, rue, commune) est gardée : la fiche
 * dit quand la position n'est qu'approximative.
 */
export function positionRetenue(trouvees: readonly AdresseTrouvee[]): Position | null {
  const premiere = trouvees[0]
  if (premiere === undefined || premiere.score < SCORE_MIN_POSITION) return null
  return premiere.position
}

export type ResultatRecherche =
  { ok: true; adresses: AdresseTrouvee[] } | { ok: false; message: string; annulee: boolean }

/** Interroge le service. Ne lève jamais d'erreur ; une recherche annulée le dit. */
export async function chercherAdresses(
  adresse: AdresseAEnvoyer,
  options: {
    limite?: number
    autocompletion?: boolean
    pres?: { latitude: number; longitude: number }
    signal?: AbortSignal
  } = {},
): Promise<ResultatRecherche> {
  const q = texteAdresse(adresse)
  if (q === null) return { ok: true, adresses: [] }
  try {
    const reponse = await fetch(
      urlRecherche(q, {
        limite: options.limite ?? 5,
        autocompletion: options.autocompletion ?? false,
        pres: options.pres,
      }),
      // Aucun cookie ni identifiant n'accompagne la demande, et l'adresse de la page d'origine
      // n'est pas transmise.
      { signal: options.signal, credentials: 'omit', referrerPolicy: 'no-referrer' },
    )
    if (reponse.status === 429) {
      return {
        ok: false,
        annulee: false,
        message: "Le service d'adresses est très sollicité. Réessayez dans un instant.",
      }
    }
    if (!reponse.ok) {
      return {
        ok: false,
        annulee: false,
        message: "Le service d'adresses ne répond pas correctement. Réessayez plus tard.",
      }
    }
    return { ok: true, adresses: lireReponseAdresses(await reponse.json()) }
  } catch (erreur) {
    const annulee = erreur instanceof DOMException && erreur.name === 'AbortError'
    return {
      ok: false,
      annulee,
      message: "Le service d'adresses n'a pas pu être joint. Vérifiez la connexion.",
    }
  }
}

/**
 * Trouve la position d'une adresse : `null` si le service ne la reconnaît pas avec assez de
 * confiance ; un message si le service n'a pas pu répondre.
 */
export async function trouverPosition(
  adresse: AdresseAEnvoyer,
): Promise<{ ok: true; position: Position | null } | { ok: false; message: string }> {
  const resultat = await chercherAdresses(adresse, { limite: 1 })
  if (!resultat.ok) return { ok: false, message: resultat.message }
  return { ok: true, position: positionRetenue(resultat.adresses) }
}

/** Libellé de la précision d'une position, pour la fiche Bien. */
export function libelleSourcePosition(source: string | null): string {
  switch (source) {
    case 'numero':
      return "Placé d'après l'adresse"
    case 'rue':
      return 'Placé au milieu de la rue (numéro non reconnu)'
    case 'commune':
      return 'Placé au centre de la commune (voie non reconnue)'
    case 'manuelle':
      return 'Placé à la main'
    default:
      return 'Pas encore placé sur la carte'
  }
}

/** Les valeurs à enregistrer sur le bien pour une position (ou pour l'effacer). */
export function colonnesPosition(position: Position | null): {
  latitude: number | null
  longitude: number | null
  position_source: SourcePosition | null
} {
  if (position === null) return { latitude: null, longitude: null, position_source: null }
  return {
    latitude: Math.round(position.latitude * 1e6) / 1e6,
    longitude: Math.round(position.longitude * 1e6) / 1e6,
    position_source: position.source,
  }
}

/** La position enregistrée d'un bien, ou `null` s'il n'est pas placé. */
export function positionDuBien(bien: {
  latitude: number | null
  longitude: number | null
  position_source: string | null
}): Position | null {
  if (bien.latitude === null || bien.longitude === null) return null
  const source = bien.position_source
  const connue: SourcePosition =
    source === 'numero' || source === 'rue' || source === 'commune' ? source : 'manuelle'
  return { latitude: bien.latitude, longitude: bien.longitude, source: connue }
}
