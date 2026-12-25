import { exigerSupabase } from '../../lib/supabase'
import { effacerTousLesBrouillons } from '../saisie/echange'
import { effacerRecentes } from '../saisie/recents'

/**
 * Déconnecte cet appareil uniquement : les autres appareils (téléphone, tablette,
 * ordinateur) restent connectés. Les fiches consultées récemment et les saisies non
 * enregistrées, gardées sur l'appareil, sont effacées.
 */
export async function seDeconnecter(): Promise<void> {
  effacerRecentes()
  effacerTousLesBrouillons()
  await exigerSupabase().auth.signOut({ scope: 'local' })
}
