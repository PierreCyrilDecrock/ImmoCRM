import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { clePeriodes } from './periodes'

/**
 * Quand prendre les photos régulières des chiffres (étape J.6) : à la première ouverture de la
 * semaine ou du mois. « Ouverture » : l'application se lance, ou revient au premier plan (sur un
 * téléphone, elle reste souvent ouverte plusieurs jours). Tout se fait en coulisse : l'écran
 * s'ouvre d'abord, aucune erreur ne s'affiche.
 */

/** Délai avant de lire les chiffres : l'écran Aujourd'hui et ses propres lectures d'abord. */
export const DELAI_PHOTOS_MS = 5000

/** Ce dont on a besoin du document pour suivre les retours au premier plan. */
type SourceVisibilite = {
  readonly visibilityState: DocumentVisibilityState
  addEventListener: (nom: 'visibilitychange', rappel: () => void) => void
  removeEventListener: (nom: 'visibilitychange', rappel: () => void) => void
}

/**
 * Prend les photos manquantes du jour. Le calcul ne se charge qu'ici, à la demande : il
 * n'alourdit pas l'ouverture de l'application.
 */
export async function prendrePhotosDuJour(jour: string): Promise<boolean> {
  const { prendrePhotos } = await import('./photos-chiffres')
  return prendrePhotos(exigerSupabase(), jour)
}

/**
 * Appelle `prendre` peu après chaque ouverture, jusqu'à ce qu'il réponde que tout est pris
 * (`true`) ; plus rien ensuite avant la période suivante. Une lecture incomplète, une panne ou
 * l'absence de réseau : nouvel essai à l'ouverture suivante. Rend l'arrêt du suivi.
 */
export function suivreOuvertures(
  prendre: (jour: string) => Promise<boolean>,
  source: SourceVisibilite = document,
  enLigne: () => boolean = () => navigator.onLine,
): () => void {
  let minuteur: ReturnType<typeof setTimeout> | undefined
  let enCours = false
  let terminee: string | null = null

  async function essayer() {
    const jour = dateDuJour()
    if (enCours || terminee === clePeriodes(jour) || !enLigne()) return
    enCours = true
    try {
      if (await prendre(jour)) terminee = clePeriodes(jour)
    } catch {
      // Rien à l'écran : l'ouverture suivante réessaie.
    } finally {
      enCours = false
    }
  }

  function programmer() {
    clearTimeout(minuteur)
    if (source.visibilityState === 'visible') {
      minuteur = setTimeout(() => void essayer(), DELAI_PHOTOS_MS)
    }
  }

  programmer()
  source.addEventListener('visibilitychange', programmer)
  return () => {
    clearTimeout(minuteur)
    source.removeEventListener('visibilitychange', programmer)
  }
}
