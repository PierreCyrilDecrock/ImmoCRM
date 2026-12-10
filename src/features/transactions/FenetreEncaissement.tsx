import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  erreurEncaissement,
  resumeHonorairesTransaction,
  type Transaction,
} from './regles-transaction'
import { encaisserHonoraires } from './transactions'

type Props = { transaction: Transaction; onFermer: () => void; onFait: () => void }

/** Les honoraires sont encaissés : la vente est conclue, la transaction quitte le pipeline. */
export default function FenetreEncaissement({ transaction, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [date, setDate] = useState(aujourdhui)
  const [erreur, setErreur] = useState<string | null>(null)
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const probleme = erreurEncaissement(transaction, date, aujourdhui)
    setErreur(probleme)
    if (probleme !== null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await encaisserHonoraires(exigerSupabase(), transaction.id, date)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Honoraires encaissés : la vente est conclue')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Honoraires encaissés"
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
          libelle="Encaissés le"
          type="date"
          max={aujourdhui}
          value={date}
          onChange={(evenement) => setDate(evenement.target.value)}
          erreur={erreur ?? undefined}
          aide="La vente passe dans « Vendues » ; elle ne change plus ensuite."
        />
      </form>
    </FenetreModale>
  )
}
