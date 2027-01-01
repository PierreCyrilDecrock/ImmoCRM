import { formaterDate, formaterJourMois } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import type { LigneHistorique } from './historique'
import { DEBUT_HISTORIQUE } from './lecture'
import { lignesDuChamp } from './passages'
import { fois, type ChangementDate } from './suites'

const montant = (valeur: unknown) => (typeof valeur === 'number' ? valeur : null)

const ecartPrix = (ecart: number) => `${ecart > 0 ? '+' : '−'} ${formaterPrix(Math.abs(ecart))}`

/**
 * Les baisses de prix d'une annonce de pige (étape J.9, ligne 31) : « Prix baissé 2 fois :
 * − 20 000 € depuis le 2 mars », et chaque prix, le plus récent d'abord. `null` tant que le
 * prix n'a pas baissé. Une hausse se lit dans la suite, sans compter.
 */
export function baissesAnnonce(
  lignes: readonly Pick<
    LigneHistorique,
    'champ' | 'ancienne' | 'nouvelle' | 'change_le' | 'jour'
  >[],
  aujourdhui: string,
  debutHistorique = DEBUT_HISTORIQUE,
): { resume: string; suite: ChangementDate[] } | null {
  const notes = lignesDuChamp(lignes, 'prix')
  const premiere = notes[0]
  if (premiere === undefined) return null
  // Le prix de départ : noté à la création de l'annonce, sinon celui d'avant l'historique.
  const avant = montant(premiere.ancienne)
  const complet = avant === null
  const depart = avant ?? montant(premiere.nouvelle)
  if (depart === null) return null

  const suite: ChangementDate[] = [
    {
      jour: complet ? premiere.jour : null,
      texte: complet ? 'Prix de départ' : 'Prix connu',
      valeur: formaterPrix(depart),
    },
  ]
  const baisses: { jour: string; ecart: number }[] = []
  let connu = depart
  for (const { nouvelle, jour } of complet ? notes.slice(1) : notes) {
    const prix = montant(nouvelle)
    if (prix === null) {
      suite.push({ jour, texte: 'Prix effacé' })
      continue
    }
    const ecart = prix - connu
    connu = prix
    if (ecart === 0) {
      suite.push({ jour, texte: 'Même prix', valeur: formaterPrix(prix) })
      continue
    }
    if (ecart < 0) baisses.push({ jour, ecart })
    suite.push({
      jour,
      texte: ecart < 0 ? 'Baisse' : 'Hausse',
      valeur: formaterPrix(prix),
      sousValeur: ecartPrix(ecart),
    })
  }
  const derniere = baisses.at(-1)
  if (derniere === undefined) return null

  const depuis = complet
    ? formaterJourMois(premiere.jour, aujourdhui)
    : formaterDate(debutHistorique)
  const total = connu - depart
  const resume =
    baisses.length === 1
      ? `Prix baissé de ${formaterPrix(-derniere.ecart)} le ${formaterJourMois(derniere.jour, aujourdhui)}`
      : // Une hausse a tout rattrapé : le total n'aurait pas de sens.
        `Prix baissé ${fois(baisses.length)}${total < 0 ? ` : ${ecartPrix(total)}` : ''} depuis le ${depuis}`
  return { resume, suite: suite.reverse() }
}
