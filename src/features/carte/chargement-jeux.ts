import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ElementDonnees } from './donnees-carte'
import {
  JEUX_DONNEES,
  lireIndexParcelles,
  lireJeu,
  lireParcelles,
  trouverJeu,
  type CommuneParcelles,
  type FichierJeu,
  type IdJeu,
} from './jeux-donnees'

/**
 * Le chargement à la demande des fichiers de `public/donnees-couches/` : un jeu de données n'est
 * téléchargé que lorsqu'il est activé, puis gardé en mémoire pour la session. Un échec n'est pas
 * gardé : on peut réessayer. Le choix des jeux actifs reste sur l'appareil.
 */

const essais = new Map<string, Promise<unknown>>()

function lire(fichier: string): Promise<unknown> {
  let essai = essais.get(fichier)
  if (essai === undefined) {
    essai = fetch(`${import.meta.env.BASE_URL}donnees-couches/${fichier}`).then((reponse) => {
      if (!reponse.ok) throw new Error(`Fichier indisponible (${reponse.status})`)
      return reponse.json() as Promise<unknown>
    })
    essais.set(fichier, essai)
    essai.catch(() => essais.delete(fichier))
  }
  return essai
}

export type EtatChargement<T> =
  | { phase: 'inactif' }
  | { phase: 'chargement' }
  | { phase: 'erreur' }
  | { phase: 'pret'; valeur: T }

/** Une ressource lue quand `fichier` est non nul ; `reessayer` relance un échec. */
function useFichier<T>(
  fichier: string | null,
  lecture: (brut: unknown) => T | null,
): { etat: EtatChargement<T>; reessayer: () => void } {
  const [lu, setLu] = useState<{ fichier: string; essai: number; etat: EtatChargement<T> } | null>(
    null,
  )
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (fichier === null) return
    let actif = true
    lire(fichier).then(
      (brut) => {
        const valeur = lecture(brut)
        if (actif) {
          setLu({
            fichier,
            essai,
            etat: valeur === null ? { phase: 'erreur' } : { phase: 'pret', valeur },
          })
        }
      },
      () => actif && setLu({ fichier, essai, etat: { phase: 'erreur' } }),
    )
    return () => {
      actif = false
    }
    // `lecture` est une fonction pure déclarée hors du composant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichier, essai])
  const reessayer = useCallback(() => setEssai((e) => e + 1), [])
  if (fichier === null) return { etat: { phase: 'inactif' }, reessayer }
  if (lu === null || lu.fichier !== fichier || lu.essai !== essai) {
    return { etat: { phase: 'chargement' }, reessayer }
  }
  return { etat: lu.etat, reessayer }
}

/** Le fichier d'un jeu, chargé seulement quand le jeu est actif (et qu'il a un fichier). */
export function useJeu(id: IdJeu, actif: boolean) {
  const fichier = actif ? (trouverJeu(id)?.fichier ?? null) : null
  return useFichier<FichierJeu>(fichier, lireJeu)
}

/** Les fichiers de tous les jeux actifs : `id → fichier lu`, et les jeux en cours ou en échec. */
export function useJeux(actifs: ReadonlySet<IdJeu>) {
  const dvf = useJeu('dvf', actifs.has('dvf'))
  const logement = useJeu('logement', actifs.has('logement'))
  const dpe = useJeu('dpe', actifs.has('dpe'))
  const resume = useMemo(() => {
    const parId = { dvf: dvf.etat, logement: logement.etat, dpe: dpe.etat } as const
    const fichiers = new Map<IdJeu, FichierJeu>()
    const enCours: IdJeu[] = []
    const enEchec: IdJeu[] = []
    for (const jeu of JEUX_DONNEES) {
      if (!actifs.has(jeu.id) || jeu.fichier === null) continue
      const etat = parId[jeu.id as keyof typeof parId]
      if (etat.phase === 'pret') fichiers.set(jeu.id, etat.valeur)
      else if (etat.phase === 'erreur') enEchec.push(jeu.id)
      else enCours.push(jeu.id)
    }
    return { fichiers, enCours, enEchec }
  }, [actifs, dvf.etat, logement.etat, dpe.etat])
  const reessayer = () => {
    dvf.reessayer()
    logement.reessayer()
    dpe.reessayer()
  }
  return { ...resume, reessayer }
}

function lireIndex(brut: unknown): CommuneParcelles[] {
  return lireIndexParcelles(brut)
}

/** Les communes dont les parcelles sont préparées ; chargé quand la couche est choisie. */
export function useCommunesParcelles(actif: boolean) {
  return useFichier<CommuneParcelles[]>(actif ? 'parcelles/index.json' : null, lireIndex)
}

/** Les parcelles d'une commune, lues quand la couche est choisie. */
export function useParcelles(commune: string | null) {
  const [lu] = useState(() => new Map<string, ElementDonnees[]>())
  return useFichier<ElementDonnees[]>(
    commune === null ? null : `parcelles/${commune}.json`,
    (brut) => {
      if (commune === null) return null
      const memo = lu.get(commune)
      if (memo !== undefined) return memo
      const elements = lireParcelles(brut, commune)
      if (elements.length === 0) return null
      lu.set(commune, elements)
      return elements
    },
  )
}

// ---------------------------------------------------------------------------
// Jeux actifs, gardés sur l'appareil
// ---------------------------------------------------------------------------

const CLE_JEUX = 'immocrm.carte.jeux'

/** Les jeux actifs gardés sur l'appareil ; aucun au premier lancement. */
export function jeuxGardes(): Set<IdJeu> {
  try {
    const brut = window.localStorage.getItem(CLE_JEUX)
    const liste: unknown = brut === null ? [] : JSON.parse(brut)
    if (!Array.isArray(liste)) return new Set()
    return new Set(
      liste.filter((v): v is IdJeu => typeof v === 'string' && trouverJeu(v) !== undefined),
    )
  } catch {
    return new Set()
  }
}

export function garderJeux(jeux: ReadonlySet<IdJeu>): void {
  try {
    window.localStorage.setItem(CLE_JEUX, JSON.stringify([...jeux]))
  } catch {
    // Stockage refusé : le choix est oublié au prochain lancement, sans gêne.
  }
}
