import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Message from '../components/Message'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import Tableau, { type ColonneAffichee } from '../components/Tableau'
import CampagnesRetirees from '../features/campagnes/CampagnesRetirees'
import FenetreCampagne, { CLE_BROUILLON_CAMPAGNE } from '../features/campagnes/FenetreCampagne'
import {
  etatZoneCampagne,
  lireBrouillonGarde,
  mentionZone,
  resumeZoneCampagne,
  type BrouillonGarde,
} from '../features/campagnes/zone-campagne'
import {
  BILAN_VIDE,
  libelleTypeCampagne,
  ordonnerCampagnes,
  type BilanCampagne,
  type Campagne,
} from '../features/campagnes/campagnes'
import { useCampagnes } from '../features/campagnes/lecture-campagnes'
import {
  estimationsMandats,
  formaterTauxCourt,
  ligneDatesCampagne,
  ONGLETS_CAMPAGNES,
  ongletDeLaCampagne,
  tauxRetourCampagne,
  texteEffort,
  type OngletCampagnes,
} from '../features/campagnes/liste-campagnes'
import Etiquette from '../components/Etiquette'
import MiniatureZone from '../features/zones/MiniatureZone'
import { useNombresDeRues, useZones, useZonesAvecArchivees } from '../features/zones/lecture-zones'
import { SYNTHESE_VIDE, type Zone } from '../features/zones/zones'
import { dateDuJour } from '../lib/dates'
import { etatAvecTitre } from '../lib/navigation'
import { formaterNombre } from '../lib/nombres'

type LigneCampagne = {
  id: string
  campagne: Campagne
  bilan: BilanCampagne
  /** La zone de la campagne, archivée ou non ; `null` sans zone. */
  zone: Zone | null
}

/** L'état de navigation de la carte : rouvrir « Nouvelle campagne », avec la zone enregistrée. */
function demandeNouvelleCampagne(etat: unknown): { demande: boolean; zoneInitiale?: string } {
  if (typeof etat !== 'object' || etat === null) return { demande: false }
  const { nouvelleCampagne, zoneInitiale } = etat as {
    nouvelleCampagne?: unknown
    zoneInitiale?: unknown
  }
  if (nouvelleCampagne !== true) return { demande: false }
  return {
    demande: true,
    zoneInitiale: typeof zoneInitiale === 'string' ? zoneInitiale : undefined,
  }
}

/**
 * Prospection → Campagnes (étape H.14, maquette r04) : les boitages, porte-à-porte, appels et
 * piges, en deux onglets, En cours et Terminées (dans l'adresse, `?onglet=terminees`). Un
 * tableau par onglet : la campagne et ses dates, le type, l'effort (portes, exemplaires,
 * appels, annonces), les contacts venus, le taux de retour et « estimations · mandats ».
 * « Nouvelle campagne » ouvre la fenêtre de création.
 */
export default function Campagnes() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const { lecture, relire } = useCampagnes()
  const zones = useZones().lecture
  const toutesLesZones = useZonesAvecArchivees()
  const { state } = useLocation()
  // Retour de la carte (« Dessiner une nouvelle zone… ») : la fenêtre s'ouvre sur son brouillon,
  // la zone enregistrée déjà choisie (étape I.5).
  const [retourCarte, setRetourCarte] = useState<{
    garde: BrouillonGarde | null
    zoneInitiale: string | undefined
  } | null>(() => {
    const retour = demandeNouvelleCampagne(state)
    if (!retour.demande) return null
    try {
      return {
        garde: lireBrouillonGarde(sessionStorage.getItem(CLE_BROUILLON_CAMPAGNE)),
        zoneInitiale: retour.zoneInitiale,
      }
    } catch {
      return { garde: null, zoneInitiale: retour.zoneInitiale }
    }
  })
  const [creation, setCreation] = useState(retourCarte !== null)
  const zonesActives = zones.phase === 'pret' ? zones.zones : null
  const listeZones = useMemo(() => zonesActives ?? [], [zonesActives])
  const syntheses = zones.phase === 'pret' ? zones.syntheses : undefined

  // Le brouillon gardé et l'état de navigation sont retirés : un retour arrière ne rouvre rien.
  const retourFait = retourCarte !== null
  useEffect(() => {
    if (!retourFait) return
    try {
      sessionStorage.removeItem(CLE_BROUILLON_CAMPAGNE)
    } catch {
      // Rien à retirer si le stockage est refusé.
    }
    navigate('/campagnes', { replace: true, state: null })
  }, [retourFait, navigate])

  const zonesDessinees = useMemo(
    () =>
      (toutesLesZones ?? listeZones).filter(
        (z) => z.type === 'zone' && z.archived_at === null && !z.contour_a_valider,
      ),
    [toutesLesZones, listeZones],
  )
  // Les rues ne sont comptées que pour les zones d'une campagne : une demande par zone.
  const zonesDeCampagne = new Set(
    lecture.phase === 'pret' ? lecture.campagnes.map((c) => c.zone_id) : [],
  )
  const rues = useNombresDeRues(
    zonesDessinees.filter((z) => zonesDeCampagne.has(z.id)).map((z) => z.id),
  )

  const lignes: LigneCampagne[] =
    lecture.phase === 'pret'
      ? ordonnerCampagnes(lecture.campagnes, aujourdhui).map((campagne) => ({
          id: campagne.id,
          campagne,
          bilan: lecture.bilans.get(campagne.id) ?? BILAN_VIDE,
          zone: (toutesLesZones ?? listeZones).find((z) => z.id === campagne.zone_id) ?? null,
        }))
      : []
  const parOnglet = (onglet: OngletCampagnes) =>
    lignes.filter((l) => ongletDeLaCampagne(l.campagne, aujourdhui) === onglet)

  const colonnes: ColonneAffichee<LigneCampagne>[] = [
    {
      cle: 'campagne',
      titre: 'Campagne',
      largeur: '21%',
      rendu: ({ campagne, zone }) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-words text-encre">{campagne.nom}</span>
          <span className="text-sm text-encre-douce">
            {ligneDatesCampagne(campagne, aujourdhui)}
            {zone !== null && <span className="md:hidden"> · {zone.nom}</span>}
          </span>
        </span>
      ),
    },
    {
      cle: 'zone',
      titre: 'Zone',
      largeur: '21%',
      telephone: 'masquee',
      rendu: ({ zone }) => {
        if (zone === null) return <span className="text-encre-douce">—</span>
        const etat = etatZoneCampagne(zone)
        const mention = mentionZone(zone)
        const synthese = syntheses?.get(zone.id) ?? SYNTHESE_VIDE
        return (
          <span className="flex min-w-0 items-center gap-3">
            {/* Sous 1280 px, la miniature laisse sa place au nom. */}
            {zone.type === 'zone' && (
              <span className="hidden xl:contents">
                <MiniatureZone id={zone.id} contour={zone.contour} />
              </span>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold break-words text-encre">{zone.nom}</span>
              <span className="text-sm text-encre-douce">
                {etat === 'rue'
                  ? 'Rue'
                  : etat === 'active'
                    ? resumeZoneCampagne(rues.get(zone.id) ?? null, synthese.biens)
                    : ''}
              </span>
              {mention !== null && (
                <span>
                  <Etiquette genre="alerte">{mention}</Etiquette>
                </span>
              )}
            </span>
          </span>
        )
      },
    },
    {
      cle: 'type',
      titre: 'Type',
      largeur: '13%',
      rendu: ({ campagne }) => libelleTypeCampagne(campagne.type),
    },
    {
      cle: 'effort',
      titre: 'Effort',
      largeur: '15%',
      rendu: ({ campagne, bilan }) => (
        <span className="tabular-nums">{texteEffort(campagne, bilan)}</span>
      ),
    },
    {
      cle: 'contacts',
      titre: 'Contacts',
      largeur: '10%',
      droite: true,
      rendu: ({ bilan }) => (
        <span className="tabular-nums">
          {formaterNombre(bilan.contacts)}
          <span className="md:hidden"> contact{bilan.contacts > 1 ? 's' : ''}</span>
        </span>
      ),
    },
    {
      cle: 'retour',
      titre: 'Retour',
      largeur: '8%',
      droite: true,
      masqueeTablette: true,
      telephone: 'fin',
      rendu: ({ campagne, bilan }) => {
        const taux = tauxRetourCampagne(campagne, bilan)
        return taux === null ? (
          <span className="text-encre-douce">—</span>
        ) : (
          <span className="tabular-nums">
            <span className="sr-only md:hidden">Retour </span>
            {formaterTauxCourt(taux)}
          </span>
        )
      },
    },
    {
      cle: 'resultats',
      titre: 'Estimations · mandats',
      largeur: '12%',
      droite: true,
      telephone: 'masquee',
      rendu: ({ bilan }) => {
        const resultat = estimationsMandats(bilan)
        return (
          <span className="tabular-nums">
            <span aria-hidden>{resultat.texte}</span>
            <span className="sr-only">{resultat.annonce}</span>
          </span>
        )
      },
    },
  ]

  return (
    <Page
      titre="Campagnes"
      large
      enTete={
        <EnTetePage
          titre="Campagnes"
          action={
            lecture.phase === 'pret' ? (
              <Bouton icone="ajouter" onClick={() => setCreation(true)}>
                Nouvelle campagne
              </Bouton>
            ) : undefined
          }
        />
      }
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les campagnes n’ont pas pu être lues. {lecture.message}</Message>
      ) : lignes.length === 0 ? (
        <EtatVide
          icone="lieu"
          titre="Aucune campagne pour l’instant"
          action={
            <Bouton icone="ajouter" onClick={() => setCreation(true)}>
              Nouvelle campagne
            </Bouton>
          }
        >
          Un boitage, une matinée de porte-à-porte, une série d’appels ou la pige du mois : chaque
          campagne mesure son effort et ce qu’elle rapporte.
        </EtatVide>
      ) : (
        <OngletsPage
          libelle="Campagnes"
          id="campagnes-onglet"
          defaut="en_cours"
          options={ONGLETS_CAMPAGNES.map((o) => ({ ...o, compteur: parOnglet(o.valeur).length }))}
        >
          {(onglet) => (
            <>
              <Tableau
                libelle={onglet === 'en_cours' ? 'Campagnes en cours' : 'Campagnes terminées'}
                serreTablette
                colonnes={colonnes}
                lignes={parOnglet(onglet)}
                versLigne={({ id }) => `/campagnes/${id}`}
                etatLigne={({ campagne }) => etatAvecTitre(null, campagne.nom)}
                vide={
                  <p className="rounded-2xl bg-surface p-4 text-base text-encre-douce ring-1 ring-bord">
                    {onglet === 'en_cours'
                      ? 'Aucune campagne en cours. « Nouvelle campagne » en lance une.'
                      : 'Aucune campagne terminée.'}
                  </p>
                }
              />
              <p className="text-sm text-encre-douce">
                Retour : contacts venus pour cent portes, exemplaires, appels ou annonces.
              </p>
            </>
          )}
        </OngletsPage>
      )}
      {lecture.phase === 'pret' && <CampagnesRetirees onRestauree={relire} />}
      <FenetreCampagne
        ouverte={creation && (retourCarte === null || zones.phase === 'pret')}
        onFermer={() => {
          setCreation(false)
          setRetourCarte(null)
        }}
        zones={listeZones}
        zoneInitiale={retourCarte?.zoneInitiale}
        brouillonGarde={retourCarte?.garde ?? undefined}
        syntheses={syntheses}
        onEnregistree={(campagne) => {
          setCreation(false)
          setRetourCarte(null)
          navigate(`/campagnes/${campagne.id}`)
        }}
      />
    </Page>
  )
}
