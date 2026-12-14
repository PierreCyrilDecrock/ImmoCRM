/**
 * Calculs de la pagination (`Pagination`, étape H.1), branchée sur `useListePaginee` : les
 * lignes sont lues page par page par la base et gardées ; la pagination choisit lesquelles
 * montrer. Deux formes (maquettes c01, a00) : « Afficher les 10 suivants » (les lignes
 * s'ajoutent sous les précédentes) et « 1 à 8 sur 248 ‹ Précédents Suivants › » (une page à
 * la fois). Fonctions pures.
 */
import { formaterNombre } from '../lib/nombres'

/** Ce que sait la liste lue : lignes déjà lues, total connu ou non, reste-t-il à lire. */
export type EtatLecture = {
  lues: number
  /** `null` : la base n'a pas pu compter ; on se fie alors à `resteALire`. */
  total: number | null
  resteALire: boolean
}

export type PageAffichee = {
  /** Rang de la première ligne montrée (0 pour la première). */
  debut: number
  /** Rang qui suit la dernière ligne montrée. */
  fin: number
  /** « 1 à 8 sur 248 », « 9 à 16 sur 248 », « 1 à 8 » si le total est inconnu. */
  libelle: string
  aPrecedente: boolean
  aSuivante: boolean
  /** Pour montrer la page suivante, il faut d'abord lire jusqu'à ce rang (sinon `null`). */
  lireJusqua: number | null
}

/** Le nombre de lignes de la liste, tel qu'on le connaît. */
function connues(lecture: EtatLecture): number {
  return lecture.total ?? lecture.lues
}

/** Ramène un début de page dans la liste, sur un multiple de la taille de page. */
export function debutValide(debut: number, taille: number, lecture: EtatLecture): number {
  const total = connues(lecture)
  if (total <= 0 || taille <= 0) return 0
  const dernier = Math.floor((total - 1) / taille) * taille
  const aligne = Math.floor(Math.max(0, debut) / taille) * taille
  return Math.min(aligne, dernier)
}

/** La page montrée, à partir de son début, pour la forme « 1 à 8 sur 248 ». */
export function pageAffichee(debut: number, taille: number, lecture: EtatLecture): PageAffichee {
  const premier = debutValide(debut, taille, lecture)
  const fin = Math.min(premier + taille, lecture.lues)
  const total = lecture.total
  const plage = fin <= premier ? '0' : `${formaterNombre(premier + 1)} à ${formaterNombre(fin)}`
  const libelle = total === null ? plage : `${plage} sur ${formaterNombre(total)}`
  const apres = premier + taille
  const aSuivante = total !== null ? apres < total : apres < lecture.lues || lecture.resteALire
  // La page suivante n'est pas encore lue en entier : on lit jusqu'à sa dernière ligne.
  const finSuivante = total === null ? apres + taille : Math.min(apres + taille, total)
  const lireJusqua =
    aSuivante && lecture.lues < finSuivante && lecture.resteALire ? finSuivante - 1 : null
  return { debut: premier, fin, libelle, aPrecedente: premier > 0, aSuivante, lireJusqua }
}

/**
 * Le bouton de la forme « Afficher les 10 suivants » : combien la prochaine fois en montrera,
 * accordé (« Afficher les 3 derniers », « Afficher le dernier »). `null` : tout est montré.
 * `feminin` : pour ce qui se dit au féminin (« Afficher les 10 suivantes » pour des tâches).
 */
export function libelleSuivants(
  montrees: number,
  taille: number,
  lecture: EtatLecture,
  feminin = false,
): string | null {
  const total = lecture.total
  const reste = total === null ? null : Math.max(0, total - montrees)
  if (reste === 0) return null
  if (reste === null) {
    if (!lecture.resteALire && montrees >= lecture.lues) return null
    return `Afficher les ${formaterNombre(taille)} ${feminin ? 'suivantes' : 'suivants'}`
  }
  if (reste === 1) return feminin ? 'Afficher la dernière' : 'Afficher le dernier'
  if (reste <= taille) {
    return `Afficher les ${formaterNombre(reste)} ${feminin ? 'dernières' : 'derniers'}`
  }
  return `Afficher les ${formaterNombre(taille)} ${feminin ? 'suivantes' : 'suivants'}`
}
