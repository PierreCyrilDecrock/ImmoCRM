import { lireNombre } from '../../lib/nombres'

/**
 * Montants en centimes et distances en kilomètres, pour le suivi des frais (étape 4.4). Une
 * dépense se compte au centime près (un ticket de 12,50 €) : elle est enregistrée en
 * centimes, nombre entier, pour que les totaux tombent juste.
 */

/** Plus grosse dépense acceptée : un million d'euros, en centimes (la base le vérifie aussi). */
export const CENTIMES_MAX = 100_000_000

/** Plus long trajet accepté, en kilomètres (la base le vérifie aussi). */
export const KILOMETRES_MAX = 5000

/** Lit un montant saisi en euros (« 12,50 », « 45 € ») et le rend en centimes. */
export function lireCentimes(saisie: string): number | null | 'invalide' {
  const euros = lireNombre(saisie, 2)
  if (euros === null || euros === 'invalide') return euros
  const centimes = Math.round(euros * 100)
  return centimes < 1 || centimes > CENTIMES_MAX ? 'invalide' : centimes
}

/** Un montant en centimes, remis en euros pour un champ de saisie : « 12,5 » → « 12,50 ». */
export function centimesEnSaisie(centimes: number): string {
  const euros = Math.trunc(centimes / 100)
  const reste = centimes % 100
  return reste === 0 ? String(euros) : `${euros},${String(reste).padStart(2, '0')}`
}

const EUROS = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Écrit un montant en centimes, à la française : « 1 234,50 € ». */
export function formaterCentimes(centimes: number): string {
  return EUROS.format(centimes / 100)
}

/** Lit une distance en kilomètres, au dixième (« 23,4 », « 12 km »). */
export function lireKilometres(saisie: string): number | null | 'invalide' {
  const texte = saisie.trim().replace(/\s*km$/i, '')
  const km = lireNombre(texte, 1)
  if (km === null || km === 'invalide') return km
  return km <= 0 || km > KILOMETRES_MAX ? 'invalide' : km
}

const KM = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** Écrit une distance : « 1 234,5 km ». */
export function formaterKilometres(km: number): string {
  return `${KM.format(km)}\u00a0km`
}

/** Additionne des kilomètres au dixième, sans les erreurs d'arrondi des nombres à virgule. */
export function sommeKilometres(distances: readonly number[]): number {
  return distances.reduce((total, km) => total + Math.round(km * 10), 0) / 10
}
