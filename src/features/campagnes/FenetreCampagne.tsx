import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { useHabitantsZone } from '../carte/habitants-zone'
import { phraseHabitants } from '../carte/decoupages'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { ETAT_NOUVELLE_ZONE_CAMPAGNE } from '../zones/trace'
import { useNombresDeRues } from '../zones/lecture-zones'
import { nomAvecType, SYNTHESE_VIDE, type SyntheseZone, type Zone } from '../zones/zones'
import {
  brouillonCampagneDepuis,
  brouillonCampagneVide,
  creerCampagne,
  libelleTypeCampagne,
  LONGUEURS_MAX_CAMPAGNE,
  modifierCampagne,
  nomPropose,
  ruesDeLaZone,
  TYPES_CAMPAGNE,
  validerCampagne,
  type BrouillonCampagne,
  type Campagne,
  type ErreursCampagne,
} from './campagnes'
import {
  brouillonAuRetour,
  phraseVisee,
  serialiserBrouillon,
  type BrouillonGarde,
} from './zone-campagne'

/** Où est gardé le brouillon de la fenêtre pendant le détour par la carte (étape I.5). */
export const CLE_BROUILLON_CAMPAGNE = 'immocrm.campagne-brouillon'

/** La ligne du choix de zone qui ouvre la carte pour tracer une nouvelle zone. */
const DESSINER = '__dessiner__'

type Props = {
  ouverte: boolean
  onFermer: () => void
  /** Les zones actives : pour choisir celle que la campagne travaille. */
  zones: readonly Zone[]
  /** La campagne à modifier ; absente : une nouvelle campagne. */
  campagne?: Campagne
  /** Pour une nouvelle campagne : la zone déjà choisie (« Nouvelle campagne ici »). */
  zoneInitiale?: string
  /** Au retour de la carte : le brouillon gardé le temps du détour. */
  brouillonGarde?: BrouillonGarde
  /** Les chiffres de chaque zone (biens, contacts) pour dire ce que la campagne vise. */
  syntheses?: ReadonlyMap<string, SyntheseZone>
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
  brouillonGarde,
  syntheses,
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
        brouillonGarde={brouillonGarde}
        syntheses={syntheses}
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
  brouillonGarde,
  syntheses,
  onAnnuler,
  onEnregistree,
}: {
  zones: readonly Zone[]
  campagne: Campagne | undefined
  zoneInitiale: string | undefined
  brouillonGarde: BrouillonGarde | undefined
  syntheses: ReadonlyMap<string, SyntheseZone> | undefined
  onAnnuler: () => void
  onEnregistree: (campagne: Campagne) => void
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  // Au retour de la carte, le brouillon gardé reprend, avec la zone enregistrée déjà choisie.
  const repris = useState<BrouillonGarde | null>(() => {
    if (campagne !== undefined || brouillonGarde === undefined) return null
    const zone = zones.find((z) => z.id === zoneInitiale)
    return brouillonAuRetour(brouillonGarde, zone)
  })[0]
  const [brouillon, setBrouillon] = useState<BrouillonCampagne>(() =>
    repris !== null
      ? repris.brouillon
      : campagne === undefined
        ? {
            ...brouillonCampagneVide(aujourdhui),
            zone_id: zoneInitiale ?? '',
            nom: nomPropose('boitage', zones.find((z) => z.id === zoneInitiale)?.nom ?? null),
          }
        : brouillonCampagneDepuis(campagne),
  )
  // Tant que le nom n'a pas été touché, il suit le type et la zone.
  const [nomLibre, setNomLibre] = useState(campagne !== undefined || (repris?.nomLibre ?? false))
  const [erreurs, setErreurs] = useState<ErreursCampagne>({})
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  // On choisit une zone dessinée ; la zone actuelle d'une campagne qu'on modifie reste proposée
  // (une rue, un quartier d'avant).
  const optionsZones = [
    ...zones
      .filter(
        (z) =>
          (z.type === 'zone' && !z.contour_a_valider) ||
          (campagne !== undefined && z.id === campagne.zone_id),
      )
      .map((z) => ({ valeur: z.id, libelle: nomAvecType(z) }))
      .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')),
    ...(campagne === undefined
      ? [{ valeur: DESSINER, libelle: 'Dessiner une nouvelle zone sur la carte…' }]
      : []),
  ]
  const zoneChoisie = zones.find((z) => z.id === brouillon.zone_id)
  // Les habitants estimés de la zone choisie (étape I.6) : le fichier des IRIS ne se charge que
  // la fenêtre est ouverte (son contenu n'existe pas fermée) et une zone dessinée choisie.
  const habitantsZone = useHabitantsZone(
    zoneChoisie?.contour ?? null,
    zoneChoisie?.type === 'zone' && !zoneChoisie.contour_a_valider,
  )
  const ruesDessinees = useNombresDeRues(
    zoneChoisie?.type === 'zone' && brouillon.type === 'porte_a_porte' ? [zoneChoisie.id] : [],
  )

  /** Garde le brouillon puis ouvre la carte en mode tracé : on revient ici avec la zone. */
  function dessinerSurLaCarte() {
    try {
      sessionStorage.setItem(CLE_BROUILLON_CAMPAGNE, serialiserBrouillon({ brouillon, nomLibre }))
    } catch {
      // Stockage refusé : la fenêtre repartira vide au retour, rien d'autre n'est perdu.
    }
    navigate('/carte', { state: ETAT_NOUVELLE_ZONE_CAMPAGNE })
  }

  const synthese =
    zoneChoisie === undefined ? SYNTHESE_VIDE : (syntheses?.get(zoneChoisie.id) ?? SYNTHESE_VIDE)
  const nombreRues =
    zoneChoisie === undefined
      ? null
      : zoneChoisie.type === 'zone'
        ? (ruesDessinees.get(zoneChoisie.id) ?? null)
        : ruesDeLaZone(zoneChoisie.id, zones).length
  const visee =
    zoneChoisie === undefined
      ? null
      : phraseVisee(brouillon.type, {
          rues: nombreRues,
          biens: synthese.biens,
          contacts: synthese.contacts,
        })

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
        onChange={(e) => {
          if (e.target.value === DESSINER) dessinerSurLaCarte()
          else changer({ zone_id: e.target.value })
        }}
        aide={
          brouillon.type === 'porte_a_porte'
            ? 'Le mode terrain proposera les rues du contour.'
            : undefined
        }
      />
      {visee !== null && (
        <p
          className="rounded-xl bg-creux px-3.5 py-3 text-base font-semibold text-encre"
          aria-live="polite"
        >
          {visee}
          <span className="font-normal text-encre-douce">
            {brouillon.type !== 'porte_a_porte'
              ? ' dans la zone'
              : zoneChoisie?.type === 'zone'
                ? ', déduites du contour'
                : ''}
            {habitantsZone.phase === 'pret' && habitantsZone.habitants !== null
              ? ` · ${phraseHabitants(habitantsZone.habitants)}`
              : ''}
          </span>
        </p>
      )}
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
