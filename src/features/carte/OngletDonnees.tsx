import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import Bouton from '../../components/Bouton'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import { useTailleEcran, useSurvolPossible } from '../../lib/ecran'
import { zonesDessinees } from '../zones/contour'
import type { Zone } from '../zones/zones'
import type { PointCarte } from './carte'
import { useCoucheDecoupage } from './chargement-decoupages'
import {
  garderJeux,
  jeuxGardes,
  useCommunesParcelles,
  useJeux,
  useParcelles,
} from './chargement-jeux'
import {
  activiteParUnite,
  ajouterActivite,
  ajouterJeu,
  jeuxSurEchelle,
  type IdJeu,
} from './jeux-donnees'
import { compterBiensParUnite, type ChoixDecoupage, type IndexTerritoire } from './decoupages'
import BoutonOutilCarte from './BoutonOutilCarte'
import CadreOutilsCarte from './CadreOutilsCarte'
import DetailElement from './DetailElement'
import {
  contourDepuisElement,
  COUCHES_DONNEES,
  elementsDepuisUnites,
  etendue,
  INDICATEURS,
  INDICATEURS_SOCLE,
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

function communeDispo(
  communes: readonly { code: string; nom: string }[],
  choisie: string | null,
): { code: string; nom: string } | undefined {
  return communes.find((c) => c.code === choisie) ?? communes[0]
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
  const [indicateurChoisi, setIndicateur] = useState<IdIndicateur>('habitants')
  const [afficherZones, setAfficherZones] = useState(true)
  const [afficherBiens, setAfficherBiens] = useState(false)
  const [selection, setSelection] = useState<string | null>(null)
  const [feuillePanneau, setFeuillePanneau] = useState(false)
  const [jeux, setJeux] = useState<ReadonlySet<IdJeu>>(jeuxGardes)
  const [communeChoisie, setCommuneChoisie] = useState<string | null>(null)
  const cadre = useRef<HTMLDivElement>(null)

  const couche = COUCHES_DONNEES.find((c) => c.id === coucheId) ?? (COUCHES_DONNEES[0] as never)
  const decoupage: ChoixDecoupage =
    couche.etat === 'disponible' && couche.decoupage !== undefined ? couche.decoupage : 'aucune'
  const fichier = useCoucheDecoupage(decoupage)
  const echelle = decoupage === 'iris' ? 'iris' : 'communes'
  const surParcelles = couche.parcelles === true
  const jeuxCharges = useJeux(jeux)
  const communesParcelles = useCommunesParcelles(surParcelles)
  const communesDispo = communesParcelles.etat.phase === 'pret' ? communesParcelles.etat.valeur : []
  const communeActive = surParcelles
    ? (communeDispo(communesDispo, communeChoisie)?.code ?? null)
    : null
  const parcelles = useParcelles(communeActive)

  const elementsBase: readonly ElementDonnees[] = useMemo(() => {
    if (fichier.etat.phase !== 'pret' || decoupage === 'aucune') return []
    const unites = fichier.etat.unites
    return elementsDepuisUnites(unites, compterBiensParUnite(unites, points), decoupage)
  }, [fichier.etat, decoupage, points])

  const surEchelle = useMemo(
    () => (surParcelles ? [] : jeuxSurEchelle(jeux, echelle)),
    [jeux, echelle, surParcelles],
  )
  const elements: readonly ElementDonnees[] = useMemo(() => {
    if (surParcelles) return parcelles.etat.phase === 'pret' ? parcelles.etat.valeur : []
    let resultat: ElementDonnees[] = [...elementsBase]
    for (const jeu of surEchelle) {
      if (jeu.id === 'activite') {
        if (fichier.etat.phase !== 'pret') continue
        resultat = ajouterActivite(resultat, activiteParUnite(fichier.etat.unites, points))
        continue
      }
      const donnees = jeuxCharges.fichiers.get(jeu.id)
      if (donnees !== undefined) resultat = ajouterJeu(resultat, jeu, donnees, echelle)
    }
    return resultat
  }, [
    surParcelles,
    parcelles.etat,
    elementsBase,
    surEchelle,
    fichier.etat,
    points,
    jeuxCharges.fichiers,
    echelle,
  ])

  const indicateursOfferts: readonly IdIndicateur[] = useMemo(
    () =>
      surParcelles
        ? ['surface']
        : [...INDICATEURS_SOCLE, ...surEchelle.flatMap((j) => j.indicateurs)],
    [surParcelles, surEchelle],
  )
  // L'indicateur choisi disparaît avec son jeu ou sa couche : on retombe sur le premier proposé.
  const indicateur: IdIndicateur = indicateursOfferts.includes(indicateurChoisi)
    ? indicateurChoisi
    : (indicateursOfferts[0] ?? 'habitants')
  const mentions = useMemo(
    () =>
      [
        index?.mention ?? '',
        ...(surParcelles
          ? ['Parcelles : DGFiP, Plan cadastral informatisé, via Etalab (Licence Ouverte)']
          : surEchelle.map((j) => j.mention)),
      ]
        .filter((m) => m !== '')
        .join(' · '),
    [index?.mention, surEchelle, surParcelles],
  )

  function basculerJeu(id: IdJeu, actif: boolean) {
    setJeux((avant) => {
      const apres = new Set(avant)
      if (actif) apres.add(id)
      else apres.delete(id)
      garderJeux(apres)
      return apres
    })
  }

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
    ) : surParcelles && parcelles.etat.phase === 'erreur' ? (
      <div className="flex flex-col items-start gap-1" role="alert">
        <p className="text-sm text-encre">Les parcelles n’ont pas pu être chargées.</p>
        <Bouton variante="discret" onClick={parcelles.reessayer}>
          Réessayer
        </Bouton>
      </div>
    ) : surParcelles && parcelles.etat.phase === 'chargement' ? (
      <p className="text-sm text-encre-douce" role="status">
        Chargement des parcelles…
      </p>
    ) : null

  const panneau = (
    <PanneauDonnees
      couches={COUCHES_DONNEES}
      couche={coucheId}
      onCouche={changerCouche}
      indicateurs={indicateursOfferts}
      indicateur={indicateur}
      onIndicateur={setIndicateur}
      jeux={jeux}
      onJeu={basculerJeu}
      jeuxEnCours={jeuxCharges.enCours}
      jeuxEnEchec={jeuxCharges.enEchec}
      onReessayerJeux={jeuxCharges.reessayer}
      communesParcelles={surParcelles ? communesDispo : null}
      communeParcelles={communeActive}
      onCommuneParcelles={setCommuneChoisie}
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
        className={`isolate -mx-4 grid overflow-hidden bg-surface ring-1 ring-bord md:mx-0 md:rounded-2xl ${
          ordinateur ? 'grid-cols-[19rem_minmax(0,1fr)_20rem]' : 'grid-cols-1'
        }`}
      >
        {ordinateur && (
          <aside
            aria-label="Couche et indicateur"
            className="overflow-y-auto border-r border-bord p-3.5"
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
              cadrage={surParcelles ? `parcelles-${communeActive ?? ''}` : 'decoupages'}
              mention={mentions}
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
            <p className="pointer-events-none absolute top-3 left-3 z-[900] rounded-xl border border-bord bg-surface px-2.5 py-2 text-[12.5px] text-encre-douce shadow-md">
              Cliquez un élément pour voir son détail
            </p>
          )}
          {!ordinateur && (
            <CadreOutilsCarte coin="droite">
              <BoutonOutilCarte icone="filtrer" haspopup onClick={() => setFeuillePanneau(true)}>
                Couches
              </BoutonOutilCarte>
            </CadreOutilsCarte>
          )}

          {bornes !== null && (
            <div className="absolute bottom-6 left-3 z-[900] flex max-w-[calc(100%-1.5rem)] flex-col gap-1 rounded-xl border border-bord bg-surface px-2.5 py-2 text-[12.5px] shadow-md">
              <p className="font-bold text-encre">{INDICATEURS[indicateur].libelle}</p>
              <div className="flex h-2.5 w-48 overflow-hidden rounded-full" aria-hidden>
                {Array.from({ length: NOMBRE_CLASSES }, (_, rang) => (
                  <span
                    key={rang}
                    className="flex-1 bg-accent"
                    style={{ opacity: OPACITES_CLASSES[rang] }}
                  />
                ))}
              </div>
              <p className="flex w-48 justify-between text-[11.5px] text-encre-douce tabular-nums">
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
            className="overflow-y-auto border-l border-bord p-3.5"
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
