import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import Etiquette from '../../components/Etiquette'
import Icone from '../../components/Icone'
import LigneGlissable from '../../components/LigneGlissable'
import ResumeHistorique from '../../components/ResumeHistorique'
import SuiteChangements from '../../components/SuiteChangements'
import { formaterDate } from '../../lib/dates'
import { useSurvolPossible } from '../../lib/ecran'
import type { DateRepoussee } from '../historique/dates-repoussees'
import CaseTache from './CaseTache'
import { deplierSiRevenue } from './departs'
import { detailLigneTache, marquesTache } from './ligne-tache'
import MarqueTache from './MarqueTache'
import ReportsRapides from './ReportsRapides'
import { genreEtatTache, libelleEtatTache, type TacheAffichee } from './taches'

type Props = {
  affichee: TacheAffichee
  aujourdhui: string
  /** Lien à ne pas répéter (la fiche sur laquelle la liste est affichée). */
  masquer?: 'contact' | 'bien'
  /**
   * Le jour que l'onglet affiché dit déjà (`jourDeLaVue` : aujourd'hui dans l'onglet
   * Aujourd'hui) : il ne s'écrit pas sur la ligne.
   */
  jourMasque?: string | null
  /** Un retard se dit en durée (« Depuis 6 j ») : onglet « À faire » de la page Tâches. */
  retardEnDuree?: boolean
  /** Une action est en cours sur cette tâche : ses boutons sont inactifs. */
  occupee: boolean
  onCocher: () => void
  /** Ouvre la fenêtre de report (calendrier). */
  onReporter: () => void
  onOuvrir: () => void
  onRouvrir: () => void
  /**
   * Reports en un geste (demain, dans 3 jours, lundi) : au clic sur le bouton « Reporter »
   * du bout de la ligne (`ReportsRapides`). La ligne se glisse
   * aussi au doigt (« Reporter », « Fait »). Absent : un bouton « Reporter » qui ouvre la
   * fenêtre.
   */
  onReporterA?: (echeance: string) => void
  /**
   * La ligne se glisse au doigt (« Reporter », « Fait ») même sans reports en un geste. Par
   * défaut : avec `onReporterA`.
   */
  glissable?: boolean
  /**
   * L'échéance à afficher à droite (« Hier », « 17 h 30 »), en chiffres alignés, à la place
   * du jour dans le détail. Vide : rien à droite (le titre du groupe dit déjà le jour).
   */
  echeanceADroite?: string
  /**
   * Les gestes posés avant « Reporter » (Tâches et agenda, tablette et ordinateur :
   * `ActionsLigneTache`).
   */
  actions?: ReactNode
  /** « Reportée 3 fois, prévue au départ le… », à partir de deux reports (`useReportsTaches`). */
  reports?: DateRepoussee
}

/**
 * Une tâche dans une liste (étape E.3) : la case ronde à gauche (faite en un geste, ou la
 * boucle de relance), le titre et une seule ligne de détail (`detailLigneTache` : le jour
 * s'il diffère de l'onglet, ou « Depuis 6 j » dans l'onglet « À faire », l'heure en gras,
 * en tête quand le jour n'est pas écrit, le contact, une seule adresse), le toucher
 * ouvre la tâche ; à droite, un seul geste : Reporter. Une tâche close montre son état et
 * propose de la rouvrir.
 */
export default function LigneTache({
  affichee,
  aujourdhui,
  masquer,
  jourMasque = null,
  retardEnDuree = false,
  occupee,
  onCocher,
  onReporter,
  onOuvrir,
  onRouvrir,
  onReporterA,
  glissable,
  echeanceADroite,
  actions,
  reports,
}: Props) {
  const survol = useSurvolPossible()
  const { tache } = affichee
  const aFaire = tache.etat === 'a_faire'
  const idDetail = useId()
  const corps = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    deplierSiRevenue(affichee.id, corps.current?.closest('li') ?? null)
  }, [affichee.id])
  const jourADroite = echeanceADroite !== undefined
  // L'éclair et la boucle, avec leur mot, au bout de la ligne de détail (règle 17).
  const marques = marquesTache(tache, aujourdhui)
  const detail = detailLigneTache(affichee, {
    aujourdhui,
    masquer,
    // L'échéance à droite remplace le jour du détail.
    jourMasque: jourADroite ? tache.echeance : jourMasque,
    retardEnDuree,
  })
  const rapide = aFaire && onReporterA !== undefined
  const seGlisse = aFaire && (glissable ?? onReporterA !== undefined)
  // Le début de la ligne de détail, morceau par morceau (priorité, jour, heure en gras) ; le
  // contact et l'adresse (`detail.autres`) viennent après l'éclair et la boucle.
  // Dans l'onglet « À faire », ce qui sert à décider l'ouvre : le retard (« Depuis 6 j »), ou
  // l'heure quand le jour n'est pas écrit.
  const heure =
    detail.horaire !== '' && !jourADroite
      ? { cle: 'horaire', texte: detail.horaire, classe: 'font-semibold text-encre' }
      : null
  const jour =
    detail.jour !== null
      ? {
          cle: 'jour',
          texte: detail.jour,
          classe: detail.enRetard ? 'font-semibold text-danger' : undefined,
          annonce: detail.annonceJour ?? undefined,
        }
      : null
  const morceaux: { cle: string; texte: string; classe?: string; annonce?: string }[] = [
    detail.heureEnTete ? heure : null,
    detail.jourEnTete ? jour : null,
    aFaire && tache.priorite === 1
      ? { cle: 'priorite', texte: 'Priorité haute', classe: 'font-semibold text-danger' }
      : null,
    detail.jourEnTete ? null : jour,
    detail.heureEnTete ? null : heure,
  ].filter((morceau) => morceau !== null)

  const ligne = (
    <div ref={corps} className="flex items-center gap-1 py-1 pr-4 pl-1.5 md:pr-5 md:pl-2.5">
      {aFaire ? (
        <CaseTache titre={tache.titre} occupee={occupee} onCocher={onCocher} />
      ) : (
        <span className="flex size-11 shrink-0 items-center justify-center text-encre-douce">
          <Icone nom={tache.etat === 'faite' ? 'succes' : 'fermer'} className="size-6" />
        </span>
      )}

      {/*
        Toucher la ligne ouvre la tâche : le bouton du titre s'étend à toute la zone (son
        pseudo-élément `after`), et les mots de l'éclair et de la boucle passent au-dessus,
        pour dire d'où ils viennent sans ouvrir la tâche.
      */}
      <div
        className={`relative flex min-w-0 flex-1 flex-col rounded-lg py-2 ${survol ? '' : 'has-[>button:active]:bg-creux'}`}
      >
        <button
          type="button"
          onClick={onOuvrir}
          aria-describedby={idDetail}
          className="min-w-0 text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent-texte"
        >
          <span
            data-titre=""
            className={`line-clamp-3 min-w-0 text-base font-medium break-words ${aFaire ? 'text-encre' : 'text-encre-douce line-through'}`}
          >
            {tache.titre}
          </span>
        </button>
        {/*
          La ligne de détail en trois temps : ce qui sert à décider (jour, heure, priorité) ne
          se coupe pas ; puis l'éclair et la boucle avec leur mot ; puis le contact et
          l'adresse, qui prennent la place qui reste (`basis-0`) et cèdent en premier.
        */}
        <span id={idDetail} className="flex min-w-0 text-sm whitespace-nowrap text-encre-douce">
          {[
            ...morceaux.map((morceau) => ({
              cle: morceau.cle,
              classe: 'shrink-0',
              contenu: (
                <span className={morceau.classe}>
                  {morceau.annonce === undefined ? (
                    morceau.texte
                  ) : (
                    <>
                      <span aria-hidden="true">{morceau.texte}</span>
                      <span className="sr-only">{morceau.annonce}</span>
                    </>
                  )}
                </span>
              ),
            })),
            ...marques.map((marque) => ({
              cle: marque.genre,
              classe: 'flex min-w-0 items-center',
              contenu: <MarqueTache marque={marque} />,
            })),
            ...(detail.autres.length > 0
              ? [
                  {
                    cle: 'autres',
                    classe: 'flex-1 basis-0',
                    contenu: <>{detail.autres.join(' · ')}</>,
                  },
                ]
              : []),
          ].map((partie, rang) => (
            <span key={partie.cle} className={`flex min-w-0 ${partie.classe}`}>
              {partie.cle === 'autres' ? (
                // Le point se coupe avec le reste : il ne reste pas seul en bout de ligne.
                <span className="min-w-0 truncate">
                  {rang > 0 && (
                    <span aria-hidden="true" className="whitespace-pre">
                      {' · '}
                    </span>
                  )}
                  {partie.contenu}
                </span>
              ) : (
                <>
                  {rang > 0 && (
                    <span aria-hidden="true" className="shrink-0 whitespace-pre">
                      {' · '}
                    </span>
                  )}
                  {partie.contenu}
                </>
              )}
            </span>
          ))}
        </span>
        {!aFaire && (
          <span className="mt-1 flex">
            <Etiquette genre={genreEtatTache(tache.etat)}>
              {libelleEtatTache(tache.etat)} le {formaterDate(tache.cloturee_le)}
            </Etiquette>
          </span>
        )}
      </div>

      {jourADroite && echeanceADroite !== '' && (
        <span
          className={`flex min-h-11 shrink-0 items-center text-sm tabular-nums ${detail.enRetard ? 'font-semibold text-danger' : 'font-medium text-encre'}`}
        >
          {echeanceADroite}
        </span>
      )}

      {actions}

      {!aFaire ? (
        <Bouton variante="discret" disabled={occupee} onClick={onRouvrir}>
          Rouvrir
        </Bouton>
      ) : rapide ? (
        <ReportsRapides
          aujourdhui={aujourdhui}
          titre={tache.titre}
          desactive={occupee}
          onReporter={onReporterA}
          onAutreDate={onReporter}
        />
      ) : (
        <Bouton
          variante="discret"
          icone="reporter"
          disabled={occupee}
          onClick={onReporter}
          aria-label={`Reporter « ${tache.titre} »`}
        >
          <span className="hidden sm:inline">Reporter</span>
        </Bouton>
      )}
    </div>
  )

  const contenu = (
    <div
      className={
        survol ? 'group-has-focus-visible/ligne:bg-creux group-hover/ligne:bg-creux' : undefined
      }
    >
      {ligne}
      {/* Sous la ligne et aligné sur le titre : le détail des reports garde toute la largeur. */}
      {aFaire && reports !== undefined && (
        <div className="relative -mt-3 pr-4 pb-1 pl-13.5 md:pr-5 md:pl-14.5">
          <ResumeHistorique phrase={reports.resume}>
            <SuiteChangements lignes={reports.suite} aujourdhui={aujourdhui} />
          </ResumeHistorique>
        </div>
      )}
    </div>
  )

  if (!seGlisse) {
    return (
      <li data-ligne={affichee.id} className="group/ligne">
        {contenu}
      </li>
    )
  }
  return (
    <LigneGlissable
      idLigne={affichee.id}
      className="group/ligne"
      desactivee={occupee}
      actions={[
        { libelle: 'Reporter', icone: 'reporter', genre: 'alerte', onAction: onReporter },
        { libelle: 'Fait', icone: 'succes', genre: 'succes', onAction: onCocher },
      ]}
    >
      {contenu}
    </LigneGlissable>
  )
}
