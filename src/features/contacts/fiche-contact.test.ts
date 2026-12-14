import { describe, expect, it } from 'vitest'
import { activiteEssai } from '../activites/activite-essai'
import {
  dernierEchangeCourt,
  dernierEchangeEnTete,
  ligneAccordFiche,
  ligneProjetEnCours,
  ongletAffiche,
  ONGLETS_CONTACT,
  jaugeTemperature,
  puceTemperatureFiche,
} from './fiche-contact'

describe('onglets de la fiche', () => {
  it('ouvre sur la Vue d’ensemble, puis Activité, Projets, Tâches, Biens, sur tous les écrans', () => {
    expect(ONGLETS_CONTACT).toEqual(['vue', 'activite', 'projets', 'taches', 'biens'])
  })

  it('suit l’adresse, et mène l’ancien onglet « Infos » à la Vue d’ensemble', () => {
    expect(ongletAffiche('projets')).toBe('projets')
    expect(ongletAffiche(null)).toBe('vue')
    expect(ongletAffiche('n’importe quoi')).toBe('vue')
    expect(ongletAffiche('infos')).toBe('vue')
    expect(ongletAffiche('activite')).toBe('activite')
  })
})

describe('en-tête et Vue d’ensemble (étape H.8)', () => {
  it('dit depuis quand dure le silence', () => {
    expect(dernierEchangeEnTete({ date_activite: '2026-12-06' }, '2026-12-14')).toBe(
      'Dernier échange il y a 8 jours',
    )
    expect(dernierEchangeEnTete({ date_activite: '2026-12-13' }, '2026-12-14')).toBe(
      'Dernier échange hier',
    )
    expect(dernierEchangeEnTete({ date_activite: '2026-12-14' }, '2026-12-14')).toBe(
      "Dernier échange aujourd'hui",
    )
    expect(dernierEchangeEnTete(null, '2026-12-14')).toBe('Jamais contacté')
  })

  const sansConsentement = {
    accord_appel: 'inconnu',
    accord_appel_date: null,
    opposition_demarchage: false,
    opposition_demarchage_date: null,
  }

  it('résume l’accord pour être appelé en une ligne', () => {
    expect(
      ligneAccordFiche(
        { ...sansConsentement, accord_appel: 'oui', accord_appel_date: '2026-10-02' },
        '2026-12-14',
      ),
    ).toEqual({ permis: true, texte: 'Accord pour être appelé · noté le 2 oct.' })
    expect(ligneAccordFiche({ ...sansConsentement, accord_appel: 'oui' }, '2026-12-14')).toEqual({
      permis: true,
      texte: 'Accord pour être appelé',
    })
    expect(ligneAccordFiche(sansConsentement, '2026-12-14')).toEqual({
      permis: false,
      texte: 'Accord pour être appelé : pas demandé',
    })
    expect(
      ligneAccordFiche(
        { ...sansConsentement, accord_appel: 'non', accord_appel_date: '2026-11-20' },
        '2026-12-14',
      ),
    ).toEqual({ permis: false, texte: 'Refuse d’être appelé · noté le 20 nov.' })
  })

  it('fait passer l’opposition au démarchage avant l’accord', () => {
    expect(
      ligneAccordFiche(
        {
          accord_appel: 'oui',
          accord_appel_date: '2026-10-02',
          opposition_demarchage: true,
          opposition_demarchage_date: '2025-03-01',
        },
        '2026-12-14',
      ),
    ).toEqual({ permis: false, texte: 'S’oppose au démarchage · noté le 1 mars 2025' })
  })

  it('écrit l’étape, son ancienneté et ce qu’il faut pour passer à la suivante', () => {
    expect(
      ligneProjetEnCours({
        etape: 'Estimation',
        anciennete: '12 j',
        passage: {
          suivante: 'Suivi',
          criteres: [{ libelle: 'Avis de valeur remis', acquis: true }],
        },
      }),
    ).toBe('Estimation · 12 j · pour passer à Suivi : avis de valeur remis\u00a0✓')
    expect(
      ligneProjetEnCours({
        etape: 'Découverte',
        anciennete: '3 j',
        passage: {
          suivante: 'Estimation',
          criteres: [
            { libelle: 'Motif de la vente', acquis: true },
            { libelle: 'Délai souhaité', acquis: false },
            { libelle: 'Source du contact', acquis: false },
          ],
        },
      }),
    ).toBe(
      'Découverte · 3 j · pour passer à Estimation : motif de la vente\u00a0✓ · manque : délai souhaité, source du contact',
    )
    expect(ligneProjetEnCours({ etape: 'Mandat', anciennete: '', passage: null })).toBe('Mandat')
  })
})

describe('jauge de température', () => {
  it('compte trois barres pour Chaud (en gras), deux pour Tiède, une pour Froid', () => {
    expect(jaugeTemperature('chaud')).toEqual({ barres: 3, gras: true, attenue: false })
    expect(jaugeTemperature('tiede')).toEqual({ barres: 2, gras: false, attenue: false })
    expect(jaugeTemperature('froid')).toEqual({ barres: 1, gras: false, attenue: false })
  })

  it('n’a aucune barre pour un contact en veille : le mot seul, en gris', () => {
    expect(jaugeTemperature('veille')).toEqual({ barres: 0, gras: false, attenue: true })
  })
})

describe('puce de température de l’en-tête', () => {
  it('écrit la température avec sa jauge, sans couleur d’alerte', () => {
    expect(puceTemperatureFiche('chaud')).toEqual({
      texte: 'Chaud',
      jauge: { barres: 3, gras: true, attenue: false },
      annonce: 'Température : chaud, changer',
    })
    expect(puceTemperatureFiche('tiede').jauge?.barres).toBe(2)
    expect(puceTemperatureFiche('froid').jauge?.barres).toBe(1)
  })

  it('dit « En veille », le mot seul', () => {
    expect(puceTemperatureFiche('veille')).toMatchObject({
      texte: 'En veille',
      jauge: { barres: 0, attenue: true },
    })
  })

  it('invite à choisir quand rien n’est renseigné', () => {
    expect(puceTemperatureFiche(null)).toEqual({
      texte: 'Température',
      jauge: null,
      annonce: 'Température non renseignée, choisir',
    })
  })
})

describe('dernier échange de l’en-tête', () => {
  const AUJOURDHUI = '2026-11-24'
  /** Le texte, espaces insécables rendues visibles (« _ »). */
  const court = (valeurs: Parameters<typeof activiteEssai>[0]) =>
    dernierEchangeCourt(activiteEssai(valeurs), AUJOURDHUI).texte.replaceAll('\u00a0', '_')

  it('dit le type, le résultat d’un appel et l’ancienneté, en une ligne courte', () => {
    expect(court({ type: 'appel', resultat: 'joint', date_activite: '2026-11-17' })).toBe(
      'Appel joint_· il_y_a_7_j',
    )
    expect(court({ type: 'appel', resultat: 'pas_de_reponse', date_activite: '2026-11-23' })).toBe(
      'Appel sans réponse_· hier',
    )
    expect(court({ type: 'appel', resultat: 'messagerie', date_activite: '2026-10-27' })).toBe(
      'Appel en messagerie_· il_y_a_4_sem.',
    )
    expect(court({ type: 'appel', resultat: null, date_activite: AUJOURDHUI })).toBe(
      'Appel_· aujourd’hui',
    )
    expect(court({ type: 'rendez_vous', date_activite: '2026-08-01' })).toBe(
      'Rendez-vous_· il_y_a_3_mois',
    )
    expect(court({ type: 'sms', date_activite: '2025-01-01' })).toBe('SMS_· il_y_a_plus_d’un_an')
    expect(court({ type: 'autre', date_activite: AUJOURDHUI })).toBe('Échange_· aujourd’hui')
  })

  it('ne laisse jamais une ligne commencer par un point', () => {
    const { texte } = dernierEchangeCourt(
      activiteEssai({ type: 'appel', resultat: 'messagerie', date_activite: '2026-11-17' }),
      AUJOURDHUI,
    )
    // Seule coupure possible après le point : l'espace qui le suit.
    expect(texte).not.toMatch(/ ·/)
    expect(texte.split('·')[1]?.trim()).not.toContain(' ')
  })

  it('dit la phrase entière aux lecteurs d’écran', () => {
    expect(
      dernierEchangeCourt(
        activiteEssai({ type: 'appel', resultat: 'joint', date_activite: '2026-11-17' }),
        AUJOURDHUI,
      ).annonce,
    ).toBe('Dernier échange : appel joint, il y a 7 jours')
  })

  it('dit « Jamais contacté » sans aucun échange', () => {
    expect(dernierEchangeCourt(null, AUJOURDHUI)).toEqual({
      texte: 'Jamais contacté',
      annonce: 'Jamais contacté',
    })
  })
})
