import type { SupabaseClient } from '@supabase/supabase-js'
import { listerColonnes, type Resultat } from '../../lib/donnees'
import { adresseBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import {
  calculerParcours,
  type Cote,
  type LigneParcours,
  type Parcours,
  type ProjetParcours,
} from './parcours-projets'

/**
 * Lire le parcours des projets (étape J.10) : quelques colonnes de chaque projet et ses
 * changements d'étape et d'état. Aucun texte ni aucun nom : ceux des projets affichés se
 * lisent à part (`lireNomsProjets`).
 */

const COLONNES = ['id', 'etape', 'etape_le', 'etat', 'contact_id'] as const

async function lireProjets(
  client: SupabaseClient,
  cote: Cote,
): Promise<Resultat<ProjetParcours[]>> {
  const tri = [{ colonne: 'id' }] as const
  if (cote === 'vendeurs') {
    return listerColonnes(client, 'projets_vendeurs', [...COLONNES, 'bien_id'], { tri })
  }
  const lus = await listerColonnes(client, 'projets_acquereurs', COLONNES, { tri })
  return lus.ok
    ? { ok: true, donnees: lus.donnees.map((projet) => ({ ...projet, bien_id: null })) }
    : lus
}

export async function lireParcours(
  client: SupabaseClient,
  cote: Cote,
  aujourdhui: string,
): Promise<Resultat<Parcours>> {
  const [projets, lignes] = await Promise.all([
    lireProjets(client, cote),
    listerColonnes(
      client,
      'historique',
      ['objet_id', 'champ', 'ancienne', 'nouvelle', 'change_le', 'jour'],
      {
        filtres: [
          { colonne: 'objet', genre: 'egal', valeur: `projets_${cote}` },
          { colonne: 'champ', genre: 'parmi', valeur: ['etape', 'sortie'] },
        ],
        tri: [{ colonne: 'change_le' }, { colonne: 'id' }],
      },
    ),
  ])
  if (!projets.ok) return projets
  if (!lignes.ok) return lignes
  const changements: LigneParcours[] = lignes.donnees
  return {
    ok: true,
    donnees: calculerParcours(cote, projets.donnees, changements, aujourdhui),
  }
}

export type NomProjet = { titre: string; personne: string | null }

/** Identifiants demandés à la fois : une adresse trop longue serait refusée. */
const PAR_DEMANDE = 100

async function parPaquets<D>(
  ids: readonly (string | null)[],
  lire: (paquet: string[]) => Promise<Resultat<D[]>>,
): Promise<D[]> {
  const uniques = [...new Set(ids.filter((id) => id !== null))]
  const paquets = Array.from({ length: Math.ceil(uniques.length / PAR_DEMANDE) }, (_, rang) =>
    uniques.slice(rang * PAR_DEMANDE, (rang + 1) * PAR_DEMANDE),
  )
  const lus = await Promise.all(paquets.map(lire))
  // Un nom illisible n'empêche pas la liste : la ligne dit « Projet sans nom ».
  return lus.flatMap((resultat) => (resultat.ok ? resultat.donnees : []))
}

/** Le nom de chaque projet : l'adresse du bien et le vendeur, ou l'acquéreur. */
export async function lireNomsProjets(
  client: SupabaseClient,
  projets: readonly Pick<ProjetParcours, 'id' | 'contact_id' | 'bien_id'>[],
): Promise<Map<string, NomProjet>> {
  const [contacts, biens] = await Promise.all([
    parPaquets(
      projets.map(({ contact_id }) => contact_id),
      (ids) =>
        listerColonnes(
          client,
          'contacts',
          ['id', 'type', 'civilite', 'raison_sociale', 'prenom', 'nom'],
          {
            archives: 'avec',
            filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids }],
            tri: [{ colonne: 'id' }],
          },
        ),
    ),
    parPaquets(
      projets.map(({ bien_id }) => bien_id),
      (ids) =>
        listerColonnes(client, 'biens', ['id', 'adresse', 'complement', 'code_postal', 'ville'], {
          archives: 'avec',
          filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids }],
          tri: [{ colonne: 'id' }],
        }),
    ),
  ])
  const personnes = new Map(contacts.map((contact) => [contact.id, nomComplet(contact)]))
  const adresses = new Map(biens.map((bien) => [bien.id, adresseBien(bien)]))
  return new Map(
    projets.map((projet) => {
      const personne = personnes.get(projet.contact_id ?? '') || null
      const adresse = adresses.get(projet.bien_id ?? '') || null
      return [projet.id, { titre: adresse ?? personne ?? 'Projet sans nom', personne }]
    }),
  )
}
