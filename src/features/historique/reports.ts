import { lignesDuChamp, partie, sansAllerRetour, texte } from './passages'
import type { LigneHistorique } from './historique'

/**
 * Les reports lus dans l'historique (docs/historique.md, lignes 28 et 30). Fonctions pures :
 * elles reçoivent les lignes d'UNE tâche, ou d'UNE alerte, dans n'importe quel ordre.
 *
 * « Annuler » n'efface rien dans l'historique : il écrit une deuxième ligne, qui rend
 * l'ancienne date. Ces fonctions reconnaissent la paire et ne comptent alors aucun report.
 */
export type LigneReport = Pick<
  LigneHistorique,
  'champ' | 'ancienne' | 'nouvelle' | 'change_le' | 'jour' | 'origine'
>

/** Un report de tâche : `de` et `vers` sont des jours, `moment` l'instant du geste. */
export type ReportTache = { de: string; vers: string; jour: string; moment: string }

export type ReportAlerte = { jusquAu: string; motif: string; jour: string; moment: string }

/**
 * « Annuler » reste affiché 7 secondes. Une minute laisse la place à une connexion lente, et ne
 * sert qu'autour de minuit : dans la même journée, tout aller-retour est ignoré.
 */
const DELAI_ANNULATION_MS = 60_000

/**
 * Vos reports d'une tâche, du plus ancien au plus récent. Ne comptent pas : une tâche déplacée
 * par la base (origine « automatisation »), une date avancée, un report annulé.
 */
export function reportsTache(lignes: readonly LigneReport[]): ReportTache[] {
  const changements = lignesDuChamp(lignes, 'echeance').flatMap(
    ({ ancienne, nouvelle, jour, moment, origine }) => {
      const de = texte(ancienne)
      const vers = texte(nouvelle)
      if (de === null || vers === null) return []
      return [{ de, vers, jour, moment, automatique: origine === 'automatisation' }]
    },
  )
  return sansAllerRetour(changements, (depart, retour) => {
    if (depart.automatique || retour.automatique) return false
    const delai = Date.parse(retour.moment) - Date.parse(depart.moment)
    return depart.jour === retour.jour || delai <= DELAI_ANNULATION_MS
  })
    .filter(({ de, vers, automatique }) => !automatique && vers > de)
    .map(({ de, vers, jour, moment }) => ({ de, vers, jour, moment }))
}

/** La date prévue au départ. `echeance` : la date actuelle, celle d'une tâche jamais déplacée. */
export function dateOrigineTache(lignes: readonly LigneReport[], echeance: string): string {
  return texte(lignesDuChamp(lignes, 'echeance')[0]?.ancienne) ?? echeance
}

/**
 * Les traitements et les reports d'une alerte. Une alerte masquée ne revient jamais le jour
 * même : un retour prévu ce jour-là est un « Annuler », qui retire le geste précédent.
 */
export function reportsAlerte(lignes: readonly LigneReport[]): ReportAlerte[] {
  const gardes: ReportAlerte[] = []
  for (const { nouvelle, jour, moment } of lignesDuChamp(lignes, 'report')) {
    const jusquAu = partie(nouvelle, 'jusqu_au')
    if (jusquAu === null) continue
    if (jusquAu <= jour) gardes.pop()
    else gardes.push({ jusquAu, motif: partie(nouvelle, 'motif') ?? '', jour, moment })
  }
  return gardes
}
