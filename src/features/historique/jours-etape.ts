import type { SupabaseClient } from '@supabase/supabase-js'
import type { LigneHistorique } from './historique'
import { lireHistorique } from './lecture'
import type { ProjetSuivi } from './passages'
import { vieProjet } from './vie'

/** Projets demandés à la fois : une adresse trop longue serait refusée. */
const PAR_DEMANDE = 100

/**
 * Les jours passés dans l'étape en cours, pauses déduites, pour les seuls projets dont l'étape a
 * été coupée (sortie du pipeline puis reprise, retour en arrière). Les autres n'y sont pas : leur
 * date d'entrée dans l'étape suffit. Un historique illisible n'empêche pas d'afficher les
 * projets : on compte alors depuis l'entrée dans l'étape.
 */
export async function lireJoursEtape(
  client: SupabaseClient,
  objet: 'projets_vendeurs' | 'projets_acquereurs',
  projets: readonly (ProjetSuivi & { id: string })[],
  aujourdhui: string,
): Promise<Map<string, number>> {
  const actifs = projets.filter((projet) => projet.etat === 'actif')
  const paquets = Array.from({ length: Math.ceil(actifs.length / PAR_DEMANDE) }, (_, rang) =>
    actifs.slice(rang * PAR_DEMANDE, (rang + 1) * PAR_DEMANDE).map(({ id }) => id),
  )
  const lus = await Promise.all(
    paquets.map((ids) => lireHistorique(client, { objet, ids, champs: ['etape', 'sortie'] })),
  )
  const lignes = new Map<string, LigneHistorique[]>()
  for (const ligne of lus.flatMap((lu) => (lu.ok ? lu.donnees : []))) {
    const duProjet = lignes.get(ligne.objet_id)
    if (duProjet === undefined) lignes.set(ligne.objet_id, [ligne])
    else duProjet.push(ligne)
  }
  const genre = objet === 'projets_vendeurs' ? 'vente' : 'achat'
  const jours = new Map<string, number>()
  for (const projet of actifs) {
    const vie = vieProjet(genre, lignes.get(projet.id) ?? [], projet, aujourdhui)
    if (vie !== null && vie.joursEnCours !== null) jours.set(projet.id, vie.joursEnCours)
  }
  return jours
}
