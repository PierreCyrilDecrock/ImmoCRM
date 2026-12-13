import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  brouillonEncaissement,
  preparerEncaissement,
  resumeHonorairesTransaction,
  type BrouillonEncaissement,
  type ErreursEncaissement,
  type Transaction,
} from './regles-transaction'
import { encaisserHonoraires } from './transactions'

type Props = { transaction: Transaction; onFermer: () => void; onFait: () => void }

/**
 * Les honoraires sont encaissés : la date et le montant réellement reçu (étape 4.4). La vente
 * est conclue et quitte le pipeline ; le montant compte dans le chiffre d'affaires encaissé du
 * tableau de bord. Une vente déjà conclue s'ouvre ici pour corriger son encaissement.
 */
export default function FenetreEncaissement({ transaction, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const correction = transaction.etat === 'vendue'
  const [saisie, setSaisie] = useState<BrouillonEncaissement>(() =>
    brouillonEncaissement(transaction, aujourdhui),
  )
  const [erreurs, setErreurs] = useState<ErreursEncaissement>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerEncaissement(transaction, saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await encaisserHonoraires(
      exigerSupabase(),
      transaction.id,
      preparation.valeurs,
    )
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      correction ? 'Encaissement corrigé' : 'Honoraires encaissés : la vente est conclue',
    )
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={correction ? 'Corriger l’encaissement' : 'Honoraires encaissés'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="encaissement" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="encaissement"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <p className="text-base text-encre">{resumeHonorairesTransaction(transaction)}</p>
        <ChampSaisie
          libelle="Montant encaissé (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.montant}
          onChange={(evenement) => setSaisie({ ...saisie, montant: evenement.target.value })}
          erreur={erreurs.montant}
          aide="Ce que vous avez réellement reçu. Proposé : votre part prévue."
        />
        <ChampSaisie
          libelle="Encaissés le"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => setSaisie({ ...saisie, le: evenement.target.value })}
          erreur={erreurs.le}
          aide={
            correction
              ? undefined
              : 'La vente passe dans « Vendues » ; elle ne change plus ensuite.'
          }
        />
      </form>
    </FenetreModale>
  )
}
