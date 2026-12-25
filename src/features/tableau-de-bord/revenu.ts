import { ajouterJours, ajouterMois, ecartJours } from '../../lib/dates'
import type { Objectif } from '../objectifs/objectifs'
import { dansPeriode, montantEncaisse, montantVente, type Dossier } from './pilotage'
import { calculerEtape, moyenneJours, ventesAvecDelai, VENTES_MINIMUM } from './transformation'

/**
 * Le volet Revenu du tableau de bord (étape 3.3) : « combien vais-je encaisser ? ». Les
 * honoraires signés en attente d'acte, les honoraires potentiels du portefeuille de mandats
 * (pondérés par le taux mandats → ventes), le chiffre d'affaires encaissé sur l'année face à
 * l'objectif, et une projection de trésorerie à 3 et 6 mois. Fonctions pures.
 *
 * Les montants d'une vente sont la part du mandataire quand elle est saisie, sinon les
 * honoraires de la vente (`montantVente`) ; une fois encaissée, le montant réellement encaissé
 * s'il est saisi (`montantEncaisse`, étape 4.4).
 */

/** Délai retenu tant que le CRM n'a pas assez de ventes pour le mesurer : trois mois. */
export const DELAI_PAR_DEFAUT = 90

/** Une somme, et les dossiers dont le montant manque (comptés à part). */
export type Somme = { total: number; dossiers: Dossier[]; sansMontant: number }

function sommer(dossiers: Dossier[], montant: (d: Dossier) => number | null): Somme {
  let total = 0
  let sansMontant = 0
  for (const dossier of dossiers) {
    const valeur = montant(dossier)
    if (valeur === null) sansMontant += 1
    else total += valeur
  }
  return { total, dossiers, sansMontant }
}

/** Trie par date prévue, les dates inconnues à la fin. */
function parActePrevu(a: Dossier, b: Dossier): number {
  if (a.prevuLe === null) return b.prevuLe === null ? 0 : 1
  if (b.prevuLe === null) return -1
  return a.prevuLe.localeCompare(b.prevuLe)
}

/**
 * L'acte d'une vente est signé dès que sa date est notée. La base laisse la vente « en_cours »
 * jusqu'à l'encaissement des honoraires (migration 0022) : l'état seul ne le dit pas.
 */
export function acteSigne(d: Dossier): boolean {
  return d.genre === 'vente' && d.etat !== 'annulee' && d.finLe !== null
}

/** Les ventes en cours (offre acceptée, ni acte ni annulation), par date d'acte prévue. */
export function honorairesEnAttente(dossiers: readonly Dossier[]): Somme & { compromis: number } {
  const ventes = dossiers
    .filter((d) => d.genre === 'vente' && d.etat === 'en_cours' && !acteSigne(d))
    .sort(parActePrevu)
  const somme = sommer(ventes, montantVente)
  const compromis = ventes
    .filter((v) => v.compromisLe !== null)
    .reduce((total, v) => total + (montantVente(v) ?? 0), 0)
  return { ...somme, compromis }
}

/** Les actes signés dont les honoraires ne sont pas encore encaissés. */
export function honorairesAEncaisser(dossiers: readonly Dossier[]): Somme {
  const ventes = dossiers
    .filter((d) => acteSigne(d) && d.encaisseLe === null)
    .sort((a, b) => (a.finLe ?? '').localeCompare(b.finLe ?? ''))
  return sommer(ventes, montantVente)
}

/** Le chiffre d'affaires encaissé sur l'année de `aujourdhui`, face à l'objectif. */
export type Encaisse = Somme & {
  annee: number
  objectif: number | null
  /** Part de l'objectif encaissée, entre 0 et 1 (plafonnée) ; `null` sans objectif. */
  part: number | null
}

export function encaisseSurLAnnee(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): Encaisse {
  const annee = Number(aujourdhui.slice(0, 4))
  const periode = { debut: `${annee}-01-01`, fin: `${annee}-12-31` }
  const ventes = dossiers
    .filter(
      (d) => d.genre === 'vente' && d.etat !== 'annulee' && dansPeriode(d.encaisseLe, periode),
    )
    .sort((a, b) => (a.encaisseLe ?? '').localeCompare(b.encaisseLe ?? ''))
  // Le montant réellement encaissé quand il est saisi, sinon le montant prévu.
  const somme = sommer(ventes, montantEncaisse)
  const vise = objectif?.annee === annee ? objectif.honoraires_vises : null
  return {
    ...somme,
    annee,
    objectif: vise,
    part: vise === null || vise <= 0 ? null : Math.min(1, somme.total / vise),
  }
}

// ---------------------------------------------------------------------------
// Portefeuille de mandats
// ---------------------------------------------------------------------------

/** D'où vient le taux mandats → ventes qui pondère le portefeuille. */
export type SourceTaux = 'reel' | 'objectif' | 'aucun'

export type TauxPonderation = { source: SourceTaux; valeur: number | null }

/** Le taux réel se mesure sur les mandats signés pendant ces 24 derniers mois. */
export const MOIS_TAUX_REEL = 24

/**
 * Le taux mandats → ventes qui pondère le portefeuille : le taux réel des mandats signés ces
 * 24 derniers mois, s'il y a assez de mandats tranchés ; sinon celui de l'objectif de l'année ;
 * sinon aucun (le portefeuille est alors montré sans pondération).
 */
export function tauxPonderation(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): TauxPonderation {
  const periode = { debut: ajouterMois(aujourdhui, -MOIS_TAUX_REEL), fin: aujourdhui }
  const reel = calculerEtape('mandats_ventes', dossiers, periode).taux
  if (reel.genre === 'taux') return { source: 'reel', valeur: reel.valeur }
  if (objectif !== null && objectif.annee === Number(aujourdhui.slice(0, 4))) {
    return { source: 'objectif', valeur: objectif.taux_mandats_ventes }
  }
  return { source: 'aucun', valeur: null }
}

/**
 * La part moyenne du mandataire dans les honoraires, d'après les ventes où les deux sont
 * saisis (entre 0 et 1) ; `null` si aucune vente ne le dit.
 */
export function partMoyenne(dossiers: readonly Dossier[]): number | null {
  let parts = 0
  let honoraires = 0
  for (const d of dossiers) {
    if (d.genre !== 'vente' || d.etat === 'annulee') continue
    if (d.part === null || d.honoraires === null || d.honoraires <= 0) continue
    parts += d.part
    honoraires += d.honoraires
  }
  return honoraires <= 0 ? null : Math.min(1, parts / honoraires)
}

export type Portefeuille = Somme & {
  /** Honoraires des mandats, ramenés à la part du mandataire si elle est connue. */
  brut: number
  /** Le brut multiplié par le taux mandats → ventes ; `null` sans taux. */
  pondere: number | null
  taux: TauxPonderation
  partMoyenne: number | null
}

/** Les mandats actifs qui n'ont pas encore de vente : ce qui peut encore rapporter. */
export function portefeuille(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): Portefeuille {
  const mandats = dossiers
    .filter((d) => d.genre === 'mandat' && d.etat === 'actif' && !d.vendu)
    .sort((a, b) => (b.honoraires ?? 0) - (a.honoraires ?? 0))
  const somme = sommer(mandats, (m) => m.honoraires)
  const part = partMoyenne(dossiers)
  const brut = Math.round(somme.total * (part ?? 1))
  const taux = tauxPonderation(dossiers, aujourdhui, objectif)
  return {
    ...somme,
    brut,
    pondere: taux.valeur === null ? null : Math.round((brut * taux.valeur) / 100),
    taux,
    partMoyenne: part,
  }
}

// ---------------------------------------------------------------------------
// Projection de trésorerie
// ---------------------------------------------------------------------------

/** Les délais qui placent les encaissements dans le temps, mesurés ou par défaut. */
export type Delais = {
  /** De la signature du mandat à l'offre acceptée. */
  mandatOffre: number
  mandatOffreMesure: boolean
  /** De l'offre acceptée à l'acte signé. */
  offreActe: number
  offreActeMesure: boolean
}

export function delaisMesures(dossiers: readonly Dossier[]): Delais {
  const mandatOffre = moyenneJours(
    ventesAvecDelai(dossiers).map((v) => v.jours),
    VENTES_MINIMUM,
  )
  const actes: number[] = []
  for (const d of dossiers) {
    if (!acteSigne(d) || d.finLe === null) continue
    actes.push(Math.max(0, ecartJours(d.le, d.finLe)))
  }
  const offreActe = moyenneJours(actes, VENTES_MINIMUM)
  return {
    mandatOffre: mandatOffre ?? DELAI_PAR_DEFAUT,
    mandatOffreMesure: mandatOffre !== null,
    offreActe: offreActe ?? DELAI_PAR_DEFAUT,
    offreActeMesure: offreActe !== null,
  }
}

/** Un encaissement attendu : signé (vente en cours ou acte signé) ou potentiel (mandat). */
export type Encaissement = {
  dossier: Dossier
  le: string
  montant: number
  certitude: 'signe' | 'potentiel'
  /** Vrai quand la date vient d'un délai moyen, faute de date prévue. */
  dateEstimee: boolean
}

/**
 * Les encaissements attendus, par date :
 *   - acte signé, honoraires pas encore encaissés : à l'encaissement prévu, sinon aujourd'hui ;
 *   - vente en cours : à l'encaissement prévu, sinon à la date d'acte prévue, sinon offre acceptée + délai offre → acte ;
 *     une date dépassée est ramenée à aujourd'hui ;
 *   - mandat du portefeuille : le plus tardif de (signature + délai mandat → offre) et
 *     d'aujourd'hui, plus le délai offre → acte ; montant pondéré par le taux mandats → ventes
 *     (sans taux, le portefeuille n'entre pas dans la projection).
 * Les dossiers sans montant sont écartés.
 */
export function encaissementsAttendus(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): Encaissement[] {
  const delais = delaisMesures(dossiers)
  const auPlusTot = (date: string) => (date < aujourdhui ? aujourdhui : date)
  const liste: Encaissement[] = []
  for (const vente of honorairesAEncaisser(dossiers).dossiers) {
    const montant = montantVente(vente)
    if (montant === null) continue
    const le = auPlusTot(vente.encaissementPrevuLe ?? aujourdhui)
    liste.push({ dossier: vente, le, montant, certitude: 'signe', dateEstimee: false })
  }
  for (const vente of honorairesEnAttente(dossiers).dossiers) {
    const montant = montantVente(vente)
    if (montant === null) continue
    const datePrevue = vente.encaissementPrevuLe ?? vente.prevuLe
    const prevu = datePrevue ?? ajouterJours(vente.le, delais.offreActe)
    liste.push({
      dossier: vente,
      le: auPlusTot(prevu),
      montant,
      certitude: 'signe',
      dateEstimee: datePrevue === null,
    })
  }
  const pf = portefeuille(dossiers, aujourdhui, objectif)
  if (pf.taux.valeur !== null) {
    const coefficient = ((pf.partMoyenne ?? 1) * pf.taux.valeur) / 100
    for (const mandat of pf.dossiers) {
      if (mandat.honoraires === null) continue
      const offre = auPlusTot(ajouterJours(mandat.le, delais.mandatOffre))
      liste.push({
        dossier: mandat,
        le: ajouterJours(offre, delais.offreActe),
        montant: Math.round(mandat.honoraires * coefficient),
        certitude: 'potentiel',
        dateEstimee: true,
      })
    }
  }
  return liste.sort((a, b) => a.le.localeCompare(b.le))
}

/** Ce qui est attendu d'ici une date : signé, potentiel, et les encaissements qui le font. */
export type Horizon = {
  mois: number
  jusquAu: string
  signe: number
  potentiel: number
  encaissements: Encaissement[]
}

/** Un mois de la projection (`AAAA-MM`). */
export type MoisProjection = { mois: string; signe: number; potentiel: number }

export type Projection = {
  horizons: Horizon[]
  mois: MoisProjection[]
  delais: Delais
}

/** Les horizons de la projection, en mois. */
export const HORIZONS = [3, 6] as const

export function projection(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): Projection {
  const attendus = encaissementsAttendus(dossiers, aujourdhui, objectif)
  const horizons = HORIZONS.map((mois) => {
    const jusquAu = ajouterMois(aujourdhui, mois)
    const encaissements = attendus.filter((e) => e.le <= jusquAu)
    const total = (certitude: Encaissement['certitude']) =>
      encaissements.filter((e) => e.certitude === certitude).reduce((s, e) => s + e.montant, 0)
    return { mois, jusquAu, signe: total('signe'), potentiel: total('potentiel'), encaissements }
  })
  // Les mois civils, du mois en cours à celui du dernier horizon.
  const fin = ajouterMois(aujourdhui, HORIZONS[HORIZONS.length - 1] ?? 6)
  const mois: MoisProjection[] = []
  for (let rang = 0; ; rang += 1) {
    const cle = ajouterMois(`${aujourdhui.slice(0, 7)}-01`, rang).slice(0, 7)
    if (cle > fin.slice(0, 7)) break
    const duMois = attendus.filter((e) => e.le.slice(0, 7) === cle && e.le <= fin)
    mois.push({
      mois: cle,
      signe: duMois.filter((e) => e.certitude === 'signe').reduce((s, e) => s + e.montant, 0),
      potentiel: duMois
        .filter((e) => e.certitude === 'potentiel')
        .reduce((s, e) => s + e.montant, 0),
    })
  }
  return { horizons, mois, delais: delaisMesures(dossiers) }
}

// ---------------------------------------------------------------------------
// Le volet entier
// ---------------------------------------------------------------------------

export type Revenu = {
  enAttente: Somme & { compromis: number }
  aEncaisser: Somme
  encaisse: Encaisse
  portefeuille: Portefeuille
  projection: Projection
}

export function calculerRevenu(
  dossiers: readonly Dossier[],
  aujourdhui: string,
  objectif: Objectif | null,
): Revenu {
  return {
    enAttente: honorairesEnAttente(dossiers),
    aEncaisser: honorairesAEncaisser(dossiers),
    encaisse: encaisseSurLAnnee(dossiers, aujourdhui, objectif),
    portefeuille: portefeuille(dossiers, aujourdhui, objectif),
    projection: projection(dossiers, aujourdhui, objectif),
  }
}
