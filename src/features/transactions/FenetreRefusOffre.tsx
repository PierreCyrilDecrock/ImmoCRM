import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  LONGUEURS_MAX_TRANSACTION,
  preparerRefus,
  type BrouillonRefus,
  type ErreursRefus,
  type Offre,
} from './regles-transaction'
import { dernierTourLe, resumeOffre, type TourOffre } from './tours-offre'
import { refuserOffre } from './transactions'

type Props = {
  offre: Offre
  /** Ses tours, du plus récent au plus ancien. */
  tours: readonly TourOffre[]
  onFermer: () => void
  onFait: () => void
}

/** Refuser une offre, à n'importe quel tour : la réponse est définitive. */
export default function FenetreRefusOffre({ offre, tours, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonRefus>({ le: aujourdhui, details: '' })
  const [erreurs, setErreurs] = useState<ErreursRefus>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const changer = (cle: keyof BrouillonRefus, valeur: string) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerRefus(dernierTourLe(offre, tours), saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await refuserOffre(exigerSupabase(), offre.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Offre refusée')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre="Refuser l’offre"
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="refus-offre" pleineLargeur variante="danger" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Refuser l’offre'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="refus-offre"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <p className="text-base text-encre">Offre : {resumeOffre(offre, tours)}</p>
        <ChampSaisie
          libelle="Refusée le"
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => changer('le', evenement.target.value)}
          erreur={erreurs.le}
          aide="Un refus est définitif : une nouvelle offre se saisit à part."
        />
        <ChampTexteLong
          libelle="Raison (facultatif)"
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
