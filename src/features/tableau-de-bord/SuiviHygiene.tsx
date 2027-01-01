import { useState } from 'react'
import { Link } from 'react-router-dom'
import EtatChargement from '../../components/EtatChargement'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import { formaterDateCourte, numeroSemaine } from '../../lib/dates'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { memoriserSansFiltre } from '../contacts/filtres'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import CarteOnglet from './CarteOnglet'
import CourbeReleves from './CourbeReleves'
import { phraseTendance, type CourbesHygiene } from './courbes-hygiene'
import { LISTES_HYGIENE, type CompteurHygiene } from './hygiene'
import type { Lecture } from './lecture-gardee'

type Props = {
  lecture: Lecture<CourbesHygiene>
  reessayer: () => void
  compteurs: readonly CompteurHygiene[]
  aujourdhui: string
}

/** Les trois courbes, lues à la même semaine. */
function Courbes({
  courbes,
  compteurs,
  aujourdhui,
}: {
  courbes: CourbesHygiene
  compteurs: readonly CompteurHygiene[]
  aujourdhui: string
}) {
  const { semaines, series, releves } = courbes
  const [choisie, setChoisie] = useState(semaines.length - 1)
  if (releves < 2) {
    return (
      <VientBientot titre={releves === 0 ? 'Premier relevé cette semaine' : 'Premier relevé fait'}>
        Les trois compteurs sont relevés une fois par semaine, à l’ouverture de l’application. La
        courbe apparaît dès le deuxième relevé.
      </VientBientot>
    )
  }
  const semaine = semaines[choisie] ?? aujourdhui
  const sansReleve = series.sans_action[choisie] === null
  const tendance = phraseTendance(series.sans_action)
  return (
    <div className="flex flex-col gap-4">
      <p aria-hidden="true" className="text-sm text-encre-douce">
        Semaine {numeroSemaine(semaine)}, du {formaterDateCourte(semaine, aujourdhui)}
        {sansReleve && ' : pas de relevé'}. Touchez une courbe pour lire une autre semaine.
      </p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {compteurs.map(({ cle, libelle }) => (
          <CourbeReleves
            key={cle}
            titre={
              <Link
                to={LISTES_HYGIENE[cle]}
                onClick={cle === 'sans_action' ? () => memoriserSansFiltre() : undefined}
                className={CLASSES_LIEN}
              >
                {libelle}
              </Link>
            }
            serie={series[cle]}
            choisie={choisie}
            onChoisir={setChoisie}
          />
        ))}
      </div>
      {tendance !== null && <p className="text-sm text-encre-douce">{tendance}</p>}
      <TableauChiffres
        titre="Voir les chiffres par semaine"
        entetes={['Semaine', 'Sans action', 'Retards', 'Sans compte rendu']}
        lignes={semaines.map((lundi, rang) => ({
          cle: lundi,
          cellules: [
            `${numeroSemaine(lundi)}, du ${formaterDateCourte(lundi, aujourdhui)}`,
            ...(['sans_action', 'en_retard', 'vendeurs'] as const).map(
              (cle) => series[cle][rang] ?? 'Pas de relevé',
            ),
          ],
        }))}
      />
    </div>
  )
}

/** « Semaine après semaine » (étape J.10, ligne 40) : la tendance des trois compteurs. */
export default function SuiviHygiene({ lecture, reessayer, compteurs, aujourdhui }: Props) {
  return (
    <CarteOnglet
      id="hygiene-suivi"
      bloc={{
        titre: 'Semaine après semaine',
        contenu:
          lecture.phase === 'chargement' ? (
            <EtatChargement />
          ) : lecture.phase === 'erreur' ? (
            <HistoriqueIllisible reessayer={reessayer} />
          ) : (
            <Courbes courbes={lecture.donnees} compteurs={compteurs} aujourdhui={aujourdhui} />
          ),
      }}
    />
  )
}
