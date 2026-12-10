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
  preparerReponse,
  resumeOffre,
  type BrouillonReponse,
  type ErreursReponse,
  type Offre,
} from './regles-transaction'
import { repondreOffre } from './transactions'

type Props = {
  offre: Offre
  reponse: BrouillonReponse['reponse']
  onFermer: () => void
  onFait: () => void
}

/** La réponse du vendeur à une offre : un refus (définitif) ou une contre-proposition. */
export default function FenetreReponseOffre({ offre, reponse, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonReponse>({
    reponse,
    le: aujourdhui,
    contreMontant: '',
    details: '',
  })
  const [erreurs, setErreurs] = useState<ErreursReponse>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const changer = (cle: 'le' | 'contreMontant' | 'details', valeur: string) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))
  const contre = reponse === 'contre'

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerReponse(offre, saisie, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await repondreOffre(exigerSupabase(), offre.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', contre ? 'Contre-proposition enregistrée' : 'Offre refusée')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={contre ? 'Contre-proposition du vendeur' : 'Refuser l’offre'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton
            type="submit"
            form="reponse-offre"
            pleineLargeur
            variante={contre ? 'principal' : 'danger'}
            disabled={envoi}
          >
            {envoi ? 'Enregistrement…' : contre ? 'Enregistrer' : 'Refuser l’offre'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="reponse-offre"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {erreurs.reponse !== undefined && <Message genre="erreur">{erreurs.reponse}</Message>}
        <p className="text-base text-encre">Offre : {resumeOffre(offre)}</p>
        {contre && (
          <ChampSaisie
            libelle="Prix demandé par le vendeur (€)"
            inputMode="numeric"
            autoComplete="off"
            value={saisie.contreMontant}
            onChange={(evenement) => changer('contreMontant', evenement.target.value)}
            erreur={erreurs.contreMontant}
            aide="Si l’acquéreur l’accepte, la vente se fait à ce prix."
          />
        )}
        <ChampSaisie
          libelle={contre ? 'Faite le' : 'Refusée le'}
          type="date"
          max={aujourdhui}
          value={saisie.le}
          onChange={(evenement) => changer('le', evenement.target.value)}
          erreur={erreurs.le}
          aide={
            contre ? undefined : 'Un refus est définitif : une nouvelle offre se saisit à part.'
          }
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
