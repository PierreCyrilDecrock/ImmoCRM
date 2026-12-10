import { useState } from 'react'
import Bouton from '../../components/Bouton'
import { nomComplet, type Contact } from '../contacts/contacts'
import SelecteurContact from '../contacts/SelecteurContact'

type Props = {
  libelle: string
  /** Le notaire choisi : son identifiant et son nom ; `null` : aucun. */
  choisi: { id: string; nom: string } | null
  onChoisir: (notaire: { id: string; nom: string } | null) => void
  erreur?: string
}

/** Le notaire d'une partie, choisi parmi les contacts ; « Changer » et « Retirer » une fois choisi. */
export default function ChoixNotaire({ libelle, choisi, onChoisir, erreur }: Props) {
  const [recherche, setRecherche] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-encre">{libelle}</p>
      {choisi !== null && !recherche ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 text-base break-words text-encre">{choisi.nom}</span>
          <Bouton variante="sobre" onClick={() => setRecherche(true)}>
            Changer
          </Bouton>
          <Bouton variante="sobre" onClick={() => onChoisir(null)}>
            Retirer
          </Bouton>
        </div>
      ) : recherche || choisi === null ? (
        <SelecteurContact
          libelle={libelle}
          onChoisir={(contact: Contact) => {
            onChoisir({ id: contact.id, nom: nomComplet(contact) })
            setRecherche(false)
          }}
        />
      ) : null}
      {erreur !== undefined && <p className="text-sm text-danger">{erreur}</p>}
    </div>
  )
}
