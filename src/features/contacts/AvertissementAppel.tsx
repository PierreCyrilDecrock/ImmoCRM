import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import { avertissementAppel, type AppelSansAccord, type RaisonBlocage } from './consentement'
import type { Contact } from './contacts'
import FenetreAppelSansAccord from './FenetreAppelSansAccord'

type Props = {
  contact: Contact
  raison: RaisonBlocage
  /** Appelé dès que le motif est enregistré : la fiche peut alors rendre le bouton Appeler. */
  onEnregistre: (appel: AppelSansAccord) => void
}

/**
 * Affiché à la place de l'appel direct quand le contact n'a pas donné son accord (fiche
 * annonce). On peut passer outre en indiquant un motif : il est enregistré avant que le
 * numéro ne soit proposé (`FenetreAppelSansAccord`).
 */
export default function AvertissementAppel({ contact, raison, onEnregistre }: Props) {
  const [ouverte, setOuverte] = useState(false)
  const [enregistre, setEnregistre] = useState(false)
  const { titre, explication } = avertissementAppel(raison, contact)

  return (
    <>
      {enregistre ? (
        <Message genre="succes">
          Motif enregistré : le bouton Appeler est rétabli tant que cette fiche reste ouverte.
        </Message>
      ) : (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-alerte-doux p-4 text-alerte ring-1 ring-alerte/30"
        >
          <div className="flex items-start gap-2">
            <Icone nom="erreur" className="mt-0.5 size-5" />
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">{titre}</p>
              <p className="mt-1 text-sm">{explication}</p>
              {contact.client_existant && (
                <p className="mt-1 text-sm">
                  Client existant : l'appel reste possible s'il porte sur le contrat en cours.
                </p>
              )}
            </div>
          </div>
          {/* Les boutons passent à la ligne dans une colonne étroite (profil de la fiche). */}
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
            {raison === 'inconnu' && (
              <Link
                to={`/contacts/${contact.id}/modifier`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-base font-semibold text-sur-plein hover:bg-accent-fort focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
              >
                Enregistrer son accord
              </Link>
            )}
            <Bouton variante="secondaire" onClick={() => setOuverte(true)}>
              Appeler quand même…
            </Bouton>
          </div>
        </div>
      )}

      {ouverte && (
        <FenetreAppelSansAccord
          contact={contact}
          raison={raison}
          onFermer={() => setOuverte(false)}
          onEnregistre={(appel) => {
            setEnregistre(true)
            onEnregistre(appel)
          }}
        />
      )}
    </>
  )
}
