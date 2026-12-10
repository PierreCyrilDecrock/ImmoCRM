import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  LONGUEURS_MAX_TRANSACTION,
  preparerOffre,
  type BrouillonOffre,
  type ErreursOffre,
} from './regles-transaction'
import { creerOffre } from './transactions'

/** Ce que l'offre peut viser : depuis un projet d'achat, un bien ; depuis un bien, un projet. */
export type CibleOffre =
  | { genre: 'projet'; projetId: string; biens: readonly { valeur: string; libelle: string }[] }
  | { genre: 'bien'; bienId: string; projets: readonly { valeur: string; libelle: string }[] }

type Props = { cible: CibleOffre; onFermer: () => void; onFait: () => void }

/**
 * Saisir une offre d'achat : depuis un projet d'achat (le bien parmi sa sélection) ou depuis
 * un bien (l'acquéreur parmi ceux à qui il a été proposé). Elle attend ensuite la réponse du
 * vendeur.
 */
export default function FenetreOffre({ cible, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const options = cible.genre === 'projet' ? cible.biens : cible.projets
  const [choix, setChoix] = useState(options.length === 1 ? (options[0]?.valeur ?? '') : '')
  const [saisie, setSaisie] = useState<Omit<BrouillonOffre, 'bienId'>>({
    montant: '',
    offreLe: aujourdhui,
    validiteLe: '',
    conditions: '',
  })
  const [erreurs, setErreurs] = useState<ErreursOffre>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const changer = (cle: keyof typeof saisie, valeur: string) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const bienId = cible.genre === 'projet' ? choix : cible.bienId
    const projetId = cible.genre === 'projet' ? cible.projetId : choix
    const preparation = preparerOffre({ ...saisie, bienId }, aujourdhui)
    const lesErreurs: ErreursOffre = preparation.ok ? {} : { ...preparation.erreurs }
    if (projetId === '') lesErreurs.bienId = 'Choisissez l’acquéreur de l’offre.'
    setErreurs(lesErreurs)
    if (!preparation.ok || projetId === '') return
    setEnvoi(true)
    setEchec(null)
    const resultat = await creerOffre(exigerSupabase(), projetId, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Offre enregistrée : elle attend la réponse du vendeur')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Nouvelle offre"
      onFermer={onFermer}
      pied={
        <>
          <Bouton
            type="submit"
            form="nouvelle-offre"
            pleineLargeur
            disabled={envoi || options.length === 0}
          >
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="nouvelle-offre"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {options.length === 0 && (
          <Message genre="info">
            {cible.genre === 'projet'
              ? 'Aucun bien de la sélection ne peut recevoir d’offre : proposez d’abord le bien à l’acquéreur (onglet « Biens proposés »).'
              : 'Aucun acquéreur en cours n’a ce bien dans sa sélection : proposez-le d’abord depuis son projet d’achat.'}
          </Message>
        )}
        <ChampChoix
          libelle={cible.genre === 'projet' ? 'Bien de l’offre' : 'Acquéreur'}
          options={[...options]}
          optionVide="Choisir…"
          value={choix}
          onChange={(evenement) => setChoix(evenement.target.value)}
          erreur={erreurs.bienId}
        />
        <ChampSaisie
          libelle="Montant offert (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.montant}
          onChange={(evenement) => changer('montant', evenement.target.value)}
          erreur={erreurs.montant}
        />
        <ChampSaisie
          libelle="Faite le"
          type="date"
          max={aujourdhui}
          value={saisie.offreLe}
          onChange={(evenement) => changer('offreLe', evenement.target.value)}
          erreur={erreurs.offreLe}
        />
        <ChampSaisie
          libelle="Valable jusqu’au (facultatif)"
          type="date"
          value={saisie.validiteLe}
          onChange={(evenement) => changer('validiteLe', evenement.target.value)}
          erreur={erreurs.validiteLe}
        />
        <ChampTexteLong
          libelle="Conditions (facultatif)"
          rows={3}
          maxLength={LONGUEURS_MAX_TRANSACTION.conditions}
          value={saisie.conditions}
          onChange={(evenement) => changer('conditions', evenement.target.value)}
          erreur={erreurs.conditions}
          aide="Prêt, apport, date de libération des lieux…"
        />
      </form>
    </FenetreModale>
  )
}
