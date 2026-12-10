import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  LONGUEURS_MAX_TRANSACTION,
  MOTIFS_ANNULATION,
  preparerAnnulation,
  type BrouillonAnnulation,
  type ErreursAnnulation,
  type Transaction,
} from './regles-transaction'
import { annulerTransaction } from './transactions'

type Props = { transaction: Transaction; onFermer: () => void; onFait: () => void }

/**
 * Annuler une vente (refus de prêt, rétractation…) avant l'acte, avec son motif, gardé pour
 * les statistiques. La base remet le bien en mandat et rouvre le projet d'achat, aux visites.
 */
export default function FenetreAnnulationTransaction({ transaction, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonAnnulation>({
    motif: '',
    detail: '',
    le: aujourdhui,
  })
  const [erreurs, setErreurs] = useState<ErreursAnnulation>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerAnnulation(transaction, saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await annulerTransaction(exigerSupabase(), transaction.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Vente annulée : le bien est de nouveau en mandat')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Annuler la vente"
      onFermer={onFermer}
      pied={
        <>
          <Bouton
            type="submit"
            form="annulation-transaction"
            variante="danger"
            pleineLargeur
            disabled={envoi}
          >
            {envoi ? 'Enregistrement…' : 'Annuler la vente'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Garder la vente
          </Bouton>
        </>
      }
    >
      <form
        id="annulation-transaction"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <p className="text-base text-encre">
          Le bien repasse « En mandat » (« En veille » si le mandat a pris fin) et le projet d’achat
          revient aux visites, dans le pipeline acquéreur.
        </p>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-encre">Motif</legend>
          <div className="flex flex-wrap gap-2">
            {MOTIFS_ANNULATION.map((option) => (
              <Pastille
                key={option.valeur}
                choisie={saisie.motif === option.valeur}
                onClick={() => setSaisie((actuelle) => ({ ...actuelle, motif: option.valeur }))}
              >
                {option.libelle}
              </Pastille>
            ))}
          </div>
          {erreurs.motif !== undefined && <p className="text-sm text-danger">{erreurs.motif}</p>}
        </fieldset>
        <ChampTexteLong
          libelle="Précision (facultatif)"
          rows={2}
          maxLength={LONGUEURS_MAX_TRANSACTION.motif}
          value={saisie.detail}
          onChange={(evenement) =>
            setSaisie((actuelle) => ({ ...actuelle, detail: evenement.target.value }))
          }
          erreur={erreurs.detail}
        />
        <ChampSaisie
          libelle="Annulée le"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) =>
            setSaisie((actuelle) => ({ ...actuelle, le: evenement.target.value }))
          }
          erreur={erreurs.le}
        />
      </form>
    </FenetreModale>
  )
}
