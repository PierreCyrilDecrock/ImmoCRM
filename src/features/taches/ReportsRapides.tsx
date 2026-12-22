import { useId, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import Icone from '../../components/Icone'
import { useMenuFlottant } from '../../components/menu-flottant'
import { formaterJourCourt } from '../../lib/dates'
import { useTailleEcran } from '../../lib/ecran'
import { reportsRapides } from './echeances'

type Props = {
  aujourdhui: string
  /** Ce qui est reporté, annoncé aux lecteurs d'écran : « Reporter « Rappeler Camille » ». */
  titre: string
  /** Un enregistrement est en cours : le bouton attend. */
  desactive?: boolean
  /** Reporte aussitôt à cette date (sans fenêtre). */
  onReporter: (date: string) => void
  /** « Autre date… » : ouvre la fenêtre `ReportTache` pour choisir une date. */
  onAutreDate: () => void
  /**
   * Écrit « Reporter » à côté de l'icône : à partir de la tablette (`true`), de l'ordinateur
   * seulement (`'ordinateur'`, alertes de l'écran Aujourd'hui, étape G.4) ou partout
   * (`'toujours'`).
   */
  avecLibelle?: boolean | 'ordinateur' | 'toujours'
}

const CLASSES_ELEMENT =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-base font-medium text-encre hover:bg-creux focus-visible:bg-creux focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-texte md:min-h-11'

/** Le menu est hors de la ligne dans la page : ses gestes ne doivent pas remonter jusqu'à elle. */
function arreter(evenement: SyntheticEvent) {
  evenement.stopPropagation()
}

/**
 * Le bouton « Reporter » : au clic, « Demain », « Dans 3 jours », « Lundi » (le prochain) et
 * « Autre date… », dans une feuille montant du bas sur téléphone, dans un petit menu près du
 * bouton ailleurs. Le report s'enregistre aussitôt ; la confirmation propose « Annuler »
 * (voir `useActionsTache`). Les dates viennent de `reportsRapides`.
 */
export default function ReportsRapides({
  aujourdhui,
  titre,
  desactive = false,
  onReporter,
  onAutreDate,
  avecLibelle = false,
}: Props) {
  const id = useId()
  const feuille = useTailleEcran() === 'telephone'
  const { ouvert, basculer, fermer, bouton, menu, style, surTouche } = useMenuFlottant(!feuille)
  const libelle = `Reporter « ${titre} »`
  // Le contour du bouton, et son mot, selon la place disponible.
  const contour =
    avecLibelle === 'toujours'
      ? 'rounded-lg bg-surface px-3 ring-1 ring-bord-fort/40 ring-inset'
      : avecLibelle === 'ordinateur'
        ? 'rounded-full lg:rounded-lg lg:bg-surface lg:px-3 lg:ring-1 lg:ring-bord-fort/40 lg:ring-inset'
        : 'rounded-full md:rounded-lg md:bg-surface md:ring-1 md:ring-bord-fort/40 md:ring-inset' +
          (avecLibelle ? ' md:px-3' : '')
  const mot =
    avecLibelle === 'toujours'
      ? 'inline'
      : avecLibelle === 'ordinateur'
        ? 'hidden lg:inline'
        : 'hidden md:inline'

  /** Ferme le menu (le clavier revient au bouton), puis fait le geste choisi. */
  function choisir(geste: () => void) {
    fermer(true)
    geste()
  }

  const elements = (
    <>
      {reportsRapides(aujourdhui).map((report) => (
        <button
          key={report.valeur}
          type="button"
          role="menuitem"
          onClick={() => choisir(() => onReporter(report.date))}
          className={CLASSES_ELEMENT}
        >
          <Icone nom="horloge" className="size-5 shrink-0 text-encre-douce" />
          <span className="flex-1 whitespace-nowrap">{report.libelle}</span>
          <span className="text-sm whitespace-nowrap text-encre-douce tabular-nums">
            {formaterJourCourt(report.date, aujourdhui)}
          </span>
        </button>
      ))}
      <button
        type="button"
        role="menuitem"
        onClick={() => choisir(onAutreDate)}
        className={CLASSES_ELEMENT}
      >
        <Icone nom="calendrier" className="size-5 shrink-0 text-encre-douce" />
        Autre date…
      </button>
    </>
  )

  // Les gestes faits dans le menu restent au menu : la ligne glissable ne les voit pas.
  const arrets = {
    onPointerDown: arreter,
    onPointerMove: arreter,
    onPointerUp: arreter,
    onClick: arreter,
  }

  return (
    <>
      <button
        ref={bouton}
        type="button"
        disabled={desactive}
        onClick={basculer}
        aria-label={libelle}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? id : undefined}
        title="Reporter"
        className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte disabled:cursor-not-allowed disabled:opacity-60 ${contour} ${
          ouvert ? 'text-encre' : ''
        }`}
      >
        <Icone nom="reporter" className="size-5" />
        {avecLibelle !== false && (
          <span className={`text-sm font-semibold text-encre ${mot}`}>Reporter</span>
        )}
      </button>
      {ouvert &&
        createPortal(
          feuille ? (
            <div {...arrets}>
              <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/45" />
              <div
                ref={menu}
                id={id}
                role="menu"
                aria-label={libelle}
                onKeyDown={surTouche}
                className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-1 rounded-t-3xl bg-surface px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)] shadow-2xl ring-1 ring-bord motion-safe:animate-monter"
              >
                <span
                  aria-hidden="true"
                  className="mx-auto mb-1 h-1 w-10 rounded-full bg-bord-fort/50"
                />
                <p aria-hidden="true" className="truncate px-3 pb-1 text-sm text-encre-douce">
                  Reporter « {titre} »
                </p>
                {elements}
              </div>
            </div>
          ) : (
            <div
              {...arrets}
              ref={menu}
              id={id}
              role="menu"
              aria-label={libelle}
              onKeyDown={surTouche}
              style={style}
              className="fixed z-30 flex w-72 max-w-[calc(100vw-1rem)] flex-col rounded-2xl bg-surface p-1.5 shadow-lg ring-1 ring-bord"
            >
              {elements}
            </div>
          ),
          document.body,
        )}
    </>
  )
}
