import type { Avenant, Mandat } from './regles-mandat'

/** Fabrique un mandat complet pour les tests ; `valeurs` remplace ce qui doit différer. */
export function mandatEssai(valeurs: Partial<Mandat> = {}): Mandat {
  return {
    id: '00000000-0000-4000-8000-0000000000d1',
    user_id: '00000000-0000-4000-8000-0000000000aa',
    created_at: '2026-11-16T09:00:00Z',
    updated_at: '2026-11-16T09:00:00Z',
    archived_at: null,
    projet_vendeur_id: null,
    bien_id: '00000000-0000-4000-8000-0000000000b1',
    type: 'exclusif',
    numero: 'FICTIF-001',
    date_signature: '2026-11-16',
    date_debut: '2026-11-16',
    duree_mois: 3,
    date_fin: '2027-02-16',
    reconduction: false,
    prix_vente: 285000,
    honoraires_montant: null,
    honoraires_pourcentage: null,
    honoraires_charge: 'vendeur',
    hors_etablissement: false,
    demande_expresse: false,
    demande_expresse_le: null,
    etat: 'actif',
    etat_le: null,
    notes: '',
    ...valeurs,
  }
}

/** Fabrique un avenant complet pour les tests. */
export function avenantEssai(valeurs: Partial<Avenant> = {}): Avenant {
  return {
    id: '00000000-0000-4000-8000-0000000000e1',
    user_id: '00000000-0000-4000-8000-0000000000aa',
    created_at: '2026-11-20T09:00:00Z',
    updated_at: '2026-11-20T09:00:00Z',
    archived_at: null,
    mandat_id: '00000000-0000-4000-8000-0000000000d1',
    date_avenant: '2026-11-20',
    nature: 'prix',
    ancien_prix: 285000,
    nouveau_prix: 275000,
    ancienne_date_fin: null,
    nouvelle_date_fin: null,
    motif_prix: null,
    details: '',
    ...valeurs,
  }
}
