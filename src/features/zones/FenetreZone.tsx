import { useState } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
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
  parentsPossibles,
  TYPES_ZONE,
  validerZone,
  type BrouillonZone,
  type ErreursZone,
  type TypeZone,
  type Zone,
} from './zones'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** Toutes les zones actives : pour proposer où ranger la zone. */
  zones: readonly Zone[]
  /** La zone à modifier ; absente : une nouvelle zone. */
  zone?: Zone
  /** Type proposé pour une nouvelle zone. */
  typeInitial?: TypeZone
  onEnregistree: (zone: Zone) => void
}

/**
 * Créer ou modifier une zone : son nom, son type (à la création seulement : une rue qui a des
 * biens reste une rue), la zone où elle se range, sa commune et des notes. Une rue se crée
 * d'ordinaire toute seule, avec le premier bien saisi à son adresse.
 */
export default function FenetreZone({
  ouverte,
  onFermer,
  zones,
  zone,
  typeInitial = 'quartier',
  onEnregistree,
}: Props) {
  // Le contenu n'est monté que fenêtre ouverte : chaque ouverture repart d'une saisie neuve.
  return (
    <FenetreModale
      ouverte={ouverte}
      titre={zone === undefined ? 'Nouvelle zone' : `Modifier ${zone.nom}`}
      onFermer={onFermer}
    >
      <Contenu
        zones={zones}
        zone={zone}
        typeInitial={typeInitial}
        onAnnuler={onFermer}
        onEnregistree={onEnregistree}
      />
    </FenetreModale>
  )
}

function Contenu({
  zones,
  zone,
  typeInitial,
  onAnnuler,
  onEnregistree,
}: {
  zones: readonly Zone[]
  zone: Zone | undefined
  typeInitial: TypeZone
  onAnnuler: () => void
  onEnregistree: (zone: Zone) => void
}) {
  const { notifier } = useNotifications()
  const [brouillon, setBrouillon] = useState<BrouillonZone>(() =>
    zone === undefined ? brouillonZoneVide(typeInitial) : brouillonZoneDepuis(zone),
  )
  const [erreurs, setErreurs] = useState<ErreursZone>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  // Une zone ne se range ni en elle-même ni dans l'une de ses sous-zones (la base le refuse).
  const parents = parentsPossibles(brouillon.type, zones).filter(
    (p) => p.valeur !== zone?.id && zones.find((z) => z.id === p.valeur)?.parent_id !== zone?.id,
  )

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
            parent_id: verdict.valeurs.parent_id,
            commune: verdict.valeurs.commune,
            notes: verdict.valeurs.notes,
          })
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', zone === undefined ? 'Zone créée' : 'Zone enregistrée')
    onEnregistree(resultat.donnees)
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {zone === undefined ? (
        <ChoixSegmente
          libelle="Type de zone"
          options={TYPES_ZONE.map(({ valeur, libelle }) => ({ valeur, libelle }))}
          valeur={brouillon.type}
          onChange={(type) => setBrouillon((b) => ({ ...b, type, parent_id: '' }))}
        />
      ) : (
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
        aide={
          brouillon.type === 'rue'
            ? 'Comme dans les adresses : « Rue des Lilas ».'
            : brouillon.type === 'quartier'
              ? 'Par exemple « Quartier de la Gare ».'
              : 'Par exemple « Centre-ville ».'
        }
      />
      {brouillon.type !== 'secteur' && (
        <ChampChoix
          libelle={
            brouillon.type === 'quartier' ? 'Dans le secteur' : 'Dans le quartier ou le secteur'
          }
          options={parents}
          optionVide="Aucune zone"
          value={brouillon.parent_id}
          onChange={(e) => changer('parent_id', e.target.value)}
          aide={
            parents.length === 0
              ? brouillon.type === 'quartier'
                ? 'Aucun secteur pour l’instant : le quartier reste seul, il pourra y entrer plus tard.'
                : 'Aucun quartier ni secteur pour l’instant.'
              : undefined
          }
        />
      )}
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
          {envoi ? 'Enregistrement…' : zone === undefined ? 'Créer la zone' : 'Enregistrer'}
        </Bouton>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
