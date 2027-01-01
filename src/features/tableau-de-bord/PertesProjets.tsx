import { Link } from 'react-router-dom'
import GraphiqueColonnes from '../../components/GraphiqueColonnes'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import { formaterDate } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import { hautDeLAxe } from './effort'
import type { NomProjet } from './lecture-parcours'
import LignesProjets from './LignesProjets'
import { detailPerte, lienParcours } from './listes-parcours'
import { moisCourt, moisLong } from './mois'
import type { Cote, Parcours } from './parcours-projets'
import { DOSSIERS_MINIMUM, type ClePeriode } from './pilotage'

type Props = {
  parcours: Parcours
  cote: Cote
  noms: ReadonlyMap<string, NomProjet>
  periode: ClePeriode
  aujourdhui: string
}

const pertesEnMots = (nombre: number) => accorder(nombre, 'projet perdu', 'projets perdus')

/**
 * Les projets perdus (étape J.10, ligne 38) : par mois, puis par étape, et ceux qui ont été
 * repris. Sous cinq pertes, les dossiers eux-mêmes.
 */
export default function PertesProjets({ parcours, cote, noms, periode, aujourdhui }: Props) {
  const { pertes, parMois, parEtape, etapesFaibles, reprises, pertesSansDate } = parcours
  const maximum = Math.max(1, ...parEtape.map(({ nombre }) => nombre))
  const sansDate = pertesSansDate > 0 && (
    <p className="text-sm text-encre-douce">
      {pertesEnMots(pertesSansDate)} avant le {formaterDate(DEBUT_HISTORIQUE)}, sans date connue :
      pas {pertesSansDate > 1 ? 'comptés' : 'compté'} ici.
    </p>
  )

  if (pertes.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <VientBientot titre="Aucune perte datée">
          Chaque projet marqué « Perdu » s’ajoutera ici, avec son mois, son étape et sa reprise s’il
          y en a une.
        </VientBientot>
        {sansDate}
      </div>
    )
  }
  if (pertes.length < DOSSIERS_MINIMUM) {
    return (
      <div className="flex flex-col gap-2">
        <LignesProjets
          cote={cote}
          noms={noms}
          lignes={pertes.map((perte) => ({
            cle: `${perte.projet.id}-${perte.jour}`,
            projet: perte.projet,
            detail: detailPerte(perte, aujourdhui),
          }))}
        />
        <p className="text-sm text-encre-douce">
          Le graphique par mois et par étape apparaît à partir de {DOSSIERS_MINIMUM} pertes.
        </p>
        {sansDate}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <GraphiqueColonnes
        key={cote}
        haut={hautDeLAxe(Math.max(0, ...parMois.map(({ nombre }) => nombre)))}
        colonnes={parMois.map(({ mois, nombre }) => ({
          cle: mois,
          nom: moisCourt(mois),
          valeur: nombre,
          phrase: (
            <>
              {moisLong(mois)} :{' '}
              <span className="font-semibold text-encre tabular-nums">{pertesEnMots(nombre)}</span>
            </>
          ),
        }))}
      />
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-semibold text-encre">À quelle étape</h4>
        <ul className="flex flex-col">
          {parEtape.map(({ etape, libelle, nombre }) => (
            <li key={etape} className="flex min-h-11 items-center gap-3">
              <Link
                to={lienParcours(`pertes-${cote}`, periode, { etape })}
                className={`w-28 shrink-0 text-sm ${CLASSES_LIEN}`}
              >
                {libelle}
              </Link>
              <span aria-hidden="true" className="h-3 min-w-0 flex-1">
                <span
                  className={`barre-pousse block h-3 rounded-r ${nombre === maximum ? 'bg-accent' : 'bg-accent/45'}`}
                  style={{ width: `${(nombre / maximum) * 100}%` }}
                />
              </span>
              <span className="w-8 shrink-0 text-right text-sm font-semibold text-encre tabular-nums">
                {nombre}
                <span className="sr-only"> {nombre > 1 ? 'pertes' : 'perte'}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-encre-douce">
          {etapesFaibles.length === 1 &&
            `C’est à l’étape ${etapesFaibles[0]?.libelle} que vous perdez le plus. `}
          {reprises.length === 0 ? (
            'Aucun de ces projets n’a été repris.'
          ) : (
            <>
              <Link to={lienParcours(`reprises-${cote}`, periode)} className={CLASSES_LIEN}>
                {accorder(reprises.length, 'projet repris', 'projets repris')}
              </Link>{' '}
              après leur perte.
            </>
          )}
        </p>
      </div>
      {sansDate}
      <TableauChiffres
        titre="Voir les chiffres par mois"
        entetes={['Mois', 'Projets perdus']}
        lignes={parMois.map(({ mois, nombre }) => ({
          cle: mois,
          cellules: [
            moisLong(mois),
            nombre === 0 ? (
              0
            ) : (
              <Link
                key="lien"
                to={lienParcours(`pertes-${cote}`, periode, { mois })}
                className={CLASSES_LIEN}
              >
                {nombre}
                <span className="sr-only"> : voir ces projets</span>
              </Link>
            ),
          ],
        }))}
      />
    </div>
  )
}
