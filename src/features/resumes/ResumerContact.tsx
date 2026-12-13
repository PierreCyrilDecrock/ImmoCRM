import { useState } from 'react'
import Bouton from '../../components/Bouton'
import type { Contact } from '../contacts/contacts'
import FenetreResume from './FenetreResume'

type Props = { contact: Contact }

/**
 * Sur la fiche d'un contact : « Résumer » ouvre le résumé de la fiche avant un appel
 * (étape 4.2), ou prépare la demande à copier dans un assistant d'IA s'il n'y en a pas.
 */
export default function ResumerContact({ contact }: Props) {
  const [ouverte, setOuverte] = useState(false)
  return (
    <>
      <div>
        <Bouton variante="secondaire" icone="document" onClick={() => setOuverte(true)}>
          Résumer
        </Bouton>
      </div>
      {ouverte && <FenetreResume contact={contact} onFermer={() => setOuverte(false)} />}
    </>
  )
}
