/**
 * Le nom montré en bas de la colonne de navigation : « Votre nom » des Réglages s'il est
 * rempli, sinon le début du courriel (avant « @ »), sinon « Mon compte ».
 */
export function nomDuCompte(nomAffiche: string, courriel: string | undefined): string {
  const nom = nomAffiche.replace(/\s+/g, ' ').trim()
  if (nom !== '') return nom
  const debut = courriel?.split('@')[0]?.trim() ?? ''
  return debut === '' ? 'Mon compte' : debut
}
