import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampRecherche from '../components/ChampRecherche'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import Tableau, { type ColonneAffichee } from '../components/Tableau'
import FenetreChoixRegroupement from '../features/zones/FenetreChoixRegroupement'
import FenetreRegrouper from '../features/zones/FenetreRegrouper'
import FenetreZone from '../features/zones/FenetreZone'
import { useReprise } from '../features/zones/lecture-reprise'
import { useZones } from '../features/zones/lecture-zones'
import { phraseResteAConvertir } from '../features/zones/reprise'
import {
  derniereActionCourte,
  detailZone,
  ONGLETS_ZONES,
  zoneDansOnglet,
  type OngletZones,
} from '../features/zones/liste-zones'
import {
  aplatirArbre,
  construireArbre,
  zoneCorrespond,
  type NoeudZone,
  type Zone,
} from '../features/zones/zones'
import { dateDuJour } from '../lib/dates'
import { etatAvecTitre } from '../lib/navigation'
import { formaterNombre } from '../lib/nombres'

type LigneZoneTableau = NoeudZone & { id: string }

/**
 * Prospection → Zones (étape H.14, maquette r02). Les rues se rangent en quartiers, les
 * quartiers en secteurs ; onglets Secteurs, Quartiers et « Rues seules » (celles qui ne sont
 * dans aucune zone), dans l'adresse (`?onglet=quartiers`). Un tableau Zone, Biens, Mandats,
 * Ventes, Dernière action (« à reprendre » au-delà de 30 jours, sous-zones comprises) ; une
 * recherche par nom ou commune. « Regrouper des rues » choisit la zone qui les reçoit, puis les
 * rues ; « Nouvelle zone » crée un quartier ou un secteur.
 */
export default function Zones() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const { lecture, relire } = useZones()
  // La reprise des secteurs et quartiers en zones dessinées (étape I.3) : le bandeau reste
  // tant qu'il y a quelque chose à convertir. Rien ne s'affiche tant qu'elle n'est pas lue.
  const reprise = useReprise(lecture.phase === 'pret' ? lecture.zones : null).lecture
  const [recherche, setRecherche] = useState('')
  const [creation, setCreation] = useState(false)
  const [regroupement, setRegroupement] = useState<'choix' | Zone | null>(null)

  const arbre = useMemo(
    () => (lecture.phase === 'pret' ? construireArbre(lecture.zones, lecture.syntheses) : []),
    [lecture],
  )
  const toutes = useMemo(() => aplatirArbre(arbre), [arbre])
  // La recherche garde les zones dont le nom ou la commune contient le texte.
  const trouvees = useMemo(() => {
    if (recherche.trim() === '') return toutes
    return toutes.filter((n) => zoneCorrespond(n.zone, recherche))
  }, [toutes, recherche])

  const parOnglet = (onglet: OngletZones): LigneZoneTableau[] =>
    trouvees.filter((n) => zoneDansOnglet(n.zone, onglet)).map((n) => ({ ...n, id: n.zone.id }))

  const colonnes: ColonneAffichee<LigneZoneTableau>[] = [
    {
      cle: 'zone',
      titre: 'Zone',
      largeur: '34%',
      rendu: (n) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-words text-encre">{n.zone.nom}</span>
          <span className="text-sm text-encre-douce">{detailZone(n)}</span>
        </span>
      ),
    },
    {
      cle: 'biens',
      titre: 'Biens',
      droite: true,
      rendu: (n) => <Nombre valeur={n.synthese.biens} mot="bien" />,
    },
    {
      cle: 'mandats',
      titre: 'Mandats',
      droite: true,
      rendu: (n) => <Nombre valeur={n.synthese.mandats} mot="mandat" />,
    },
    {
      cle: 'ventes',
      titre: 'Ventes',
      droite: true,
      masqueeTablette: true,
      rendu: (n) => <Nombre valeur={n.synthese.ventes} mot="vente" />,
    },
    {
      cle: 'action',
      titre: 'Dernière action',
      largeur: '26%',
      telephone: 'fin',
      rendu: (n) => {
        const action = derniereActionCourte(n.synthese, aujourdhui)
        if (action === null) return <span className="text-encre-douce">Aucune</span>
        return (
          <span className="flex flex-col">
            <span className={action.aReprendre ? 'text-encre-douce' : 'text-encre'}>
              {action.texte}
            </span>
            {action.aReprendre && (
              <span className="text-sm font-semibold text-alerte">à reprendre</span>
            )}
          </span>
        )
      },
    },
  ]

  return (
    <Page
      titre="Zones"
      enTete={
        <EnTetePage
          titre="Zones"
          sousTitre="Les rues se rangent en quartiers, les quartiers en secteurs. Une zone sans action depuis 30 jours est à reprendre."
          autresActions={
            lecture.phase === 'pret' ? (
              <Bouton variante="secondaire" onClick={() => setRegroupement('choix')}>
                Regrouper des rues
              </Bouton>
            ) : undefined
          }
          action={
            lecture.phase === 'pret' ? (
              <Bouton icone="ajouter" onClick={() => setCreation(true)}>
                Nouvelle zone
              </Bouton>
            ) : undefined
          }
        />
      }
    >
      {lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les zones n’ont pas pu être lues. {lecture.message}</Message>
      ) : toutes.length === 0 ? (
        <EtatVide
          icone="lieu"
          titre="Aucune zone pour l’instant"
          action={
            <LienBouton icone="biens" vers="/biens" variante="secondaire">
              Voir les biens
            </LienBouton>
          }
        >
          Chaque bien saisi crée ou retrouve sa rue. Vous regrouperez ensuite les rues en quartiers
          et en secteurs.
        </EtatVide>
      ) : (
        <>
          {reprise.phase === 'pret' && reprise.plan.elements.length > 0 && (
            <BandeauReprise
              restantes={reprise.plan.elements.length}
              total={
                reprise.plan.elements.length +
                lecture.zones.filter((z) => z.type === 'zone' && z.archived_at === null).length
              }
            />
          )}
          <div className="md:max-w-sm">
            <ChampRecherche
              libelle="Chercher une zone ou une rue"
              placeholder="Chercher une zone ou une rue"
              valeur={recherche}
              onChange={setRecherche}
            />
          </div>
          <OngletsPage
            libelle="Zones"
            id="zones-onglet"
            defaut="secteurs"
            options={ONGLETS_ZONES.map((o) => ({
              ...o,
              compteur: trouvees.filter((n) => zoneDansOnglet(n.zone, o.valeur)).length,
            }))}
          >
            {(onglet) => (
              <Tableau
                libelle={ONGLETS_ZONES.find((o) => o.valeur === onglet)?.libelle ?? 'Zones'}
                colonnes={colonnes}
                lignes={parOnglet(onglet)}
                versLigne={(n) => `/zones/${n.id}`}
                etatLigne={(n) => etatAvecTitre(null, n.zone.nom)}
                vide={
                  <p className="rounded-2xl bg-surface p-4 text-base text-encre-douce ring-1 ring-bord">
                    {recherche.trim() !== ''
                      ? `Aucune zone de cet onglet ne correspond à « ${recherche.trim()} ».`
                      : VIDE[onglet]}
                  </p>
                }
              />
            )}
          </OngletsPage>
        </>
      )}
      {lecture.phase === 'pret' && (
        <>
          <FenetreZone
            ouverte={creation}
            onFermer={() => setCreation(false)}
            zones={lecture.zones}
            onEnregistree={(zone) => {
              setCreation(false)
              relire()
              navigate(`/zones/${zone.id}`)
            }}
          />
          <FenetreChoixRegroupement
            ouverte={regroupement === 'choix'}
            onFermer={() => setRegroupement(null)}
            zones={lecture.zones}
            onChoisie={(cible) => setRegroupement(cible)}
            onNouvelleZone={() => {
              setRegroupement(null)
              setCreation(true)
            }}
          />
          {regroupement !== null && regroupement !== 'choix' && (
            <FenetreRegrouper
              ouverte
              onFermer={() => setRegroupement(null)}
              cible={regroupement}
              zones={lecture.zones}
              onRegroupees={() => {
                setRegroupement(null)
                relire()
              }}
            />
          )}
        </>
      )}
    </Page>
  )
}

/** « 5 zones sur 7 à convertir » : annonce la reprise tant qu'il en reste, et y mène. */
function BandeauReprise({ restantes, total }: { restantes: number; total: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-accent-doux p-4 text-accent-fort ring-1 ring-accent-texte/20 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-base font-semibold">
        {phraseResteAConvertir(restantes, total)}
        <span className="block text-sm font-normal">
          Vos secteurs et quartiers deviennent des zones dessinées sur la carte, une par une, avec
          votre validation.
        </span>
      </p>
      <LienBouton icone="zones" vers="/zones/reprise" variante="principal">
        Convertir mes zones
      </LienBouton>
    </div>
  )
}

const VIDE: Record<OngletZones, string> = {
  secteurs: 'Aucun secteur. Un secteur réunit des quartiers : « Nouvelle zone » en crée un.',
  quartiers: 'Aucun quartier. Un quartier réunit des rues : « Nouvelle zone » en crée un.',
  rues: 'Toutes les rues sont rangées dans un quartier ou un secteur.',
}

/** Un nombre de la ligne, gris quand il vaut zéro ; lu avec son mot. */
function Nombre({ valeur, mot }: { valeur: number; mot: string }) {
  return (
    <span className={`tabular-nums ${valeur === 0 ? 'text-encre-douce' : 'text-encre'}`}>
      {formaterNombre(valeur)}
      <span className="sr-only">
        {' '}
        {mot}
        {valeur > 1 ? 's' : ''}
      </span>
    </span>
  )
}
