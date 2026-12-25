import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Bouton from './Bouton'
import GardeRetour, { type DepartRetenu } from './GardeRetour'
import Icone from './Icone'
import { champDeSaisie, retourARetenir, saisiePerdable } from './saisie-fenetre'
import { useSortieFenetre } from './sorties'
import { useZoneVisible } from './zone-visible'

type Props = {
  ouverte: boolean
  titre: string
  /** Appelé quand la fenêtre doit se fermer : croix, touche Échap, clic à côté. */
  onFermer: () => void
  children: ReactNode
  /** Boutons d'action, fixés en bas de la fenêtre : toujours à portée de pouce. */
  pied?: ReactNode
  /** Petit geste placé dans l'en-tête, avant la croix (« Créer autre chose »). */
  actionEnTete?: ReactNode
  /**
   * Au téléphone, une feuille qui monte du bas, à la hauteur de son contenu (la liste des
   * étapes d'un projet), au lieu du plein écran ; centrée à partir de la tablette.
   * `toujours` : une feuille sous 1024 px, tablette comprise (la feuille « Menu » de la barre du
   * bas, étape H.2), centrée au-delà.
   */
  feuille?: boolean | 'toujours'
  /**
   * Une création rapide (étape H.3, maquette s05) : 400 px de large à partir de la tablette,
   * et les boutons du pied à droite, à leur taille, au lieu de toute la largeur.
   */
  etroite?: boolean
  /**
   * Une fenêtre large (760 px à partir de la tablette) : « Consigner un échange » en trois
   * étapes (étape H.4, maquettes s01 à s04).
   */
  large?: boolean
  /** Placé sous le titre, dans l'en-tête fixe (les étapes d'un parcours). */
  sousEnTete?: ReactNode
  /**
   * Au téléphone, la fenêtre suit la partie visible de l'écran : quand le clavier monte, le
   * pied (et son bouton) reste au-dessus de lui au lieu d'être caché (étape H.4).
   */
  suitClavier?: boolean
  /**
   * La fenêtre garde elle-même un brouillon de ce qu'on tape (« Consigner un échange ») : elle
   * se ferme sans poser de question.
   */
  brouillonGarde?: boolean
}

/** Ce qui peut recevoir le curseur, dans un bloc marqué « data-autofocus ». */
const FOCALISABLE =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Fenêtre modale : plein écran sur téléphone (ou feuille qui monte du bas, avec `feuille`),
 * centrée sur tablette et ordinateur.
 * Tant qu'elle est ouverte, le reste de la page est inaccessible (clavier compris).
 * Si l'on y a tapé quelque chose, la croix, Échap, le clic à côté et le retour du navigateur
 * demandent confirmation avant de fermer ; les boutons du pied (« Annuler »…) ferment
 * directement.
 */
export default function FenetreModale({
  ouverte,
  titre,
  onFermer,
  children,
  pied,
  actionEnTete,
  feuille = false,
  etroite = false,
  large = false,
  sousEnTete,
  suitClavier = false,
  brouillonGarde = false,
}: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const idTitre = useId()
  const sortie = useSortieFenetre(feuille === 'toujours' ? 1024 : feuille ? 768 : null)
  // Plein écran au téléphone seulement : une feuille ou une fenêtre centrée garde sa place.
  const zone = useZoneVisible(ouverte && suitClavier && feuille === false)
  // Les champs où l'on a tapé depuis l'ouverture.
  const champs = useRef(new Set<HTMLInputElement | HTMLTextAreaElement>())
  // Un clic ne ferme que s'il a commencé sur le fond : relâcher la souris hors de la fenêtre,
  // après avoir sélectionné du texte, ne la ferme pas.
  const appuiSurFond = useRef(false)
  const [aConfirmer, setAConfirmer] = useState(false)
  // On a tapé dans la fenêtre : le retour du navigateur est à surveiller.
  const [aSaisi, setASaisi] = useState(false)
  // Le retour retenu, tant que la question est posée.
  const [retour, setRetour] = useState<DepartRetenu | null>(null)
  const [ouverteAvant, setOuverteAvant] = useState(ouverte)
  if (ouverte !== ouverteAvant) {
    setOuverteAvant(ouverte)
    setAConfirmer(false)
    setASaisi(false)
    setRetour(null)
  }
  const retenir = useCallback(
    (action: 'POP' | 'PUSH' | 'REPLACE') => retourARetenir(action, champs.current),
    [],
  )
  const demander = aConfirmer || retour !== null

  function continuer() {
    retour?.reset()
    setRetour(null)
    setAConfirmer(false)
  }

  function abandonner() {
    retour?.proceed()
    setRetour(null)
    onFermer()
  }

  useEffect(() => {
    if (!ouverte) champs.current.clear()
  }, [ouverte])

  /** Fermeture demandée par la croix, Échap ou un clic à côté. */
  function demanderFermeture() {
    // La question est déjà posée : redemander à fermer revient à y répondre non.
    if (demander) continuer()
    else if (!brouillonGarde && saisiePerdable(champs.current)) setAConfirmer(true)
    else onFermer()
  }

  useEffect(() => {
    const element = dialogue.current
    if (element === null) return
    if (ouverte && !element.open) {
      element.showModal()
      // Le champ marqué « autoFocus » a été monté avant l'ouverture : le navigateur a donc
      // placé le curseur sur la croix. On le remet dans le champ prévu (titre d'une tâche,
      // recherche d'un contact), pour pouvoir taper aussitôt. Un bloc marqué (une rangée de
      // pastilles) donne le curseur à son premier élément.
      const repere = element.querySelector<HTMLElement>('[data-autofocus]')
      const cible = repere?.matches(FOCALISABLE)
        ? repere
        : repere?.querySelector<HTMLElement>(FOCALISABLE)
      cible?.focus()
    }
    if (!ouverte && element.open) element.close()
  }, [ouverte])

  return (
    <dialog
      ref={dialogue}
      aria-labelledby={idTitre}
      // « Échap » : on laisse le parent décider, pour que l'état reste la seule référence.
      onCancel={(evenement) => {
        // Une fenêtre ouverte dans celle-ci gère sa propre fermeture.
        if (evenement.target !== evenement.currentTarget) return
        evenement.preventDefault()
        demanderFermeture()
      }}
      // Certains navigateurs ferment au second « Échap » sans demander : on rouvre.
      onClose={(evenement) => {
        if (evenement.target !== evenement.currentTarget) return
        if (ouverte && !evenement.currentTarget.open) evenement.currentTarget.showModal()
      }}
      onInput={(evenement) => {
        const champ = evenement.target as HTMLInputElement
        if (champ.closest('dialog') === evenement.currentTarget && champDeSaisie(champ)) {
          champs.current.add(champ)
          setASaisi(true)
        }
      }}
      onPointerDown={(evenement) => {
        appuiSurFond.current = evenement.target === evenement.currentTarget
      }}
      // Un clic sur le fond assombri (hors du contenu) ferme la fenêtre.
      onClick={(evenement) => {
        if (evenement.target === evenement.currentTarget && appuiSurFond.current) {
          demanderFermeture()
        }
      }}
      style={zone === null ? undefined : { height: zone.hauteur, top: zone.haut }}
      className={`${feuille === 'toujours' ? '' : 'fenetre'} w-full max-w-none bg-surface text-encre backdrop:bg-black/45 backdrop:backdrop-blur-[2px] ${
        feuille === 'toujours'
          ? 'mx-0 mt-auto mb-0 h-fit max-h-[85dvh] rounded-t-3xl shadow-2xl ring-1 ring-bord motion-safe:animate-monter md:mx-auto md:max-w-xl lg:m-auto lg:max-w-lg lg:rounded-3xl lg:motion-safe:animate-none'
          : `md:m-auto md:h-fit md:max-h-[85dvh] ${etroite ? 'md:max-w-[25rem]' : large ? 'md:max-w-[47.5rem]' : 'md:max-w-lg'} md:rounded-3xl md:shadow-2xl md:ring-1 md:ring-bord ${
              feuille
                ? 'mx-0 mt-auto mb-0 h-fit max-h-[85dvh] rounded-t-3xl shadow-2xl ring-1 ring-bord motion-safe:animate-monter md:motion-safe:animate-none'
                : 'm-0 h-dvh max-h-none'
            }`
      }`}
    >
      {ouverte && (
        <div
          ref={sortie}
          style={zone === null ? undefined : { height: zone.hauteur }}
          className={
            feuille !== false
              ? 'flex max-h-[85dvh] flex-col'
              : 'flex h-dvh flex-col md:h-auto md:max-h-[85dvh]'
          }
        >
          <header
            className={`border-b border-bord ${sousEnTete === undefined ? '' : 'flex flex-col gap-1 pb-3'}`}
          >
            <div className="flex items-center gap-2 py-1 pr-1 pl-4">
              <h2
                id={idTitre}
                // Avec un geste dans l'en-tête, un titre long passe à la ligne plutôt que d'être coupé.
                className={`min-w-0 flex-1 text-lg font-semibold tracking-tight ${actionEnTete === undefined ? 'truncate' : 'py-1.5 leading-snug'}`}
              >
                {titre}
              </h2>
              {actionEnTete}
              <button
                type="button"
                onClick={demanderFermeture}
                aria-label="Fermer"
                className="flex size-11 items-center justify-center rounded-lg text-encre-douce hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                <Icone nom="fermer" />
              </button>
            </div>
            {sousEnTete !== undefined && <div className="px-4">{sousEnTete}</div>}
          </header>
          <div
            className={`min-h-0 flex-1 overflow-y-auto p-4 ${
              feuille !== false && pied === undefined
                ? 'pb-[max(1rem,env(safe-area-inset-bottom))]'
                : ''
            }`}
          >
            {children}
          </div>
          {aSaisi && !brouillonGarde && <GardeRetour retenir={retenir} onRetenu={setRetour} />}
          {pied !== undefined && !demander && (
            <footer
              className={`flex flex-col gap-2 border-t border-bord p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row-reverse ${etroite ? 'md:justify-start md:*:w-auto' : ''}`}
            >
              {pied}
            </footer>
          )}
          {demander && (
            <div
              role="alert"
              className="flex flex-col gap-2 border-t border-bord bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              <p className="text-base font-semibold text-encre">
                Fermer sans enregistrer ? Ce que vous avez saisi sera perdu.
              </p>
              <Bouton variante="secondaire" pleineLargeur autoFocus onClick={continuer}>
                Continuer la saisie
              </Bouton>
              <Bouton variante="danger" pleineLargeur onClick={abandonner}>
                Fermer sans enregistrer
              </Bouton>
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
