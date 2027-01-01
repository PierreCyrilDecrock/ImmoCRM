import { ecartJours } from '../../lib/dates'
import type { Json } from '../../lib/types-base'
import type { LigneHistorique } from './historique'

/**
 * La vie d'un projet, lue dans l'historique (docs/historique.md, lignes 10, 11, 15 et 16) :
 * passages d'étape, sorties et reprises, durée de chaque étape. Fonctions pures, communes aux
 * projets de vente et d'achat. Elles reçoivent les lignes d'UN projet, dans n'importe quel ordre.
 *
 * Deux règles : un aller-retour fait le même jour (jour de Paris) ne compte pas ; ce que
 * l'historique ne sait pas reste inconnu (`null`), jamais deviné.
 */
export type LigneProjet = Pick<
  LigneHistorique,
  'champ' | 'ancienne' | 'nouvelle' | 'change_le' | 'jour'
>

/** Le projet tel qu'il est aujourd'hui. */
export type ProjetSuivi = { etape: string; etape_le: string; etat: string }

/** `moment` : l'instant exact, pour l'ordre ; `jour` : le jour à Paris. */
type Changement = { de: string; vers: string; jour: string; moment: string }

export type PassageEtape = Changement

/** Une sortie du pipeline, ou une reprise. `etape` : celle atteinte à ce moment-là. */
export type ChangementEtat = Changement & {
  etape: string | null
  motif: string | null
  recontacterLe: string | null
}

/**
 * Une période passée dans une étape. Elle finit par un passage à une autre étape, ou par une
 * sortie du pipeline (perdu, à recontacter, gagné) ; une reprise en ouvre une nouvelle.
 * `debut` et `jours` valent `null` quand l'historique a commencé trop tard pour les connaître.
 */
export type SejourEtape = {
  etape: string
  debut: string | null
  fin: string | null
  jours: number | null
  issue: 'passage' | 'sortie' | 'en_cours'
}

/** `complet` : l'historique suit le projet depuis sa création. */
export type ParcoursEtapes = { complet: boolean; sejours: SejourEtape[] }

export type DureeEtape = {
  etape: string
  /** Total des périodes ; `null` si le début de l'une d'elles est inconnu. */
  jours: number | null
  /** Faux si le projet est encore dans cette étape. */
  terminee: boolean
}

/** Les dates de la base ont toutes la même forme : leur texte se range comme leur instant. */
function parMoment(a: { moment: string }, b: { moment: string }): number {
  return a.moment < b.moment ? -1 : a.moment > b.moment ? 1 : 0
}

/** Les lignes d'un champ, du plus ancien changement au plus récent. */
export function lignesDuChamp<L extends { champ: string; change_le: string }>(
  lignes: readonly L[],
  champ: string,
) {
  return lignes
    .filter((ligne) => ligne.champ === champ)
    .map((ligne) => ({ ...ligne, moment: ligne.change_le }))
    .sort(parMoment)
}

export function texte(valeur: Json | undefined): string | null {
  return typeof valeur === 'string' && valeur !== '' ? valeur : null
}

/** Une colonne d'un groupe (« etat » dans le groupe « sortie »). */
export function partie(groupe: Json, colonne: string): string | null {
  return groupe !== null && typeof groupe === 'object' && !Array.isArray(groupe)
    ? texte(groupe[colonne])
    : null
}

/**
 * Retire les détours : revenir à un point de départ efface ce qui a suivi. `defait` dit si le
 * retour annule bien ce départ ; à défaut, s'il a lieu le même jour.
 */
export function sansAllerRetour<C extends Changement>(
  changements: readonly C[],
  defait: (depart: C, retour: C) => boolean = (depart, retour) => depart.jour === retour.jour,
): C[] {
  const gardes: C[] = []
  for (const changement of changements) {
    const depart = gardes.findIndex(
      (garde) => garde.de === changement.vers && defait(garde, changement),
    )
    if (depart === -1) gardes.push(changement)
    else gardes.splice(depart)
  }
  return gardes
}

/** Les passages d'une étape à une autre, du plus ancien au plus récent. */
export function passagesEtape(lignes: readonly LigneProjet[]): PassageEtape[] {
  return sansAllerRetour(
    lignesDuChamp(lignes, 'etape').flatMap(({ ancienne, nouvelle, jour, moment }) => {
      const de = texte(ancienne)
      const vers = texte(nouvelle)
      return de === null || vers === null ? [] : [{ de, vers, jour, moment }]
    }),
  )
}

/** Les sorties et les reprises. Un motif ou une date de rappel corrigés n'en sont pas. */
export function changementsEtat(lignes: readonly LigneProjet[]): ChangementEtat[] {
  return sansAllerRetour(
    lignesDuChamp(lignes, 'sortie').flatMap(({ ancienne, nouvelle, jour, moment }) => {
      const de = partie(ancienne, 'etat')
      const vers = partie(nouvelle, 'etat')
      if (de === null || vers === null || de === vers) return []
      return [
        {
          de,
          vers,
          jour,
          moment,
          etape: partie(nouvelle, 'etape'),
          motif: partie(nouvelle, 'motif_perte'),
          recontacterLe: partie(nouvelle, 'recontacter_le'),
        },
      ]
    }),
  )
}

/** Les périodes passées dans chaque étape, dans l'ordre. `aujourdhui` : le jour à Paris. */
export function sejoursEtapes(
  lignes: readonly LigneProjet[],
  projet: ProjetSuivi,
  aujourdhui: string,
): ParcoursEtapes {
  const passages = passagesEtape(lignes)
  const etats = changementsEtat(lignes)
  const lignesEtape = lignesDuChamp(lignes, 'etape')
  // La valeur de départ, notée à la création : sans elle, l'historique a commencé après.
  const creation = lignesEtape.find((ligne) => ligne.ancienne === null)
  const etatCreation = lignesDuChamp(lignes, 'sortie').find((ligne) => ligne.ancienne === null)

  let etape = texte(creation?.nouvelle) ?? passages[0]?.de ?? projet.etape
  let actif =
    (partie(etatCreation?.nouvelle ?? null, 'etat') ?? etats[0]?.de ?? projet.etat) === 'actif'
  // Le projet garde la date d'entrée dans l'étape en cours : elle vaut tant que l'étape n'a
  // pas bougé, même pour un aller-retour.
  let debut = creation?.jour ?? (lignesEtape.length === 0 ? projet.etape_le : null)

  const sejours: SejourEtape[] = []
  const clore = (fin: string | null, issue: SejourEtape['issue']) => {
    const jusquAu = issue === 'en_cours' ? aujourdhui : fin
    const jours = debut === null || jusquAu === null ? null : ecartJours(debut, jusquAu)
    sejours.push({ etape, debut, fin, jours, issue })
  }
  if (!actif) clore(null, 'sortie')

  // Au même instant, l'étape passe avant l'état, comme dans la base.
  const suite = [
    ...passages.map((passage) => ({ ...passage, genre: 'etape' as const })),
    ...etats.map((changement) => ({ ...changement, genre: 'etat' as const })),
  ].sort(parMoment)
  for (const changement of suite) {
    if (changement.genre === 'etape') {
      if (actif) clore(changement.jour, 'passage')
      etape = changement.vers
      debut = changement.jour
    } else if (actif && changement.vers !== 'actif') {
      clore(changement.jour, 'sortie')
      actif = false
    } else if (!actif && changement.vers === 'actif') {
      debut = changement.jour
      actif = true
    }
  }
  if (actif) clore(null, 'en_cours')
  return { complet: creation !== undefined, sejours }
}

/** La durée totale de chaque étape, dans l'ordre où le projet les a connues. */
export function dureesEtapes(sejours: readonly SejourEtape[]): DureeEtape[] {
  const durees = new Map<string, DureeEtape>()
  for (const { etape, jours, issue } of sejours) {
    const avant = durees.get(etape) ?? { etape, jours: 0, terminee: true }
    durees.set(etape, {
      etape,
      jours: avant.jours === null || jours === null ? null : avant.jours + jours,
      terminee: avant.terminee && issue !== 'en_cours',
    })
  }
  return [...durees.values()]
}

/** L'historique suit-il ce projet depuis sa création ? Sinon, son début est inconnu. */
export const suiviDepuisCreation = (lignes: readonly LigneProjet[]) =>
  lignes.some((ligne) => ligne.champ === 'etape' && ligne.ancienne === null)
