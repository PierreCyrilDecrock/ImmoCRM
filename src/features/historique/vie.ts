import { ecartJours, formaterDate } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { statutAffiche } from '../biens/biens'
import { DEBUT_HISTORIQUE } from './lecture'
import { mentionDebut, nomEtape } from './phrases'
import {
  changementsEtat,
  dureesEtapes,
  lignesDuChamp,
  passagesEtape,
  sansAllerRetour,
  sejoursEtapes,
  texte,
  type LigneProjet,
  type ProjetSuivi,
} from './passages'

/**
 * La vie d'un bien ou d'un projet, prête à montrer (étape J.8) : des périodes qui se suivent,
 * et une phrase qui les résume. Fonctions pures ; l'affichage est dans `FriseVie`.
 */

/**
 * Une période. `debut` vaut `null` quand elle a commencé avant l'historique : `jours` est alors
 * un minimum (« au moins 12 jours »).
 */
export type PeriodeVie = {
  /** L'étape, le statut, ou l'état d'un projet sorti du pipeline. */
  valeur: string
  nom: string
  genre: 'etape' | 'pause' | 'statut'
  debut: string | null
  jours: number
  enCours: boolean
}

export type Vie = {
  periodes: PeriodeVie[]
  resume: string
  /** Dit depuis quand on suit la fiche, si elle existait avant ; `null` sinon. */
  mention: string | null
}

/** Ce que la fiche du projet montre : la frise, et la durée de chaque étape passée. */
export type VieProjet = Vie & {
  durees: Record<string, number>
  /**
   * Les jours passés dans l'étape en cours, quand une sortie du pipeline ou un retour en arrière
   * l'a coupée en plusieurs périodes : le temps passé hors de l'étape ne compte pas. `null`
   * sinon : la date d'entrée dans l'étape suffit.
   */
  joursEnCours: number | null
}

const jours = (nombre: number) => accorder(nombre, 'jour')

type Morceau = Omit<PeriodeVie, 'jours' | 'enCours'> & { fin: string | null }

/** Calcule les durées, retire les périodes d'un instant et range le tout dans l'ordre. */
function enPeriodes(
  morceaux: readonly Morceau[],
  aujourdhui: string,
  debutHistorique: string,
): PeriodeVie[] {
  return morceaux
    .map(({ fin, ...periode }) => ({
      ...periode,
      jours: Math.max(0, ecartJours(periode.debut ?? debutHistorique, fin ?? aujourdhui)),
      enCours: fin === null,
    }))
    .filter((periode) => periode.jours > 0 || periode.enCours)
    .sort((a, b) => ((a.debut ?? '') < (b.debut ?? '') ? -1 : a.debut === b.debut ? 0 : 1))
}

const NOMS_PAUSE: Record<string, string> = { perdu: 'Perdu', a_recontacter: 'À recontacter' }

/** Ce qui change d'un pipeline à l'autre dans la phrase. */
const MOTS = {
  vente: { depuis: 'depuis le début du projet', jusqua: 'jusqu’au mandat' },
  achat: { depuis: 'depuis la demande', jusqua: 'de la demande à l’offre acceptée' },
} as const

/** `null` si le projet n'a jamais changé d'étape ni d'état : la fiche n'affiche rien de plus. */
export function vieProjet(
  genre: keyof typeof MOTS,
  lignes: readonly LigneProjet[],
  projet: ProjetSuivi,
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): VieProjet | null {
  const etats = changementsEtat(lignes)
  if (passagesEtape(lignes).length === 0 && etats.length === 0) return null
  const { complet, sejours } = sejoursEtapes(lignes, projet, aujourdhui)

  const morceaux: Morceau[] = sejours
    // Un projet déjà sorti quand l'historique a commencé : sa pause est ajoutée plus bas.
    .filter((sejour) => !(sejour.issue === 'sortie' && sejour.fin === null))
    .map(({ etape, debut, fin }) => ({
      valeur: etape,
      nom: nomEtape(etape),
      genre: 'etape' as const,
      debut,
      fin,
    }))
  const pause = (valeur: string, debut: string | null, fin: string | null) => {
    const nom = NOMS_PAUSE[valeur]
    if (nom !== undefined) morceaux.push({ valeur, nom, genre: 'pause', debut, fin })
  }
  const premier = etats[0]
  if (premier !== undefined) pause(premier.de, null, premier.jour)
  etats.forEach((etat, rang) => pause(etat.vers, etat.jour, etats[rang + 1]?.jour ?? null))
  const periodes = enPeriodes(morceaux, aujourdhui, debutHistorique)

  const durees: Record<string, number> = {}
  let joursEnCours: number | null = null
  for (const duree of dureesEtapes(sejours)) {
    if (!duree.terminee && sejours.filter(({ etape }) => etape === duree.etape).length > 1) {
      joursEnCours = duree.jours
    }
    if (duree.jours !== null && duree.jours > 0 && duree.terminee) {
      durees[duree.etape] = duree.jours
    }
  }

  return {
    periodes,
    durees,
    joursEnCours,
    resume: complet
      ? resumeProjet(genre, periodes, etats.at(-1)?.vers ?? 'actif')
      : `Durées connues depuis le ${formaterDate(debutHistorique)} seulement`,
    mention: complet ? null : mentionDebut(debutHistorique),
  }
}

function resumeProjet(
  genre: keyof typeof MOTS,
  periodes: readonly PeriodeVie[],
  etat: string,
): string {
  const enCours = periodes.at(-1)
  // Un projet sorti du pipeline se compte jusqu'à sa sortie, pas jusqu'à aujourd'hui.
  const comptees =
    enCours?.genre === 'pause' && enCours.enCours ? periodes.slice(0, -1) : [...periodes]
  const total = comptees.reduce((somme, periode) => somme + periode.jours, 0)
  const pauses = comptees.filter((periode) => periode.genre === 'pause')
  const enPause = pauses.reduce((somme, periode) => somme + periode.jours, 0)
  const dont =
    enPause === 0
      ? ''
      : `, dont ${enPause} ${
          pauses.every((periode) => periode.valeur === 'perdu') ? 'perdu puis repris' : 'en pause'
        }`
  if (etat === 'perdu') return `Perdu au bout de ${jours(total)}${dont}`
  if (etat === 'a_recontacter') return `Mis de côté au bout de ${jours(total)}${dont}`
  return `${jours(total)} ${etat === 'gagne' ? MOTS[genre].jusqua : MOTS[genre].depuis}${dont}`
}

/** La vie d'un bien, du repérage à la vente ; `null` si son statut n'a jamais changé. */
export function vieBien(
  lignes: readonly LigneProjet[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): Vie | null {
  const statuts = lignesDuChamp(lignes, 'statut')
  const creation = statuts.find((ligne) => ligne.ancienne === null)
  const changements = sansAllerRetour(
    statuts.flatMap(({ ancienne, nouvelle, jour, moment }) => {
      const de = texte(ancienne)
      const vers = texte(nouvelle)
      return de === null || vers === null ? [] : [{ de, vers, jour, moment }]
    }),
  )
  const premier = changements[0]
  if (premier === undefined) return null

  const depart = creation?.jour ?? null
  const suite = [{ vers: premier.de, jour: depart }, ...changements]
  const periodes = enPeriodes(
    suite.map(({ vers, jour }, rang) => ({
      valeur: vers,
      nom: statutAffiche(vers).libelle,
      genre: 'statut',
      debut: jour,
      fin: suite[rang + 1]?.jour ?? null,
    })),
    aujourdhui,
    debutHistorique,
  )
  return {
    periodes,
    resume: resumeBien(depart, premier.de, changements, aujourdhui, debutHistorique),
    mention: depart === null ? mentionDebut(debutHistorique) : null,
  }
}

function resumeBien(
  depart: string | null,
  premierStatut: string,
  changements: readonly { vers: string; jour: string }[],
  aujourdhui: string,
  debutHistorique: string,
): string {
  const dernier = changements.at(-1)
  if (dernier === undefined) return ''
  if (depart === null) {
    const nom = statutAffiche(dernier.vers).libelle.toLocaleLowerCase('fr')
    const duree = ecartJours(dernier.jour, aujourdhui)
    return `Suivi depuis le ${formaterDate(debutHistorique)} · ${nom} ${
      duree === 0 ? 'depuis aujourd’hui' : `depuis ${jours(duree)}`
    }`
  }
  const passage = (statut: string) => changements.find(({ vers }) => vers === statut)
  const mandat = passage('en_mandat')
  // Une offre tombée puis une autre : c'est la dernière qui compte.
  const offre = changements.filter(({ vers }) => vers === 'sous_offre').at(-1)
  const vente = dernier.vers === 'vendu' ? dernier : undefined
  const etapes = [
    mandat === undefined ? null : `mis en vente en ${jours(ecartJours(depart, mandat.jour))}`,
    mandat === undefined || offre === undefined || offre.jour < mandat.jour
      ? null
      : `sous offre ${jours(ecartJours(mandat.jour, offre.jour))} après`,
  ].filter((etape) => etape !== null)
  const repere = premierStatut === 'repere' ? 'le repérage' : 'la création de la fiche'
  const debut =
    vente === undefined
      ? `${jours(ecartJours(depart, aujourdhui))} depuis ${repere}`
      : `Vendu ${jours(ecartJours(depart, vente.jour))} après ${repere}`
  return etapes.length === 0 ? debut : `${debut} · ${etapes.join(', ')}`
}

/** Ajoute à chaque étape de la frise le temps passé dedans : « Découverte · 9 j ». */
export function avecDurees<E extends { valeur: string }>(
  etapes: readonly E[],
  durees: Record<string, number> | undefined,
): (E & { duree?: string })[] {
  return etapes.map((etape) => {
    const duree = durees?.[etape.valeur]
    return duree === undefined ? etape : { ...etape, duree: `${duree} j` }
  })
}
