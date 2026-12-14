/**
 * Raccourcis clavier, pour l'ordinateur (et la tablette avec un clavier). Une seule touche,
 * sans Ctrl ni Alt, quand on n'est pas en train d'écrire dans un champ :
 *   - « / » (ou Ctrl+K, ⌘K sur Mac) : ouvrir la recherche ⌘K ;
 *   - « N » : ouvrir le menu Créer ;
 *   - « E », « C », « D », « T », « B », « F », « V » (étape H.3, maquette q04) : consigner un
 *     échange, créer directement un contact, une demande entrante, une tâche ou un rendez-vous,
 *     un bien, une dépense, un projet vendeur ;
 *   - « A », la touche de l'ancien « compte rendu », ouvre aussi Consigner un échange.
 */

export type Creation =
  'activite' | 'contact' | 'demande' | 'tache' | 'bien' | 'depense' | 'projetVendeur'

export type Raccourci =
  { genre: 'recherche' } | { genre: 'menu' } | { genre: 'creer'; creation: Creation }

/** Les créations, dans l'ordre du menu Créer (maquette q04), avec leur touche. */
export const CREATIONS: readonly { creation: Creation; touche: string }[] = [
  { creation: 'activite', touche: 'E' },
  { creation: 'contact', touche: 'C' },
  { creation: 'demande', touche: 'D' },
  { creation: 'tache', touche: 'T' },
  { creation: 'bien', touche: 'B' },
  { creation: 'depense', touche: 'F' },
  { creation: 'projetVendeur', touche: 'V' },
]

/** Touches gardées d'avant, qui ne sont pas dans le menu : A ouvre aussi Consigner. */
const TOUCHES_GARDEES: readonly { creation: Creation; touche: string }[] = [
  { creation: 'activite', touche: 'A' },
]

/** Ce qu'on lit d'un appui de touche (un `KeyboardEvent` du navigateur convient). */
export type Appui = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  /** Vrai si le curseur est dans un champ de saisie : la touche écrit, elle ne commande pas. */
  dansUnChamp: boolean
}

/** Le raccourci que déclenche une touche, ou `null` si elle n'en est pas un. */
export function raccourciDe(appui: Appui): Raccourci | null {
  const touche = appui.key.toLowerCase()
  // Ctrl+K (⌘K sur Mac) marche partout, même depuis un champ.
  if ((appui.ctrlKey || appui.metaKey) && !appui.altKey && touche === 'k') {
    return { genre: 'recherche' }
  }
  if (appui.dansUnChamp || appui.ctrlKey || appui.metaKey || appui.altKey) return null
  if (touche === '/') return { genre: 'recherche' }
  if (touche === 'n') return { genre: 'menu' }
  const creation = [...CREATIONS, ...TOUCHES_GARDEES].find(
    (option) => option.touche.toLowerCase() === touche,
  )
  return creation === undefined ? null : { genre: 'creer', creation: creation.creation }
}

/** Vrai si l'élément reçoit du texte tapé : commun à tous les raccourcis (`src/lib/clavier.ts`). */
export { estUnChamp } from '../../lib/clavier'
