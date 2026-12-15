import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { ajouterConditionSuspensive, modifierEcheance, retirerEcheance } from './dossier'
import {
  brouillonEcheance,
  LONGUEURS_MAX_ECHEANCIER,
  preparerEcheance,
  type BrouillonEcheance,
  type EcheanceVente,
  type ErreursEcheance,
} from './echeancier'

type Props = {
  transactionId: string
  /** L'échéance à modifier ; `null` : nouvelle condition suspensive. */
  echeance: EcheanceVente | null
  onFermer: () => void
  onFait: () => void
}

const AIDE_FAIT: Record<string, string> = {
  retractation: 'Délai purgé : aucune rétractation reçue.',
  depot_pret: 'L’acquéreur a déposé sa demande (justificatif reçu).',
  obtention_pret: 'Accord de prêt reçu.',
  condition_suspensive: 'La condition est levée.',
  acte: 'L’acte est signé.',
}

/**
 * Une échéance du dossier de vente : son libellé, sa date, le jour où elle est tenue et une
 * note. Sert aussi à ajouter une condition suspensive (saisie libre). La tâche de l'échéance
 * suit (date, titre, faite) ; retirer l'échéance annule sa tâche.
 */
export default function FenetreEcheance({ transactionId, echeance, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonEcheance>(() =>
    brouillonEcheance(echeance, aujourdhui),
  )
  const [erreurs, setErreurs] = useState<ErreursEcheance>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const nouvelle = echeance === null

  const changer = <C extends keyof BrouillonEcheance>(cle: C, valeur: BrouillonEcheance[C]) =>
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const prepare = preparerEcheance(saisie, aujourdhui)
    if (!prepare.ok) {
      setErreurs(prepare.erreurs)
      return
    }
    setErreurs({})
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat = nouvelle
      ? await ajouterConditionSuspensive(client, transactionId, prepare.valeurs)
      : await modifierEcheance(client, echeance.id, prepare.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      nouvelle ? 'Condition suspensive ajoutée, avec sa tâche' : 'Échéance enregistrée',
    )
    onFait()
  }

  async function retirer() {
    if (echeance === null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await retirerEcheance(exigerSupabase(), echeance.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`Le retrait a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Échéance retirée, sa tâche est annulée')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={nouvelle ? 'Nouvelle condition suspensive' : 'Échéance'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="echeance" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="echeance"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <ChampSaisie
          libelle={nouvelle ? 'Condition à lever' : 'Ce qui est attendu'}
          value={saisie.libelle}
          maxLength={LONGUEURS_MAX_ECHEANCIER.libelle}
          placeholder={nouvelle ? 'Obtention du permis de construire, vente d’un bien…' : undefined}
          onChange={(evenement) => changer('libelle', evenement.target.value)}
          erreur={erreurs.libelle}
          autoFocus={nouvelle}
        />
        <ChampSaisie
          libelle={echeance?.nature === 'acte' ? 'Date prévue' : 'Date limite'}
          type="date"
          value={saisie.echeanceLe}
          onChange={(evenement) => changer('echeanceLe', evenement.target.value)}
          erreur={erreurs.echeanceLe}
          aide={
            echeance?.nature === 'obtention_pret' || echeance?.nature === 'acte'
              ? 'La date est reprise sur la vente ; la tâche suit.'
              : 'La tâche suit la date.'
          }
        />
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={saisie.faite}
            onChange={(evenement) => changer('faite', evenement.target.checked)}
          />
          Fait
        </label>
        {saisie.faite && (
          <ChampSaisie
            libelle="Fait le"
            type="date"
            max={aujourdhui}
            value={saisie.faiteLe}
            onChange={(evenement) => changer('faiteLe', evenement.target.value)}
            erreur={erreurs.faiteLe}
            aide={AIDE_FAIT[echeance?.nature ?? 'condition_suspensive']}
          />
        )}
        <ChampTexteLong
          libelle="Note"
          rows={3}
          value={saisie.note}
          maxLength={LONGUEURS_MAX_ECHEANCIER.note}
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
        {!nouvelle && (
          <div>
            <Bouton
              variante="sobre"
              icone="supprimer"
              disabled={envoi}
              onClick={() => void retirer()}
            >
              Retirer de l’échéancier
            </Bouton>
          </div>
        )}
      </form>
    </FenetreModale>
  )
}
