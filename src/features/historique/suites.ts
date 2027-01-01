import { ecartJours, formaterDate, formaterJourMois } from '../../lib/dates'
import type { Json } from '../../lib/types-base'
import { DEBUT_HISTORIQUE } from './lecture'
import { nomEtape, nomMotifPerte } from './phrases'
import { changementsEtat, lignesDuChamp, partie, texte, type LigneProjet } from './passages'

/**
 * Les petites suites datées des fiches (étape J.8) : échéance repoussée, pertes et reprises,
 * accords d'appel. Chacune donne une phrase courte et ses lignes, la plus récente d'abord.
 */

/** Une ligne d'une suite ; `valeur` à droite (« + 61 j »), `detail` sous le texte. */
export type ChangementDate = {
  jour: string | null
  texte: string
  detail?: string
  valeur?: string
  /** Sous la valeur, en gris. */
  sousValeur?: string
}

export const fois = (nombre: number) => (nombre === 1 ? 'une fois' : `${nombre} fois`)

/** Les valeurs de texte d'un champ qui ont vraiment changé, l'ancienne et la nouvelle. */
function changementsDeTexte(lignes: readonly LigneProjet[], champ: string) {
  return lignesDuChamp(lignes, champ).flatMap(({ ancienne, nouvelle, jour }) => {
    const avant = texte(ancienne)
    const apres = texte(nouvelle)
    return avant === apres ? [] : [{ avant, apres, jour }]
  })
}

/**
 * L'échéance souhaitée qui glisse : « Repoussée 2 fois, prévue au départ le 30 avril ».
 * `complet` : l'historique suit le projet depuis sa création. `null` si elle n'a pas bougé.
 */
export function reportsEcheance(
  lignes: readonly LigneProjet[],
  complet: boolean,
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): { resume: string; suite: ChangementDate[] } | null {
  const changements = changementsDeTexte(lignes, 'echeance_souhaitee')
  const dates = changements.flatMap(({ avant, apres, jour }) =>
    avant === null || apres === null ? [] : [{ avant, apres, jour }],
  )
  const depart = dates[0]?.avant
  if (depart === undefined) return null
  const lisible = (date: string) => formaterJourMois(date, aujourdhui)

  const reports = dates.filter(({ avant, apres }) => apres > avant).length
  const geste = reports === dates.length ? 'Repoussée' : reports === 0 ? 'Avancée' : 'Changée'
  const suite = changements.map(({ avant, apres, jour }): ChangementDate => {
    if (apres === null) return { jour, texte: 'Échéance effacée' }
    if (avant === null) return { jour, texte: `Première échéance : ${lisible(apres)}` }
    const ecart = ecartJours(avant, apres)
    return {
      jour,
      texte: `${ecart > 0 ? 'Repoussée' : 'Avancée'} au ${lisible(apres)}`,
      valeur: `${ecart > 0 ? '+' : '−'} ${Math.abs(ecart)} j`,
    }
  })
  return {
    resume: complet
      ? `${geste} ${fois(dates.length)}, prévue au départ le ${lisible(depart)}`
      : `${geste} ${fois(dates.length)} depuis le ${formaterDate(debutHistorique)}`,
    suite: suite.reverse(),
  }
}

/** Les mises de côté, pertes et reprises d'un projet, la plus récente d'abord. */
export function suiteSorties(lignes: readonly LigneProjet[], aujourdhui: string): ChangementDate[] {
  return changementsEtat(lignes)
    .map(({ de, vers, jour, etape, motif, recontacterLe }): ChangementDate => {
      const aLEtape = etape === null ? '' : ` à l’étape ${nomEtape(etape)}`
      if (vers === 'perdu') {
        return {
          jour,
          texte: `Perdu${aLEtape}`,
          ...(motif === null ? {} : { detail: `Motif : ${nomMotifPerte(motif)}` }),
        }
      }
      if (vers === 'a_recontacter') {
        return {
          jour,
          texte: `Mis de côté${aLEtape}`,
          ...(recontacterLe === null
            ? {}
            : { detail: `À recontacter le ${formaterJourMois(recontacterLe, aujourdhui)}` }),
        }
      }
      if (vers === 'gagne') return { jour, texte: 'Offre acceptée' }
      return {
        jour,
        texte: de === 'gagne' ? 'De nouveau en cours' : `Remis dans le pipeline${aLEtape}`,
      }
    })
    .reverse()
}

/**
 * Sous un projet de l'onglet Perdus : « Perdu le 8 juin, à l'étape Suivi. Déjà repris une
 * fois ». Une perte d'avant l'historique dit seulement qu'elle est plus ancienne.
 */
export function phrasePerte(
  lignes: readonly LigneProjet[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): string {
  const etats = changementsEtat(lignes)
  const perte = etats.filter(({ vers }) => vers === 'perdu').at(-1)
  const reprises = etats.filter(({ de, vers }) => de === 'perdu' && vers === 'actif').length
  const quand =
    perte === undefined
      ? `Perdu avant le ${formaterDate(debutHistorique)}`
      : `Perdu le ${formaterJourMois(perte.jour, aujourdhui)}${
          perte.etape === null ? '' : `, à l’étape ${nomEtape(perte.etape)}`
        }`
  return reprises === 0 ? quand : `${quand}. Déjà repris ${fois(reprises)}`
}

const ACCORDS: Record<string, string> = {
  oui: 'Accord donné',
  non: 'Accord refusé',
  inconnu: 'Accord à redemander',
}

/** Une case à cocher, seule ou avec sa date. */
function coche(valeur: Json, colonne: string): boolean {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
    ? valeur[colonne] === true
    : valeur === true
}

/**
 * La suite des accords d'un contact (lignes 2 et 48) : accord donné, refusé ou retiré,
 * opposition, « Devient client ». Vide si rien n'a changé depuis la création : la ligne
 * d'accord de la fiche dit déjà la situation du jour.
 */
export function suiteAccords(lignes: readonly LigneProjet[]): ChangementDate[] {
  const utiles = ['accord_appel', 'opposition_demarchage', 'client_existant'].flatMap((champ) =>
    lignesDuChamp(lignes, champ),
  )
  // Une ligne de création ne dit rien de plus que la fiche, sauf si la suite l'a contredite.
  if (utiles.every((ligne) => ligne.ancienne === null)) return []
  return utiles
    .flatMap(({ champ, ancienne, nouvelle, jour, moment }) => {
      const ligne = lireAccord(champ, ancienne, nouvelle)
      return ligne === null ? [] : [{ ...ligne, jour, moment }]
    })
    .sort((a, b) => (a.moment < b.moment ? 1 : a.moment > b.moment ? -1 : 0))
    .map(({ jour, texte: nom, detail }) => ({
      jour,
      texte: nom,
      ...(detail === undefined ? {} : { detail }),
    }))
}

function lireAccord(
  champ: string,
  ancienne: Json,
  nouvelle: Json,
): Omit<ChangementDate, 'jour'> | null {
  if (champ === 'accord_appel') {
    const avant = partie(ancienne, 'accord_appel')
    const apres = partie(nouvelle, 'accord_appel')
    const preuve = partie(nouvelle, 'accord_appel_preuve')
    // Seule la preuve ou la date a été reprise : l'accord, lui, n'a pas changé.
    if (apres === null || avant === apres || (avant === null && apres === 'inconnu')) return null
    const nom = avant === 'oui' ? 'Accord retiré' : ACCORDS[apres]
    if (nom === undefined) return null
    return { texte: nom, ...(preuve === null ? {} : { detail: preuve }) }
  }
  const avant = coche(ancienne, champ)
  const apres = coche(nouvelle, champ)
  if (avant === apres) return null
  if (champ === 'client_existant') {
    return { texte: apres ? 'Devient client' : 'N’est plus noté comme client' }
  }
  return { texte: apres ? 'S’oppose au démarchage' : 'Ne s’oppose plus au démarchage' }
}
