import type { Offre, Transaction } from './regles-transaction'
import type { TourOffre } from './tours-offre'

/** Fabrique une transaction complète pour les tests ; `valeurs` remplace ce qui doit différer. */
export function transactionEssai(valeurs: Partial<Transaction> = {}): Transaction {
  return {
    id: 't1',
    user_id: 'u',
    created_at: '2026-11-20T10:00:00Z',
    updated_at: '2026-11-20T10:00:00Z',
    archived_at: null,
    mandat_id: 'm1',
    bien_id: 'b1',
    projet_vendeur_id: null,
    projet_acquereur_id: 'pa1',
    offre_id: 'o1',
    prix_vente: 240000,
    honoraires_prevus: 12000,
    honoraires_part: 7000,
    notaire_vendeur_id: null,
    notaire_acquereur_id: null,
    etape: 'offre_acceptee',
    etape_le: '2026-11-20',
    offre_acceptee_le: '2026-11-20',
    compromis_prevu_le: null,
    compromis_le: null,
    notification_le: null,
    sans_pret: false,
    pret_limite_le: null,
    accord_pret_le: null,
    acte_prevu_le: null,
    acte_le: null,
    honoraires_encaisses_le: null,
    honoraires_encaissement_prevu_le: null,
    honoraires_encaisses: null,
    etat: 'en_cours',
    annulee_le: null,
    motif_annulation: null,
    motif_annulation_detail: '',
    notes: '',
    vigilance_fonds_le: null,
    vigilance_fonds_note: '',
    ...valeurs,
  }
}

/** Fabrique une offre complète pour les tests. */
export function offreEssai(valeurs: Partial<Offre> = {}): Offre {
  return {
    id: 'o1',
    user_id: 'u',
    created_at: '2026-11-18T10:00:00Z',
    updated_at: '2026-11-18T10:00:00Z',
    archived_at: null,
    projet_acquereur_id: 'pa1',
    bien_id: 'b1',
    montant: 235000,
    conditions: '',
    offre_le: '2026-11-18',
    validite_le: null,
    etat: 'en_cours',
    contre_montant: null,
    contre_le: null,
    reponse_le: null,
    details: '',
    ...valeurs,
  }
}

/** Fabrique un tour de négociation complet pour les tests. */
export function tourEssai(valeurs: Partial<TourOffre> = {}): TourOffre {
  return {
    id: 'to1',
    user_id: 'u',
    created_at: '2026-11-18T10:00:00Z',
    updated_at: '2026-11-18T10:00:00Z',
    offre_id: 'o1',
    rang: 1,
    auteur: 'acquereur',
    montant: 235000,
    tour_le: '2026-11-18',
    conditions: '',
    details: '',
    ...valeurs,
  }
}
