/**
 * Ce qu'un mandat actif ou une vente en cours interdisent, ou doivent faire dire, sur la fiche
 * d'un bien. Fonctions pures, testées.
 */

export type DossierDuBien = { mandatActif: boolean; venteEnCours: boolean }

/** Les champs du formulaire du bien à ne pas changer d'ici, avec la raison affichée. */
export type VerrousBien = { prix?: string; statut?: string }

export function verrousBien({ mandatActif, venteEnCours }: DossierDuBien): VerrousBien {
  return {
    ...(mandatActif ? { prix: 'Le prix est celui du mandat : il se change par un avenant.' } : {}),
    ...(venteEnCours ? { statut: 'Une vente est en cours : le statut suit la vente.' } : {}),
  }
}

/** La mise en garde avant d'archiver un bien ; `null` s'il n'a ni mandat ni vente en cours. */
export function avertissementArchivage({
  mandatActif,
  venteEnCours,
}: DossierDuBien): string | null {
  const dossiers = [
    mandatActif ? 'un mandat actif' : null,
    venteEnCours ? 'une vente en cours' : null,
  ].filter((dossier) => dossier !== null)
  if (dossiers.length === 0) return null
  const clos = dossiers.length > 1 ? 'les' : 'le'
  return `Attention : ce bien a ${dossiers.join(' et ')}. L’archiver ne ${clos} clôture pas.`
}
