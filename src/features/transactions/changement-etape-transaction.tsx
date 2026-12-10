import { useState, type ReactNode } from 'react'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import FenetrePassageTransaction from './FenetrePassageTransaction'
import {
  blocagePassage,
  informationsManquantes,
  libelleEtapeTransaction,
  type EtapeTransaction,
  type Transaction,
} from './regles-transaction'
import { changerEtapeTransaction } from './transactions'

type Demande = { transaction: Transaction; cible: EtapeTransaction }

/**
 * Change l'étape d'une transaction, depuis le tableau (glisser-déposer) ou sa fiche. Un
 * passage impossible (délai de rétractation en cours, acte signé) est expliqué ; si rien ne
 * manque (retour en arrière, dates déjà notées), il est enregistré aussitôt ; sinon une
 * fenêtre demande les dates qui manquent.
 */
export function useChangementEtapeTransaction(onChangement: () => void): {
  demander: (transaction: Transaction, cible: EtapeTransaction) => void
  enCours: string | null
  fenetre: ReactNode
} {
  const { notifier } = useNotifications()
  const [demande, setDemande] = useState<Demande | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)

  async function enregistrerDirectement({ transaction, cible }: Demande) {
    setEnCours(transaction.id)
    const resultat = await changerEtapeTransaction(exigerSupabase(), transaction.id, {
      etape: cible,
    })
    setEnCours(null)
    if (!resultat.ok) {
      notifier('erreur', `Le changement d'étape a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', `Transaction passée à l’étape « ${libelleEtapeTransaction(cible)} »`)
    onChangement()
  }

  function demander(transaction: Transaction, cible: EtapeTransaction) {
    if (cible === transaction.etape) return
    const blocage = blocagePassage(transaction, cible, dateDuJour())
    if (blocage !== null) {
      notifier('erreur', blocage)
      return
    }
    if (informationsManquantes(transaction, cible).length === 0) {
      void enregistrerDirectement({ transaction, cible })
    } else setDemande({ transaction, cible })
  }

  return {
    demander,
    enCours,
    fenetre:
      demande === null ? null : (
        <FenetrePassageTransaction
          key={`${demande.transaction.id}-${demande.cible}`}
          transaction={demande.transaction}
          cible={demande.cible}
          onFermer={() => setDemande(null)}
          onFait={() => {
            setDemande(null)
            onChangement()
          }}
        />
      ),
  }
}
