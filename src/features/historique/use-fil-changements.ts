import { useEffect, useState } from 'react'
import { useListePaginee, type LecteurPage, type ListePaginee } from '../../lib/liste-paginee'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  changementsUtiles,
  existeChangement,
  limiteFil,
  lirePageHistorique,
  lirePagePrix,
  TAILLE_PAGE_CHANGEMENTS,
  type Changement,
  type ChangementLu,
  type CritereChangements,
} from './fil-changements'

type Cle = [CritereChangements | null, number]

const RIEN = { ok: true as const, donnees: { lignes: [], total: 0 } }

/** Filtre éteint : aucune lecture. */
const lireHistorique: LecteurPage<ChangementLu> = (cle, debut) => {
  const [critere] = JSON.parse(cle) as Cle
  return critere === null
    ? Promise.resolve(RIEN)
    : lirePageHistorique(exigerSupabase(), critere, debut, dateDuJour())
}
const lirePrix: LecteurPage<ChangementLu> = (cle, debut) => {
  const [critere] = JSON.parse(cle) as Cle
  return critere === null ? Promise.resolve(RIEN) : lirePagePrix(exigerSupabase(), critere, debut)
}

type Echange = { activite: { date_activite: string } }

export type FilChangements<A> = {
  /** Les échanges à montrer : tous, ou ceux des jours que les changements couvrent aussi. */
  echanges: readonly A[]
  changements: readonly Changement[]
  /** Les changements se lisent encore : les échanges sont déjà là. */
  enAttente: boolean
  erreur: string | null
  resteALire: boolean
  suiteEnCours: boolean
  erreurSuite: string | null
  chargerSuite: () => void
}

/**
 * Ajoute les changements à un fil d'échanges déjà lu. `critere` vaut `null` quand le filtre est
 * éteint : rien n'est lu et le fil rend exactement les échanges reçus. Une suite se lit d'un
 * seul bouton, pour les listes qui retiennent les autres.
 */
export function useFilChangements<A extends Echange & { id: string }>(
  critere: CritereChangements | null,
  version: number,
  echanges: Pick<
    ListePaginee<A>,
    'lignes' | 'resteALire' | 'suiteEnCours' | 'erreurSuite' | 'chargerSuite'
  >,
): FilChangements<A> {
  const cle = JSON.stringify([critere, version])
  const historique = useListePaginee(cle, lireHistorique, TAILLE_PAGE_CHANGEMENTS)
  const prix = useListePaginee(cle, lirePrix, TAILLE_PAGE_CHANGEMENTS)
  const simple = {
    echanges: echanges.lignes,
    changements: [],
    enAttente: false,
    erreur: null,
    resteALire: echanges.resteALire,
    suiteEnCours: echanges.suiteEnCours,
    erreurSuite: echanges.erreurSuite,
    chargerSuite: echanges.chargerSuite,
  }
  if (critere === null) return simple

  // Après un geste, les lignes déjà lues restent affichées ; un autre critère repart de zéro.
  const memeCritere = (liste: ListePaginee<ChangementLu>) =>
    liste.cle !== null &&
    JSON.stringify((JSON.parse(liste.cle) as Cle)[0]) === JSON.stringify(critere)
  if (!memeCritere(historique) || !memeCritere(prix)) return { ...simple, enAttente: true }
  const erreur = historique.erreur ?? prix.erreur
  if (erreur !== null) return { ...simple, erreur }

  const listes = [echanges, historique, prix]
  const { depuis, aLire } = limiteFil([
    {
      dernier: echanges.lignes.at(-1)?.activite.date_activite ?? null,
      resteALire: echanges.resteALire,
    },
    { dernier: historique.lignes.at(-1)?.jour ?? null, resteALire: historique.resteALire },
    { dernier: prix.lignes.at(-1)?.jour ?? null, resteALire: prix.resteALire },
  ])
  const tous = changementsUtiles([...historique.lignes, ...prix.lignes])
  const couvert = (jour: string) => depuis === null || jour >= depuis
  const montres = echanges.lignes.filter((ligne) => couvert(ligne.activite.date_activite))
  const gardes = tous.filter((changement) => couvert(changement.jour))
  // Tout ce qui est lu tient dans une seule journée coupée : mieux vaut la montrer que rien.
  const rien = montres.length === 0 && gardes.length === 0
  return {
    echanges: rien ? echanges.lignes : montres,
    changements: rien ? tous : gardes,
    enAttente: false,
    erreur: null,
    resteALire: listes.some((liste) => liste.resteALire),
    suiteEnCours: listes.some((liste) => liste.suiteEnCours),
    erreurSuite: listes.find((liste) => liste.erreurSuite !== null)?.erreurSuite ?? null,
    chargerSuite: () => aLire.forEach((rang) => listes[rang]?.chargerSuite()),
  }
}

/**
 * Faut-il proposer le filtre sur cette fiche ? Une fiche qui n'a jamais changé n'affiche rien
 * de plus (`null` tant qu'on ne sait pas).
 */
export function useExisteChangement(
  critere: CritereChangements,
  version: number,
  demander: boolean,
): boolean | null {
  const cle = JSON.stringify(critere)
  const [lu, setLu] = useState<{ cle: string; existe: boolean } | null>(null)
  useEffect(() => {
    if (!demander) return
    let actif = true
    void existeChangement(exigerSupabase(), JSON.parse(cle) as CritereChangements).then(
      (existe) => {
        if (actif) setLu({ cle, existe })
      },
    )
    return () => {
      actif = false
    }
  }, [cle, version, demander])
  return lu?.cle === cle ? lu.existe : null
}
