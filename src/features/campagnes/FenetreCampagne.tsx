import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { nomAvecType, type Zone } from '../zones/zones'
import {
  brouillonCampagneDepuis,
  brouillonCampagneVide,
  creerCampagne,
  libelleTypeCampagne,
  LONGUEURS_MAX_CAMPAGNE,
  modifierCampagne,
  nomPropose,
  TYPES_CAMPAGNE,
  validerCampagne,
  type BrouillonCampagne,
  type Campagne,
  type ErreursCampagne,
} from './campagnes'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** Les zones actives : pour choisir celle que la campagne travaille. */
  zones: readonly Zone[]
  /** La campagne à modifier ; absente : une nouvelle campagne. */
  campagne?: Campagne
  /** Pour une nouvelle campagne : la zone déjà choisie (« Nouvelle campagne ici »). */
  zoneInitiale?: string
  onEnregistree: (campagne: Campagne) => void
}

/**
 * Créer ou modifier une campagne : son type (à la création), sa zone, son nom (proposé à partir
 * du type et de la zone), ses dates ; pour un boitage, le support et le nombre d'exemplaires
 * (qui donnent le taux de retour) ; un objectif et des notes.
 */
export default function FenetreCampagne({
  ouverte,
  onFermer,
  zones,
  campagne,
  zoneInitiale,
  onEnregistree,
}: Props) {
  return (
    <FenetreModale
      ouverte={ouverte}
      titre={campagne === undefined ? 'Nouvelle campagne' : `Modifier ${campagne.nom}`}
      onFermer={onFermer}
    >
      <Contenu
        zones={zones}
        campagne={campagne}
        zoneInitiale={zoneInitiale}
        onAnnuler={onFermer}
        onEnregistree={onEnregistree}
      />
    </FenetreModale>
  )
}

function Contenu({
  zones,
  campagne,
  zoneInitiale,
  onAnnuler,
  onEnregistree,
}: {
  zones: readonly Zone[]
  campagne: Campagne | undefined
  zoneInitiale: string | undefined
  onAnnuler: () => void
  onEnregistree: (campagne: Campagne) => void
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [brouillon, setBrouillon] = useState<BrouillonCampagne>(() =>
    campagne === undefined
      ? {
          ...brouillonCampagneVide(aujourdhui),
          zone_id: zoneInitiale ?? '',
          nom: nomPropose('boitage', zones.find((z) => z.id === zoneInitiale)?.nom ?? null),
        }
      : brouillonCampagneDepuis(campagne),
  )
  // Tant que le nom n'a pas été touché, il suit le type et la zone.
  const [nomLibre, setNomLibre] = useState(campagne !== undefined)
  const [erreurs, setErreurs] = useState<ErreursCampagne>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  const optionsZones = zones
    .map((z) => ({ valeur: z.id, libelle: nomAvecType(z) }))
    .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'))

  function changer(valeurs: Partial<BrouillonCampagne>) {
    setBrouillon((b) => {
      const suite = { ...b, ...valeurs }
      if (!nomLibre) {
        const zone = zones.find((z) => z.id === suite.zone_id)
        suite.nom = nomPropose(suite.type, zone?.nom ?? null)
      }
      return suite
    })
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const verdict = validerCampagne(brouillon)
    if (!verdict.ok) {
      setErreurs(verdict.erreurs)
      return
    }
    setErreurs({})
    setErreur(null)
    setEnvoi(true)
    const client = exigerSupabase()
    const resultat =
      campagne === undefined
        ? await creerCampagne(client, verdict.valeurs)
        : await modifierCampagne(client, campagne.id, verdict.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier('succes', campagne === undefined ? 'Campagne créée' : 'Campagne enregistrée')
    onEnregistree(resultat.donnees)
  }

  const type = TYPES_CAMPAGNE.find((t) => t.valeur === brouillon.type)
  const boitage = brouillon.type === 'boitage'

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void enregistrer(e)} noValidate>
      {erreur !== null && <Message genre="erreur">{erreur}</Message>}
      {campagne === undefined ? (
        <div className="flex flex-col gap-1">
          <ChoixSegmente
            libelle="Type de campagne"
            options={TYPES_CAMPAGNE.map(({ valeur, libelle }) => ({ valeur, libelle }))}
            valeur={brouillon.type}
            onChange={(t) =>
              changer({
                type: t,
                date_fin: t === 'boitage' ? brouillon.date_debut : '',
              })
            }
          />
          {type !== undefined && <p className="text-sm text-encre-douce">{type.aide}</p>}
        </div>
      ) : (
        <p className="text-sm text-encre-douce">{libelleTypeCampagne(campagne.type)}</p>
      )}
      <ChampChoix
        libelle="Zone travaillée"
        options={optionsZones}
        optionVide="Aucune zone"
        value={brouillon.zone_id}
        onChange={(e) => changer({ zone_id: e.target.value })}
        aide={
          optionsZones.length === 0
            ? 'Aucune zone pour l’instant : les rues naissent avec les biens (Zones, dans Prospection).'
            : brouillon.type === 'porte_a_porte'
              ? 'Une rue, ou un quartier : le mode terrain proposera ses rues.'
              : undefined
        }
      />
      <ChampSaisie
        libelle="Nom"
        value={brouillon.nom}
        onChange={(e) => {
          setNomLibre(true)
          setBrouillon((b) => ({ ...b, nom: e.target.value }))
        }}
        maxLength={LONGUEURS_MAX_CAMPAGNE.nom}
        erreur={erreurs.nom}
      />
      <div className="grid grid-cols-2 gap-3">
        <ChampSaisie
          libelle={boitage ? 'Distribué le' : 'Début'}
          type="date"
          value={brouillon.date_debut}
          onChange={(e) =>
            changer({
              date_debut: e.target.value,
              ...(boitage && brouillon.date_fin === brouillon.date_debut
                ? { date_fin: e.target.value }
                : {}),
            })
          }
          erreur={erreurs.date_debut}
        />
        <ChampSaisie
          libelle="Fin"
          type="date"
          min={brouillon.date_debut}
          value={brouillon.date_fin}
          onChange={(e) => changer({ date_fin: e.target.value })}
          erreur={erreurs.date_fin}
          aide={boitage ? undefined : 'Vide : en cours.'}
        />
      </div>
      {boitage && (
        <div className="grid grid-cols-2 gap-3">
          <ChampSaisie
            libelle="Support distribué"
            value={brouillon.support}
            onChange={(e) => changer({ support: e.target.value })}
            maxLength={LONGUEURS_MAX_CAMPAGNE.support}
            erreur={erreurs.support}
            placeholder="Flyer, lettre…"
          />
          <ChampSaisie
            libelle="Exemplaires"
            inputMode="numeric"
            value={brouillon.exemplaires}
            onChange={(e) => changer({ exemplaires: e.target.value })}
            erreur={erreurs.exemplaires}
            aide="Pour le taux de retour."
          />
        </div>
      )}
      <ChampSaisie
        libelle="Objectif"
        value={brouillon.objectif}
        onChange={(e) => changer({ objectif: e.target.value })}
        maxLength={LONGUEURS_MAX_CAMPAGNE.objectif}
        erreur={erreurs.objectif}
        placeholder={
          brouillon.type === 'porte_a_porte' ? '60 portes, 3 contacts' : '3 contacts, 1 estimation'
        }
      />
      <ChampTexteLong
        libelle="Notes"
        value={brouillon.notes}
        onChange={(e) => changer({ notes: e.target.value })}
        maxLength={LONGUEURS_MAX_CAMPAGNE.notes}
        erreur={erreurs.notes}
        rows={3}
      />
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Bouton type="submit" disabled={envoi}>
          {envoi ? 'Enregistrement…' : campagne === undefined ? 'Créer la campagne' : 'Enregistrer'}
        </Bouton>
        <Bouton type="button" variante="secondaire" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  )
}
