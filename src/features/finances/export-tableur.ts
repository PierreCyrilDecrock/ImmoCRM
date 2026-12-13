import { titreDossier } from '../tableau-de-bord/pilotage'
import type { Commission } from './commissions'
import { libelleCategorie, type Depense } from './depenses'
import { sommeKilometres } from './montants'
import type { Trajet } from './trajets'

/**
 * L'export pour le comptable (étape 4.4) : un fichier CSV que tout tableur ouvre (Excel,
 * LibreOffice, Numbers, Google Sheets). Une ligne par encaissement, dépense ou trajet de
 * l'année, par date, puis une ligne de total. Réglages pour un tableur réglé en français :
 * séparateur « ; », virgule décimale, dates JJ/MM/AAAA, marque UTF-8 en tête (ajoutée au
 * téléchargement) pour les accents. Fonction pure.
 */

export const COLONNES_TABLEUR = [
  'Date',
  'Nature',
  'Catégorie',
  'Libellé',
  'Encaissé (€)',
  'Dépense (€)',
  'Kilomètres',
  'Justificatif',
] as const

/**
 * Une cellule : entre guillemets si elle contient « ; », un guillemet ou un retour à la
 * ligne. Un texte qui commence par =, +, - ou @ est précédé d'une apostrophe : le tableur ne
 * doit jamais le prendre pour une formule.
 */
export function celluleTableur(valeur: string): string {
  const texte = /^[=+\-@\t\r]/.test(valeur) ? `'${valeur}` : valeur
  return /[;"\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte
}

/** Un montant en centimes, à la française, sans séparateur de milliers : « 1234,50 ». */
export function montantTableur(centimes: number): string {
  const signe = centimes < 0 ? '-' : ''
  const absolu = Math.abs(centimes)
  return `${signe}${Math.trunc(absolu / 100)},${String(absolu % 100).padStart(2, '0')}`
}

/** Des kilomètres au dixième : « 23,4 ». */
export function kilometresTableur(km: number): string {
  return String(Math.round(km * 10) / 10).replace('.', ',')
}

/** Une date `AAAA-MM-JJ` écrite JJ/MM/AAAA. */
export function dateTableur(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
}

type LigneExport = { date: string; cellules: string[] }

export function tableurAnnee(
  annee: number,
  commissions: readonly Commission[],
  depenses: readonly Pick<
    Depense,
    'depense_le' | 'categorie' | 'montant' | 'note' | 'justificatif'
  >[],
  trajets: readonly Pick<Trajet, 'trajet_le' | 'motif' | 'distance' | 'tache_id'>[],
): string {
  const debut = `${annee}-`
  const lignes: LigneExport[] = []
  let encaisse = 0
  let frais = 0
  for (const c of commissions) {
    if (c.encaisseLe === null || !c.encaisseLe.startsWith(debut) || c.encaisse === null) continue
    encaisse += c.encaisse * 100
    const personne = c.vente.personne === null ? '' : ` (${c.vente.personne})`
    const prevu =
      c.prevu === null || c.ecart === 0 ? '' : ` — prévu ${montantTableur(c.prevu * 100)} €`
    lignes.push({
      date: c.encaisseLe,
      cellules: [
        dateTableur(c.encaisseLe),
        'Honoraires encaissés',
        'Commission',
        `Vente ${titreDossier(c.vente)}${personne}${prevu}`,
        montantTableur(c.encaisse * 100),
        '',
        '',
        '',
      ],
    })
  }
  for (const d of depenses) {
    if (!d.depense_le.startsWith(debut)) continue
    frais += d.montant
    lignes.push({
      date: d.depense_le,
      cellules: [
        dateTableur(d.depense_le),
        'Dépense',
        libelleCategorie(d.categorie),
        d.note,
        '',
        montantTableur(d.montant),
        '',
        d.justificatif === null ? 'non' : 'photo',
      ],
    })
  }
  const distances: number[] = []
  for (const t of trajets) {
    if (!t.trajet_le.startsWith(debut)) continue
    distances.push(t.distance)
    lignes.push({
      date: t.trajet_le,
      cellules: [
        dateTableur(t.trajet_le),
        'Trajet',
        t.tache_id === null ? 'Déplacement' : 'Rendez-vous',
        t.motif,
        '',
        '',
        kilometresTableur(t.distance),
        '',
      ],
    })
  }
  // Par date ; à date égale, l'ordre d'arrivée (encaissements, dépenses, trajets).
  const triees = lignes
    .map((ligne, rang) => ({ ligne, rang }))
    .sort((a, b) => a.ligne.date.localeCompare(b.ligne.date) || a.rang - b.rang)
    .map(({ ligne }) => ligne.cellules)
  const total = [
    `Total ${annee}`,
    '',
    '',
    'Suivi indicatif, pas une comptabilité',
    montantTableur(encaisse),
    montantTableur(frais),
    kilometresTableur(sommeKilometres(distances)),
    '',
  ]
  return [[...COLONNES_TABLEUR], ...triees, total]
    .map((cellules) => cellules.map(celluleTableur).join(';'))
    .join('\r\n')
    .concat('\r\n')
}

/** Le nom du fichier : « immocrm-commissions-frais-2026.csv ». */
export function nomFichierTableur(annee: number): string {
  return `immocrm-commissions-frais-${annee}.csv`
}
