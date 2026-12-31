import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { mandatActifDuBien } from '../mandats/mandats'
import ChoixNotaire from './ChoixNotaire'
import {
  acceptationHorsValidite,
  honorairesProposes,
  preparerAcceptation,
  prixOffre,
  type BrouillonAcceptation,
  type ErreursAcceptation,
  type Offre,
} from './regles-transaction'
import { dernierTourLe, validiteOffre, type TourOffre } from './tours-offre'
import { accepterOffre } from './transactions'

type Props = {
  offre: Offre
  /** Ses tours, du plus récent au plus ancien. */
  tours: readonly TourOffre[]
  onFermer: () => void
  onFait: () => void
}

type Notaire = { id: string; nom: string } | null

/**
 * Accepter une offre : la transaction est créée au montant du dernier tour, le bien passe « sous offre » et le projet d'achat est gagné. Les honoraires sont
 * proposés d'après le mandat ; la part, les notaires et le compromis prévu se notent ici ou
 * plus tard. La fiche de la transaction s'ouvre ensuite.
 */
export default function FenetreAcceptation({ offre, tours, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const naviguer = useNavigate()
  const aujourdhui = dateDuJour()
  const prix = prixOffre(offre)
  const [mandat, setMandat] = useState<'chargement' | 'aucun' | 'erreur' | 'pret'>('chargement')
  const [saisie, setSaisie] = useState<BrouillonAcceptation>({
    accepteLe: aujourdhui,
    honoraires: '',
    part: '',
    compromisPrevuLe: '',
    notaireVendeurId: null,
    notaireAcquereurId: null,
  })
  const [notaires, setNotaires] = useState<{ vendeur: Notaire; acquereur: Notaire }>({
    vendeur: null,
    acquereur: null,
  })
  const [erreurs, setErreurs] = useState<ErreursAcceptation>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  // Offre expirée à la date d'acceptation : on le dit, et le bouton demande de confirmer.
  const validite = validiteOffre(offre, tours)
  const horsValidite = acceptationHorsValidite({ validite_le: validite }, saisie.accepteLe)
  const changer = (cle: 'accepteLe' | 'honoraires' | 'part' | 'compromisPrevuLe', valeur: string) =>
    setSaisie((actuelle) => ({ ...actuelle, [cle]: valeur }))

  // Les honoraires du mandat, appliqués au prix convenu.
  useEffect(() => {
    let actif = true
    void mandatActifDuBien(exigerSupabase(), offre.bien_id).then((lu) => {
      if (!actif) return
      if (!lu.ok) setMandat('erreur')
      else if (lu.donnees === null) setMandat('aucun')
      else {
        setMandat('pret')
        const proposes = honorairesProposes(lu.donnees, prix)
        if (proposes !== null) {
          setSaisie((actuelle) =>
            actuelle.honoraires === '' ? { ...actuelle, honoraires: String(proposes) } : actuelle,
          )
        }
      }
    })
    return () => {
      actif = false
    }
  }, [offre.bien_id, prix])

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerAcceptation(
      dernierTourLe(offre, tours),
      {
        ...saisie,
        notaireVendeurId: notaires.vendeur?.id ?? null,
        notaireAcquereurId: notaires.acquereur?.id ?? null,
      },
      aujourdhui,
    )
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await accepterOffre(exigerSupabase(), offre.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Offre acceptée : la transaction est ouverte, le bien est sous offre')
    onFait()
    void naviguer(`/ventes/${resultat.donnees.id}`)
  }

  return (
    <FenetreModale
      ouverte
      titre="Accepter l’offre"
      onFermer={onFermer}
      pied={
        <>
          <Bouton
            type="submit"
            form="accepter-offre"
            pleineLargeur
            disabled={envoi || mandat === 'aucun'}
          >
            {envoi
              ? 'Enregistrement…'
              : horsValidite
                ? 'Accepter quand même'
                : 'Accepter et ouvrir la transaction'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="accepter-offre"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {mandat === 'aucun' && (
          <Message genre="info">
            Ce bien n’a pas de mandat en cours : une vente ne s’ouvre que sur un bien en mandat.
          </Message>
        )}
        <p className="text-base text-encre">
          Prix de vente : <strong>{formaterPrix(prix)}</strong>
          {offre.etat === 'contre_proposition' && ' (dernière demande du vendeur)'}
        </p>
        <ChampSaisie
          libelle="Acceptée le"
          type="date"
          max={aujourdhui}
          value={saisie.accepteLe}
          onChange={(evenement) => changer('accepteLe', evenement.target.value)}
          erreur={erreurs.accepteLe}
        />
        {horsValidite && validite !== null && (
          <p role="status" className="text-base text-alerte">
            Cette offre n’était valable que jusqu’au {formaterDate(validite)}. Acceptez-la seulement
            si l’acquéreur la maintient.
          </p>
        )}
        <ChampSaisie
          libelle="Honoraires prévus (€)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.honoraires}
          onChange={(evenement) => changer('honoraires', evenement.target.value)}
          erreur={erreurs.honoraires}
          aide={mandat === 'pret' ? 'Calculés d’après le mandat ; modifiables.' : undefined}
        />
        <ChampSaisie
          libelle="Ma part (€, facultatif)"
          inputMode="numeric"
          autoComplete="off"
          value={saisie.part}
          onChange={(evenement) => changer('part', evenement.target.value)}
          erreur={erreurs.part}
        />
        <ChampSaisie
          libelle="Compromis prévu le (facultatif)"
          type="date"
          value={saisie.compromisPrevuLe}
          onChange={(evenement) => changer('compromisPrevuLe', evenement.target.value)}
          erreur={erreurs.compromisPrevuLe}
        />
        <ChoixNotaire
          libelle="Notaire du vendeur (facultatif)"
          choisi={notaires.vendeur}
          onChoisir={(notaire) => setNotaires((actuels) => ({ ...actuels, vendeur: notaire }))}
        />
        <ChoixNotaire
          libelle="Notaire de l’acquéreur (facultatif)"
          choisi={notaires.acquereur}
          onChoisir={(notaire) => setNotaires((actuels) => ({ ...actuels, acquereur: notaire }))}
          erreur={erreurs.notaireAcquereurId}
        />
      </form>
    </FenetreModale>
  )
}
