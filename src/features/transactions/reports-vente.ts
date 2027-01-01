import { ecartJours } from '../../lib/dates'
import { dateVenteRepoussee, type DateRepoussee } from '../historique/dates-repoussees'
import type { LigneHistorique } from '../historique/historique'
import type { EcheanceVente, MomentDossier } from './echeancier'

/** Une date de l'échéancier qui a glissé ; `retard` : jours depuis la date prévue au départ. */
export type ReportsMoment = DateRepoussee & { retard: number }

/** Les dates prévues que porte la vente elle-même (ligne 24). */
export const CHAMPS_DATES_VENTE = ['compromis_prevu_le', 'pret_limite_le', 'acte_prevu_le']

/** La colonne de la vente qui dit la même date, selon la nature de l'échéance ou le moment. */
const COLONNES: Record<string, string> = {
  compromis: 'compromis_prevu_le',
  obtention_pret: 'pret_limite_le',
  pret: 'pret_limite_le',
  acte: 'acte_prevu_le',
}

/**
 * Les dates repoussées de l'échéancier, par ligne (`MomentDossier.cle`). Les lignes de la
 * vente et celles de ses échéances se complètent sans se répéter. La fin du délai de
 * rétractation n'y est pas : la base la calcule, personne ne la repousse.
 */
export function reportsVente(
  moments: readonly Pick<MomentDossier, 'cle' | 'date' | 'echeanceId'>[],
  echeances: readonly Pick<EcheanceVente, 'id' | 'nature'>[],
  lignes: readonly LigneHistorique[],
  aujourdhui: string,
): Map<string, ReportsMoment> {
  const reports = new Map<string, ReportsMoment>()
  for (const { cle, date, echeanceId } of moments) {
    const nature = echeances.find(({ id }) => id === echeanceId)?.nature ?? cle
    if (nature === 'retractation') continue
    const repoussee = dateVenteRepoussee(
      lignes.filter((ligne) =>
        ligne.objet === 'transactions'
          ? ligne.champ === COLONNES[nature]
          : ligne.objet === 'transactions_echeances' &&
            ligne.champ === 'echeance_le' &&
            ligne.objet_id === echeanceId,
      ),
      aujourdhui,
    )
    if (repoussee !== null) {
      reports.set(cle, { ...repoussee, retard: ecartJours(repoussee.depart, date) })
    }
  }
  return reports
}
