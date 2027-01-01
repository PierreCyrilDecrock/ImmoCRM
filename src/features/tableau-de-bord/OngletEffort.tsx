import { Link } from 'react-router-dom'
import Tuile from '../../components/Tuile'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import {
  INDICATEURS,
  semainesDeLaPeriode,
  SEMAINES_HISTORIQUE,
  sommeEffort,
  type SemaineEffort,
} from './effort'
import GabaritOnglet from './GabaritOnglet'
import GraphiqueEffort from './HistoriqueEffort'
import { lienIndicateur } from './dossiers-indicateur'
import { totalObjectif, type ObjectifSemaine } from './objectifs-en-vigueur'
import type { ClePeriodeTableau } from './pilotage'
import RepartitionTemps from './RepartitionTemps'

type Props = {
  semaines: readonly SemaineEffort[]
  /** L'objectif en vigueur chaque semaine, dans l'ordre de `semaines` (étape J.10). */
  objectifs: readonly ObjectifSemaine[]
  revisionsIllisibles: boolean
  avecObjectif: boolean
  periode: ClePeriodeTableau
  aujourdhui: string
}

/** Le libellé d'une tuile d'effort selon la période (« Appels cette semaine », maquette t01). */
const LIBELLES = {
  appels: 'Appels de prospection',
  portes: 'Portes frappées',
  contacts: 'Nouveaux contacts',
  estimations: 'Estimations',
} as const

/**
 * L'onglet Effort du tableau de bord (étape H.15, maquette t01) : « Est-ce que je travaille
 * assez ? ». Quatre tuiles sur la période choisie, face aux objectifs de ses semaines
 * (celui en vigueur chaque semaine, étape J.10), chacune ouvrant la liste de ce qu'elle compte ; le graphique des
 * douze dernières semaines ; la répartition du temps sur la période. Tout vient de la fonction
 * `effort_hebdomadaire` : rien à saisir de plus.
 */
export default function OngletEffort({
  semaines,
  objectifs,
  revisionsIllisibles,
  avecObjectif,
  periode,
  aujourdhui,
}: Props) {
  const { nombre } = semainesDeLaPeriode(periode, aujourdhui)
  const sommes = sommeEffort(semaines, nombre)
  const historique = semaines.slice(-SEMAINES_HISTORIQUE)
  const retenues = semaines.slice(-nombre)
  const libellePeriode = nombre > 1 ? `sur ${nombre} semaines` : 'cette semaine'

  return (
    <GabaritOnglet
      id="effort"
      question="Est-ce que je travaille assez ?"
      aide={`Sur ${nombre > 1 ? `${nombre} semaines` : 'la semaine en cours'}. Chaque chiffre ouvre la liste de ses dossiers.`}
      avertissement={
        avecObjectif ? undefined : (
          <p className="text-sm text-encre-douce">
            Aucun objectif pour {aujourdhui.slice(0, 4)} : les nombres s'affichent sans comparaison.{' '}
            <Link to="/objectifs" className={CLASSES_LIEN}>
              Fixer mes objectifs
            </Link>
          </p>
        )
      }
      tuiles={INDICATEURS.map(({ cle }) => {
        const sur = totalObjectif(objectifs.slice(-nombre).map((semaine) => semaine.objectifs[cle]))
        return (
          <Tuile
            key={cle}
            valeur={sommes[cle]}
            sur={sur}
            libelle={`${LIBELLES[cle]}${periode === 'semaine' ? ' cette semaine' : ''}`}
            etat={sur !== null && sur > 0 && sommes[cle] >= sur ? 'fait' : 'neutre'}
            vers={lienIndicateur(`effort-${cle}`, periode)}
          />
        )
      })}
      graphique={{
        titre: `Les ${historique.length} dernières semaines`,
        contenu: (
          <GraphiqueEffort
            semaines={historique}
            objectifs={objectifs.slice(-SEMAINES_HISTORIQUE)}
            revisionsIllisibles={revisionsIllisibles}
            aujourdhui={aujourdhui}
          />
        ),
      }}
      liste={{
        titre: 'Répartition du temps',
        contenu: <RepartitionTemps semaines={retenues} libellePeriode={libellePeriode} />,
      }}
      pied="Tout vient du journal : rien n'est à saisir en plus. Un appel compte comme appel de prospection quand la personne n'avait pas encore de projet ce jour-là (ni vente ni achat en cours) et qu'il n'est pas consigné depuis un projet ; une fois le projet ouvert, l'appeler devient du suivi. Une semaine va du lundi au dimanche."
    />
  )
}
