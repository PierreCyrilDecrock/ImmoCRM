import type { CreationPage } from './creation-page'

/**
 * Demande d'ouverture du menu de création ou d'une création, venue d'ailleurs que du bouton
 * « + » : « Consigner » et « + Créer », en haut de la colonne de navigation sur ordinateur.
 * `SaisieRapide`, qui tient le menu et les fenêtres, écoute ces demandes.
 */

/** Ce qui est demandé : le menu (`null`) ou une création. */
type Demande = CreationPage | null

const ecouteurs = new Set<(demande: Demande) => void>()

/** Ouvre le menu de création. */
export function ouvrirMenuCreation() {
  ecouteurs.forEach((ouvrir) => ouvrir(null))
}

/** Ouvre directement une création (« Consigner » : la fenêtre en trois étapes). */
export function ouvrirCreation(creation: CreationPage) {
  ecouteurs.forEach((ouvrir) => ouvrir(creation))
}

/** Écoute les demandes d'ouverture ; renvoie la fonction qui arrête l'écoute. */
export function ecouterOuvertureMenu(ouvrir: (demande: Demande) => void): () => void {
  ecouteurs.add(ouvrir)
  return () => {
    ecouteurs.delete(ouvrir)
  }
}
