import { SOMMETS_MAX, validerTrace, type Sommet } from './contour'

/**
 * L'état d'un tracé en cours sur la carte (étape I.2) : les sommets posés, et si le tracé est
 * fermé. Des fonctions pures : la page les appelle, l'écran ne fait que les afficher.
 */
export type EtatTrace = {
  /** Les sommets posés, en `[latitude, longitude]`. */
  sommets: readonly Sommet[]
  /** Le tracé est fermé : le dernier sommet rejoint le premier. */
  ferme: boolean
}

export const TRACE_VIDE: EtatTrace = { sommets: [], ferme: false }

/** Un tracé fermé se retouche : on ne pose plus de sommet. */
export function poserSommet(trace: EtatTrace, sommet: Sommet): EtatTrace {
  if (trace.ferme || trace.sommets.length >= SOMMETS_MAX) return trace
  const dernier = trace.sommets[trace.sommets.length - 1]
  if (dernier !== undefined && dernier[0] === sommet[0] && dernier[1] === sommet[1]) return trace
  return { ...trace, sommets: [...trace.sommets, sommet] }
}

/** Défait le dernier sommet posé, jusqu'à zéro ; un tracé fermé se rouvre. */
export function annulerSommet(trace: EtatTrace): EtatTrace {
  return { sommets: trace.sommets.slice(0, -1), ferme: false }
}

/** Déplace un sommet (retouche en le glissant). */
export function deplacerSommet(trace: EtatTrace, indice: number, sommet: Sommet): EtatTrace {
  if (indice < 0 || indice >= trace.sommets.length) return trace
  return { ...trace, sommets: trace.sommets.map((s, i) => (i === indice ? sommet : s)) }
}

/**
 * Ajoute un sommet entre le sommet `indice` et le suivant (le dernier côté rejoint le premier).
 * Réservé à un tracé fermé, sous la limite de sommets : sinon le tracé est rendu tel quel.
 */
export function insererSommet(trace: EtatTrace, indice: number, sommet: Sommet): EtatTrace {
  if (!trace.ferme || trace.sommets.length >= SOMMETS_MAX) return trace
  if (indice < 0 || indice >= trace.sommets.length) return trace
  const sommets = [...trace.sommets]
  sommets.splice(indice + 1, 0, sommet)
  return { ...trace, sommets }
}

/** Retire un sommet d'un tracé fermé ; il en reste toujours trois au moins. */
export function supprimerSommet(trace: EtatTrace, indice: number): EtatTrace {
  if (!trace.ferme || trace.sommets.length <= 3) return trace
  if (indice < 0 || indice >= trace.sommets.length) return trace
  return { ...trace, sommets: trace.sommets.filter((_, i) => i !== indice) }
}

/** Le milieu de chaque côté d'un tracé fermé : le côté `i` va du sommet `i` au suivant. */
export function milieuxDesCotes(trace: EtatTrace): Sommet[] {
  if (!trace.ferme) return []
  const n = trace.sommets.length
  return trace.sommets.map((a, i) => {
    const b = trace.sommets[(i + 1) % n] as Sommet
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  })
}

export type FermetureTrace = { ok: true; trace: EtatTrace } | { ok: false; message: string }

/**
 * Ferme le tracé (« Terminer », ou toucher le premier sommet). Il faut trois sommets, et un
 * tracé qui se croise est refusé avec son message : le tracé reste ouvert, à retoucher.
 */
export function fermerTrace(trace: EtatTrace): FermetureTrace {
  if (trace.ferme) return { ok: true, trace }
  const controle = validerTrace(trace.sommets)
  if (!controle.ok) return { ok: false, message: controle.message }
  return { ok: true, trace: { ...trace, ferme: true } }
}

/** Le message d'un tracé fermé devenu invalide (un sommet glissé trop loin), sinon `null`. */
export function erreurDuTrace(trace: EtatTrace): string | null {
  if (!trace.ferme) return null
  const controle = validerTrace(trace.sommets)
  return controle.ok ? null : controle.message
}

/** Le tracé a-t-il assez de sommets pour un décompte ? */
export function assezDeSommets(trace: EtatTrace): boolean {
  return trace.sommets.length >= 3
}

/** L'indication affichée sur la carte, selon l'avancement du tracé. */
export function consigneTrace(trace: EtatTrace, retouche: boolean): string {
  if (trace.ferme) {
    return retouche
      ? 'Glissez un point pour le déplacer, ou la pastille d’un côté pour ajouter un point (double-clic sur un point : le retirer). Puis enregistrez.'
      : 'Tracé fermé. Retouchez-le (« Annuler un point », ou glissez la pastille d’un côté pour ajouter un point) ou nommez la zone puis enregistrez.'
  }
  if (trace.sommets.length < 3) return 'Cliquez sur la carte pour poser les sommets de la zone.'
  return 'Cliquez sur le premier point (ou « Terminer ») pour fermer.'
}

/** Au toucher : « Touchez » au lieu de « Cliquez ». */
export function consigneTactile(consigne: string): string {
  return consigne.replace('Cliquez sur', 'Touchez')
}

/** « Rues touchées : A, B, C, … » : huit rues au plus, puis des points de suspension. */
export function phraseRuesTouchees(noms: readonly string[], limite = 8): string | null {
  if (noms.length === 0) return null
  const trie = [...noms].sort((a, b) => a.localeCompare(b, 'fr'))
  const debut = trie.slice(0, limite).join(', ')
  return `Rues touchées : ${debut}${trie.length > limite ? ', …' : ''}`
}

/**
 * Ce que « Nouvelle zone sur la carte » (Zones) range dans la navigation vers `/carte` : la carte
 * s'ouvre alors directement en mode tracé, sans paramètre dans l'adresse.
 */
export const ETAT_NOUVELLE_ZONE = { nouvelleZone: true } as const

/**
 * État de navigation de « Dessiner une nouvelle zone sur la carte… » (fenêtre Nouvelle campagne,
 * étape I.5) : la carte s'ouvre en mode tracé et, une fois la zone enregistrée (ou le tracé
 * abandonné), revient aux campagnes.
 */
export const ETAT_NOUVELLE_ZONE_CAMPAGNE = { nouvelleZone: true, retourCampagne: true } as const

/** La navigation demande-t-elle de revenir à la fenêtre « Nouvelle campagne » après le tracé ? */
export function demandeRetourCampagne(etat: unknown): boolean {
  return demandeNouveauTrace(etat) && (etat as { retourCampagne?: unknown }).retourCampagne === true
}

/** La navigation demande-t-elle d'ouvrir la carte en mode tracé ? */
export function demandeNouveauTrace(etat: unknown): boolean {
  return (
    typeof etat === 'object' &&
    etat !== null &&
    'nouvelleZone' in etat &&
    (etat as { nouvelleZone: unknown }).nouvelleZone === true
  )
}
