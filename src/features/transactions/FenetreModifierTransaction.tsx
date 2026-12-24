import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import ChoixNotaire from './ChoixNotaire'
import {
  LONGUEURS_MAX_TRANSACTION,
  brouillonTransaction,
  preparerModification,
  type BrouillonTransaction,
  type ErreursTransaction,
  type Transaction,
} from './regles-transaction'
import { modifierTransaction } from './transactions'

type Props = {
  transaction: Transaction
  notaires: { vendeur: string | null; acquereur: string | null }
  onFermer: () => void
  onFait: () => void
}

/** Modifier une transaction en cours : prix, honoraires et part, notaires, dates prévues, notes. */
export default function FenetreModifierTransaction({
  transaction,
  notaires,
  onFermer,
  onFait,
}: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonTransaction>(() =>
    brouillonTransaction(transaction, notaires),
  )
  const [erreurs, setErreurs] = useState<ErreursTransaction>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const changer = <C extends keyof BrouillonTransaction>(cle: C, valeur: BrouillonTransaction[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerModification(saisie, transaction, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await modifierTransaction(
      exigerSupabase(),
      transaction.id,
      preparation.valeurs,
    )
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Transaction enregistrée')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Modifier la transaction"
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="modifier-transaction" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="modifier-transaction"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <ChampSaisie
          libelle="Prix de vente (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.prix}
          onChange={(evenement) => changer('prix', evenement.target.value)}
          erreur={erreurs.prix}
        />
        <ChampSaisie
          libelle="Honoraires prévus (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.honoraires}
          onChange={(evenement) => changer('honoraires', evenement.target.value)}
          erreur={erreurs.honoraires}
        />
        <ChampSaisie
          libelle="Ma part (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.part}
          onChange={(evenement) => changer('part', evenement.target.value)}
          erreur={erreurs.part}
          aide="Ce qui vous revient sur les honoraires."
        />
        <ChoixNotaire
          libelle="Notaire du vendeur"
          choisi={saisie.notaireVendeur}
          onChoisir={(notaire) => changer('notaireVendeur', notaire)}
          erreur={erreurs.notaireVendeur}
        />
        <ChoixNotaire
          libelle="Notaire de l’acquéreur"
          choisi={saisie.notaireAcquereur}
          onChoisir={(notaire) => changer('notaireAcquereur', notaire)}
          erreur={erreurs.notaireAcquereur}
        />
        {transaction.compromis_le === null && (
          <ChampSaisie
            libelle="Compromis prévu le"
            type="date"
            value={saisie.compromisPrevuLe}
            onChange={(evenement) => changer('compromisPrevuLe', evenement.target.value)}
            erreur={erreurs.compromisPrevuLe}
          />
        )}
        {transaction.compromis_le !== null && (
          <>
            <ChampSaisie
              libelle="Compromis signé le"
              type="date"
              max={aujourdhui}
              value={saisie.compromisLe}
              onChange={(evenement) => changer('compromisLe', evenement.target.value)}
              erreur={erreurs.compromisLe}
            />
            <ChampSaisie
              libelle="Notifié à l’acquéreur le (facultatif)"
              type="date"
              max={aujourdhui}
              value={saisie.notificationLe}
              onChange={(evenement) => changer('notificationLe', evenement.target.value)}
              erreur={erreurs.notificationLe}
              aide="Les 10 jours de rétractation partent du lendemain de la notification. Vide : du lendemain du compromis (remise en main propre)."
            />
          </>
        )}
        {!transaction.sans_pret && transaction.accord_pret_le === null && (
          <ChampSaisie
            libelle="Accord de prêt attendu au plus tard le"
            type="date"
            value={saisie.pretLimiteLe}
            onChange={(evenement) => changer('pretLimiteLe', evenement.target.value)}
            erreur={erreurs.pretLimiteLe}
            aide="La date de la condition suspensive, écrite au compromis."
          />
        )}
        {transaction.acte_le === null && (
          <ChampSaisie
            libelle="Acte prévu le"
            type="date"
            value={saisie.actePrevuLe}
            onChange={(evenement) => changer('actePrevuLe', evenement.target.value)}
            erreur={erreurs.actePrevuLe}
          />
        )}
        <ChampSaisie
          libelle="Honoraires encaissés prévus le"
          type="date"
          value={saisie.encaissementPrevuLe}
          onChange={(evenement) => changer('encaissementPrevuLe', evenement.target.value)}
          erreur={erreurs.encaissementPrevuLe}
          aide="Vide : le jour de l’acte. Sert au suivi des commissions et à la trésorerie à venir."
        />
        <ChampTexteLong
          libelle="Notes"
          rows={3}
          maxLength={LONGUEURS_MAX_TRANSACTION.notes}
          value={saisie.notes}
          onChange={(evenement) => changer('notes', evenement.target.value)}
          erreur={erreurs.notes}
        />
      </form>
    </FenetreModale>
  )
}
