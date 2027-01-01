import { useState } from 'react'
import { Link } from 'react-router-dom'
import GraphiqueColonnes from '../../components/GraphiqueColonnes'
import Onglets from '../../components/Onglets'
import TableauChiffres from '../../components/TableauChiffres'
import { formaterDate, formaterDateCourte, numeroSemaine } from '../../lib/dates'
import { accorder, formaterDecimal } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { DEBUT_HISTORIQUE } from '../historique/lecture'
import { lienIndicateur } from './dossiers-indicateur'
import {
  finDeLaSemaine,
  hautHistorique,
  INDICATEURS,
  regularite,
  type CleIndicateur,
  type SemaineEffort,
} from './effort'
import { passageObjectif, type ObjectifSemaine } from './objectifs-en-vigueur'

type Props = {
  semaines: readonly SemaineEffort[]
  /** L'objectif en vigueur chaque semaine, dans le même ordre. */
  objectifs: readonly ObjectifSemaine[]
  /** Les révisions n'ont pas pu être lues : l'objectif du jour vaut pour toutes les semaines. */
  revisionsIllisibles: boolean
  aujourdhui: string
}

/** « Semaine 47, du 16 nov. au 22 nov. » */
function periodeSemaine(lundi: string, aujourdhui: string): string {
  return `Semaine ${numeroSemaine(lundi)}, du ${formaterDateCourte(lundi, aujourdhui)} au ${formaterDateCourte(finDeLaSemaine(lundi), aujourdhui)}`
}

/**
 * Le graphique de l'onglet Effort (étapes H.15 et J.10) : un indicateur à la fois, semaine par
 * semaine, chacune face à l'objectif en vigueur cette semaine-là. Dessous, la régularité, le
 * dernier changement d'objectif, et le tableau des mêmes chiffres.
 */
export default function GraphiqueEffort({
  semaines,
  objectifs,
  revisionsIllisibles,
  aujourdhui,
}: Props) {
  const [cle, setCle] = useState<CleIndicateur>('appels')
  const vises = objectifs.map(({ objectifs: semaine }) => semaine[cle])
  const { atteintes, total, moyenne } = regularite(semaines, cle, vises)
  const indicateur = INDICATEURS.find((i) => i.cle === cle) ?? INDICATEURS[0]
  const passage = passageObjectif(
    semaines.map(({ semaine }) => semaine),
    vises,
  )
  const supposees = objectifs.some(({ suppose }, rang) => suppose && vises[rang] !== null)
  const avecObjectif = vises.some((vise) => vise !== null)
  const pluriel = indicateur?.pluriel ?? ''
  const aucun = semaines.every((semaine) => semaine[cle] === 0)
  const nombre = (n: number) => accorder(n, indicateur?.singulier ?? '', pluriel)

  return (
    <div className="flex flex-col gap-3">
      <Onglets
        libelle="Indicateur du graphique"
        options={INDICATEURS.map((i) => ({
          valeur: i.cle,
          libelle: i.pluriel.charAt(0).toLocaleUpperCase('fr') + i.pluriel.slice(1),
        }))}
        valeur={cle}
        onChange={setCle}
      />
      <GraphiqueColonnes
        key={cle}
        haut={hautHistorique(semaines, cle, vises)}
        colonnes={semaines.map((semaine, rang) => {
          const vise = vises[rang] ?? null
          return {
            cle: semaine.semaine,
            nom: String(numeroSemaine(semaine.semaine)),
            valeur: semaine[cle],
            objectif: vise,
            phrase: (
              <>
                {rang === semaines.length - 1
                  ? 'Cette semaine'
                  : periodeSemaine(semaine.semaine, aujourdhui)}{' '}
                :{' '}
                <span className="font-semibold text-encre tabular-nums">
                  {nombre(semaine[cle])}
                </span>
                {vise !== null && `, objectif ${vise}`}
              </>
            ),
          }
        })}
        legende={
          avecObjectif ? (
            <p className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 border-t-[1.5px] border-dashed border-encre" />
              Objectif
            </p>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-1 text-sm text-encre-douce">
        <p>
          {atteintes === null
            ? `${formaterDecimal(moyenne)} par semaine en moyenne.`
            : `Objectif atteint ${accorder(atteintes, 'semaine')} sur ${total}, ${formaterDecimal(moyenne)} en moyenne.`}{' '}
          {passage !== null &&
            `Il est passé de ${passage.de} à ${passage.vers} ${pluriel} la semaine du ${formaterDateCourte(passage.semaine, aujourdhui)}. `}
          <Link
            to={lienIndicateur(`effort-${cle}`, '12s')}
            className={`whitespace-nowrap ${CLASSES_LIEN}`}
          >
            Voir la liste
          </Link>
        </p>
        {aucun && (
          <p>
            Rien de noté pour l’instant : chaque {indicateur?.singulier} du journal s’ajoutera à sa
            semaine.
          </p>
        )}
        {revisionsIllisibles ? (
          <p>
            Les changements d’objectif n’ont pas pu être lus : l’objectif du jour est appliqué à
            toutes les semaines.
          </p>
        ) : (
          supposees && (
            <p>
              Objectifs suivis depuis le {formaterDate(DEBUT_HISTORIQUE)}. Les semaines d’avant sont
              comparées au premier objectif connu.
            </p>
          )
        )}
      </div>
      <TableauChiffres
        titre="Voir les chiffres par semaine"
        entetes={[
          'Semaine',
          pluriel.charAt(0).toLocaleUpperCase('fr') + pluriel.slice(1),
          'Objectif',
        ]}
        lignes={semaines.map((semaine, rang) => ({
          cle: semaine.semaine,
          cellules: [
            `${numeroSemaine(semaine.semaine)}, du ${formaterDateCourte(semaine.semaine, aujourdhui)}`,
            semaine[cle],
            vises[rang] ?? 'Aucun',
          ],
        }))}
      />
    </div>
  )
}
