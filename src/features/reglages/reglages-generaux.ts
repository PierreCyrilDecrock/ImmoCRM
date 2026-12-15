import type { ReglagesAutomatisations } from '../automatisations/regles'
import type { Reglages } from './reglages'

/**
 * Ce que l'onglet Général saisit (étape H.17), en texte tant que ce n'est pas enregistré :
 * le nom, la mention d'agent commercial, la marge au-dessus du budget (en %) et le délai des
 * fiches inactives (en mois). Fonctions pures.
 */
export type SaisieGenerale = { nom: string; mention: string; marge: string; mois: string }

/** La clé du délai « marge » de la règle de rapprochement (Automatisations). */
const MARGE_PAR_DEFAUT = 5

/** Les valeurs enregistrées, telles que les champs les montrent. */
export function versSaisieGenerale(reglages: Reglages): SaisieGenerale {
  return {
    nom: reglages.nom_affiche,
    mention: reglages.mention_agent_commercial,
    marge: String(reglages.automatisations.rapprochement.delais.marge ?? MARGE_PAR_DEFAUT),
    mois: String(reglages.inactives_mois),
  }
}

/**
 * Les automatisations enregistrées, avec la marge saisie (vide ou illisible : `NaN`, que la
 * validation refuse), et le délai des fiches inactives en mois.
 */
export function reglagesGeneraux(
  enregistres: Reglages,
  saisie: SaisieGenerale,
): { automatisations: ReglagesAutomatisations; mois: number } {
  const texte = saisie.marge.trim()
  const marge = texte === '' ? Number.NaN : Number(texte)
  const { rapprochement } = enregistres.automatisations
  return {
    automatisations: {
      ...enregistres.automatisations,
      rapprochement: { ...rapprochement, delais: { ...rapprochement.delais, marge } },
    },
    mois: Number(saisie.mois),
  }
}
