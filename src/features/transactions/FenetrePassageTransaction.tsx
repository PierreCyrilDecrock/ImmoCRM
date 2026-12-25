import { useEffect, useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, estDateValide, formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { delaisEcheancier } from '../automatisations/moteur'
import { lireReglages } from '../reglages/reglages'
import { DELAIS_ECHEANCIER, echeancierPropose } from './echeancier'
import {
  brouillonPassage,
  informationsManquantes,
  libelleEtapeTransaction,
  preparerPassage,
  type BrouillonPassage,
  type ErreursPassage,
  type EtapeTransaction,
  type Transaction,
} from './regles-transaction'
import { changerEtapeTransaction } from './transactions'

/**
 * Fenêtre du passage d'étape d'une transaction : elle demande les dates qui manquent
 * (signature du compromis, accord de prêt ou achat sans prêt, signature de l'acte), les
 * enregistre et change l'étape. Signer l'acte termine le mandat : le bien passe « Vendu ».
 * À la signature du compromis, la fenêtre montre l'échéancier que la base va créer (étape 2.4).
 */
export default function FenetrePassageTransaction({
  transaction,
  cible,
  onFermer,
  onFait,
}: {
  transaction: Transaction
  cible: EtapeTransaction
  onFermer: () => void
  onFait: () => void
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const manquantes = informationsManquantes(transaction, cible)
  const [saisie, setSaisie] = useState<BrouillonPassage>(() =>
    brouillonPassage(transaction, aujourdhui),
  )
  const [erreurs, setErreurs] = useState<ErreursPassage>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  // Les délais réglés (Réglages → Automatisations) ; les conseillés tant qu'ils ne sont pas lus.
  const [delais, setDelais] = useState<ReturnType<typeof delaisEcheancier>>(DELAIS_ECHEANCIER)
  const aLire = manquantes.includes('compromis')
  useEffect(() => {
    if (!aLire) return
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setDelais(delaisEcheancier(resultat.donnees.automatisations))
    })
    return () => {
      actif = false
    }
  }, [aLire])
  // L'échéancier qui sera créé, d'après les dates saisies (seulement si elles sont lisibles).
  const apercu =
    manquantes.includes('compromis') && estDateValide(saisie.compromisLe)
      ? echeancierPropose(
          {
            compromis_le: saisie.compromisLe,
            notification_le: estDateValide(saisie.notificationLe) ? saisie.notificationLe : null,
            sans_pret: transaction.sans_pret,
            pret_limite_le: estDateValide(saisie.pretLimiteLe) ? saisie.pretLimiteLe : null,
            acte_prevu_le: transaction.acte_prevu_le,
          },
          delais,
        )
      : []
  const changer = <C extends keyof BrouillonPassage>(champ: C, valeur: BrouillonPassage[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [champ]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerPassage(transaction, cible, saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await changerEtapeTransaction(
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
      cible === 'honoraires'
        ? 'Acte signé : le bien est vendu'
        : `Transaction passée à l’étape « ${libelleEtapeTransaction(cible)} »`,
    )
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={`Passer à « ${libelleEtapeTransaction(cible)} »`}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="passage-transaction" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer et passer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="passage-transaction"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {manquantes.includes('compromis') && (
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
              value={saisie.notificationLe}
              onChange={(evenement) => changer('notificationLe', evenement.target.value)}
              erreur={erreurs.notificationLe}
              aide="Les 10 jours de rétractation partent du lendemain de la notification. Vide : du lendemain du compromis (remise en main propre)."
            />
            {!transaction.sans_pret && (
              <ChampSaisie
                libelle="Date limite d’obtention du prêt (facultatif)"
                type="date"
                value={saisie.pretLimiteLe}
                onChange={(evenement) => changer('pretLimiteLe', evenement.target.value)}
                erreur={erreurs.pretLimiteLe}
              />
            )}
            {apercu.length > 0 && (
              <div className="rounded-lg bg-creux p-3 text-sm text-encre">
                <p className="font-semibold">Échéancier créé, avec une tâche par échéance :</p>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {apercu.map((echeance) => (
                    <li key={echeance.nature}>
                      {echeance.libelle} : {formaterDate(echeance.date)}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-encre-douce">
                  Modifiable ensuite sur la fiche de la vente.
                </p>
              </div>
            )}
          </>
        )}
        {manquantes.includes('financement') && (
          <>
            <label className="flex min-h-11 items-center gap-3 text-base text-encre">
              <input
                type="checkbox"
                className="size-5 accent-accent-texte"
                checked={saisie.sansPret}
                onChange={(evenement) => changer('sansPret', evenement.target.checked)}
              />
              Achat sans prêt
            </label>
            {!saisie.sansPret && (
              <ChampSaisie
                libelle="Accord de prêt obtenu le"
                type="date"
                max={aujourdhui}
                value={saisie.accordPretLe}
                onChange={(evenement) => changer('accordPretLe', evenement.target.value)}
                erreur={erreurs.accordPretLe}
              />
            )}
          </>
        )}
        {manquantes.includes('acte') && (
          <>
            <ChampSaisie
              libelle="Acte signé le"
              type="date"
              max={aujourdhui}
              value={saisie.acteLe}
              onChange={(evenement) => changer('acteLe', evenement.target.value)}
              erreur={erreurs.acteLe}
            />
            <Message genre="info">
              L’acte signé termine le mandat : le bien passe « Vendu ». Cette date ne se retire
              plus.
            </Message>
          </>
        )}
      </form>
    </FenetreModale>
  )
}
