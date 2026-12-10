import { useState } from 'react'
import Bouton from '../../components/Bouton'
import type { Contact } from '../contacts/contacts'
import FenetreMessage from './FenetreMessage'

type Props = {
  contact: Contact
  /** Après la consignation : le journal de la fiche se relit. */
  onChangement: () => void
}

/**
 * Sur la fiche d'un contact : écrire un message à partir d'un modèle (étape 2.8). Le prochain
 * rendez-vous du contact et son bien remplissent les variables.
 */
export default function EcrireAuContact({ contact, onChangement }: Props) {
  const [ouverte, setOuverte] = useState(false)
  return (
    <>
      <div>
        <Bouton variante="secondaire" icone="sms" onClick={() => setOuverte(true)}>
          Écrire un message
        </Bouton>
      </div>
      {ouverte && (
        <FenetreMessage
          contact={contact}
          onFermer={() => setOuverte(false)}
          onChangement={onChangement}
        />
      )}
    </>
  )
}
