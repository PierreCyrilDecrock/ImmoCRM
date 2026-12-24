import type { ComponentType } from 'react'

/**
 * Les pages chargées à la demande : à l'ouverture, l'application n'emporte que la coquille,
 * la connexion et « Aujourd'hui ». Les autres arrivent quand on les ouvre, ou en coulisse
 * juste après (`prechargerPages`).
 */
type Chargeur = () => Promise<{ default: ComponentType }>

export const PAGES = {
  Biens: () => import('./pages/Biens'),
  Composants: () => import('./pages/Composants'),
  Contacts: () => import('./pages/Contacts'),
  FicheBien: () => import('./pages/FicheBien'),
  FicheContact: () => import('./pages/FicheContact'),
  CompteRenduVendeur: () => import('./pages/CompteRenduVendeur'),
  FicheMandat: () => import('./pages/FicheMandat'),
  FicheTransaction: () => import('./pages/FicheTransaction'),
  FicheProjetVendeur: () => import('./pages/FicheProjetVendeur'),
  FicheProjetAcquereur: () => import('./pages/FicheProjetAcquereur'),
  Journal: () => import('./pages/Journal'),
  FusionContacts: () => import('./pages/FusionContacts'),
  ModifierBien: () => import('./pages/ModifierBien'),
  ModifierContact: () => import('./pages/ModifierContact'),
  ModifierTheme: () => import('./pages/ModifierTheme'),
  Objectifs: () => import('./pages/Objectifs'),
  Finances: () => import('./pages/Finances'),
  FormationEcheances: () => import('./pages/FormationEcheances'),
  FichesInactives: () => import('./pages/FichesInactives'),
  Projets: () => import('./pages/Projets'),
  Ventes: () => import('./pages/Ventes'),
  Zones: () => import('./pages/Zones'),
  FicheZone: () => import('./pages/FicheZone'),
  Campagnes: () => import('./pages/Campagnes'),
  CarteProspection: () => import('./pages/CarteProspection'),
  FicheCampagne: () => import('./pages/FicheCampagne'),
  Terrain: () => import('./pages/Terrain'),
  Pige: () => import('./pages/Pige'),
  FicheAnnonce: () => import('./pages/FicheAnnonce'),
  Reglages: () => import('./pages/Reglages'),
  DossiersIndicateur: () => import('./pages/DossiersIndicateur'),
  Revue: () => import('./pages/Revue'),
  RevuesPassees: () => import('./pages/RevuesPassees'),
  VendeursSansCompteRendu: () => import('./pages/VendeursSansCompteRendu'),
  TableauDeBord: () => import('./pages/TableauDeBord'),
  Taches: () => import('./pages/Taches'),
} satisfies Record<string, Chargeur>

/** La forme attendue par `lazy` d'une route. */
export function aLaDemande(charger: Chargeur) {
  return async () => ({ Component: (await charger()).default })
}

/** Délai avant de charger les autres pages : l'écran ouvert d'abord. */
const DELAI_PRECHARGEMENT_MS = 3000

/**
 * Charge en coulisse les pages pas encore ouvertes (sauf la démonstration des composants).
 * Un échec est ignoré : la page sera redemandée à son ouverture. Rend l'annulation.
 */
export function prechargerPages(pages: Record<string, Chargeur> = PAGES): () => void {
  const minuteur = setTimeout(() => {
    for (const [nom, charger] of Object.entries(pages)) {
      if (nom !== 'Composants') void charger().catch(() => undefined)
    }
  }, DELAI_PRECHARGEMENT_MS)
  return () => clearTimeout(minuteur)
}
