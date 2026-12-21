import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import { useTailleEcran, useSurvolPossible } from '../../lib/ecran'
import { zonesDessinees } from '../zones/contour'
import type { Zone } from '../zones/zones'
import type { PointCarte } from './carte'
import { useCoucheDecoupage } from './chargement-decoupages'
import { compterBiensParUnite, type ChoixDecoupage, type IndexTerritoire } from './decoupages'
import DetailElement from './DetailElement'
import {
  contourDepuisElement,
  COUCHES_DONNEES,
  elementsDepuisUnites,
  etendue,
  INDICATEURS,
  NOMBRE_CLASSES,
  OPACITES_CLASSES,
  seuilsDeClasses,
  valeurDe,
  zonesTouchees,
  type ContourPropose,
  type ElementDonnees,
  type IdIndicateur,
} from './donnees-carte'
import { useHauteurRestante } from './hauteur-restante'
import PanneauDonnees from './PanneauDonnees'

// Leaflet n'est chargé qu'à l'ouverture de la carte.
const CarteDonnees = lazy(() => import('./CarteDonnees'))

/** Ce que l'onglet « Données » demande à l'onglet « Prospection » : ouvrir ce tracé. */
export type DemandeContour = ContourPropose & { nom: string }

type Props = {
  points: readonly PointCarte[]
  zones: readonly Zone[]
  index: IndexTerritoire | null | undefined
  onCreerZone: (demande: DemandeContour) => void
}

const LIBELLE_ETAT = {
  chargement: 'Chargement des contours…',
} as const

/**
 * L'onglet « Données et statistiques » : on choisit une couche (communes, IRIS ; d'autres
 * viendront) et l'indicateur qui colore la carte ; **un clic sur un élément** ouvre son détail à
 * côté de la carte. C'est le seul onglet dont les éléments de la carte se touchent. Le catalogue
 * des couches et les calculs sont dans `donnees-carte.ts`.
 */
export default function OngletDonnees({ points, zones, index, onCreerZone }: Props) {
  const ecran = useTailleEcran()
  const ordinateur = ecran === 'ordinateur'
  const tactile = !useSurvolPossible()
  const [coucheId, setCoucheId] = useState('communes')
  const [indicateur, setIndicateur] = useState<IdIndicateur>('habitants')
  const [afficherZones, setAfficherZones] = useState(true)
  const [afficherBiens, setAfficherBiens] = useState(false)
  const [selection, setSelection] = useState<string | null>(null)
  const [feuillePanneau, setFeuillePanneau] = useState(false)
  const cadre = useRef<HTMLDivElement>(null)

  const couche = COUCHES_DONNEES.find((c) => c.id === coucheId) ?? (COUCHES_DONNEES[0] as never)
  const decoupage: ChoixDecoupage =
    couche.etat === 'disponible' && couche.decoupage !== undefined ? couche.decoupage : 'aucune'
  const fichier = useCoucheDecoupage(decoupage)

  const elements: readonly ElementDonnees[] = useMemo(() => {
    if (fichier.etat.phase !== 'pret' || decoupage === 'aucune') return []
    const unites = fichier.etat.unites
    return elementsDepuisUnites(unites, compterBiensParUnite(unites, points), decoupage)
  }, [fichier.etat, decoupage, points])

  const seuils = useMemo(
    () => seuilsDeClasses(elements.map((e) => valeurDe(e, indicateur))),
    [elements, indicateur],
  )
  const bornes = useMemo(() => etendue(elements, indicateur), [elements, indicateur])
  const element = elements.find((e) => e.id === selection) ?? null
  const dessinees = useMemo(() => zonesDessinees(zones), [zones])
  const touchees = useMemo(
    () => (element === null ? [] : zonesTouchees(element, dessinees)),
    [element, dessinees],
  )
  const contour = useMemo(
    () => (element === null ? null : contourDepuisElement(element)),
    [element],
  )
  const zonesCarte = useMemo(() => (afficherZones ? dessinees : []), [afficherZones, dessinees])
  const biensCarte = useMemo(
    () => (afficherBiens ? points.filter((p) => !p.approximative) : []),
    [afficherBiens, points],
  )
  const hauteur = useHauteurRestante(cadre, ecran, [fichier.etat.phase])

  function changerCouche(id: string) {
    setCoucheId(id)
    setSelection(null)
  }

  const etat =
    fichier.etat.phase === 'erreur' ? (
      <div className="flex flex-col items-start gap-1" role="alert">
        <p className="text-sm text-encre">
          Les contours n’ont pas pu être chargés. Le reste de l’application fonctionne.
        </p>
        <Bouton variante="discret" onClick={fichier.reessayer}>
          Réessayer
        </Bouton>
      </div>
    ) : fichier.etat.phase === 'chargement' ? (
      <p className="text-sm text-encre-douce" role="status">
        {LIBELLE_ETAT.chargement}
      </p>
    ) : null

  const panneau = (
    <PanneauDonnees
      couches={COUCHES_DONNEES}
      couche={coucheId}
      onCouche={changerCouche}
      indicateur={indicateur}
      onIndicateur={setIndicateur}
      afficherZones={afficherZones}
      onAfficherZones={setAfficherZones}
      afficherBiens={afficherBiens}
      onAfficherBiens={setAfficherBiens}
      elements={elements}
      selection={selection}
      onChoisir={setSelection}
      etat={etat}
    />
  )
  const detail = (
    <DetailElement
      couche={couche}
      element={element}
      zones={touchees.map((z) => ({ id: z.id, nom: z.nom }))}
      peutCreerZone={contour !== null}
      onCreerZone={() => {
        if (element === null || contour === null) return
        onCreerZone({ ...contour, nom: element.nom })
      }}
    />
  )

  return (
    <>
      <div
        ref={cadre}
        style={{ height: hauteur }}
        className={`-mx-4 grid overflow-hidden bg-surface ring-1 ring-bord md:mx-0 md:rounded-2xl ${
          ordinateur ? 'grid-cols-[20rem_minmax(0,1fr)_22rem]' : 'grid-cols-1'
        }`}
      >
        {ordinateur && (
          <aside
            aria-label="Couche et indicateur"
            className="overflow-y-auto border-r border-bord p-4"
          >
            {panneau}
          </aside>
        )}

        <div className="relative min-h-0 min-w-0">
          <Suspense fallback={<EtatChargement libelle="Chargement de la carte…" />}>
            <CarteDonnees
              elements={elements}
              indicateur={indicateur}
              seuils={seuils}
              selection={selection}
              onChoisir={setSelection}
              zones={zonesCarte}
              biens={biensCarte}
              mention={index?.mention ?? ''}
              tactile={tactile}
            />
          </Suspense>
          {fichier.etat.phase === 'chargement' && (
            <p
              role="status"
              className="absolute inset-x-0 top-1/2 z-[900] mx-auto w-fit -translate-y-1/2 rounded-xl bg-surface px-4 py-2 text-sm font-medium text-encre shadow-md ring-1 ring-bord"
            >
              Chargement des contours…
            </p>
          )}

          {ordinateur && (
            <p
              className={`pointer-events-none absolute top-3 ${tactile ? 'left-3' : 'left-16'} z-[900] rounded-xl bg-surface/95 px-3 py-2 text-sm text-encre-douce shadow-md ring-1 ring-bord`}
            >
              Cliquez un élément pour voir son détail
            </p>
          )}
          {!ordinateur && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setFeuillePanneau(true)}
              className="absolute top-3 right-3 z-[900] inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium text-encre shadow-md ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              <Icone nom="filtrer" className="size-5 text-accent-texte" />
              Couches
            </button>
          )}

          {bornes !== null && (
            <div className="absolute bottom-6 left-3 z-[900] flex max-w-[calc(100%-1.5rem)] flex-col gap-1 rounded-xl bg-surface/95 px-3 py-2 text-sm shadow-md ring-1 ring-bord">
              <p className="font-semibold text-encre">{INDICATEURS[indicateur].libelle}</p>
              <div className="flex h-2.5 w-48 overflow-hidden rounded-full" aria-hidden>
                {Array.from({ length: NOMBRE_CLASSES }, (_, rang) => (
                  <span
                    key={rang}
                    className="flex-1 bg-accent"
                    style={{ opacity: OPACITES_CLASSES[rang] }}
                  />
                ))}
              </div>
              <p className="flex w-48 justify-between text-xs text-encre-douce tabular-nums">
                <span>{bornes.min.toLocaleString('fr-FR')}</span>
                <span>{bornes.max.toLocaleString('fr-FR')}</span>
              </p>
              {elements.some((e) => valeurDe(e, indicateur) === null) && (
                <p className="text-xs text-encre-douce">Gris : valeur non connue</p>
              )}
            </div>
          )}
        </div>

        {ordinateur && (
          <aside
            aria-label="Détail de l'élément"
            aria-live="polite"
            className="overflow-y-auto border-l border-bord p-4"
          >
            {detail}
          </aside>
        )}
      </div>

      {!ordinateur && (
        <>
          <FenetreModale
            ouverte={feuillePanneau}
            titre="Couche et indicateur"
            onFermer={() => setFeuillePanneau(false)}
            feuille
            pied={
              <Bouton pleineLargeur onClick={() => setFeuillePanneau(false)}>
                Voir la carte
              </Bouton>
            }
          >
            {panneau}
          </FenetreModale>
          <FenetreModale
            ouverte={element !== null}
            titre={element?.nom ?? 'Détail'}
            onFermer={() => setSelection(null)}
            feuille
          >
            {detail}
          </FenetreModale>
        </>
      )}
    </>
  )
}
