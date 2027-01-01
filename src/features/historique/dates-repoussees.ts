import { dateDuJour, ecartJours, formaterDate, formaterJourMois } from '../../lib/dates'
import type { LigneHistorique } from './historique'
import { DEBUT_HISTORIQUE } from './lecture'
import { lignesDuChamp, sansAllerRetour, texte } from './passages'
import { dateOrigineTache, reportsTache, type LigneReport } from './reports'
import { fois, type ChangementDate } from './suites'

/**
 * Les dates repoussées des ventes et des tâches (étape J.9, lignes 24 et 28) : une phrase
 * (« Repoussée 2 fois, prévue au départ le 7 mai ») et les dates, la plus récente d'abord.
 * Fonctions pures. Une date avancée se lit dans la suite, sans compter comme un report.
 */
export type DateRepoussee = {
  resume: string
  suite: ChangementDate[]
  /** La première date connue. */
  depart: string
}

type DateChangee = { de: string; vers: string; jour: string }

const ligneDeDate = ({ de, vers, jour }: DateChangee, aujourdhui: string): ChangementDate => {
  const ecart = ecartJours(de, vers)
  return {
    jour,
    texte: `${ecart > 0 ? 'Repoussée' : 'Avancée'} au ${formaterJourMois(vers, aujourdhui)}`,
    valeur: `${ecart > 0 ? '+' : '−'} ${Math.abs(ecart)} j`,
  }
}

/** La fin de la phrase : la date de départ, ou depuis quand on suit si elle est inconnue. */
const depuisLeDepart = (depart: string, complet: boolean, aujourdhui: string, debut: string) =>
  complet
    ? `, prévue au départ le ${formaterJourMois(depart, aujourdhui)}`
    : ` depuis le ${formaterDate(debut)}`

/**
 * Une date de vente, d'après ses lignes : celles de la vente et celles de son échéance, mises
 * bout à bout (docs/historique.md, « Dates en double »). `null` si elle n'a jamais été
 * repoussée. Un aller-retour du même jour ne compte pas (décision D3).
 */
export function dateVenteRepoussee(
  lignes: readonly LigneHistorique[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): DateRepoussee | null {
  // Les deux tables nomment la date autrement : un seul champ suffit pour les ranger.
  const datees = lignesDuChamp(
    lignes.map((ligne) => ({ ...ligne, champ: 'date' })),
    'date',
  )
  let connue: string | null = null
  const changements: (DateChangee & { moment: string })[] = []
  for (const { ancienne, nouvelle, jour, moment } of datees) {
    const vers = texte(nouvelle)
    const de: string | null = texte(ancienne) ?? connue
    // Une date effacée sur la vente reste dans l'échéancier : la suite repart de la dernière.
    if (vers !== null && de !== null && de !== vers) changements.push({ de, vers, jour, moment })
    connue = vers ?? de
  }
  const gardes = sansAllerRetour(changements)
  const depart = gardes[0]?.de
  const reports = gardes.filter(({ de, vers }) => vers > de).length
  if (depart === undefined || reports === 0) return null

  // La première date a été notée quand elle a été saisie : rien ne manque avant elle.
  const premiere = datees[0]
  const complet = premiere !== undefined && texte(premiere.ancienne) === null
  return {
    resume: `Repoussée ${fois(reports)}${depuisLeDepart(depart, complet, aujourdhui, debutHistorique)}`,
    suite: [
      ...gardes.map((change) => ligneDeDate(change, aujourdhui)).reverse(),
      {
        jour: complet ? premiere.jour : null,
        texte: `${complet ? 'Prévue au départ' : 'Prévue'} le ${formaterJourMois(depart, aujourdhui)}`,
      },
    ],
    depart,
  }
}

/** À partir de combien de reports une tâche le dit (choix de J.7). */
export const REPORTS_MONTRES = 2

/**
 * Les reports d'une tâche, à partir de deux : « Reportée 3 fois, prévue au départ le 1
 * juin ». Ni une date déplacée par la base, ni un report annulé, ni une date avancée.
 */
export function tacheReportee(
  lignes: readonly LigneReport[],
  tache: { echeance: string; created_at: string },
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): DateRepoussee | null {
  const reports = reportsTache(lignes)
  if (reports.length < REPORTS_MONTRES) return null
  const depart = dateOrigineTache(lignes, tache.echeance)
  const complet = dateDuJour(new Date(tache.created_at)) >= debutHistorique
  return {
    resume: `Reportée ${fois(reports.length)}${depuisLeDepart(depart, complet, aujourdhui, debutHistorique)}`,
    suite: reports.map((report) => ligneDeDate(report, aujourdhui)).reverse(),
    depart,
  }
}
