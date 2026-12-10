import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import BoucleRelance from '../relances/BoucleRelance'
import { useActionsTache } from './actions-tache'
import FormulaireTache from './FormulaireTache'
import ReportTache from './ReportTache'
import type { TacheAffichee } from './taches'

/**
 * Les gestes sur une tâche affichée et les fenêtres qu'ils ouvrent : cocher (boucle de
 * relance si la tâche est liée à un contact, sinon faite en un geste), reporter, ouvrir pour
 * modifier, rouvrir. Commun à la liste des tâches et aux blocs de l'écran Aujourd'hui.
 * L'écran qui s'en sert affiche `fenetres` une fois, sous sa liste.
 *
 * La tâche « Compte rendu au vendeur » d'un mandat (étape 2.2) s'ouvre, et se coche, sur la
 * préparation du compte rendu : c'est l'envoi consigné qui la clôt et prévoit la suivante.
 */
export function useGestesTache(options: {
  aujourdhui: string
  /** Lien que le formulaire ne laisse pas changer (fiche Contact ou Bien). */
  verrouiller?: 'contact' | 'bien'
  /** Appelé après chaque geste : la liste doit se relire. */
  onChangement: () => void
}): {
  occupee: string | null
  cocher: (affichee: TacheAffichee) => void
  /** Ouvre la fenêtre de report (délais et calendrier). */
  reporter: (affichee: TacheAffichee) => void
  /** Reporte aussitôt à cette date, avec « Annuler » dans la confirmation. */
  reporterA: (affichee: TacheAffichee, echeance: string) => void
  ouvrir: (affichee: TacheAffichee) => void
  rouvrir: (affichee: TacheAffichee) => void
  fenetres: ReactNode
} {
  const { aujourdhui, verrouiller, onChangement } = options
  const actions = useActionsTache(onChangement)
  const [aReporter, setAReporter] = useState<TacheAffichee | null>(null)
  const [ouverte, setOuverte] = useState<TacheAffichee | null>(null)
  const [aBoucler, setABoucler] = useState<TacheAffichee | null>(null)
  const navigate = useNavigate()

  /** Mène à la préparation du compte rendu, pour la tâche d'un mandat ; sinon `false`. */
  function versCompteRendu(affichee: TacheAffichee): boolean {
    const mandatId = affichee.tache.compte_rendu_mandat_id
    if (mandatId === null || affichee.tache.etat !== 'a_faire') return false
    navigate(`/plus/mandats/${mandatId}/compte-rendu`)
    return true
  }

  function cocher(affichee: TacheAffichee) {
    if (versCompteRendu(affichee)) return
    if (affichee.contact !== null) setABoucler(affichee)
    else void actions.cocher(affichee.tache, aujourdhui)
  }

  const fenetres = (
    <>
      {aReporter !== null && (
        <ReportTache
          tache={aReporter.tache}
          aujourdhui={aujourdhui}
          envoi={actions.occupee === aReporter.id}
          onFermer={() => setAReporter(null)}
          onReporter={(echeance) => {
            void actions.reporter(aReporter.tache, echeance, aujourdhui).then((reussi) => {
              if (reussi) setAReporter(null)
            })
          }}
        />
      )}

      {ouverte !== null && (
        <FormulaireTache
          aujourdhui={aujourdhui}
          affichee={ouverte}
          verrouiller={verrouiller}
          onFermer={() => setOuverte(null)}
          onChangement={onChangement}
          onBoucler={() => {
            setABoucler(ouverte)
            setOuverte(null)
          }}
        />
      )}

      {aBoucler !== null && aBoucler.contact !== null && (
        <BoucleRelance
          tache={aBoucler.tache}
          contact={aBoucler.contact}
          aujourdhui={aujourdhui}
          onFermer={() => setABoucler(null)}
          onChangement={onChangement}
        />
      )}
    </>
  )

  return {
    occupee: actions.occupee,
    cocher,
    reporter: setAReporter,
    reporterA: (affichee, echeance) => void actions.reporter(affichee.tache, echeance, aujourdhui),
    ouvrir: (affichee) => {
      if (!versCompteRendu(affichee)) setOuverte(affichee)
    },
    rouvrir: (affichee) => void actions.rouvrir(affichee.tache),
    fenetres,
  }
}
