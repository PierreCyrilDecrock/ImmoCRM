/**
 * Les six onglets de Réglages (étape H.17) et leurs adresses : `/reglages` ouvre Général,
 * les autres sont `/reglages/<onglet>`. Fonctions pures.
 */

export type OngletReglages =
  'general' | 'automatisations' | 'modeles' | 'agenda' | 'donnees' | 'apparence'

export const ONGLETS_REGLAGES: readonly { valeur: OngletReglages; libelle: string }[] = [
  { valeur: 'general', libelle: 'Général' },
  { valeur: 'automatisations', libelle: 'Automatisations' },
  { valeur: 'modeles', libelle: 'Modèles de messages' },
  { valeur: 'agenda', libelle: 'Agenda du téléphone' },
  { valeur: 'donnees', libelle: 'Données et sauvegarde' },
  { valeur: 'apparence', libelle: 'Apparence' },
]

/** L'onglet que dit le segment de l'adresse ; `null` s'il n'en existe pas de ce nom. */
export function ongletDeReglages(segment: string | undefined): OngletReglages | null {
  if (segment === undefined) return 'general'
  return ONGLETS_REGLAGES.find((onglet) => onglet.valeur === segment)?.valeur ?? null
}

/** L'adresse d'un onglet : Général est l'adresse courte, `/reglages`. */
export function adresseOngletReglages(onglet: OngletReglages): string {
  return onglet === 'general' ? '/reglages' : `/reglages/${onglet}`
}
