import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import {
  brouillonZoneDepuis,
  brouillonZoneVide,
  creerZone,
  libelleTypeZone,
  LONGUEURS_MAX_ZONE,
  modifierZone,
  validerZone,
  type BrouillonZone,
  type ErreursZone,
  type Zone,
} from './zones'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** La zone à modifier ; absente : une nouvelle rue. */
  zone?: Zone
  onEnregistree: (zone: Zone) => void
}

/**
 * Modifier une zone (son nom, sa commune, ses notes) ou créer une rue à la main (mode terrain).
 * Une zone se dessine sur la carte : elle n'a ni type à choisir ni zone où se ranger. Une rue se
 * crée d'ordinaire toute seule, avec le premier bien saisi à son adresse.
 */
export default function FenetreZone({ ouverte, onFermer, zone, onEnregistree }: Props) {
  // Le contenu n'est monté que fenêtre ouverte : chaque ouverture repart d'une saisie neuve.
  return (
    <FenetreModale
      ouverte={ouverte}
      titre={zone === undefined ? 'Nouvelle rue' : `Modifier ${zone.nom}`}
      onFermer={onFermer}
    >
      <Contenu zone={zone} onAnnuler={onFermer} onEnregistree={onEnregistree} />
    </FenetreModale>
  )
}

function Contenu({
  zone,
  onAnnuler,
  onEnregistree,
}: {
  zone: Zone | undefined
  onAnnuler: () => void
  onEnregistree: (zone: Zone) => void
}) {
  const { notifier } = useNotifications()
  const [brouillon, setBrouillon] = useState<BrouillonZone>(() =>
    zone === undefined ? brouillonZoneVide('rue') : brouillonZoneDepuis(zone),
  )
  const [erreurs, setErreurs] = useState<ErreursZone>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function changer<C extends keyof BrouillonZone>(champ: C, valeur: BrouillonZone[C]) {
    setBrouillon((b) => ({ ...b, [champ]: valeur }))
  }

  async function enregistrer(evenement: React.FormEvent) {
    evenement.preventDefault()
    const verdict = validerZone(brouillon)
    if (!verdict.ok) {
      setErreurs(verdict.erreurs)
      return
    }
    setErreurs({})
    setErreur(null)
    setEnvoi(true)
    const client = exigerSupabase()
    const resultat =
      zone === undefined
        ? await creerZone(client, verdict.valeurs)
        : await modifierZone(client, zone.id, {
            nom: verdict.valeurs.nom,
            commune: verdict.valeurs.commune,
            notes: verdict.valeurs.notes,
          })
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', zone === undefined ? 'Rue créée' : 'Zone enregistrée')
    onEnregistree(resultat.donnees)
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {zone !== undefined && (
        <p className="text-sm text-encre-douce">
          {libelleTypeZone(zone.type)}
          {zone.type === 'rue' && ' : son nom sert à y rattacher les biens saisis à cette adresse.'}
        </p>
      )}
      <ChampSaisie
        libelle="Nom"
        value={brouillon.nom}
        onChange={(e) => changer('nom', e.target.value)}
        maxLength={LONGUEURS_MAX_ZONE.nom}
        erreur={erreurs.nom}
        autoFocus
        aide={brouillon.type === 'rue' ? 'Comme dans les adresses : « Rue des Lilas ».' : undefined}
      />
      <ChampSaisie
        libelle="Commune"
        value={brouillon.commune}
        onChange={(e) => changer('commune', e.target.value)}
        maxLength={LONGUEURS_MAX_ZONE.commune}
        erreur={erreurs.commune}
        autoComplete="address-level2"
      />
      <ChampTexteLong
        libelle="Notes"
        value={brouillon.notes}
        onChange={(e) => changer('notes', e.target.value)}
        maxLength={LONGUEURS_MAX_ZONE.notes}
        erreur={erreurs.notes}
        rows={3}
        aide="Ce qui caractérise la zone : type d’habitat, commerces, ventes récentes…"
      />
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Bouton type="submit" disabled={envoi}>
          {envoi ? 'Enregistrement…' : zone === undefined ? 'Créer la rue' : 'Enregistrer'}
        </Bouton>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
