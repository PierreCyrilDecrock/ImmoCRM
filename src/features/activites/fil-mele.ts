import { heureDuMoment } from '../../lib/dates'
import type { Changement } from '../historique/fil-changements'
import { parJour } from './activites'

/**
 * Les échanges et les changements d'un même fil, jour par jour (étape J.8). Sans changement, le
 * résultat est exactement celui de `parJour` : l'ordre des échanges ne bouge jamais, les
 * changements viennent s'y glisser à leur heure.
 */
type AvecActivite = {
  activite: { date_activite: string; heure: string | null; created_at: string }
}

export type ElementFil<A> =
  { genre: 'echange'; echange: A } | { genre: 'changement'; changement: Changement }

export type JourFil<A> = { date: string; elements: ElementFil<A>[] }

const heureDe = ({ activite }: AvecActivite) =>
  activite.heure?.slice(0, 5) ?? heureDuMoment(new Date(activite.created_at))

export function parJourMele<A extends AvecActivite>(
  echanges: readonly A[],
  changements: readonly Changement[],
): JourFil<A>[] {
  const jours = new Map<string, JourFil<A>>(
    parJour(echanges).map(({ date, activites }) => [
      date,
      { date, elements: activites.map((echange) => ({ genre: 'echange' as const, echange })) },
    ]),
  )
  if (changements.length === 0) return [...jours.values()]

  const duJour = new Map<string, Changement[]>()
  for (const changement of changements) {
    duJour.set(changement.jour, [...(duJour.get(changement.jour) ?? []), changement])
  }
  for (const [date, lignes] of duJour) {
    // Du plus récent au plus ancien, comme les échanges.
    const ranges = [...lignes].sort((a, b) => (a.moment < b.moment ? 1 : -1))
    const elements: ElementFil<A>[] = []
    const placer = (jusqua: string | null) => {
      for (;;) {
        const suivant = ranges[0]
        if (suivant === undefined) return
        if (jusqua !== null && heureDuMoment(new Date(suivant.moment)) < jusqua) return
        ranges.shift()
        elements.push({ genre: 'changement', changement: suivant })
      }
    }
    for (const element of jours.get(date)?.elements ?? []) {
      // Un changement noté avec l'échange se lit juste au-dessus : il en est la suite.
      if (element.genre === 'echange') placer(heureDe(element.echange))
      elements.push(element)
    }
    placer(null)
    jours.set(date, { date, elements })
  }
  return [...jours.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}
