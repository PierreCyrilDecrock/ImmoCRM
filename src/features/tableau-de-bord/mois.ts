import { ajouterMois } from '../../lib/dates'

/** Les graphiques mois par mois montrent une année au plus. */
export const MOIS_MONTRES = 12

/** `2027-06` : le mois d'un jour. */
export const moisDe = (jour: string) => jour.slice(0, 7)

/** Le mois `ecart` mois plus tard (ou plus tôt, si négatif). */
export const decalerMois = (mois: string, ecart: number) => moisDe(ajouterMois(`${mois}-01`, ecart))

/** Les mois du premier au dernier compris, les douze derniers au plus. */
export function moisJusqua(premier: string, dernier: string): string[] {
  const mois: string[] = []
  for (let m = dernier; m >= premier && mois.length < MOIS_MONTRES; m = decalerMois(m, -1)) {
    mois.unshift(m)
  }
  return mois
}

const COURT = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })
const LONG = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const debut = (mois: string) => new Date(`${mois}-01T00:00:00Z`)

/** « déc. », « janv. » */
export const moisCourt = (mois: string) => COURT.format(debut(mois))

/** « décembre 2026 » */
export const moisLong = (mois: string) => LONG.format(debut(mois))
