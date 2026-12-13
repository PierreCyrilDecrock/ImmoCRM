import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import GroupePastilles from '../saisie/GroupePastilles'
import {
  LIBELLE_MAX,
  NATURES_ECHEANCE,
  NOTE_ECHEANCE_MAX,
  brouillonEcheance,
  changerNature,
  creerEcheance,
  modifierEcheance,
  preparerEcheance,
  retirerEcheance,
  type BrouillonEcheance,
  type EcheancePro,
  type ErreursEcheance,
  type NatureEcheance,
} from './echeances-pro'

type Props = {
  /** L'échéance à modifier ou renouveler ; absente : une nouvelle échéance. */
  echeance?: EcheancePro
  /** Nature proposée à la création (raccourcis de la liste vide). */
  nature?: NatureEcheance
  onFermer: () => void
  onFait: () => void
}

/**
 * Une échéance professionnelle (étape 4.5) : sa nature (attestation d'habilitation, assurance
 * RCP, autre), son intitulé, sa date de fin et une note (numéro de contrat, assureur…).
 * Renouveler, c'est reporter la date de fin : l'alerte disparaît d'elle-même.
 */
export default function FenetreEcheancePro({ echeance, nature, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const [saisie, setSaisie] = useState<BrouillonEcheance>(() => {
    const vide = brouillonEcheance(echeance)
    return echeance === undefined && nature !== undefined ? changerNature(vide, nature) : vide
  })
  const [erreurs, setErreurs] = useState<ErreursEcheance>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [confirmerRetrait, setConfirmerRetrait] = useState(false)
  const changer = <C extends keyof BrouillonEcheance>(cle: C, valeur: BrouillonEcheance[C]) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerEcheance(saisie)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat =
      echeance === undefined
        ? await creerEcheance(client, preparation.valeurs)
        : await modifierEcheance(client, echeance.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', echeance === undefined ? 'Échéance enregistrée' : 'Échéance modifiée')
    onFait()
    onFermer()
  }

  async function retirer() {
    if (echeance === undefined) return
    setEnvoi(true)
    const resultat = await retirerEcheance(exigerSupabase(), echeance.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'échéance n'a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Échéance retirée')
    onFait()
    onFermer()
  }

  return (
    <FenetreModale
      ouverte
      titre={echeance === undefined ? 'Nouvelle échéance' : 'Échéance'}
      onFermer={onFermer}
      pied={
        confirmerRetrait ? (
          <>
            <Bouton variante="danger" pleineLargeur disabled={envoi} onClick={() => void retirer()}>
              Retirer l’échéance
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={() => setConfirmerRetrait(false)}>
              Garder
            </Bouton>
          </>
        ) : (
          <>
            <Bouton type="submit" form="echeance-pro" pleineLargeur disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Enregistrer'}
            </Bouton>
            <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
              Annuler
            </Bouton>
          </>
        )
      }
    >
      <form
        id="echeance-pro"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {confirmerRetrait && (
          <Message genre="info">
            L’échéance sort de la liste et des alertes. Elle reste dans l’export complet des
            Réglages.
          </Message>
        )}
        <GroupePastilles legende="Nature">
          {NATURES_ECHEANCE.map((option) => (
            <Pastille
              key={option.valeur}
              choisie={saisie.nature === option.valeur}
              onClick={() => setSaisie((actuelle) => changerNature(actuelle, option.valeur))}
            >
              {option.libelle}
            </Pastille>
          ))}
        </GroupePastilles>
        <ChampSaisie
          libelle="Intitulé"
          autoComplete="off"
          maxLength={LIBELLE_MAX}
          value={saisie.libelle}
          onChange={(evenement) => changer('libelle', evenement.target.value)}
          erreur={erreurs.libelle}
        />
        <ChampSaisie
          libelle="Date de fin"
          aide={
            echeance === undefined
              ? 'Le dernier jour de validité. Rappels à 60 et 30 jours dans les alertes.'
              : 'Renouvelée ? Reportez la date de fin : l’alerte disparaît.'
          }
          type="date"
          value={saisie.fin}
          onChange={(evenement) => changer('fin', evenement.target.value)}
          erreur={erreurs.fin}
        />
        <ChampTexteLong
          libelle="Note (facultative)"
          rows={2}
          maxLength={NOTE_ECHEANCE_MAX}
          placeholder="Assureur, numéro de contrat, organisme…"
          value={saisie.note}
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
        {echeance !== undefined && !confirmerRetrait && (
          <Bouton variante="sobre" icone="archiver" onClick={() => setConfirmerRetrait(true)}>
            Retirer cette échéance…
          </Bouton>
        )}
      </form>
    </FenetreModale>
  )
}
