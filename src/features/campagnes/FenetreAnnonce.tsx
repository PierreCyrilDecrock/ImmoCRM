import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import { nomAvecType, type Zone } from '../zones/zones'
import {
  brouillonAnnonceDepuis,
  brouillonAnnonceVide,
  creerAnnonce,
  LONGUEURS_MAX_ANNONCE,
  modifierAnnonce,
  validerAnnonce,
  type AnnoncePige,
  type BrouillonAnnonce,
  type ErreursAnnonce,
} from './campagnes'

type Props = {
  ouverte: boolean
  onFermer: () => void
  zones: readonly Zone[]
  /** Les campagnes de pige où ranger l'annonce. */
  campagnes: readonly { valeur: string; libelle: string }[]
  /** L'annonce à modifier ; absente : une nouvelle annonce. */
  annonce?: AnnoncePige
  /** Campagne proposée pour une nouvelle annonce. */
  campagneInitiale?: string
  onEnregistree: (annonce: AnnoncePige) => void
}

/**
 * Saisir une annonce de particulier repérée : l'adresse ou le secteur, le type de bien, le
 * prix, le lien et la campagne de pige. Aucune collecte automatique : tout se tape ou se colle.
 * Aucun téléphone ici : il se note sur la fiche du vendeur, avec son accord.
 */
export default function FenetreAnnonce({
  ouverte,
  onFermer,
  zones,
  campagnes,
  annonce,
  campagneInitiale = '',
  onEnregistree,
}: Props) {
  return (
    <FenetreModale
      ouverte={ouverte}
      titre={annonce === undefined ? 'Nouvelle annonce' : 'Modifier l’annonce'}
      onFermer={onFermer}
    >
      <Contenu
        zones={zones}
        campagnes={campagnes}
        annonce={annonce}
        campagneInitiale={campagneInitiale}
        onAnnuler={onFermer}
        onEnregistree={onEnregistree}
      />
    </FenetreModale>
  )
}

function Contenu({
  zones,
  campagnes,
  annonce,
  campagneInitiale,
  onAnnuler,
  onEnregistree,
}: Omit<Props, 'ouverte' | 'onFermer'> & { campagneInitiale: string; onAnnuler: () => void }) {
  const { notifier } = useNotifications()
  const [brouillon, setBrouillon] = useState<BrouillonAnnonce>(() =>
    annonce === undefined
      ? brouillonAnnonceVide(campagneInitiale)
      : brouillonAnnonceDepuis(annonce),
  )
  const [erreurs, setErreurs] = useState<ErreursAnnonce>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function changer(valeurs: Partial<BrouillonAnnonce>) {
    setBrouillon((b) => ({ ...b, ...valeurs }))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const verdict = validerAnnonce(brouillon)
    if (!verdict.ok) {
      setErreurs(verdict.erreurs)
      return
    }
    setErreurs({})
    setErreur(null)
    setEnvoi(true)
    const client = exigerSupabase()
    const resultat =
      annonce === undefined
        ? await creerAnnonce(client, verdict.valeurs)
        : await modifierAnnonce(client, annonce.id, verdict.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', annonce === undefined ? 'Annonce ajoutée' : 'Annonce enregistrée')
    onEnregistree(resultat.donnees)
  }

  const L = LONGUEURS_MAX_ANNONCE
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      <ChampSaisie
        libelle="Adresse"
        value={brouillon.adresse}
        onChange={(e) => changer({ adresse: e.target.value })}
        maxLength={L.adresse}
        erreur={erreurs.adresse}
        autoFocus
        aide="Si l’annonce la donne ; sinon, choisissez au moins le secteur."
      />
      <div className="grid grid-cols-2 gap-3">
        <ChampSaisie
          libelle="Ville"
          value={brouillon.ville}
          onChange={(e) => changer({ ville: e.target.value })}
          maxLength={L.ville}
          erreur={erreurs.ville}
        />
        <ChampChoix
          libelle="Secteur"
          options={zones
            .map((z) => ({ valeur: z.id, libelle: nomAvecType(z) }))
            .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'))}
          optionVide="Aucun"
          value={brouillon.zone_id}
          onChange={(e) => changer({ zone_id: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <ChampSaisie
          libelle="Type de bien"
          value={brouillon.type_bien}
          onChange={(e) => changer({ type_bien: e.target.value })}
          maxLength={L.type_bien}
          erreur={erreurs.type_bien}
          placeholder="Maison 4 pièces"
        />
        <ChampSaisie
          libelle="Prix"
          inputMode="numeric"
          value={brouillon.prix}
          onChange={(e) => changer({ prix: e.target.value })}
          erreur={erreurs.prix}
          placeholder="250 000 €"
        />
      </div>
      <ChampSaisie
        libelle="Lien de l’annonce"
        type="url"
        inputMode="url"
        value={brouillon.lien}
        onChange={(e) => changer({ lien: e.target.value })}
        maxLength={L.lien}
        erreur={erreurs.lien}
        autoComplete="off"
      />
      {campagnes.length > 0 && (
        <ChampChoix
          libelle="Campagne de pige"
          options={campagnes}
          optionVide="Aucune"
          value={brouillon.campagne_id}
          onChange={(e) => changer({ campagne_id: e.target.value })}
        />
      )}
      <ChampTexteLong
        libelle="Notes"
        value={brouillon.notes}
        onChange={(e) => changer({ notes: e.target.value })}
        maxLength={L.notes}
        erreur={erreurs.notes}
        rows={3}
      />
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Bouton type="submit" disabled={envoi}>
          {envoi ? 'Enregistrement…' : annonce === undefined ? 'Ajouter l’annonce' : 'Enregistrer'}
        </Bouton>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
