import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Contact } from '../contacts/contacts'
import { FILTRES_VIDES, memoriserFiltres } from '../contacts/filtres'
import type { Mandat } from '../mandats/regles-mandat'
import {
  ALERTES_D_EMBLEE,
  alertesMontrees,
  type NiveauAlerte,
  type NiveauxAlertes,
} from './alertes'
import type { Alerte, GroupeAlertes } from './lecture-journee'
import LigneAlerte, { type IssueEcheance } from './LigneAlerte'
import { famillesAlertes, idFamille, type FamilleAlertes } from './onglets-journee'

const CLASSES_LIEN =
  'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent'

type Props = {
  niveaux: NiveauxAlertes
  aujourdhui: string
  onPlanifier: (contact: Contact) => void
  onIssueMandat: (mandat: Mandat, issue: IssueEcheance) => void
  /** Traite (jusqu'à demain) ou reporte une alerte à ce jour. */
  onReporter: (alerte: Alerte, jour: string | 'traitee') => void
  /** Ouvre le calendrier pour reporter l'alerte à une autre date. */
  onAutreDate: (alerte: Alerte, titre: string) => void
}

/** « Voir les 42 » vers la liste complète, quand le groupe n'en montre qu'une partie. */
function VoirTout({ groupe }: { groupe: GroupeAlertes }) {
  if (groupe.total <= groupe.alertes.length) return null
  const lien = (vers: string, libelle: string) => (
    <p className="mt-1 text-sm text-encre-douce">
      {groupe.alertes.length} affichées sur {groupe.total}.{' '}
      <Link to={vers} className={CLASSES_LIEN}>
        {libelle}
      </Link>
    </p>
  )
  switch (groupe.cle) {
    case 'mandat_echeance':
    case 'vendeur_sans_nouvelles':
    case 'checklist_retard':
      return lien('/biens?vue=mandats', 'Ouvrir les mandats')
    case 'echeance_vente':
    case 'retractation':
      return lien('/ventes', 'Ouvrir les ventes')
    case 'projet_sans_activite':
      return lien('/projets', 'Ouvrir les projets')
    default:
      return null
  }
}

/**
 * L'onglet Alertes de l'écran Aujourd'hui (étape H.5, maquette q02) : à gauche, sur
 * ordinateur, les familles de chaque niveau avec leur nombre (« Urgentes · 2 » : Ventes et
 * conditions, Mandats échus… ; « À surveiller · 7 » : Rétractations, Mises en vente en
 * retard, Vendeurs sans nouvelles, Sans prochaine action, Mon activité) ; toucher une famille
 * y descend. À droite, le détail : chaque alerte garde ses gestes (`LigneAlerte`). Le calcul
 * est celui d'`alertes.ts` : le nombre des urgentes est celui de la pastille. Au téléphone,
 * la colonne de gauche s'efface : le détail se lit d'une traite.
 */
export default function OngletAlertes({
  niveaux,
  aujourdhui,
  onPlanifier,
  onIssueMandat,
  onReporter,
  onAutreDate,
}: Props) {
  // Groupes dépliés au-delà des trois premières alertes.
  const [deplies, setDeplies] = useState<ReadonlySet<string>>(() => new Set())
  const { urgentes, aSurveiller } = famillesAlertes(niveaux)

  function allerA(niveau: NiveauAlerte, famille: FamilleAlertes) {
    const section = document.getElementById(idFamille(niveau, famille.cle))
    if (section === null) return
    const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ block: 'start', behavior: doux ? 'smooth' : 'auto' })
    section.focus({ preventScroll: true })
  }

  function rendreGroupe(groupe: GroupeAlertes, niveau: NiveauAlerte, seul: boolean): ReactNode {
    const cle = `${niveau}-${groupe.cle}`
    const deplie = deplies.has(cle)
    const { montrees, reste } = alertesMontrees(groupe, deplie)
    const sansAction = groupe.cle === 'contact_sans_action'
    return (
      <section key={cle} aria-label={groupe.titre} className="flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          {/* Dans une famille d'un seul groupe, le titre de la famille suffit. */}
          {!seul && (
            <h4
              className={`text-sm font-semibold ${niveau === 'urgente' ? 'text-danger' : 'text-encre-douce'}`}
            >
              {groupe.titre} ({groupe.total})
            </h4>
          )}
          {sansAction && (
            // La suite, dans Contacts, sur l'onglet « Sans prochaine action ».
            <Link
              to="/contacts"
              onClick={() => memoriserFiltres({ ...FILTRES_VIDES, sansAction: true })}
              className={`${CLASSES_LIEN} ml-auto`}
            >
              Voir les {groupe.total} dans Contacts
              <span aria-hidden="true">›</span>
              <span className="sr-only"> (contacts sans prochaine action)</span>
            </Link>
          )}
        </div>
        <ul className={`divide-y divide-bord ${sansAction ? '-mx-2' : ''}`}>
          {montrees.map((alerte) => (
            <LigneAlerte
              key={alerte.cle}
              alerte={alerte}
              aujourdhui={aujourdhui}
              urgente={niveau === 'urgente'}
              onPlanifier={onPlanifier}
              onIssueMandat={onIssueMandat}
              onReporter={(jour) => onReporter(alerte, jour)}
              onAutreDate={() => onAutreDate(alerte, groupe.titre)}
            />
          ))}
        </ul>
        {(reste > 0 || (deplie && groupe.alertes.length > ALERTES_D_EMBLEE + 1)) && (
          <button
            type="button"
            aria-expanded={deplie}
            onClick={() =>
              setDeplies((avant) => {
                const suivants = new Set(avant)
                if (!suivants.delete(cle)) suivants.add(cle)
                return suivants
              })
            }
            className={`${CLASSES_LIEN} mt-1 self-start`}
          >
            {deplie
              ? 'N’afficher que les premières'
              : `Afficher ${reste === 1 ? 'l’autre' : `les ${reste} autres`}`}
          </button>
        )}
        {!sansAction && <VoirTout groupe={groupe} />}
      </section>
    )
  }

  function rendreNiveau(niveau: NiveauAlerte, familles: readonly FamilleAlertes[]) {
    if (familles.length === 0) return null
    const urgent = niveau === 'urgente'
    return familles.map((famille) => (
      <section
        key={famille.cle}
        id={idFamille(niveau, famille.cle)}
        tabIndex={-1}
        aria-labelledby={`${idFamille(niveau, famille.cle)}-titre`}
        className={`flex scroll-mt-4 flex-col gap-2 rounded-xl p-4 ring-1 focus-visible:outline-2 focus-visible:outline-accent ${
          urgent ? 'bg-danger-doux/40 ring-danger/30' : 'ring-bord'
        }`}
      >
        <div>
          <p
            className={`text-xs font-bold tracking-wide uppercase ${urgent ? 'text-danger' : 'text-encre-douce'}`}
          >
            {urgent ? 'Urgent' : 'À surveiller'}
          </p>
          <h3
            id={`${idFamille(niveau, famille.cle)}-titre`}
            className="font-titre text-base font-bold text-encre"
          >
            {famille.groupes.length === 1
              ? (famille.groupes[0]?.titre ?? famille.titre)
              : famille.titre}
            <span className="ml-2 text-sm font-semibold text-encre-douce tabular-nums">
              {famille.total}
            </span>
          </h3>
        </div>
        {famille.groupes.map((groupe) =>
          rendreGroupe(groupe, niveau, famille.groupes.length === 1),
        )}
      </section>
    ))
  }

  function sommaire(niveau: NiveauAlerte, familles: readonly FamilleAlertes[], total: number) {
    if (familles.length === 0) return null
    const urgent = niveau === 'urgente'
    return (
      <div>
        <p
          className={`px-2 text-xs font-bold tracking-wide uppercase ${urgent ? 'text-danger' : 'text-encre-douce'}`}
        >
          {urgent ? 'Urgentes' : 'À surveiller'} · {total}
        </p>
        <ul className="mt-1">
          {familles.map((famille) => (
            <li key={famille.cle}>
              <button
                type="button"
                onClick={() => allerA(niveau, famille)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm text-encre hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent pointer-fine:min-h-9"
              >
                <span className="min-w-0">{famille.titre}</span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${urgent ? 'text-danger' : 'text-encre-douce'}`}
                >
                  {famille.total}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      <nav
        aria-label="Groupes d’alertes"
        className="flex flex-col gap-4 max-lg:hidden lg:sticky lg:top-4"
      >
        {sommaire('urgente', urgentes, niveaux.nombreUrgentes)}
        {sommaire('a_surveiller', aSurveiller, niveaux.nombreASurveiller)}
      </nav>
      <div className="flex min-w-0 flex-col gap-4">
        {rendreNiveau('urgente', urgentes)}
        {rendreNiveau('a_surveiller', aSurveiller)}
      </div>
    </div>
  )
}
