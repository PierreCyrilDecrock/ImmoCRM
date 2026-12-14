import Bouton from '../../components/Bouton'
import MenuActions, { type ElementMenu } from '../../components/MenuActions'
import BoutonAgenda from '../agenda/BoutonAgenda'
import { usageAnnonce } from '../messages/modeles'
import type { TacheAffichee } from './taches'

type Props = {
  affichee: TacheAffichee
  occupee: boolean
  /** La fenêtre de message, avec le modèle adapté choisi d'office. */
  onEcrire: () => void
  /** Ouvre la tâche : la préparation du compte rendu pour la tâche d'un mandat. */
  onOuvrir: () => void
  /** Annule la tâche ; `arreterSerie` : n'en crée plus d'autre (tâche récurrente). */
  onAnnuler: (arreterSerie: boolean) => void
}

/**
 * Les gestes d'une ligne de Tâches et agenda sur tablette et ordinateur (étape H.6, maquette
 * q03), avant « Reporter » : ce que la tâche appelle (« Écrire le message » quand un modèle
 * lui est adapté, « Préparer le compte rendu » pour le compte rendu d'un mandat, « Ajouter à
 * mon agenda » pour un rendez-vous), puis le menu « … » : Modifier, Annuler, Arrêter la
 * série. Au téléphone, la ligne reste légère : toucher la tâche ouvre la fenêtre qui les a
 * tous.
 */
export default function ActionsLigneTache({
  affichee,
  occupee,
  onEcrire,
  onOuvrir,
  onAnnuler,
}: Props) {
  const { tache, contact } = affichee
  const aFaire = tache.etat === 'a_faire'
  const modele = aFaire && contact !== null ? usageAnnonce(tache, contact) : null
  const compteRendu = aFaire && tache.compte_rendu_mandat_id !== null
  const rendezVous = aFaire && tache.heure !== null
  const recurrente = tache.recurrence !== null

  const elements: ElementMenu[] = [
    { libelle: 'Modifier', icone: 'modifier', onChoisir: onOuvrir, desactive: occupee },
  ]
  if (aFaire && !compteRendu && !tache.revue_semaine) {
    elements.push({
      libelle: recurrente ? 'Annuler cette fois' : 'Annuler la tâche',
      icone: 'fermer',
      onChoisir: () => onAnnuler(false),
      desactive: occupee,
    })
    if (recurrente) {
      elements.push({
        libelle: 'Arrêter la série',
        icone: 'repeter',
        onChoisir: () => onAnnuler(true),
        desactive: occupee,
      })
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1 max-md:hidden">
      {modele !== null && (
        <Bouton variante="secondaire" disabled={occupee} onClick={onEcrire}>
          Écrire le message
        </Bouton>
      )}
      {compteRendu && (
        <Bouton variante="secondaire" disabled={occupee} onClick={onOuvrir}>
          Préparer le compte rendu
        </Bouton>
      )}
      {rendezVous && !compteRendu && (
        <BoutonAgenda affichee={affichee} variante="sobre" disabled={occupee} />
      )}
      <MenuActions libelle={`Autres actions sur « ${tache.titre} »`} elements={elements} />
    </div>
  )
}
