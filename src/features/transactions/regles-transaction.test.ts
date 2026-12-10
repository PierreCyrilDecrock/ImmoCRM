import { describe, expect, it } from 'vitest'
import { jourEnMots } from '../../lib/dates'
import {
  blocagePassage,
  brouillonTransaction,
  erreurEncaissement,
  finRetractationAcquereur,
  grouperParEtapeTransaction,
  honorairesProposes,
  informationsManquantes,
  ligneEcheance,
  offreExpiree,
  phraseIssue,
  preparerAcceptation,
  preparerAnnulation,
  preparerModification,
  preparerOffre,
  preparerPassage,
  preparerReponse,
  prixOffre,
  prochaineEcheance,
  resumeHonorairesTransaction,
  resumeOffre,
  resumeParties,
  retractationPurgee,
  type BrouillonPassage,
} from './regles-transaction'
import { transactionEssai } from './transaction-essai'

// Jeudi 10 décembre 2026.
const AUJOURDHUI = '2026-12-10'

const transaction = transactionEssai

const passage = (valeurs: Partial<BrouillonPassage> = {}): BrouillonPassage => ({
  compromisLe: AUJOURDHUI,
  notificationLe: '',
  pretLimiteLe: '',
  sansPret: false,
  accordPretLe: AUJOURDHUI,
  acteLe: AUJOURDHUI,
  ...valeurs,
})

describe('finRetractationAcquereur', () => {
  it('compte 10 jours à partir du lendemain du compromis', () => {
    // Mardi 1er décembre + 10 = vendredi 11 décembre.
    expect(finRetractationAcquereur({ compromis_le: '2026-12-01', notification_le: null })).toBe(
      '2026-12-11',
    )
  })

  it('part de la notification quand elle est notée', () => {
    expect(
      finRetractationAcquereur({ compromis_le: '2026-12-01', notification_le: '2026-12-03' }),
    ).toBe('2026-12-14') // dimanche 13 → lundi 14
  })

  it('proroge un délai qui finit un samedi au lundi suivant', () => {
    // Mercredi 2 décembre + 10 = samedi 12 décembre.
    expect(finRetractationAcquereur({ compromis_le: '2026-12-02', notification_le: null })).toBe(
      '2026-12-14',
    )
  })

  it('proroge un délai qui finit un jour férié', () => {
    // 15 décembre + 10 = vendredi 25 décembre (Noël) → lundi 28.
    expect(finRetractationAcquereur({ compromis_le: '2026-12-15', notification_le: null })).toBe(
      '2026-12-28',
    )
  })

  it('ne donne rien sans compromis', () => {
    expect(finRetractationAcquereur({ compromis_le: null, notification_le: null })).toBeNull()
  })

  it('est purgé le lendemain de son dernier jour seulement', () => {
    const t = { compromis_le: '2026-11-30', notification_le: null } // fin : jeudi 10
    expect(retractationPurgee(t, '2026-12-10')).toBe(false)
    expect(retractationPurgee(t, '2026-12-11')).toBe(true)
    expect(retractationPurgee({ compromis_le: null, notification_le: null }, AUJOURDHUI)).toBe(
      false,
    )
  })
})

describe('offres', () => {
  it('se concluent au prix de la contre-proposition en cours', () => {
    expect(prixOffre({ etat: 'en_cours', montant: 230000, contre_montant: null })).toBe(230000)
    expect(prixOffre({ etat: 'contre_proposition', montant: 230000, contre_montant: 238000 })).toBe(
      238000,
    )
  })

  it('se résument en une ligne', () => {
    expect(
      resumeOffre({
        etat: 'contre_proposition',
        montant: 230000,
        offre_le: '2026-12-01',
        validite_le: '2026-12-08',
        contre_montant: 238000,
        contre_le: '2026-12-02',
        reponse_le: null,
      }),
    ).toBe(
      '230 000 € le 1 décembre 2026 · contre-proposition 238 000 € · valable jusqu’au 8 décembre 2026',
    )
    expect(
      resumeOffre({
        etat: 'refusee',
        montant: 220000,
        offre_le: '2026-12-01',
        validite_le: null,
        contre_montant: null,
        contre_le: null,
        reponse_le: '2026-12-02',
      }),
    ).toBe('220 000 € le 1 décembre 2026 · refusée le 2 décembre 2026')
  })

  it('expirent après leur validité tant qu’elles sont sans réponse', () => {
    expect(
      offreExpiree({ etat: 'en_cours', validite_le: '2026-12-09', archived_at: null }, AUJOURDHUI),
    ).toBe(true)
    expect(
      offreExpiree({ etat: 'en_cours', validite_le: AUJOURDHUI, archived_at: null }, AUJOURDHUI),
    ).toBe(false)
    expect(
      offreExpiree({ etat: 'refusee', validite_le: '2026-12-01', archived_at: null }, AUJOURDHUI),
    ).toBe(false)
  })

  it('demandent un bien, un montant et une date passée', () => {
    const refus = preparerOffre(
      { bienId: '', montant: 'abc', offreLe: '2026-12-11', validiteLe: '', conditions: '' },
      AUJOURDHUI,
    )
    expect(refus.ok).toBe(false)
    if (!refus.ok)
      expect(Object.keys(refus.erreurs).sort()).toEqual(['bienId', 'montant', 'offreLe'])
    const validite = preparerOffre(
      {
        bienId: 'b',
        montant: '230000',
        offreLe: AUJOURDHUI,
        validiteLe: '2026-12-09',
        conditions: '',
      },
      AUJOURDHUI,
    )
    expect(validite.ok).toBe(false)
    expect(
      preparerOffre(
        {
          bienId: 'b',
          montant: '230 000',
          offreLe: AUJOURDHUI,
          validiteLe: '',
          conditions: ' Prêt ',
        },
        AUJOURDHUI,
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        bien_id: 'b',
        montant: 230000,
        offre_le: AUJOURDHUI,
        validite_le: null,
        conditions: 'Prêt',
      },
    })
  })

  it('reçoivent un refus ou une contre-proposition', () => {
    const offre = { etat: 'en_cours', offre_le: '2026-12-01', montant: 230000 }
    expect(
      preparerReponse(
        offre,
        { reponse: 'refus', le: AUJOURDHUI, contreMontant: '', details: '' },
        AUJOURDHUI,
      ),
    ).toEqual({ ok: true, valeurs: { etat: 'refusee', reponse_le: AUJOURDHUI, details: '' } })
    expect(
      preparerReponse(
        offre,
        { reponse: 'contre', le: AUJOURDHUI, contreMontant: '238000', details: '' },
        AUJOURDHUI,
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        etat: 'contre_proposition',
        contre_montant: 238000,
        contre_le: AUJOURDHUI,
        details: '',
      },
    })
    // Une contre-proposition ne répond qu'à une offre en attente, et demande son montant.
    const deja = preparerReponse(
      { ...offre, etat: 'contre_proposition' },
      { reponse: 'contre', le: AUJOURDHUI, contreMontant: '', details: '' },
      AUJOURDHUI,
    )
    expect(deja.ok).toBe(false)
    if (!deja.ok) expect(Object.keys(deja.erreurs).sort()).toEqual(['contreMontant', 'reponse'])
    // La réponse suit l'offre.
    expect(
      preparerReponse(
        offre,
        { reponse: 'refus', le: '2026-11-30', contreMontant: '', details: '' },
        AUJOURDHUI,
      ).ok,
    ).toBe(false)
  })
})

describe('acceptation', () => {
  it('propose les honoraires du mandat, en pourcentage du prix d’abord', () => {
    expect(
      honorairesProposes({ honoraires_montant: 12000, honoraires_pourcentage: 5 }, 241000),
    ).toBe(12050)
    expect(
      honorairesProposes({ honoraires_montant: 12000, honoraires_pourcentage: null }, 241000),
    ).toBe(12000)
    expect(honorairesProposes(null, 241000)).toBeNull()
  })

  it('vérifie la date, la part et les notaires', () => {
    const offre = { offre_le: '2026-12-01' }
    const ok = preparerAcceptation(
      offre,
      {
        accepteLe: AUJOURDHUI,
        honoraires: '12 050',
        part: '7000',
        compromisPrevuLe: '2026-12-20',
        notaireVendeurId: 'n1',
        notaireAcquereurId: null,
      },
      AUJOURDHUI,
    )
    expect(ok).toEqual({
      ok: true,
      valeurs: {
        accepte_le: AUJOURDHUI,
        honoraires_prevus: 12050,
        honoraires_part: 7000,
        compromis_prevu_le: '2026-12-20',
        notaire_vendeur_id: 'n1',
        notaire_acquereur_id: null,
      },
    })
    const refus = preparerAcceptation(
      offre,
      {
        accepteLe: '2026-11-30',
        honoraires: '5000',
        part: '7000',
        compromisPrevuLe: '',
        notaireVendeurId: 'n1',
        notaireAcquereurId: 'n1',
      },
      AUJOURDHUI,
    )
    expect(refus.ok).toBe(false)
    if (!refus.ok) {
      expect(Object.keys(refus.erreurs).sort()).toEqual(['accepteLe', 'notaireAcquereurId', 'part'])
    }
  })
})

describe('prochaineEcheance', () => {
  it('suit l’étape du dossier', () => {
    expect(
      prochaineEcheance(transaction({ compromis_prevu_le: '2026-12-20' }), AUJOURDHUI),
    ).toEqual({
      libelle: 'Compromis',
      date: '2026-12-20',
    })
    const compromis = transaction({
      etape: 'compromis',
      compromis_le: '2026-12-05',
      pret_limite_le: '2027-01-30',
    })
    expect(prochaineEcheance(compromis, AUJOURDHUI)).toEqual({
      libelle: 'Fin de rétractation',
      date: '2026-12-15',
    })
    expect(prochaineEcheance(compromis, '2026-12-16')).toEqual({
      libelle: 'Accord de prêt',
      date: '2027-01-30',
    })
    expect(
      prochaineEcheance(
        transaction({
          etape: 'financement',
          compromis_le: '2026-11-01',
          sans_pret: true,
          acte_prevu_le: '2027-02-01',
        }),
        AUJOURDHUI,
      ),
    ).toEqual({ libelle: 'Acte', date: '2027-02-01' })
    expect(prochaineEcheance(transaction({ etape: 'honoraires' }), AUJOURDHUI)).toEqual({
      libelle: 'Honoraires à encaisser',
      date: null,
    })
    expect(prochaineEcheance(transaction({ etat: 'annulee' }), AUJOURDHUI)).toBeNull()
  })

  it('s’écrit en une ligne, en rouge une fois dépassée', () => {
    expect(ligneEcheance({ libelle: 'Acte', date: '2026-12-11' }, AUJOURDHUI, jourEnMots)).toEqual({
      texte: 'Acte · demain',
      alerte: false,
    })
    expect(
      ligneEcheance({ libelle: 'Accord de prêt', date: '2026-12-07' }, AUJOURDHUI, jourEnMots),
    ).toEqual({ texte: 'Accord de prêt · dépassé de 3 j', alerte: true })
    expect(ligneEcheance({ libelle: 'Compromis', date: null }, AUJOURDHUI, jourEnMots)).toEqual({
      texte: 'Compromis · date à noter',
      alerte: false,
    })
  })
})

describe('passage d’une étape à l’autre', () => {
  it('demande ce qui manque pour arriver à l’étape', () => {
    expect(informationsManquantes(transaction(), 'compromis')).toEqual(['compromis'])
    expect(informationsManquantes(transaction(), 'honoraires')).toEqual([
      'compromis',
      'financement',
      'acte',
    ])
    expect(
      informationsManquantes(transaction({ compromis_le: '2026-11-01', sans_pret: true }), 'acte'),
    ).toEqual([])
    // Revenir en arrière ne demande rien.
    expect(
      informationsManquantes(
        transaction({ etape: 'financement', compromis_le: '2026-11-01' }),
        'compromis',
      ),
    ).toEqual([])
  })

  it('attend la fin du délai de rétractation avant le financement', () => {
    expect(blocagePassage(transaction(), 'financement', AUJOURDHUI)).toMatch(/Passez d’abord/)
    const signe = transaction({ etape: 'compromis', compromis_le: '2026-12-05' })
    expect(blocagePassage(signe, 'financement', AUJOURDHUI)).toBe(
      'Le délai de rétractation de l’acquéreur court jusqu’au 15 décembre 2026 inclus : le financement vient ensuite.',
    )
    expect(blocagePassage(signe, 'financement', '2026-12-16')).toBeNull()
    expect(blocagePassage(signe, 'offre_acceptee', AUJOURDHUI)).toBeNull()
    expect(blocagePassage(transaction({ etat: 'vendue' }), 'acte', AUJOURDHUI)).not.toBeNull()
    expect(
      blocagePassage(
        transaction({ etape: 'honoraires', compromis_le: '2026-11-01', acte_le: '2026-12-01' }),
        'acte',
        AUJOURDHUI,
      ),
    ).toMatch(/L’acte est signé/)
  })

  it('prépare le compromis', () => {
    expect(
      preparerPassage(
        transaction(),
        'compromis',
        passage({ compromisLe: '2026-12-05', pretLimiteLe: '2027-01-30' }),
        AUJOURDHUI,
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        etape: 'compromis',
        compromis_le: '2026-12-05',
        notification_le: null,
        pret_limite_le: '2027-01-30',
      },
    })
    const avant = preparerPassage(
      transaction(),
      'compromis',
      passage({ compromisLe: '2026-11-19' }),
      AUJOURDHUI,
    )
    expect(avant.ok).toBe(false)
    const futur = preparerPassage(
      transaction(),
      'compromis',
      passage({ compromisLe: '2026-12-11' }),
      AUJOURDHUI,
    )
    expect(futur.ok).toBe(false)
  })

  it('prépare l’acte, avec l’accord de prêt ou sans prêt', () => {
    const financement = transaction({ etape: 'financement', compromis_le: '2026-11-01' })
    expect(
      preparerPassage(financement, 'acte', passage({ accordPretLe: '2026-12-01' }), AUJOURDHUI),
    ).toEqual({
      ok: true,
      valeurs: { etape: 'acte', accord_pret_le: '2026-12-01' },
    })
    expect(preparerPassage(financement, 'acte', passage({ sansPret: true }), AUJOURDHUI)).toEqual({
      ok: true,
      valeurs: { etape: 'acte', sans_pret: true, accord_pret_le: null },
    })
    const acte = transaction({
      etape: 'acte',
      compromis_le: '2026-11-01',
      accord_pret_le: '2026-11-20',
    })
    expect(
      preparerPassage(acte, 'honoraires', passage({ acteLe: '2026-12-09' }), AUJOURDHUI),
    ).toEqual({
      ok: true,
      valeurs: { etape: 'honoraires', acte_le: '2026-12-09' },
    })
  })
})

describe('issue de la transaction', () => {
  it('encaisse les honoraires après l’acte', () => {
    expect(erreurEncaissement({ acte_le: null }, AUJOURDHUI, AUJOURDHUI)).not.toBeNull()
    expect(erreurEncaissement({ acte_le: '2026-12-09' }, '2026-12-08', AUJOURDHUI)).not.toBeNull()
    expect(erreurEncaissement({ acte_le: '2026-12-09' }, AUJOURDHUI, AUJOURDHUI)).toBeNull()
  })

  it('s’annule avec un motif, avant l’acte', () => {
    const t = transaction({ etape: 'financement', compromis_le: '2026-11-01' })
    expect(
      preparerAnnulation(
        t,
        { motif: 'refus_pret', detail: ' Banque ', le: AUJOURDHUI },
        AUJOURDHUI,
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        etat: 'annulee',
        motif_annulation: 'refus_pret',
        motif_annulation_detail: 'Banque',
        annulee_le: AUJOURDHUI,
      },
    })
    expect(preparerAnnulation(t, { motif: '', detail: '', le: AUJOURDHUI }, AUJOURDHUI).ok).toBe(
      false,
    )
    expect(
      preparerAnnulation(
        { ...t, acte_le: '2026-12-01' },
        { motif: 'autre', detail: '', le: AUJOURDHUI },
        AUJOURDHUI,
      ).ok,
    ).toBe(false)
  })

  it('se dit en une ligne', () => {
    expect(
      phraseIssue(
        transaction({ etat: 'annulee', annulee_le: AUJOURDHUI, motif_annulation: 'refus_pret' }),
      ),
    ).toBe('Annulée le 10 décembre 2026 · Refus de prêt')
    expect(phraseIssue(transaction({ etat: 'vendue', acte_le: '2026-12-01' }))).toBe(
      'Acte signé le 1 décembre 2026',
    )
  })

  it('résume les honoraires', () => {
    expect(resumeHonorairesTransaction({ honoraires_prevus: 12050, honoraires_part: 7000 })).toBe(
      'Honoraires 12 050 € · ma part 7 000 €',
    )
    expect(resumeHonorairesTransaction({ honoraires_prevus: null, honoraires_part: 7000 })).toBe(
      'Ma part 7 000 €',
    )
    expect(resumeHonorairesTransaction({ honoraires_prevus: null, honoraires_part: null })).toBe(
      'Honoraires à préciser',
    )
  })
})

describe('resumeParties', () => {
  it('dit qui vend et qui achète', () => {
    expect(resumeParties('Léa Fausse', 'Jean Fictif', null)).toBe('Léa Fausse → Jean Fictif')
    expect(resumeParties(null, 'Jean Fictif', 'Anne Fictif')).toBe('? → Jean Fictif et Anne Fictif')
  })
})

describe('grouperParEtapeTransaction', () => {
  it('range les dossiers par étape, les plus anciens d’abord', () => {
    const a = { transaction: transaction({ etape: 'compromis', etape_le: '2026-12-05' }) }
    const b = { transaction: transaction({ etape: 'compromis', etape_le: '2026-12-01' }) }
    const groupes = grouperParEtapeTransaction([a, b])
    expect(groupes.map((g) => g.etape)).toEqual([
      'offre_acceptee',
      'compromis',
      'financement',
      'acte',
      'honoraires',
    ])
    expect(groupes[1]?.transactions).toEqual([b, a])
  })
})

describe('preparerModification', () => {
  it('relit le formulaire de la transaction', () => {
    const brouillon = brouillonTransaction(
      transaction({ notaire_vendeur_id: 'n1', acte_prevu_le: '2027-02-01' }),
      { vendeur: 'Maître Fictif', acquereur: null },
    )
    expect(brouillon.notaireVendeur).toEqual({ id: 'n1', nom: 'Maître Fictif' })
    expect(preparerModification(brouillon)).toEqual({
      ok: true,
      valeurs: {
        prix_vente: 240000,
        honoraires_prevus: 12000,
        honoraires_part: 7000,
        notaire_vendeur_id: 'n1',
        notaire_acquereur_id: null,
        compromis_prevu_le: null,
        pret_limite_le: null,
        acte_prevu_le: '2027-02-01',
        notes: '',
      },
    })
  })

  it('refuse un prix absent, une part trop forte et un même notaire des deux côtés', () => {
    const brouillon = brouillonTransaction(transaction({ notaire_vendeur_id: 'n1' }), {
      vendeur: 'Maître Fictif',
      acquereur: null,
    })
    const refus = preparerModification({
      ...brouillon,
      prix: '',
      part: '20000',
      notaireAcquereur: { id: 'n1', nom: 'Maître Fictif' },
    })
    expect(refus.ok).toBe(false)
    if (!refus.ok)
      expect(Object.keys(refus.erreurs).sort()).toEqual(['notaireAcquereur', 'part', 'prix'])
  })
})
