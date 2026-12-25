import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { dateDuJour } from '../../lib/dates'
import type { Resultat } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import {
  actionsPermises,
  anonymiserContact,
  lireVentesDuContact,
} from '../hygiene/fiches-inactives'
import { effacerBrouillonsDuContact } from '../saisie/echange'
import { retirerPersonneDesRecentes } from '../saisie/recents'
import { nomComplet, supprimerContactDefinitivement, type Contact } from './contacts'

type Props = {
  contact: Pick<Contact, 'id' | 'type' | 'civilite' | 'prenom' | 'nom' | 'raison_sociale'>
  onFermer: () => void
  /** Appelé une fois la fiche supprimée de la base. */
  onSupprime: () => void
  /** Appelé quand, la suppression étant refusée, la fiche a été anonymisée à la place. */
  onAnonymise: (contact: Contact) => void
}

/** Le mot à recopier pour la seconde confirmation. */
const MOT_DE_CONFIRMATION = 'SUPPRIMER'

/**
 * Suppression définitive d'un contact (droit à l'effacement), en deux confirmations :
 * d'abord l'explication de ce qui disparaît, puis un mot à recopier. Une personne qui a pris
 * part à une vente ne se supprime pas (même règle que les fiches inactives) : passé le délai
 * de conservation, la fenêtre propose de l'anonymiser.
 * La fenêtre n'existe que le temps de la demande : elle repart de zéro à chaque ouverture.
 */
export default function SuppressionContact({ contact, onFermer, onSupprime, onAnonymise }: Props) {
  const [etape, setEtape] = useState<1 | 2>(1)
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState<string | null>(null)
  const nom = nomComplet(contact)
  const confirme = saisie.trim().toUpperCase() === MOT_DE_CONFIRMATION
  const [ventes, setVentes] = useState<Awaited<ReturnType<typeof lireVentesDuContact>> | null>(null)

  useEffect(() => {
    let abandonne = false
    void lireVentesDuContact(exigerSupabase(), contact.id).then((resultat) => {
      if (!abandonne) setVentes(resultat)
    })
    return () => {
      abandonne = true
    }
  }, [contact.id])

  /** La personne est effacée de la base : rien d'elle ne doit rester sur l'appareil. */
  function effacerDeLAppareil() {
    retirerPersonneDesRecentes({ id: contact.id, nom })
    effacerBrouillonsDuContact(contact.id)
  }

  async function anonymiser() {
    setEnvoi(true)
    setEchec(null)
    const resultat: Resultat<Contact> = await anonymiserContact(exigerSupabase(), contact.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La fiche n’a pas été anonymisée. ${resultat.erreur.message}`)
      return
    }
    effacerDeLAppareil()
    onAnonymise(resultat.donnees)
  }

  async function supprimer() {
    setEnvoi(true)
    setEchec(null)
    const resultat = await supprimerContactDefinitivement(exigerSupabase(), contact.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`La suppression a échoué : rien n'a été supprimé. ${resultat.erreur.message}`)
      return
    }
    effacerDeLAppareil()
    onSupprime()
  }

  if (ventes === null || !ventes.ok) {
    return (
      <FenetreModale
        ouverte
        titre="Supprimer définitivement ?"
        onFermer={onFermer}
        pied={
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        }
      >
        {ventes === null ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">
            Les ventes de cette personne n’ont pas pu être vérifiées : rien n’est supprimé.{' '}
            {ventes.erreur.message}
          </Message>
        )}
      </FenetreModale>
    )
  }

  const actions = actionsPermises({ ...ventes.donnees, prochaine_action_le: null }, dateDuJour())
  if (!actions.supprimer) {
    return (
      <FenetreModale
        ouverte
        titre="Suppression impossible"
        onFermer={onFermer}
        pied={
          <>
            {actions.anonymiser && (
              <Bouton
                variante="danger"
                pleineLargeur
                disabled={envoi}
                onClick={() => void anonymiser()}
              >
                {envoi ? 'Anonymisation…' : 'Anonymiser la fiche'}
              </Bouton>
            )}
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Garder la fiche
            </Bouton>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-base text-encre">
          <p>
            <strong>{nom}</strong> a pris part à une vente : la fiche ne se supprime pas.
          </p>
          {actions.raison !== null && <p>{actions.raison}</p>}
          {actions.anonymiser && (
            <p>
              Le délai de conservation est passé : vous pouvez l’anonymiser. Nom, coordonnées, notes
              et comptes rendus sont effacés pour de bon, les statistiques sont gardées. On ne peut
              pas revenir en arrière.
            </p>
          )}
          {echec !== null && <Message genre="erreur">{echec}</Message>}
        </div>
      </FenetreModale>
    )
  }

  return (
    <FenetreModale
      ouverte
      titre={etape === 1 ? 'Supprimer définitivement ?' : 'Dernière confirmation'}
      onFermer={onFermer}
      pied={
        etape === 1 ? (
          <>
            <Bouton variante="danger" pleineLargeur onClick={() => setEtape(2)}>
              Continuer
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Annuler
            </Bouton>
          </>
        ) : (
          <>
            <Bouton
              variante="danger"
              pleineLargeur
              disabled={!confirme || envoi}
              onClick={() => void supprimer()}
            >
              {envoi ? 'Suppression…' : 'Supprimer définitivement'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Annuler
            </Bouton>
          </>
        )
      }
    >
      {etape === 1 ? (
        <div className="flex flex-col gap-3 text-base text-encre">
          <p>
            Vous allez effacer de la base tout ce qui concerne <strong>{nom}</strong> :
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>sa fiche : coordonnées, notes, origine et consentement ;</li>
            <li>l'historique de ses appels passés sans accord ;</li>
            <li>ses tâches et son journal d'activité, y compris ce qui concerne aussi un bien ;</li>
            <li>ses liens de propriétaire (les biens eux-mêmes restent) ;</li>
            <li>les anciennes fiches en double fusionnées dans celle-ci.</li>
          </ul>
          <p>
            Cette suppression répond à une demande d'effacement. Elle ne peut pas être annulée :
            aucune restauration n'est possible. Pour simplement retirer la fiche de la liste,
            préférez « Archiver ».
          </p>
          <p className="text-sm text-encre-douce">
            Conseil : exportez d'abord ses données si vous devez garder la trace de la demande.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-base text-encre">
            Pour supprimer définitivement la fiche de <strong>{nom}</strong>, tapez le mot{' '}
            <strong>{MOT_DE_CONFIRMATION}</strong> ci-dessous.
          </p>
          <ChampSaisie
            libelle={`Tapez ${MOT_DE_CONFIRMATION} pour confirmer`}
            value={saisie}
            onChange={(evenement) => setSaisie(evenement.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          {echec !== null && <Message genre="erreur">{echec}</Message>}
        </div>
      )}
    </FenetreModale>
  )
}
