import { champUtilise, type TypeBien } from './biens'

/**
 * Les sections du formulaire complet d'un bien (maquette b06, étape H.10), dans l'ordre :
 * leur identifiant d'ancre et leur titre, que reprend le sommaire de la page « Modifier ».
 */
export type SectionBien =
  'adresse' | 'le-bien' | 'prix' | 'diagnostics' | 'proprietaires' | 'description'

export const SECTIONS_BIEN: readonly { id: SectionBien; libelle: string }[] = [
  { id: 'adresse', libelle: 'Adresse' },
  { id: 'le-bien', libelle: 'Le bien' },
  { id: 'prix', libelle: 'Prix' },
  { id: 'diagnostics', libelle: 'Diagnostics' },
  { id: 'proprietaires', libelle: 'Propriétaires' },
  { id: 'description', libelle: 'Description' },
]

/**
 * Les sections du formulaire pour ce type de bien : pas de Diagnostics pour un terrain (ni
 * DPE ni GES), comme les champs ; toutes tant que le type n'est pas choisi.
 */
export function sectionsDuType(
  type: TypeBien | '',
): readonly { id: SectionBien; libelle: string }[] {
  if (type === '') return SECTIONS_BIEN
  return SECTIONS_BIEN.filter(
    (section) =>
      section.id !== 'diagnostics' || champUtilise({ type, categorie: null }, 'dpe_classe'),
  )
}

/** L'identifiant d'une section dans la page (`section-diagnostics`). */
export function idSectionBien(section: SectionBien): string {
  return `section-${section}`
}

/**
 * La section demandée par l'adresse (`…/modifier#diagnostics`, depuis « Modifier » d'une
 * carte de la fiche), ou `null` si l'ancre n'en désigne aucune.
 */
export function sectionBienDemandee(ancre: string): SectionBien | null {
  const nom = ancre.replace(/^#/, '')
  return SECTIONS_BIEN.find((section) => section.id === nom)?.id ?? null
}
