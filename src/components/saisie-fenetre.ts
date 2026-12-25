/**
 * Ce qu'une fenêtre risque de faire perdre en se fermant : ce qu'on y a tapé. Les champs de
 * recherche et les cases à cocher ne comptent pas : les refaire ne coûte rien.
 */
export function champDeSaisie(champ: { tagName: string; type?: string }): boolean {
  if (champ.tagName === 'TEXTAREA') return true
  if (champ.tagName !== 'INPUT') return false
  return !['search', 'checkbox', 'radio', 'file', 'range', 'button', 'submit'].includes(
    champ.type ?? 'text',
  )
}

/**
 * Y a-t-il quelque chose à perdre parmi les champs où l'on a tapé ? Un champ encore affiché
 * et vide ne retient rien ; un champ disparu (étape précédente) a peut-être gardé sa valeur.
 */
export function saisiePerdable(champs: Iterable<{ value: string; isConnected: boolean }>): boolean {
  return [...champs].some((champ) => !champ.isConnected || champ.value !== '')
}

/**
 * Faut-il retenir ce changement d'adresse ? Seulement le retour (ou l'avance) du navigateur,
 * et le balayage du téléphone, quand une fenêtre contient de la saisie. Les changements voulus
 * (un lien, la page ouverte après un enregistrement) passent.
 */
export function retourARetenir(
  action: 'POP' | 'PUSH' | 'REPLACE',
  champs: Iterable<{ value: string; isConnected: boolean }>,
): boolean {
  return action === 'POP' && saisiePerdable(champs)
}
