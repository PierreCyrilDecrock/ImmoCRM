import { describe, expect, it } from 'vitest'
import {
  avancementPieces,
  brouillonEcheance,
  delaiEcheance,
  DELAIS_ECHEANCIER,
  echeancierDossier,
  echeancierPropose,
  identitesManquantes,
  jourOuvrable,
  phraseEcheanceProche,
  preparerEcheance,
  preparerPiece,
  preparerVigilance,
  rangSuivant,
  statutEcheance,
  trierEcheances,
  type EcheanceVente,
} from './echeancier'
import { transactionEssai } from './transaction-essai'

// Jeudi 10 décembre 2026.
const AUJOURDHUI = '2026-12-10'

function echeance(valeurs: Partial<EcheanceVente> = {}): EcheanceVente {
  return {
    id: 'e1',
    user_id: 'u',
    created_at: '2026-12-10T10:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
    archived_at: null,
    transaction_id: 't1',
    nature: 'depot_pret',
    libelle: 'Dépôt de la demande de prêt',
    echeance_le: '2026-12-21',
    faite_le: null,
    note: '',
    ...valeurs,
  }
}

describe('jourOuvrable', () => {
  it('garde un jour ouvrable', () => {
    expect(jourOuvrable('2026-12-10')).toBe('2026-12-10')
  })
  it('reporte un dimanche au lundi', () => {
    expect(jourOuvrable('2026-12-20')).toBe('2026-12-21')
  })
  it('saute Noël et le week-end qui suit', () => {
    expect(jourOuvrable('2026-12-25')).toBe('2026-12-28')
  })
  it('saute le lundi de Pâques', () => {
    // Pâques 2027 : dimanche 28 mars.
    expect(jourOuvrable('2027-03-29')).toBe('2027-03-30')
  })
})

describe('echeancierPropose', () => {
  it('un compromis signé aujourd’hui donne toutes les échéances aux bonnes dates', () => {
    const proposees = echeancierPropose(transactionEssai({ compromis_le: AUJOURDHUI }))
    expect(proposees).toEqual([
      // 10 jours : dimanche 20 décembre, prorogé au lundi 21.
      {
        nature: 'retractation',
        libelle: 'Fin du délai de rétractation de l’acquéreur',
        date: '2026-12-21',
      },
      { nature: 'depot_pret', libelle: 'Dépôt de la demande de prêt', date: '2026-12-21' },
      // 45 jours : dimanche 24 janvier, reporté au lundi 25.
      { nature: 'obtention_pret', libelle: 'Obtention du prêt', date: '2027-01-25' },
      // 90 jours : mercredi 10 mars.
      { nature: 'acte', libelle: 'Signature de l’acte', date: '2027-03-10' },
    ])
  })

  it('suit les délais réglés dans Automatisations, la rétractation restant légale', () => {
    const proposees = echeancierPropose(transactionEssai({ compromis_le: AUJOURDHUI }), {
      depotPret: 15,
      obtentionPret: 60,
      acte: 120,
    })
    expect(proposees.map((e) => e.date)).toEqual([
      '2026-12-21',
      // 15 jours : vendredi 25 décembre (Noël), reporté au lundi 28.
      '2026-12-28',
      // 60 jours : mardi 8 février.
      '2027-02-08',
      // 120 jours : vendredi 9 avril.
      '2027-04-09',
    ])
  })

  it('reprend la date limite du prêt et la date d’acte déjà notées', () => {
    const proposees = echeancierPropose(
      transactionEssai({
        compromis_le: AUJOURDHUI,
        pret_limite_le: '2027-02-06',
        acte_prevu_le: '2027-03-20',
      }),
    )
    expect(proposees.find((e) => e.nature === 'obtention_pret')?.date).toBe('2027-02-06')
    expect(proposees.find((e) => e.nature === 'acte')?.date).toBe('2027-03-20')
  })

  it('part de la notification pour la rétractation', () => {
    const proposees = echeancierPropose(
      transactionEssai({ compromis_le: AUJOURDHUI, notification_le: '2026-12-14' }),
    )
    expect(proposees[0]?.date).toBe('2026-12-24')
    // Le dépôt du prêt, lui, part du compromis.
    expect(proposees[1]?.date).toBe('2026-12-21')
  })

  it('sans prêt, ni dépôt ni obtention', () => {
    const proposees = echeancierPropose(
      transactionEssai({ compromis_le: AUJOURDHUI, sans_pret: true }),
    )
    expect(proposees.map((e) => e.nature)).toEqual(['retractation', 'acte'])
  })

  it('rien tant que le compromis n’est pas signé', () => {
    expect(echeancierPropose(transactionEssai())).toEqual([])
  })

  it('garde les délais d’usage', () => {
    expect(DELAIS_ECHEANCIER).toEqual({ depotPret: 10, obtentionPret: 45, acte: 90 })
  })
})

describe('statutEcheance', () => {
  it('une échéance tenue est faite', () => {
    expect(statutEcheance(echeance({ faite_le: '2026-12-09' }), AUJOURDHUI)).toBe('faite')
  })
  it('à 7 jours, proche ; à 8, à venir', () => {
    expect(statutEcheance(echeance({ echeance_le: '2026-12-17' }), AUJOURDHUI)).toBe('proche')
    expect(statutEcheance(echeance({ echeance_le: '2026-12-18' }), AUJOURDHUI)).toBe('a_venir')
  })
  it('une date passée non tenue est en retard', () => {
    expect(statutEcheance(echeance({ echeance_le: '2026-12-09' }), AUJOURDHUI)).toBe('en_retard')
  })
})

describe('delaiEcheance', () => {
  it('aujourd’hui et demain, en ambre', () => {
    expect(delaiEcheance(AUJOURDHUI, AUJOURDHUI)).toEqual({
      texte: 'Aujourd’hui',
      annonce: 'Aujourd’hui',
      ton: 'alerte',
    })
    expect(delaiEcheance('2026-12-11', AUJOURDHUI).texte).toBe('Demain')
  })
  it('ambre à 15 jours ou moins, gris au-delà', () => {
    expect(delaiEcheance('2026-12-17', AUJOURDHUI)).toEqual({
      texte: 'Dans 7 j',
      annonce: 'Dans 7 jours',
      ton: 'alerte',
    })
    expect(delaiEcheance('2026-12-25', AUJOURDHUI).ton).toBe('alerte')
    expect(delaiEcheance('2026-12-26', AUJOURDHUI)).toEqual({
      texte: 'Dans 16 j',
      annonce: 'Dans 16 jours',
      ton: 'neutre',
    })
  })
  it('rouge une fois dépassée', () => {
    expect(delaiEcheance('2026-12-09', AUJOURDHUI)).toEqual({
      texte: 'En retard de 1 j',
      annonce: 'En retard de 1 jour',
      ton: 'danger',
    })
    expect(delaiEcheance('2026-12-07', AUJOURDHUI).annonce).toBe('En retard de 3 jours')
  })
})

describe('phraseEcheanceProche', () => {
  it('dit l’écart en mots', () => {
    expect(phraseEcheanceProche(3)).toBe('Dans 3 jours')
    expect(phraseEcheanceProche(1)).toBe('Demain')
    expect(phraseEcheanceProche(0)).toBe('Aujourd’hui')
    expect(phraseEcheanceProche(-1)).toBe('Dépassée depuis hier')
    expect(phraseEcheanceProche(-4)).toBe('Dépassée depuis 4 jours')
  })
})

describe('trierEcheances', () => {
  it('range par date, puis par création', () => {
    const a = echeance({ id: 'a', echeance_le: '2027-01-02', created_at: '2026-12-10T10:00:00Z' })
    const b = echeance({ id: 'b', echeance_le: '2026-12-21', created_at: '2026-12-10T11:00:00Z' })
    const c = echeance({ id: 'c', echeance_le: '2026-12-21', created_at: '2026-12-10T09:00:00Z' })
    expect(trierEcheances([a, b, c]).map((e) => e.id)).toEqual(['c', 'b', 'a'])
  })
})

describe('echeancierDossier', () => {
  const vente = transactionEssai({
    etape: 'compromis',
    offre_acceptee_le: '2026-11-20',
    compromis_le: '2026-12-01',
    vigilance_fonds_le: '2026-12-02',
  })
  const lignes = (moments: { date: string; libelle: string; etat: string }[]) =>
    moments.map((m) => [m.date, m.libelle, m.etat])

  it('réunit les étapes faites et l’échéancier, de part et d’autre d’aujourd’hui', () => {
    const { passe, aVenir } = echeancierDossier(
      vente,
      [
        echeance({
          id: 'r',
          nature: 'retractation',
          libelle: 'Fin de rétractation',
          echeance_le: '2026-12-11',
        }),
        echeance({ id: 'd', nature: 'depot_pret', libelle: 'Dépôt', echeance_le: '2026-12-08' }),
        echeance({
          id: 'x',
          nature: 'condition_suspensive',
          libelle: 'Permis',
          echeance_le: '2026-12-20',
          faite_le: '2026-12-05',
          note: 'Accordé',
        }),
        echeance({ id: 'p', nature: 'obtention_pret', libelle: 'Prêt', echeance_le: '2027-01-15' }),
        echeance({ id: 'z', libelle: 'Retirée', archived_at: '2026-12-03T10:00:00Z' }),
      ],
      AUJOURDHUI,
    )
    expect(lignes(passe)).toEqual([
      ['2026-11-20', 'Offre acceptée', 'fait'],
      ['2026-12-01', 'Compromis signé', 'fait'],
      ['2026-12-02', 'Vigilance sur l’origine des fonds', 'fait'],
      ['2026-12-05', 'Permis', 'fait'],
      ['2026-12-08', 'Dépôt', 'en_retard'],
    ])
    expect(lignes(aVenir)).toEqual([
      ['2026-12-11', 'Fin de rétractation', 'a_venir'],
      ['2027-01-15', 'Prêt', 'a_venir'],
    ])
    expect(passe.find((m) => m.libelle === 'Dépôt')).toMatchObject({
      echeanceId: 'd',
      delai: { texte: 'En retard de 2 j', ton: 'danger' },
    })
    expect(passe.find((m) => m.libelle === 'Permis')).toMatchObject({
      note: 'Accordé',
      delai: null,
    })
    expect(aVenir.map((m) => m.delai?.texte)).toEqual(['Demain', 'Dans 36 j'])
    expect(aVenir.map((m) => m.delai?.ton)).toEqual(['alerte', 'neutre'])
  })

  it('écrit la fin de rétractation une seule fois, échéance ou non', () => {
    const avec = echeancierDossier(
      vente,
      [echeance({ id: 'r', nature: 'retractation', echeance_le: '2026-12-11' })],
      AUJOURDHUI,
    )
    const toutes = [...avec.passe, ...avec.aVenir]
    expect(toutes.filter((m) => m.date === '2026-12-11')).toHaveLength(1)
    // Sans échéancier (vente plus ancienne) : la date vient de la vente, jours fériés compris.
    const sans = echeancierDossier(
      transactionEssai({ etape: 'compromis', compromis_le: '2026-12-15' }),
      [],
      AUJOURDHUI,
    )
    expect(lignes(sans.aVenir)).toEqual([
      ['2026-12-28', 'Fin du délai de rétractation de l’acquéreur', 'a_venir'],
    ])
  })

  it('une rétractation passée est purgée, jamais en retard', () => {
    const { passe } = echeancierDossier(
      vente,
      [echeance({ id: 'r', nature: 'retractation', libelle: 'Fin', echeance_le: '2026-12-09' })],
      AUJOURDHUI,
    )
    expect(passe.find((m) => m.libelle === 'Fin')).toMatchObject({ etat: 'fait', delai: null })
  })

  it('reprend les dates de la vente qu’aucune échéance ne porte', () => {
    const avant = echeancierDossier(
      transactionEssai({
        offre_acceptee_le: '2026-11-20',
        compromis_prevu_le: '2026-12-18',
        pret_limite_le: '2027-02-01',
        acte_prevu_le: '2027-03-12',
      }),
      [],
      AUJOURDHUI,
    )
    expect(lignes(avant.aVenir)).toEqual([
      ['2026-12-18', 'Signature du compromis', 'a_venir'],
      ['2027-02-01', 'Obtention du prêt', 'a_venir'],
      ['2027-03-12', 'Signature de l’acte', 'a_venir'],
    ])
    const sansPret = echeancierDossier(
      transactionEssai({ sans_pret: true, pret_limite_le: '2027-02-01' }),
      [],
      AUJOURDHUI,
    )
    expect(sansPret.aVenir).toEqual([])
  })

  it('note la notification quand elle suit le compromis', () => {
    const { passe } = echeancierDossier(
      { ...vente, notification_le: '2026-12-03' },
      [echeance({ nature: 'retractation', echeance_le: '2026-12-14' })],
      AUJOURDHUI,
    )
    expect(passe.map((m) => m.libelle)).toContain('Compromis notifié à l’acquéreur')
  })

  it('l’échéance tenue remplace la date clé du prêt', () => {
    const { passe } = echeancierDossier(
      { ...vente, accord_pret_le: '2026-12-09' },
      [
        echeance({
          id: 'p',
          nature: 'obtention_pret',
          libelle: 'Obtention du prêt',
          echeance_le: '2027-01-25',
          faite_le: '2026-12-09',
        }),
      ],
      AUJOURDHUI,
    )
    expect(passe.filter((m) => m.date === '2026-12-09').map((m) => m.libelle)).toEqual([
      'Obtention du prêt',
    ])
  })

  it('le même jour, suit l’ordre du dossier : l’acte avant les honoraires', () => {
    const { passe } = echeancierDossier(
      {
        ...vente,
        etat: 'vendue',
        accord_pret_le: '2026-12-09',
        acte_le: '2026-12-10',
        honoraires_encaisses_le: '2026-12-10',
      },
      [
        echeance({
          id: 'a',
          nature: 'acte',
          libelle: 'Signature de l’acte',
          echeance_le: '2027-03-01',
          faite_le: '2026-12-10',
        }),
        echeance({
          id: 'r',
          nature: 'retractation',
          libelle: 'Fin de rétractation',
          echeance_le: '2026-12-11',
          faite_le: '2026-12-10',
        }),
      ],
      AUJOURDHUI,
    )
    expect(passe.filter((m) => m.date === '2026-12-10').map((m) => m.libelle)).toEqual([
      'Fin de rétractation',
      'Signature de l’acte',
      'Honoraires encaissés',
    ])
  })

  it('une vente annulée n’attend plus rien', () => {
    const { passe, aVenir } = echeancierDossier(
      { ...vente, etat: 'annulee', annulee_le: '2026-12-09', acte_prevu_le: '2027-03-01' },
      [
        echeance({ nature: 'retractation', echeance_le: '2026-12-11' }),
        echeance({ id: 'e2', echeance_le: '2026-12-21' }),
      ],
      AUJOURDHUI,
    )
    expect(passe.map((m) => m.libelle)).toEqual([
      'Offre acceptée',
      'Compromis signé',
      'Vigilance sur l’origine des fonds',
      'Vente annulée',
    ])
    expect(aVenir).toEqual([])
  })
})

describe('preparerEcheance', () => {
  it('accepte une condition suspensive libre', () => {
    const resultat = preparerEcheance(
      {
        ...brouillonEcheance(null, AUJOURDHUI),
        libelle: '  Obtention du permis de construire ',
        echeanceLe: '2027-01-15',
      },
      AUJOURDHUI,
    )
    expect(resultat).toEqual({
      ok: true,
      valeurs: {
        libelle: 'Obtention du permis de construire',
        echeance_le: '2027-01-15',
        faite_le: null,
        note: '',
      },
    })
  })
  it('refuse sans libellé ni date', () => {
    const resultat = preparerEcheance(brouillonEcheance(null, AUJOURDHUI), AUJOURDHUI)
    expect(resultat.ok).toBe(false)
    if (!resultat.ok) {
      expect(Object.keys(resultat.erreurs).sort()).toEqual(['echeanceLe', 'libelle'])
    }
  })
  it('une échéance tenue porte une date passée', () => {
    const base = brouillonEcheance(echeance(), AUJOURDHUI)
    expect(preparerEcheance({ ...base, faite: true, faiteLe: '2026-12-11' }, AUJOURDHUI)).toEqual({
      ok: false,
      erreurs: { faiteLe: 'Cette date ne peut pas être dans le futur.' },
    })
    const ok = preparerEcheance({ ...base, faite: true }, AUJOURDHUI)
    expect(ok.ok && ok.valeurs.faite_le).toBe(AUJOURDHUI)
  })
  it('décocher « fait » vide la date', () => {
    const base = brouillonEcheance(echeance({ faite_le: '2026-12-01' }), AUJOURDHUI)
    expect(base.faite).toBe(true)
    const resultat = preparerEcheance({ ...base, faite: false }, AUJOURDHUI)
    expect(resultat.ok && resultat.valeurs.faite_le).toBeNull()
  })
})

describe('pièces du dossier', () => {
  const piece = (
    recue_le: string | null,
    vigilance = false,
    archived_at: string | null = null,
  ) => ({
    libelle: vigilance ? 'Pièce d’identité du vendeur' : 'Titre de propriété',
    recue_le,
    vigilance,
    archived_at,
    rang: 0,
  })
  it('compte les pièces reçues, sans les retirées', () => {
    expect(
      avancementPieces([piece('2026-12-01'), piece(null), piece(null, false, '2026-12-02')]),
    ).toEqual({ recues: 1, total: 2 })
  })
  it('signale les pièces d’identité qui manquent', () => {
    expect(
      identitesManquantes([piece(null, true), piece('2026-12-01', true), piece(null)]),
    ).toEqual(['Pièce d’identité du vendeur'])
  })
  it('place une pièce ajoutée après la dernière', () => {
    expect(rangSuivant([])).toBe(0)
    expect(rangSuivant([{ rang: 3 }, { rang: 7 }])).toBe(8)
  })
  it('vérifie la saisie d’une pièce', () => {
    expect(
      preparerPiece(
        { libelle: ' Plan cadastral ', recue: false, recueLe: '', note: '' },
        AUJOURDHUI,
      ),
    ).toEqual({ ok: true, valeurs: { libelle: 'Plan cadastral', recue_le: null, note: '' } })
    expect(
      preparerPiece({ libelle: '', recue: true, recueLe: '2026-12-12', note: '' }, AUJOURDHUI),
    ).toEqual({
      ok: false,
      erreurs: {
        libelle: 'Indiquez le nom de la pièce.',
        recueLe: 'Cette date ne peut pas être dans le futur.',
      },
    })
  })
})

describe('preparerVigilance', () => {
  it('note la vérification et sa date', () => {
    expect(
      preparerVigilance({ faite: true, le: '2026-12-09', note: ' Apport : épargne ' }, AUJOURDHUI),
    ).toEqual({
      ok: true,
      valeurs: { vigilance_fonds_le: '2026-12-09', vigilance_fonds_note: 'Apport : épargne' },
    })
  })
  it('décochée, la date est vidée', () => {
    expect(preparerVigilance({ faite: false, le: '2026-12-09', note: '' }, AUJOURDHUI)).toEqual({
      ok: true,
      valeurs: { vigilance_fonds_le: null, vigilance_fonds_note: '' },
    })
  })
  it('refuse une date future', () => {
    expect(preparerVigilance({ faite: true, le: '2026-12-11', note: '' }, AUJOURDHUI).ok).toBe(
      false,
    )
  })
})
