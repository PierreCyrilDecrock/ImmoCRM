/**
 * Les sections du formulaire complet d'un contact (maquette c04, étape H.8), dans l'ordre :
 * leur identifiant d'ancre et leur titre, que reprend le sommaire de la page « Modifier ».
 */
export type SectionContact =
  'identite' | 'coordonnees' | 'roles' | 'origine' | 'consentement' | 'a-savoir'

export const SECTIONS_CONTACT: readonly { id: SectionContact; libelle: string }[] = [
  { id: 'identite', libelle: 'Identité' },
  { id: 'coordonnees', libelle: 'Coordonnées' },
  { id: 'roles', libelle: 'Rôles et suivi' },
  { id: 'origine', libelle: 'Origine' },
  { id: 'consentement', libelle: 'Consentement' },
  { id: 'a-savoir', libelle: 'À savoir' },
]

/** L'identifiant d'une section dans la page (`section-consentement`). */
export function idSection(section: SectionContact): string {
  return `section-${section}`
}

/**
 * La section demandée par l'adresse (`…/modifier#consentement`, depuis « Enregistrer son
 * accord »), ou `null` si l'ancre n'en désigne aucune.
 */
export function sectionDemandee(ancre: string): SectionContact | null {
  const nom = ancre.replace(/^#/, '')
  return SECTIONS_CONTACT.find((section) => section.id === nom)?.id ?? null
}
