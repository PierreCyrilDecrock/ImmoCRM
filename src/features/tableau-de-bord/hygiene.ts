import type { SupabaseClient } from '@supabase/supabase-js'
import { ajouterJours } from '../../lib/dates'
import { appeler, compter, type Resultat } from '../../lib/donnees'

/**
 * Le volet Hygiène du tableau de bord (étape 3.4) : trois compteurs qui doivent tendre vers
 * zéro, chacun menant à sa liste. Contacts sans prochaine action (la vue de la page Contacts),
 * tâches en retard (l'onglet de la page Tâches), vendeurs sans compte rendu récent (mandats
 * actifs sans compte rendu depuis 15 jours, fonction `vendeurs_sans_compte_rendu`).
 */

/** Délai entre deux comptes rendus au vendeur (le rythme fixé à l'étape 2.2). */
export const JOURS_COMPTE_RENDU = 15

export type VendeurSansCompteRendu = {
  mandatId: string
  bienId: string | null
  titre: string
  contactId: string | null
  vendeur: string | null
  /** Dernier compte rendu envoyé, ou à défaut début du mandat. */
  dernierLe: string
}

export type CleHygiene = 'sans_action' | 'en_retard' | 'vendeurs'

/** La liste qui ramène chaque compteur à zéro (règle 9 : un compteur mène à ce qu'il compte). */
export const LISTES_HYGIENE: Record<CleHygiene, string> = {
  sans_action: '/contacts?onglet=sans_action',
  en_retard: '/taches?vue=en_retard',
  vendeurs: '/tableau-de-bord/vendeurs-sans-compte-rendu',
}

export type CompteurHygiene = {
  cle: CleHygiene
  libelle: string
  /** `null` : le nombre n'a pas pu être lu. */
  nombre: number | null
  /** Ce qu'il faut faire pour ramener le compteur à zéro. */
  geste: string
}

export type Hygiene = {
  compteurs: CompteurHygiene[]
  vendeurs: VendeurSansCompteRendu[]
}

/** Construit les trois compteurs, dans l'ordre du cadrage. */
export function compteursHygiene(nombres: {
  sansAction: number | null
  enRetard: number | null
  vendeurs: number | null
}): CompteurHygiene[] {
  return [
    {
      cle: 'sans_action',
      libelle: 'Contacts sans prochaine action',
      nombre: nombres.sansAction,
      geste: 'Prévoir une relance, ou confirmer qu’il n’y a rien à faire.',
    },
    {
      cle: 'en_retard',
      libelle: 'Tâches en retard',
      nombre: nombres.enRetard,
      geste: 'Faire, reporter ou annuler chacune.',
    },
    {
      cle: 'vendeurs',
      libelle: 'Vendeurs sans compte rendu récent',
      nombre: nombres.vendeurs,
      geste: `Envoyer le compte rendu des ${JOURS_COMPTE_RENDU} derniers jours.`,
    },
  ]
}

/** « Tout est à jour » quand les trois compteurs sont lus et à zéro. */
export function hygieneParfaite(compteurs: readonly CompteurHygiene[]): boolean {
  return compteurs.every((c) => c.nombre === 0)
}

/** Somme des compteurs lus. */
export function totalHygiene(compteurs: readonly CompteurHygiene[]): number {
  return compteurs.reduce((total, c) => total + (c.nombre ?? 0), 0)
}

/** Les trois nombres seuls, pour les garder (photo, revue) ; `null` si l'un n'a pas été lu. */
export function nombresHygiene(
  compteurs: readonly CompteurHygiene[],
): Record<CleHygiene, number> | null {
  const nombre = (cle: CleHygiene) => compteurs.find((c) => c.cle === cle)?.nombre ?? null
  const sansAction = nombre('sans_action')
  const enRetard = nombre('en_retard')
  const vendeurs = nombre('vendeurs')
  if (sansAction === null || enRetard === null || vendeurs === null) return null
  return { sans_action: sansAction, en_retard: enRetard, vendeurs }
}

type LigneVendeur = {
  mandat_id: string
  bien_id: string | null
  titre: string | null
  contact_id: string | null
  vendeur: string | null
  dernier_le: string
}

function lireVendeur(l: LigneVendeur): VendeurSansCompteRendu {
  return {
    mandatId: l.mandat_id,
    bienId: l.bien_id,
    titre: l.titre === null || l.titre === '' ? 'Bien sans adresse' : l.titre,
    contactId: l.contact_id,
    vendeur: l.vendeur === '' ? null : l.vendeur,
    dernierLe: l.dernier_le,
  }
}

/** Les mandats actifs sans compte rendu récent, le plus ancien d'abord. */
export async function lireVendeursSansCompteRendu(
  client: SupabaseClient,
): Promise<Resultat<VendeurSansCompteRendu[]>> {
  const resultat = await appeler(client, 'vendeurs_sans_compte_rendu', {
    p_jours: JOURS_COMPTE_RENDU,
  })
  if (!resultat.ok) return resultat
  // Les types générés disent chaque colonne remplie ; la base peut en laisser vides.
  const lignes: LigneVendeur[] = resultat.donnees
  return { ok: true, donnees: lignes.map(lireVendeur) }
}

/** Lit les trois compteurs en parallèle ; un compteur illisible vaut `null`, les autres restent. */
export async function lireHygiene(
  client: SupabaseClient,
  aujourdhui: string,
): Promise<Resultat<Hygiene>> {
  const [sansAction, enRetard, vendeurs] = await Promise.all([
    compter(client, 'contacts', { filtres: [{ colonne: 'prochaine_action_le', genre: 'vide' }] }),
    compter(client, 'taches', {
      filtres: [
        { colonne: 'etat', genre: 'egal', valeur: 'a_faire' },
        { colonne: 'echeance', genre: 'max', valeur: ajouterJours(aujourdhui, -1) },
      ],
    }),
    lireVendeursSansCompteRendu(client),
  ])
  if (!sansAction.ok && !enRetard.ok && !vendeurs.ok) return sansAction
  return {
    ok: true,
    donnees: {
      compteurs: compteursHygiene({
        sansAction: sansAction.ok ? sansAction.donnees : null,
        enRetard: enRetard.ok ? enRetard.donnees : null,
        vendeurs: vendeurs.ok ? vendeurs.donnees.length : null,
      }),
      vendeurs: vendeurs.ok ? vendeurs.donnees : [],
    },
  }
}
