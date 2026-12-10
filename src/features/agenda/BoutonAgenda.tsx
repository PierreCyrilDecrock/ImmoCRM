import Bouton, { type VarianteBouton } from '../../components/Bouton'
import { useNotifications } from '../../components/notifications-contexte'
import { telechargerCalendrier } from '../../lib/telechargement'
import type { TacheAffichee } from '../taches/taches'
import { adresseDuSite, fichierRendezVous, nomFichierRendezVous } from './agenda'

type Props = {
  /** Le rendez-vous, tel qu'il est enregistré. */
  affichee: TacheAffichee
  variante?: VarianteBouton
  disabled?: boolean
}

/**
 * « Ajouter à mon agenda » : fabrique dans l'appareil le fichier d'agenda (.ics) du
 * rendez-vous (titre, heure, durée, adresse, lien vers la fiche) et le fait ouvrir. Le
 * téléphone propose alors de l'ajouter à son agenda. Rien n'est envoyé sur Internet.
 * Sens unique : un changement fait ensuite dans l'agenda ne revient pas dans ImmoCRM.
 */
export default function BoutonAgenda({ affichee, variante = 'secondaire', disabled }: Props) {
  const { notifier } = useNotifications()

  function ajouter() {
    const site = adresseDuSite(window.location.origin, import.meta.env.BASE_URL)
    const contenu = fichierRendezVous(affichee, site, new Date())
    if (contenu === null) {
      notifier('erreur', 'Seul un rendez-vous (une tâche avec une heure) peut aller dans l’agenda.')
      return
    }
    telechargerCalendrier(nomFichierRendezVous(affichee.tache), contenu)
    notifier(
      'succes',
      'Fichier d’agenda créé : ouvrez-le pour ajouter le rendez-vous. S’il change, ajoutez-le de nouveau.',
    )
  }

  return (
    <Bouton variante={variante} icone="calendrier" disabled={disabled} onClick={ajouter}>
      Ajouter à mon agenda
    </Bouton>
  )
}
