import { useCallback, useEffect, useState } from 'react'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { tacheReportee, type DateRepoussee } from '../historique/dates-repoussees'
import type { LigneHistorique } from '../historique/historique'
import { lireHistorique } from '../historique/lecture'
import type { TacheAffichee } from './taches'

/** Tâches par demande : au-delà, l'adresse de la demande deviendrait trop longue. */
const TACHES_PAR_LECTURE = 100

type Lue = { etat: string; reportee: DateRepoussee | null }

const etatLu = (tache: TacheAffichee['tache']) => `${tache.updated_at} ${tache.echeance}`

export type ReportsDesTaches = {
  reports: ReadonlyMap<string, DateRepoussee>
  /** La lecture a échoué : de quoi recommencer. Sinon `null`. */
  reessayer: (() => void) | null
}

/**
 * Les reports des tâches à faire d'une liste (ligne 28), lus ensemble après son affichage.
 * Seules les tâches nouvelles ou changées sont relues ; pendant ce temps, la mention déjà lue
 * reste en place.
 */
export function useReportsTaches(taches: readonly TacheAffichee[]): ReportsDesTaches {
  const [lues, setLues] = useState<ReadonlyMap<string, Lue>>(new Map())
  const [echec, setEchec] = useState<string | null>(null)
  const [essai, setEssai] = useState(0)
  const aLire = JSON.stringify(
    taches
      .filter(({ id, tache }) => tache.etat === 'a_faire' && lues.get(id)?.etat !== etatLu(tache))
      .map(({ id, tache }) => ({
        id,
        etat: etatLu(tache),
        echeance: tache.echeance,
        created_at: tache.created_at,
      })),
  )
  const reessayer = useCallback(() => {
    setEchec(null)
    setEssai((n) => n + 1)
  }, [])

  useEffect(() => {
    const demandees = JSON.parse(aLire) as {
      id: string
      etat: string
      echeance: string
      created_at: string
    }[]
    if (demandees.length === 0) return
    let actif = true
    const lots = Array.from({ length: Math.ceil(demandees.length / TACHES_PAR_LECTURE) }, (_, n) =>
      demandees.slice(n * TACHES_PAR_LECTURE, (n + 1) * TACHES_PAR_LECTURE),
    )
    void Promise.all(
      lots.map((lot) =>
        lireHistorique(exigerSupabase(), {
          objet: 'taches',
          ids: lot.map(({ id }) => id),
          champs: ['echeance'],
        }),
      ),
    ).then((resultats) => {
      if (!actif) return
      const parTache = new Map<string, LigneHistorique[]>()
      for (const resultat of resultats) {
        if (!resultat.ok) {
          setEchec(aLire)
          return
        }
        for (const ligne of resultat.donnees) {
          const deja = parTache.get(ligne.objet_id)
          if (deja === undefined) parTache.set(ligne.objet_id, [ligne])
          else deja.push(ligne)
        }
      }
      const aujourdhui = dateDuJour()
      setLues(
        (avant) =>
          new Map([
            ...avant,
            ...demandees.map((tache): [string, Lue] => [
              tache.id,
              {
                etat: tache.etat,
                reportee: tacheReportee(parTache.get(tache.id) ?? [], tache, aujourdhui),
              },
            ]),
          ]),
      )
    })
    return () => {
      actif = false
    }
  }, [aLire, essai])

  const reports = new Map<string, DateRepoussee>()
  for (const [id, { reportee }] of lues) if (reportee !== null) reports.set(id, reportee)
  return { reports, reessayer: echec === aLire ? reessayer : null }
}
