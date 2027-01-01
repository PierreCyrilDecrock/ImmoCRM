import { Link } from 'react-router-dom'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import { formaterDate } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import type { NomProjet } from './lecture-parcours'
import LignesProjets from './LignesProjets'
import { lienParcours, texteJours } from './listes-parcours'
import type { Cote, Parcours } from './parcours-projets'
import { DOSSIERS_MINIMUM, type ClePeriode } from './pilotage'

type Props = {
  parcours: Parcours
  cote: Cote
  noms: ReadonlyMap<string, NomProjet>
  periode: ClePeriode
}

/**
 * La durée de chaque étape (étape J.10, ligne 38) : une barre par étape à sa médiane, en
 * jours. Une étape finie par moins de cinq projets montre ces projets, pas une médiane.
 */
export default function DureesEtapes({ parcours, cote, noms, periode }: Props) {
  const { durees, plusLongue } = parcours
  const mesurees = durees.filter(({ mediane }) => mediane !== null)
  const rares = durees.filter(({ mediane, passages }) => mediane === null && passages.length > 0)
  const maximum = Math.max(1, ...mesurees.map(({ mediane }) => mediane ?? 0))
  const lien = (etape: string) => lienParcours(`durees-${cote}`, periode, { etape })

  if (mesurees.length + rares.length === 0) {
    return (
      <VientBientot titre="Pas encore d’étape finie">
        La durée s’affichera dès qu’un projet passera d’une étape à la suivante : ses jours d’abord,
        puis une médiane à partir de {DOSSIERS_MINIMUM} projets.
      </VientBientot>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      {mesurees.length > 0 && (
        <div className="flex flex-col gap-2">
          <ul className="flex flex-col">
            {mesurees.map(({ etape, libelle, mediane, passages }) => (
              <li key={etape} className="flex min-h-11 items-center gap-3">
                <Link to={lien(etape)} className={`w-28 shrink-0 text-sm ${CLASSES_LIEN}`}>
                  {libelle}
                </Link>
                <span aria-hidden="true" className="h-3 min-w-0 flex-1">
                  <span
                    className={`barre-pousse block h-3 rounded-r ${etape === plusLongue?.etape ? 'bg-accent' : 'bg-accent/45'}`}
                    style={{ width: `${Math.max(1, ((mediane ?? 0) / maximum) * 100)}%` }}
                  />
                </span>
                <span className="w-20 shrink-0 text-right text-sm tabular-nums">
                  <span className="font-semibold text-encre">{texteJours(mediane ?? 0)}</span>{' '}
                  <span className="text-encre-douce">
                    (<span className="sr-only">sur </span>
                    {passages.length}
                    <span className="sr-only"> projets</span>)
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-encre-douce">
            Durée médiane : la moitié des projets a pris moins de temps. Entre parenthèses, le
            nombre de projets.
            {mesurees.length > 1 &&
              plusLongue !== null &&
              ` L’étape ${plusLongue.libelle} prend le plus de temps.`}
          </p>
        </div>
      )}
      {rares.map(({ etape, libelle, passages }) => (
        <div key={etape} className="flex flex-col">
          <h4 className="text-sm text-encre-douce">
            <Link to={lien(etape)} className={CLASSES_LIEN}>
              {libelle}
            </Link>{' '}
            : {accorder(passages.length, 'projet')}, trop peu pour une médiane
          </h4>
          <LignesProjets
            cote={cote}
            noms={noms}
            lignes={passages.map(({ projet, jours }) => ({
              cle: projet.id,
              projet,
              fin: texteJours(jours),
            }))}
          />
        </div>
      ))}
      {durees.some(({ debutsInconnus }) => debutsInconnus > 0) && (
        <p className="text-sm text-encre-douce">
          Étapes suivies depuis le {formaterDate(DEBUT_HISTORIQUE)} : une étape commencée avant n’a
          pas de durée connue, elle n’est pas comptée.
        </p>
      )}
      <TableauChiffres
        titre="Voir les chiffres par étape"
        entetes={['Étape', 'Finie', 'Médiane', 'En cours']}
        lignes={durees.map(({ etape, libelle, passages, mediane, enCours }) => ({
          cle: etape,
          cellules: [
            <Link key="lien" to={lien(etape)} className={CLASSES_LIEN}>
              {libelle}
            </Link>,
            passages.length,
            mediane === null ? 'Trop peu' : texteJours(mediane),
            enCours.length,
          ],
        }))}
      />
    </div>
  )
}
