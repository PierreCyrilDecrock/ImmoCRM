import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../components/Bouton'
import ChampRecherche from '../components/ChampRecherche'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import Page from '../components/Page'
import Tableau, { type ColonneAffichee } from '../components/Tableau'
import { useReprise } from '../features/zones/lecture-reprise'
import { useAppartenances, useZones } from '../features/zones/lecture-zones'
import {
  chercherDansLesZones,
  construireListeZones,
  derniereActionCourte,
  phraseBiensSansPosition,
  sousTitreZone,
  type LigneListeZone,
} from '../features/zones/liste-zones'
import MiniatureZone from '../features/zones/MiniatureZone'
import { phraseResteAConvertir } from '../features/zones/reprise'
import { ETAT_NOUVELLE_ZONE } from '../features/zones/trace'
import { cheminZone } from '../features/zones/zones'
import { dateDuJour } from '../lib/dates'
import { etatAvecTitre } from '../lib/navigation'
import { formaterNombre } from '../lib/nombres'

/** Le retrait d'une zone indentée sous une autre, en rem (au plus trois niveaux visibles). */
const RETRAIT_REM = 1.25

/**
 * Zones (étape I.4, maquette « Prospection par zones dessinées », option 1). Une seule liste,
 * sans onglets : la miniature du contour, le nom, un sous-titre (« Tracé à la main · 18 rues ·
 * dans Rennes centre »), puis Biens, Mandats, Ventes et la dernière action (« à reprendre » après
 * 30 jours). Une zone dont tous les biens placés sont dans une autre, plus grande, s'indente
 * dessous : c'est déduit de `zone_biens`, jamais rangé à la main. « Nouvelle zone sur la carte »
 * ouvre la carte en mode tracé ; la recherche porte sur le nom d'une zone ou d'une de ses rues.
 * Un bandeau signale les biens sans position (dans aucune zone) et la reprise en cours.
 */
export default function Zones() {
  const aujourdhui = dateDuJour()
  const navigate = useNavigate()
  const { lecture } = useZones()
  const appartenances = useAppartenances()
  // La reprise des secteurs et quartiers en zones dessinées (étape I.3) : le bandeau reste
  // tant qu'il y a quelque chose à convertir. Rien ne s'affiche tant qu'elle n'est pas lue.
  const reprise = useReprise(lecture.phase === 'pret' ? lecture.zones : null).lecture
  const [recherche, setRecherche] = useState('')

  const liste = useMemo(() => {
    if (lecture.phase !== 'pret') return null
    return construireListeZones({
      zones: lecture.zones,
      syntheses: lecture.syntheses,
      biensParZone: appartenances.phase === 'pret' ? appartenances.biensParZone : new Map(),
      points: appartenances.phase === 'pret' ? appartenances.points : [],
    }).lignes
  }, [lecture, appartenances])
  const trouvees = useMemo(
    () => (liste === null ? [] : chercherDansLesZones(liste, recherche)),
    [liste, recherche],
  )
  const ruesConnues = appartenances.phase === 'pret'

  function nouvelleZone() {
    void navigate('/carte', { state: ETAT_NOUVELLE_ZONE })
  }

  const colonnes: ColonneAffichee<LigneListeZone>[] = [
    {
      cle: 'zone',
      titre: 'Zone',
      largeur: '40%',
      rendu: (l) => (
        <span
          className="flex min-w-0 items-center gap-3"
          style={{ paddingLeft: `${Math.min(l.profondeur, 3) * RETRAIT_REM}rem` }}
        >
          <MiniatureZone id={l.zone.id} contour={l.zone.contour} />
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold break-words text-encre">{l.zone.nom}</span>
            <span className="text-sm font-normal text-encre-douce">
              {sousTitreZone({
                rues: ruesConnues ? l.rues : null,
                parentNom: l.parent?.nom ?? null,
                commune: l.zone.commune,
              })}
            </span>
          </span>
        </span>
      ),
    },
    {
      cle: 'biens',
      titre: 'Biens',
      droite: true,
      rendu: (l) => <Nombre valeur={l.synthese.biens} mot="bien" />,
    },
    {
      cle: 'mandats',
      titre: 'Mandats',
      droite: true,
      rendu: (l) => <Nombre valeur={l.synthese.mandats} mot="mandat" />,
    },
    {
      cle: 'ventes',
      titre: 'Ventes',
      droite: true,
      masqueeTablette: true,
      rendu: (l) => <Nombre valeur={l.synthese.ventes} mot="vente" />,
    },
    {
      cle: 'action',
      titre: 'Dernière action',
      largeur: '22%',
      telephone: 'fin',
      rendu: (l) => {
        const action = derniereActionCourte(l.synthese, aujourdhui)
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
          sousTitre="Une zone est une partie de la carte que vous suivez. Une zone sans action depuis 30 jours est à reprendre."
          action={
            lecture.phase === 'pret' ? (
              <Bouton icone="ajouter" onClick={nouvelleZone}>
                Nouvelle zone sur la carte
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
          {appartenances.phase === 'pret' && appartenances.aPlacer > 0 && (
            <div className="flex flex-col gap-3 rounded-2xl bg-accent-doux p-4 text-accent-fort ring-1 ring-accent-texte/20 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-base font-semibold">
                {phraseBiensSansPosition(appartenances.aPlacer)}
              </p>
              <LienBouton icone="carte" vers="/carte" variante="secondaire">
                Placer les biens
              </LienBouton>
            </div>
          )}
          {appartenances.phase === 'erreur' && (
            <Message genre="erreur">
              Les biens des zones n’ont pas pu être lus : l’indentation et le nombre de rues sont
              absents. {appartenances.message}
            </Message>
          )}
          {liste !== null && liste.length === 0 ? (
            <EtatVide
              icone="lieu"
              titre="Aucune zone pour l’instant"
              action={
                <Bouton icone="ajouter" onClick={nouvelleZone}>
                  Dessiner une zone
                </Bouton>
              }
            >
              Tracez le contour d’un secteur sur la carte : l’application retrouve seule les rues,
              les biens et les contacts qui sont dedans.
            </EtatVide>
          ) : (
            <>
              <div className="md:max-w-sm">
                <ChampRecherche
                  libelle="Chercher une zone ou une rue"
                  placeholder="Chercher une zone ou une rue"
                  valeur={recherche}
                  onChange={setRecherche}
                />
              </div>
              <Tableau
                libelle="Zones"
                colonnes={colonnes}
                lignes={trouvees}
                versLigne={(l) => cheminZone(l.id)}
                etatLigne={(l) => etatAvecTitre(null, l.zone.nom)}
                vide={
                  <p className="rounded-2xl bg-surface p-4 text-base text-encre-douce ring-1 ring-bord">
                    Aucune zone ne correspond à « {recherche.trim()} ».
                  </p>
                }
              />
            </>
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
