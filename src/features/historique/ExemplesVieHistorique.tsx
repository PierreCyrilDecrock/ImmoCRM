import ResumeHistorique from '../../components/ResumeHistorique'
import SuiteChangements from '../../components/SuiteChangements'
import FiltreChangements from './FiltreChangements'
import HistoriqueIllisible from './HistoriqueIllisible'
import {
  ACTE_ESSAI,
  ANNONCE_ESSAI,
  BIEN_ESSAI,
  ligneEssai,
  TACHE_ESSAI,
  VENTE_ESSAI,
} from './ligne-essai'
import LigneChangement from './LigneChangement'
import ResumeVie from './ResumeVie'
import { dateVenteRepoussee, tacheReportee } from './dates-repoussees'
import { baissesAnnonce } from './prix-annonce'
import { reportsEcheance } from './suites'
import { vieBien, vieProjet } from './vie'

/** Les données inventées s'arrêtent là : un jour fixe garde les durées lisibles. */
const JOUR = '2027-06-18'

const VIE_BIEN = vieBien(BIEN_ESSAI, JOUR)
const VIE_VENTE = vieProjet(
  'vente',
  VENTE_ESSAI,
  { etat: 'gagne', etape: 'mandat_signe', etape_le: '2027-04-20' },
  JOUR,
)
/** Un bien qui existait avant l'historique : sa première durée est un minimum. */
const VIE_ANCIENNE = vieBien(
  [ligneEssai('2027-02-04', 'statut', 'repere', 'en_estimation', { objet: 'biens' })],
  JOUR,
)
const ECHEANCE = reportsEcheance(VENTE_ESSAI, true, JOUR)

/** Étape J.9 : l'acte d'une vente, une tâche et une annonce. */
const GESTION = [
  {
    titre: "La signature de l'acte d'une vente, dans l'échéancier.",
    histoire: dateVenteRepoussee(ACTE_ESSAI, JOUR),
  },
  {
    titre: 'Une tâche, à partir de deux reports.',
    histoire: tacheReportee(
      TACHE_ESSAI,
      { echeance: '2027-06-18', created_at: '2027-05-28T08:00:00+00:00' },
      JOUR,
    ),
  },
  { titre: "Le prix d'une annonce de pige.", histoire: baissesAnnonce(ANNONCE_ESSAI, JOUR) },
]

/**
 * Vitrine des étapes J.8 et J.9 (maquette J.7) : les résumés d'historique des fiches et les
 * changements du Journal. Données inventées, arrêtées au 18 juin 2027.
 */
export default function ExemplesVieHistorique() {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-encre-douce">
        La vie d'un bien : une phrase ; au toucher, chaque période et sa durée.
      </p>
      {VIE_BIEN !== null && <ResumeVie vie={VIE_BIEN} aujourdhui={JOUR} />}
      <p className="text-sm text-encre-douce">Les étapes d'un projet, perdu puis repris.</p>
      {VIE_VENTE !== null && <ResumeVie vie={VIE_VENTE} aujourdhui={JOUR} />}
      <p className="text-sm text-encre-douce">Une fiche créée avant le début de l'historique.</p>
      {VIE_ANCIENNE !== null && <ResumeVie vie={VIE_ANCIENNE} aujourdhui={JOUR} />}
      <p className="text-sm text-encre-douce">Une suite datée, avec l'écart à droite.</p>
      {ECHEANCE !== null && (
        <ResumeHistorique phrase={ECHEANCE.resume}>
          <SuiteChangements lignes={ECHEANCE.suite} aujourdhui={JOUR} />
        </ResumeHistorique>
      )}
      {GESTION.map(
        ({ titre, histoire }) =>
          histoire !== null && (
            <div key={titre} className="flex flex-col gap-4">
              <p className="text-sm text-encre-douce">{titre}</p>
              <ResumeHistorique phrase={histoire.resume}>
                <SuiteChangements lignes={histoire.suite} aujourdhui={JOUR} />
              </ResumeHistorique>
            </div>
          ),
      )}
      <p className="text-sm text-encre-douce">
        La pastille du Journal et de l'onglet Activité, et les lignes qu'elle ajoute.
      </p>
      <FiltreChangements />
      <ul>
        <LigneChangement
          changement={{
            id: 'exemple-1',
            jour: JOUR,
            moment: `${JOUR}T10:00:00+00:00`,
            qui: 'Camille Fictif',
            texte: 'Température : tiède, puis chaud',
          }}
        />
        <LigneChangement
          changement={{
            id: 'exemple-2',
            jour: JOUR,
            moment: `${JOUR}T09:00:00+00:00`,
            qui: null,
            texte: 'Prix : 289 000 €, puis 279 000 €',
          }}
        />
      </ul>
      <p className="text-sm text-encre-douce">L'historique n'a pas pu être lu.</p>
      <HistoriqueIllisible reessayer={() => undefined} />
    </div>
  )
}
