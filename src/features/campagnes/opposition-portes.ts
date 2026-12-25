import type { SupabaseClient } from '@supabase/supabase-js'
import { listerPage, type Resultat } from '../../lib/donnees'
import { normaliserRecherche } from '../../lib/recherche'
import { nomComplet, type Contact } from '../contacts/contacts'
import { nettoyerNumero } from './campagnes'

/**
 * Le porte-à-porte et les oppositions au démarchage : avant de sonner, le mode terrain signale
 * la personne qui s'y oppose, qu'elle soit propriétaire d'un bien de la rue ou que sa fiche
 * porte cette adresse.
 */

type Opposee = Pick<
  Contact,
  'id' | 'type' | 'civilite' | 'prenom' | 'nom' | 'raison_sociale' | 'adresse' | 'ville'
>

type Lien = { bien_id: string; contact_id: string }

type BienSitue = { id: string; zone_id: string | null; adresse: string }

export type OppositionsRue = {
  opposes: readonly Opposee[]
  liens: readonly Lien[]
  biens: readonly BienSitue[]
}

const simplifier = (texte: string) =>
  normaliserRecherche(texte.replace(/[,.]/g, ' ').replace(/\s+/g, ' '))

/** « 11 bis Rue des Essais » : le numéro, puis le reste ; `null` sans numéro. */
function decouper(adresse: string): { numero: string; voie: string } | null {
  const morceaux =
    /^\s*(\d+(?:[-/]\d+)?)\s*(bis|ter|quater|quinquies|[a-z](?![a-z]))?[\s,]+(.*)$/i.exec(adresse)
  if (morceaux === null) return null
  return {
    numero: nettoyerNumero(`${morceaux[1] ?? ''}${morceaux[2] ?? ''}`),
    voie: simplifier(morceaux[3] ?? ''),
  }
}

/** Les noms des personnes opposées au démarchage, par numéro de porte de la rue. */
export function oppositionsParNumero(
  rue: { id: string; nom: string; commune: string },
  { opposes, liens, biens }: OppositionsRue,
): Map<string, string[]> {
  const trouvees = new Map<string, Set<string>>()
  const noter = (numero: string, id: string) =>
    trouvees.set(numero, (trouvees.get(numero) ?? new Set()).add(id))
  const nomRue = simplifier(rue.nom)
  const commune = simplifier(rue.commune)
  const parBien = new Map(biens.filter((b) => b.zone_id === rue.id).map((b) => [b.id, b]))

  for (const lien of liens) {
    const bien = parBien.get(lien.bien_id)
    const adresse = bien === undefined ? null : decouper(bien.adresse)
    if (adresse !== null) noter(adresse.numero, lien.contact_id)
  }
  for (const personne of opposes) {
    const adresse = decouper(personne.adresse)
    const ville = simplifier(personne.ville)
    if (adresse === null || adresse.voie !== nomRue) continue
    if (ville !== '' && commune !== '' && ville !== commune) continue
    noter(adresse.numero, personne.id)
  }

  const noms = new Map(opposes.map((p) => [p.id, nomComplet(p)]))
  return new Map(
    [...trouvees].map(([numero, ids]) => [
      numero,
      [...ids].map((id) => noms.get(id)).filter((n): n is string => n !== undefined),
    ]),
  )
}

/** Au plus autant de personnes opposées lues d'un coup. */
const OPPOSES_MAX = 2000
/** Les filtres « parmi » partent par paquets : l'adresse de la demande reste courte. */
const PAQUET = 100

function paquets<T>(liste: readonly T[]): T[][] {
  const resultat: T[][] = []
  for (let i = 0; i < liste.length; i += PAQUET) resultat.push(liste.slice(i, i + PAQUET))
  return resultat
}

/**
 * Ce qu'il faut pour signaler les oppositions d'une rue : les personnes opposées (archivées
 * comprises : elles le restent), leurs biens et, parmi eux, ceux de la rue.
 */
export async function lireOppositionsRue(
  client: SupabaseClient,
  rueId: string,
): Promise<Resultat<OppositionsRue>> {
  const opposes = await listerPage(client, 'contacts', {
    archives: 'avec',
    filtres: [{ colonne: 'opposition_demarchage', genre: 'egal', valeur: 'true' }],
    tri: [{ colonne: 'id' }],
    debut: 0,
    taille: OPPOSES_MAX,
  })
  if (!opposes.ok) return opposes
  const liens: Lien[] = []
  for (const ids of paquets(opposes.donnees.lignes.map((c) => c.id))) {
    const lus = await listerPage(client, 'biens_proprietaires', {
      filtres: [{ colonne: 'contact_id', genre: 'parmi', valeur: ids }],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: 1000,
    })
    if (!lus.ok) return lus
    liens.push(...lus.donnees.lignes)
  }
  const biens: BienSitue[] = []
  for (const ids of paquets([...new Set(liens.map((l) => l.bien_id))])) {
    const lus = await listerPage(client, 'biens', {
      filtres: [
        { colonne: 'id', genre: 'parmi', valeur: ids },
        { colonne: 'zone_id', genre: 'egal', valeur: rueId },
      ],
      tri: [{ colonne: 'id' }],
      debut: 0,
      taille: PAQUET,
    })
    if (!lus.ok) return lus
    biens.push(...lus.donnees.lignes)
  }
  return { ok: true, donnees: { opposes: opposes.donnees.lignes, liens, biens } }
}
