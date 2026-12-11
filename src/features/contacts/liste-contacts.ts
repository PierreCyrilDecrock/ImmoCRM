/**
 * Repères de A à Z dans la liste des contacts (étape G.7, proposition 15 de la revue n° 3) :
 * une lettre au-dessus de chaque groupe, et l'index des lettres présentes sur le bord droit.
 * Fonctions pures, testées ; la lecture est dans `lecture-contacts.ts`.
 *
 * La liste est triée par la base sur `nom_tri` (« nom prénom » ou raison sociale, en
 * minuscules et sans accent) : la lettre d'un contact est la première de ce nom de
 * classement, en capitale. « Émilie » est donc rangée sous « E », comme le tri le fait déjà.
 */

/** Le groupe des noms qui ne commencent pas par une lettre (un chiffre, un signe). */
export const LETTRE_AUTRE = '#'

/** Les lettres de l'index, dans l'ordre du tri (les chiffres passent avant le « a »). */
export const LETTRES: readonly string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** La lettre d'un nom de classement : « M » pour « martin camille », « # » pour « 2b immo ». */
export function lettreDuNom(nomTri: string): string {
  const premiere = nomTri.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase()
  return LETTRES.includes(premiere) ? premiere : LETTRE_AUTRE
}

/** Ce que les lecteurs d'écran disent d'une lettre (« # » n'en dit rien d'utile). */
export function lettreLue(lettre: string): string {
  return lettre === LETTRE_AUTRE ? 'Chiffres et autres signes' : lettre
}

export type GroupeLettre<L> = { lettre: string; lignes: L[] }

/**
 * Les lignes lues, en groupes d'une même lettre, dans l'ordre de la liste. Une lettre qui
 * reviendrait plus loin (un tri inattendu) forme un nouveau groupe plutôt que de déplacer
 * des lignes : l'ordre de la base est gardé.
 */
export function groupesParLettre<L extends { nom_tri: string }>(
  lignes: readonly L[],
): GroupeLettre<L>[] {
  const groupes: GroupeLettre<L>[] = []
  for (const ligne of lignes) {
    const lettre = lettreDuNom(ligne.nom_tri)
    const dernier = groupes.at(-1)
    if (dernier !== undefined && dernier.lettre === lettre) dernier.lignes.push(ligne)
    else groupes.push({ lettre, lignes: [ligne] })
  }
  return groupes
}

/** Une lettre de l'index : le rang (0 pour la première ligne) où commencent ses noms. */
export type EntreeIndex = { lettre: string; rang: number }

/**
 * L'index des lettres présentes, d'après le rang où commence chaque lettre (`debuts` : pour
 * « M », le nombre de noms classés avant « m », c'est-à-dire le total moins ceux qui viennent
 * à partir de « m »). Une lettre est présente si la suivante commence plus loin. Le groupe
 * « # » (chiffres) est en tête, s'il existe des noms avant le « a ».
 */
export function indexDesLettres(total: number, debuts: ReadonlyMap<string, number>): EntreeIndex[] {
  const bornes: EntreeIndex[] = [
    { lettre: LETTRE_AUTRE, rang: 0 },
    ...LETTRES.map((lettre) => ({ lettre, rang: debuts.get(lettre) ?? total })),
  ]
  return bornes.filter((borne, position) => {
    const fin = bornes[position + 1]?.rang ?? total
    return fin > borne.rang && borne.rang < total
  })
}

/** L'index d'une liste toute lue : la première ligne de chaque lettre, sans lecture de plus. */
export function indexDesLignes(lignes: readonly { nom_tri: string }[]): EntreeIndex[] {
  const entrees: EntreeIndex[] = []
  lignes.forEach((ligne, rang) => {
    const lettre = lettreDuNom(ligne.nom_tri)
    if (!entrees.some((entree) => entree.lettre === lettre)) entrees.push({ lettre, rang })
  })
  return entrees
}

/**
 * La lettre de l'index sous le pouce, d'après sa position dans la colonne (0 en haut, 1 en
 * bas) : pour glisser le long de l'index sans viser chaque lettre.
 */
export function lettreSousLePouce(
  entrees: readonly EntreeIndex[],
  position: number,
): EntreeIndex | null {
  if (entrees.length === 0) return null
  const borne = Math.min(Math.max(position, 0), 0.999999)
  return entrees[Math.floor(borne * entrees.length)] ?? null
}

/** L'identifiant de l'ancre d'une lettre dans la page. */
export function ancreLettre(lettre: string): string {
  return lettre === LETTRE_AUTRE ? 'contacts-lettre-autre' : `contacts-lettre-${lettre}`
}
