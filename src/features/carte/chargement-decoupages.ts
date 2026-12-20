import { useCallback, useEffect, useState } from 'react'
import {
  lireChiffres,
  lireIndex,
  lireUnites,
  type ChiffresTerritoire,
  type ChoixDecoupage,
  type Decoupage,
  type IndexTerritoire,
  type UniteDecoupage,
} from './decoupages'

/**
 * Le chargement à la demande des fichiers de `public/donnees-territoire/` (étape I.6). Chaque
 * fichier n'est lu qu'au moment où la couche s'affiche, puis gardé en mémoire pour la session.
 * Un échec n'est pas gardé : on peut réessayer.
 */

const essais = new Map<string, Promise<unknown>>()

function adresse(fichier: string): string {
  return `${import.meta.env.BASE_URL}donnees-territoire/${fichier}`
}

/** Lit un fichier JSON une seule fois ; un échec est oublié pour permettre un nouvel essai. */
function lire(fichier: string): Promise<unknown> {
  let essai = essais.get(fichier)
  if (essai === undefined) {
    essai = fetch(adresse(fichier)).then((reponse) => {
      if (!reponse.ok) throw new Error(`Fichier indisponible (${reponse.status})`)
      return reponse.json() as Promise<unknown>
    })
    essais.set(fichier, essai)
    essai.catch(() => essais.delete(fichier))
  }
  return essai
}

/** Les couches disponibles et la mention de source ; `null` si les fichiers ne sont pas là. */
export async function chargerIndex(): Promise<IndexTerritoire | null> {
  try {
    return lireIndex(await lire('index.json'))
  } catch {
    return null
  }
}

async function chargerChiffres(): Promise<ChiffresTerritoire | null> {
  try {
    return lireChiffres(await lire('chiffres.json'))
  } catch {
    // Les chiffres manquent : les limites s'affichent quand même.
    return null
  }
}

/** Les unités d'une couche, avec leurs chiffres. Lève une erreur si le contour est illisible. */
export async function chargerUnites(couche: Decoupage): Promise<UniteDecoupage[]> {
  const [geojson, chiffres] = await Promise.all([
    lire(`${couche}.geojson`),
    couche === 'quartiers' ? Promise.resolve(null) : chargerChiffres(),
  ])
  const unites = lireUnites(geojson, chiffres, couche)
  if (unites.length === 0) throw new Error('Fichier vide ou illisible')
  return unites
}

export type EtatCouche =
  | { phase: 'aucune' }
  | { phase: 'chargement' }
  | { phase: 'erreur' }
  | { phase: 'pret'; unites: readonly UniteDecoupage[] }

/** La couche choisie, chargée quand elle est demandée ; `reessayer` relance un échec. */
export function useCoucheDecoupage(choix: ChoixDecoupage): {
  etat: EtatCouche
  reessayer: () => void
} {
  const [lu, setLu] = useState<{ choix: ChoixDecoupage; essai: number; etat: EtatCouche } | null>(
    null,
  )
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    if (choix === 'aucune') return
    let actif = true
    chargerUnites(choix).then(
      (unites) => actif && setLu({ choix, essai, etat: { phase: 'pret', unites } }),
      () => actif && setLu({ choix, essai, etat: { phase: 'erreur' } }),
    )
    return () => {
      actif = false
    }
  }, [choix, essai])
  const reessayer = useCallback(() => setEssai((e) => e + 1), [])
  if (choix === 'aucune') return { etat: { phase: 'aucune' }, reessayer }
  if (lu === null || lu.choix !== choix || lu.essai !== essai) {
    return { etat: { phase: 'chargement' }, reessayer }
  }
  return { etat: lu.etat, reessayer }
}

/** Les IRIS, pour estimer les habitants d'une zone (fiche zone, fenêtre de campagne). */
export function useIris(actif: boolean): EtatCouche {
  const [etat, setEtat] = useState<EtatCouche>({ phase: 'chargement' })
  useEffect(() => {
    if (!actif) return
    let vivant = true
    chargerUnites('iris').then(
      (unites) => vivant && setEtat({ phase: 'pret', unites }),
      () => vivant && setEtat({ phase: 'erreur' }),
    )
    return () => {
      vivant = false
    }
  }, [actif])
  return actif ? etat : { phase: 'aucune' }
}

const CLE_CHOIX = 'immocrm.carte.decoupage'

/** Le choix gardé sur l'appareil, ou `null` au premier lancement. */
export function choixGarde(): ChoixDecoupage | null {
  try {
    const brut = window.localStorage.getItem(CLE_CHOIX)
    return brut === 'aucune' || brut === 'communes' || brut === 'quartiers' || brut === 'iris'
      ? brut
      : null
  } catch {
    return null
  }
}

export function garderChoix(choix: ChoixDecoupage): void {
  try {
    window.localStorage.setItem(CLE_CHOIX, choix)
  } catch {
    // Stockage refusé : le choix est oublié au prochain lancement, sans gêne.
  }
}

/**
 * Le choix à appliquer : celui gardé s'il est encore proposé ; au premier lancement, les
 * quartiers (ou les communes à défaut).
 */
export function choixEffectif(
  garde: ChoixDecoupage | null,
  couches: readonly Decoupage[],
): ChoixDecoupage {
  if (garde === 'aucune') return 'aucune'
  if (garde !== null && couches.includes(garde)) return garde
  return couches.includes('quartiers') ? 'quartiers' : 'communes'
}
