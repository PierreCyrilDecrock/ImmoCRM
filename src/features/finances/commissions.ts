import { montantEncaisse, montantVente, type Dossier } from '../tableau-de-bord/pilotage'

/**
 * Le suivi des commissions (étape 4.4), calculé à partir des ventes que renvoie
 * `pilotage_dossiers` : pour chaque vente, les honoraires prévus, la part du mandataire, la
 * date d'encaissement prévue et réelle, le montant réellement encaissé et l'écart. Fonctions
 * pures. La facturation reste hors périmètre : rien n'est émis, on constate.
 *
 * Montant prévu : la part du mandataire, sinon les honoraires (`montantVente`).
 * Montant encaissé : le montant réellement reçu, sinon le montant prévu (`montantEncaisse`).
 * Date prévue : l'encaissement prévu, sinon l'acte signé, sinon l'acte prévu.
 */

export type Commission = {
  vente: Dossier
  /** Ce qui doit revenir au mandataire ; `null` si les honoraires ne sont pas saisis. */
  prevu: number | null
  /** Jour prévu de l'encaissement ; `null` tant qu'aucune date n'est connue. */
  prevuLe: string | null
  /** Ce qui a été encaissé ; `null` tant que rien ne l'est. */
  encaisse: number | null
  encaisseLe: string | null
  /** Encaissé moins prévu, pour une vente encaissée dont les deux sont connus. */
  ecart: number | null
}

/** Le mois (`AAAA-MM`) d'une date, ou `null`. */
function moisDe(date: string | null): string | null {
  return date === null ? null : date.slice(0, 7)
}

export function commissionDe(vente: Dossier): Commission {
  const prevu = montantVente(vente)
  const encaisse = vente.encaisseLe === null ? null : montantEncaisse(vente)
  return {
    vente,
    prevu,
    prevuLe: vente.encaissementPrevuLe ?? vente.finLe ?? vente.prevuLe,
    encaisse,
    encaisseLe: vente.encaisseLe,
    ecart: encaisse === null || prevu === null ? null : encaisse - prevu,
  }
}

/**
 * Les commissions d'une année : les ventes non annulées encaissées dans l'année, ou dont
 * l'encaissement est prévu dans l'année sans l'être encore. Une vente en cours sans date
 * prévue compte dans l'année en cours (`anneeEnCours`). Triées par date (réelle, sinon
 * prévue), les dates inconnues à la fin.
 */
export function commissionsDeLAnnee(
  dossiers: readonly Dossier[],
  annee: number,
  anneeEnCours: number,
): Commission[] {
  const debut = `${annee}-`
  return dossiers
    .filter((d) => d.genre === 'vente' && d.etat !== 'annulee')
    .map(commissionDe)
    .filter((c) => {
      if (c.encaisseLe !== null) return c.encaisseLe.startsWith(debut)
      if (c.prevuLe !== null) return c.prevuLe.startsWith(debut)
      return annee === anneeEnCours
    })
    .sort((a, b) => {
      const da = a.encaisseLe ?? a.prevuLe
      const db = b.encaisseLe ?? b.prevuLe
      if (da === null) return db === null ? 0 : 1
      if (db === null) return -1
      return da.localeCompare(db)
    })
}

/** Les totaux d'une liste de commissions. */
export type TotauxCommissions = {
  /** Tout ce qui est prévu (encaissé ou non). */
  prevu: number
  encaisse: number
  /** Prévu et pas encore encaissé. */
  reste: number
  /** Somme des écarts des ventes encaissées. */
  ecart: number
  /** Ventes dont les honoraires ne sont pas saisis. */
  sansMontant: number
}

export function totauxCommissions(commissions: readonly Commission[]): TotauxCommissions {
  const totaux = { prevu: 0, encaisse: 0, reste: 0, ecart: 0, sansMontant: 0 }
  for (const c of commissions) {
    if (c.prevu === null && c.encaisse === null) totaux.sansMontant += 1
    totaux.prevu += c.prevu ?? 0
    totaux.encaisse += c.encaisse ?? 0
    if (c.encaisseLe === null) totaux.reste += c.prevu ?? 0
    totaux.ecart += c.ecart ?? 0
  }
  return totaux
}

/** Un mois de l'année : ce qui était prévu ce mois-là, et ce qui a été encaissé. */
export type MoisCommissions = { mois: string; prevu: number; encaisse: number }

/**
 * Les douze mois d'une année. Une vente compte dans le « prévu » du mois de sa date prévue
 * (sinon de son encaissement), et dans l'« encaissé » du mois de son encaissement.
 */
export function commissionsParMois(
  commissions: readonly Commission[],
  annee: number,
): MoisCommissions[] {
  const mois = moisDeLAnnee(annee).map((cle) => ({ mois: cle, prevu: 0, encaisse: 0 }))
  for (const c of commissions) {
    const prevu = mois.find((m) => m.mois === moisDe(c.prevuLe ?? c.encaisseLe))
    if (prevu !== undefined) prevu.prevu += c.prevu ?? 0
    const encaisse = mois.find((m) => m.mois === moisDe(c.encaisseLe))
    if (encaisse !== undefined) encaisse.encaisse += c.encaisse ?? 0
  }
  return mois
}

/** Les douze mois d'une année, `AAAA-MM`. */
export function moisDeLAnnee(annee: number): string[] {
  return Array.from({ length: 12 }, (_, rang) => `${annee}-${String(rang + 1).padStart(2, '0')}`)
}

const NOMS_MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' })
const NOMS_MOIS_COURTS = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })

/** Le nom d'un mois (`AAAA-MM`) : « janvier », ou « janv. » en court. */
export function nomMois(mois: string, court = false): string {
  const date = new Date(`${mois}-01T00:00:00Z`)
  return (court ? NOMS_MOIS_COURTS : NOMS_MOIS).format(date)
}
