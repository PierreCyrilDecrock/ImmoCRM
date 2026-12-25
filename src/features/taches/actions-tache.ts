import { useState } from 'react'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterJourCourt, terminerPhrase } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { annoncerRetour, departCochee, departReportee, type Depart } from './departs'
import { libelleVue, vueDe } from './echeances'
import { cloturerTache, reporterTache, reporterTaches, rouvrirTache, type Tache } from './taches'

/** Où retrouver une tâche à faire : « jeu. 19 nov., dans « Cette semaine » ». */
function ouRetrouver(echeance: string, aujourdhui: string): string {
  return `${formaterJourCourt(echeance, aujourdhui)}, dans « ${libelleVue(vueDe(echeance, aujourdhui))} »`
}

/**
 * Les gestes sur une tâche, communs à la page Tâches et aux fiches : cocher, reporter,
 * annuler, rouvrir. Chacun annonce son résultat, puis appelle `onChangement` pour que la
 * liste se relise. Renvoie `true` si l'action a réussi.
 */
/** Marque d'occupation d'un geste sur plusieurs tâches à la fois. */
export const TOUTES = '*'

export function useActionsTache(onChangement: () => void) {
  const { notifier } = useNotifications()
  /** Identifiant de la tâche en cours de traitement. */
  const [occupee, setOccupee] = useState<string | null>(null)

  async function executer(
    id: string,
    action: () => Promise<string | null>,
    depart?: Depart,
  ): Promise<boolean> {
    setOccupee(id)
    const echec = await action()
    if (echec !== null) {
      depart?.annuler()
      setOccupee(null)
      notifier('erreur', echec)
      return false
    }
    // Le geste est déjà fait : seule la relecture de la liste attend la fin de l'animation.
    await depart?.finie
    setOccupee(null)
    onChangement()
    return true
  }

  function cloturer(
    tache: Tache,
    aujourdhui: string,
    etat: 'faite' | 'annulee',
    arreterSerie = false,
  ): Promise<boolean> {
    return executer(
      tache.id,
      async () => {
        const resultat = await cloturerTache(exigerSupabase(), tache, {
          etat,
          aujourdhui,
          arreterSerie,
        })
        if (!resultat.ok) return `L'action a échoué. ${resultat.erreur.message}`
        const faite = etat === 'faite' ? 'Tâche faite' : 'Tâche annulée'
        const suivante = resultat.donnees
        notifier(
          'succes',
          suivante === null
            ? faite
            : `${faite}. Prochaine fois : ${ouRetrouver(suivante.echeance, aujourdhui)}.`,
          // « Annuler » (maquette q03) : la tâche revient à faire ; l'occurrence suivante d'une
          // série, créée à l'instant, est annulée sans en créer d'autre.
          { libelle: 'Annuler', onAction: () => void defaire(tache, suivante) },
        )
        return null
      },
      etat === 'faite' ? departCochee(tache.id) : undefined,
    )
  }

  /** Défait une clôture : rouvre la tâche et annule l'occurrence qu'elle avait créée. */
  function defaire(tache: Tache, suivante: Tache | null): Promise<boolean> {
    return executer(tache.id, async () => {
      const client = exigerSupabase()
      if (suivante !== null) {
        const retrait = await cloturerTache(client, suivante, {
          etat: 'annulee',
          aujourdhui: suivante.echeance,
          arreterSerie: true,
        })
        if (!retrait.ok) return `L'annulation a échoué. ${retrait.erreur.message}`
      }
      const retour = await rouvrirTache(client, tache.id)
      if (!retour.ok) return `L'annulation a échoué. ${retour.erreur.message}`
      annoncerRetour(tache.id)
      notifier('succes', 'Tâche remise dans les tâches à faire')
      return null
    })
  }

  /**
   * Reporte d'un geste plusieurs tâches au même jour (« Tout reporter à lundi », sur les
   * retards de Tâches et agenda et de la revue du vendredi), avec « Annuler » dans la
   * confirmation, qui rend à chacune sa date. Renvoie `true` si au moins une a été reportée.
   */
  async function reporterToutes(
    taches: readonly Tache[],
    echeance: string,
    aujourdhui: string,
  ): Promise<boolean> {
    if (taches.length === 0) return false
    setOccupee(TOUTES)
    const client = exigerSupabase()
    const faites = await reporterTaches(
      client,
      taches.map((tache) => tache.id),
      echeance,
    )
    const reportees = taches.filter((tache) => faites.has(tache.id))
    setOccupee(null)
    const echecs = taches.length - reportees.length
    if (echecs > 0) {
      notifier(
        'erreur',
        `${accorder(echecs, 'tâche n’a', 'tâches n’ont')} pas pu être reportée${echecs > 1 ? 's' : ''}.`,
      )
    }
    if (reportees.length > 0) {
      notifier(
        'succes',
        terminerPhrase(
          `${accorder(reportees.length, 'tâche reportée', 'tâches reportées')} au ${formaterJourCourt(echeance, aujourdhui)}`,
        ),
        {
          libelle: 'Annuler',
          onAction: () => {
            void executer(TOUTES, async () => {
              let ratees = 0
              // Une série de demandes par ancienne date, pas une demande par tâche.
              const parDate = new Map<string, Tache[]>()
              for (const tache of reportees) {
                parDate.set(tache.echeance, [...(parDate.get(tache.echeance) ?? []), tache])
              }
              for (const [ancienne, groupe] of parDate) {
                const rendues = await reporterTaches(
                  exigerSupabase(),
                  groupe.map((tache) => tache.id),
                  ancienne,
                )
                ratees += groupe.length - rendues.size
              }
              if (ratees > 0) {
                return `${accorder(ratees, 'tâche n’a pas retrouvé sa date', 'tâches n’ont pas retrouvé leur date')}.`
              }
              notifier('succes', 'Report annulé : chaque tâche retrouve sa date.')
              return null
            })
          },
        },
      )
    }
    onChangement()
    return reportees.length > 0
  }

  /**
   * Reporte une tâche et propose « Annuler » dans la confirmation, qui rétablit l'ancienne
   * date tant que le message est affiché.
   */
  function reporter(tache: Tache, echeance: string, aujourdhui: string): Promise<boolean> {
    const ancienne = tache.echeance
    return executer(
      tache.id,
      async () => {
        const resultat = await reporterTache(exigerSupabase(), tache.id, echeance)
        if (!resultat.ok) return `Le report a échoué. ${resultat.erreur.message}`
        notifier('succes', `Reportée au ${ouRetrouver(echeance, aujourdhui)}`, {
          libelle: 'Annuler',
          onAction: () => {
            void executer(tache.id, async () => {
              const retour = await reporterTache(exigerSupabase(), tache.id, ancienne)
              if (!retour.ok) return `L'annulation a échoué. ${retour.erreur.message}`
              annoncerRetour(tache.id)
              notifier(
                'succes',
                `Report annulé : de retour au ${ouRetrouver(ancienne, aujourdhui)}`,
              )
              return null
            })
          },
        })
        return null
      },
      departReportee(tache.id, formaterJourCourt(echeance, aujourdhui)),
    )
  }

  return {
    occupee,
    cocher: (tache: Tache, aujourdhui: string) => cloturer(tache, aujourdhui, 'faite'),
    annuler: (tache: Tache, aujourdhui: string, arreterSerie: boolean) =>
      cloturer(tache, aujourdhui, 'annulee', arreterSerie),
    reporter,
    reporterToutes,
    rouvrir: (tache: Tache) =>
      executer(tache.id, async () => {
        const resultat = await rouvrirTache(exigerSupabase(), tache.id)
        if (!resultat.ok) return `L'action a échoué. ${resultat.erreur.message}`
        notifier('succes', 'Tâche remise dans les tâches à faire')
        return null
      }),
  }
}
