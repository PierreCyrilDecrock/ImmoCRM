import type { FicheOrigine } from '../liens/fiche-origine'
import type { Bien } from '../biens/biens'
import type { CritereChangements } from './fil-changements'

/**
 * Les changements que raconte l'onglet Activité de chaque fiche : un contact, sa température et
 * ses projets, et le prix de ses biens ; un bien, son statut, son prix et ses diagnostics ; un
 * projet, ses étapes, la température de la personne et le prix du bien.
 */
export function critereDeFiche(
  fiche: FicheOrigine,
  biensLies: readonly Bien[] = [],
): CritereChangements {
  if (fiche.contact !== undefined) {
    return {
      contactId: fiche.contact.id,
      champs: ['temperature', 'etape', 'sortie'],
      biens: biensLies.map(({ id }) => id),
    }
  }
  if (fiche.bien !== undefined) {
    return {
      fiches: [fiche.bien.id],
      champs: ['statut', 'dpe', 'ges', 'prix'],
      biens: [fiche.bien.id],
    }
  }
  const { lien, contact, bien } = fiche.projet
  return {
    fiches: [lien.id, contact?.id, bien?.id].filter((id) => id !== undefined),
    champs: ['temperature', 'etape', 'sortie', 'prix'],
    biens: bien === null ? [] : [bien.id],
  }
}
