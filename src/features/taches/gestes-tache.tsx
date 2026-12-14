import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { TypeActivite } from '../activites/activites'
import FenetreMessage from '../messages/FenetreMessage'
import FenetreEchange from '../saisie/FenetreEchange'
import { useActionsTache } from './actions-tache'
import FormulaireTache from './FormulaireTache'
import ReportTache from './ReportTache'
import type { TacheAffichee } from './taches'

/**
 * Les gestes sur une tâche affichée et les fenêtres qu'ils ouvrent : cocher (la fenêtre
 * « Consigner un échange », ouverte à l'étape 2, si la tâche est liée à un contact ; sinon
 * faite en un geste), reporter, ouvrir pour
 * modifier, rouvrir. Commun à la liste des tâches et aux blocs de l'écran Aujourd'hui.
 * L'écran qui s'en sert affiche `fenetres` une fois, sous sa liste.
 *
 * Écrire (étape 2.8) ouvre la fenêtre de message, avec le modèle adapté à la tâche ; si le
 * message fait la tâche (avis de valeur…), « Consigner et faire la tâche » ouvre la fenêtre
 * « Consigner un échange » préremplie avec le message.
 *
 * La tâche « Compte rendu au vendeur » d'un mandat (étape 2.2) s'ouvre, et se coche, sur la
 * préparation du compte rendu : c'est l'envoi consigné qui la clôt et prévoit la suivante.
 * De même, la tâche « Revue de la semaine » (étape 3.4) ouvre le parcours de la revue du
 * vendredi, qui la coche une fois terminée.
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
  /** Écrire au contact de la tâche, avec le modèle adapté choisi d'office (étape 2.8). */
  ecrire: (affichee: TacheAffichee) => void
  rouvrir: (affichee: TacheAffichee) => void
  /** Annule la tâche, avec « Annuler » dans la confirmation ; `arreterSerie` : fin de la série. */
  annuler: (affichee: TacheAffichee, arreterSerie: boolean) => void
  fenetres: ReactNode
} {
  const { aujourdhui, verrouiller, onChangement } = options
  const actions = useActionsTache(onChangement)
  const [aReporter, setAReporter] = useState<TacheAffichee | null>(null)
  const [ouverte, setOuverte] = useState<TacheAffichee | null>(null)
  const [aBoucler, setABoucler] = useState<TacheAffichee | null>(null)
  const [aEcrire, setAEcrire] = useState<TacheAffichee | null>(null)
  /** Le message envoyé, quand c'est lui qui fait la tâche : la boucle s'ouvre préremplie. */
  const [prerempli, setPrerempli] = useState<{ type: TypeActivite; compteRendu: string } | null>(
    null,
  )
  const navigate = useNavigate()

  /** Mène à la préparation du compte rendu, pour la tâche d'un mandat ; sinon `false`. */
  function versCompteRendu(affichee: TacheAffichee): boolean {
    const mandatId = affichee.tache.compte_rendu_mandat_id
    if (mandatId === null || affichee.tache.etat !== 'a_faire') return false
    navigate(`/mandats/${mandatId}/compte-rendu`)
    return true
  }

  /** Mène au parcours de la revue, pour la tâche « Revue de la semaine » ; sinon `false`. */
  function versRevue(affichee: TacheAffichee): boolean {
    if (!affichee.tache.revue_semaine || affichee.tache.etat !== 'a_faire') return false
    navigate('/revue')
    return true
  }

  function cocher(affichee: TacheAffichee) {
    if (versCompteRendu(affichee) || versRevue(affichee)) return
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
          onEcrire={() => {
            setAEcrire(ouverte)
            setOuverte(null)
          }}
        />
      )}

      {aEcrire !== null && aEcrire.contact !== null && (
        <FenetreMessage
          contact={aEcrire.contact}
          tache={aEcrire.tache}
          bien={aEcrire.bien}
          onFermer={() => setAEcrire(null)}
          onChangement={onChangement}
          onFaireTache={(message) => {
            setPrerempli(message)
            setABoucler(aEcrire)
            setAEcrire(null)
          }}
        />
      )}

      {aBoucler !== null && aBoucler.contact !== null && (
        <FenetreEchange
          tache={aBoucler}
          prerempli={prerempli ?? undefined}
          onFermer={() => {
            setABoucler(null)
            setPrerempli(null)
          }}
          onEnregistre={onChangement}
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
      if (!versCompteRendu(affichee) && !versRevue(affichee)) setOuverte(affichee)
    },
    ecrire: (affichee) => {
      if (affichee.contact !== null) setAEcrire(affichee)
    },
    rouvrir: (affichee) => void actions.rouvrir(affichee.tache),
    annuler: (affichee, arreterSerie) =>
      void actions.annuler(affichee.tache, aujourdhui, arreterSerie),
    fenetres,
  }
}
