import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { LONGUEURS_MAX_TRANSACTION, type Offre } from './regles-transaction'
import {
  auteurSuivant,
  preparerTour,
  type BrouillonTour,
  type ErreursTour,
  type TourOffre,
} from './tours-offre'
import { ajouterTour, corrigerTour } from './transactions'

type Props = {
  offre: Offre
  /** Ses tours, du plus récent au plus ancien. */
  tours: readonly TourOffre[]
  /** Le tour à corriger ; `null` pour en ajouter un. */
  corrige: TourOffre | null
  onFermer: () => void
  onFait: () => void
}

/**
 * Un tour de négociation : qui, combien, quand. Les deux parties alternent, donc « qui » se
 * déduit du dernier tour et ne se choisit pas. La même fenêtre corrige un tour du jour.
 */
export default function FenetreTour({ offre, tours, corrige, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const auteur = corrige?.auteur === undefined ? auteurSuivant(tours) : corrige.auteur
  const vendeur = auteur === 'vendeur'
  const [saisie, setSaisie] = useState<BrouillonTour>({
    montant: corrige === null ? '' : String(corrige.montant),
    le: corrige?.tour_le ?? aujourdhui,
    conditions: corrige?.conditions ?? '',
    details: corrige?.details ?? '',
  })
  const [erreurs, setErreurs] = useState<ErreursTour>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const changer = (cle: keyof BrouillonTour, valeur: string) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))
  const precedent = tours.find((tour) => (corrige === null ? true : tour.rang === corrige.rang - 1))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerTour(offre, tours, corrige, saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat =
      corrige === null
        ? await ajouterTour(exigerSupabase(), offre.id, auteurSuivant(tours), preparation.valeurs)
        : await corrigerTour(exigerSupabase(), corrige.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', corrige === null ? 'Proposition enregistrée' : 'Proposition corrigée')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={
        corrige !== null
          ? `Corriger le tour ${corrige.rang}`
          : vendeur
            ? 'Contre-proposition du vendeur'
            : 'Réponse de l’acquéreur'
      }
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="tour-offre" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="tour-offre"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <p className="text-base text-encre">
          Proposition <strong>{vendeur ? 'du vendeur' : 'de l’acquéreur'}</strong>
          {precedent !== undefined &&
            `, en réponse aux ${formaterPrix(precedent.montant)} ${vendeur ? 'de l’acquéreur' : 'du vendeur'} le ${formaterDate(precedent.tour_le)}`}
          .
        </p>
        <ChampSaisie
          libelle={vendeur ? 'Prix demandé (€)' : 'Montant offert (€)'}
          inputMode="numeric"
          autoComplete="off"
          value={saisie.montant}
          onChange={(evenement) => changer('montant', evenement.target.value)}
          erreur={erreurs.montant}
          aide="Si l’autre partie l’accepte, la vente se fait à ce prix."
        />
        <ChampSaisie
          libelle="Faite le"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => changer('le', evenement.target.value)}
          erreur={erreurs.le}
        />
        <ChampTexteLong
          libelle="Conditions (facultatif)"
          rows={2}
          maxLength={LONGUEURS_MAX_TRANSACTION.conditions}
          value={saisie.conditions}
          onChange={(evenement) => changer('conditions', evenement.target.value)}
          erreur={erreurs.conditions}
        />
        <ChampTexteLong
          libelle="Précisions (facultatif)"
          rows={2}
          maxLength={LONGUEURS_MAX_TRANSACTION.details}
          value={saisie.details}
          onChange={(evenement) => changer('details', evenement.target.value)}
          erreur={erreurs.details}
        />
      </form>
    </FenetreModale>
  )
}
