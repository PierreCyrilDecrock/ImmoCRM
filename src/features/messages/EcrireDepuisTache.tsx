import Bouton from '../../components/Bouton'
import type { Contact } from '../contacts/contacts'
import type { Tache } from '../taches/taches'
import { LIBELLES_USAGE, prospectionPermise, usageConseille } from './modeles'

type Props = {
  tache: Tache
  contact: Contact
  onEcrire: () => void
}

/** Usages de prospection parmi les modèles de départ : écartés pour un contact qui a refusé. */
const PROSPECTION = new Set(['recommandation', 'nouvelles'])

/**
 * Dans la fenêtre d'une tâche liée à un contact : écrire le message. Une tâche créée par une
 * automatisation (avis de valeur, avis client…) ou une visite à venir annonce son modèle
 * adapté, choisi d'office à l'ouverture (étape 2.8).
 */
export default function EcrireDepuisTache({ tache, contact, onEcrire }: Props) {
  const usage = usageConseille(tache, contact)
  // Le compte rendu au vendeur se prépare depuis le mandat ; la prospection, pas pour un refus.
  const annonce =
    usage === null ||
    usage === 'compte_rendu_vendeur' ||
    (PROSPECTION.has(usage) && !prospectionPermise(contact))
      ? null
      : usage
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-creux p-3">
      <p className="text-sm text-encre">
        {annonce === null ? (
          'Un message à envoyer ? Partez d’un modèle.'
        ) : (
          <>
            Modèle adapté : <span className="font-semibold">{LIBELLES_USAGE[annonce]}</span>
          </>
        )}
      </p>
      <Bouton
        variante={annonce === null ? 'secondaire' : 'principal'}
        icone="sms"
        onClick={onEcrire}
      >
        Écrire le message
      </Bouton>
    </div>
  )
}
