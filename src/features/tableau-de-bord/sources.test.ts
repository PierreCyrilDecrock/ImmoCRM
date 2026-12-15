import { describe, expect, it } from 'vitest'
import {
  bilanSources,
  chiffresSources,
  delaisDemandes,
  formaterDelaiReponse,
  meilleursPrescripteurs,
  minutesEntre,
  rangerSources,
  remerciementsAFaire,
  rendementSource,
  type DemandeEntrante,
  type Recommandation,
} from './sources'

const ligne = (source: string, contacts: number, mandats = 0, ventes = 0, honoraires = 0) => ({
  source,
  contacts,
  mandats,
  ventes,
  honoraires,
})

describe('sources rangées', () => {
  it('donne une ligne à chacune des sept sources, même à zéro, dans l’ordre du cadrage', () => {
    const lignes = rangerSources([ligne('recommandation', 9, 2), ligne('pige', 7)])
    expect(lignes.map((l) => l.source)).toEqual([
      'pige',
      'porte_a_porte',
      'boitage',
      'recommandation',
      'demande_entrante',
      'reseaux_sociaux_site',
      'sphere_personnelle',
    ])
    expect(lignes[0]).toMatchObject({ libelle: 'Pige', contacts: 7, mandats: 0 })
    expect(lignes[3]).toMatchObject({ contacts: 9, mandats: 2 })
    expect(lignes[1]).toMatchObject({ contacts: 0, mandats: 0, ventes: 0 })
  })

  it('n’ajoute « non renseignée » que si elle compte, et y range une origine inconnue', () => {
    expect(rangerSources([ligne('non_renseignee', 0)]).map((l) => l.source)).not.toContain(
      'non_renseignee',
    )
    const lignes = rangerSources([ligne('non_renseignee', 2), ligne('pigeon', 1, 1)])
    expect(lignes.at(-1)).toMatchObject({
      source: 'non_renseignee',
      libelle: 'Origine non renseignée',
      contacts: 3,
      mandats: 1,
    })
  })
})

describe('bilan des sources', () => {
  it('additionne et désigne la source qui rapporte le plus (ventes, puis mandats)', () => {
    const bilan = bilanSources(
      rangerSources([
        ligne('pige', 20, 3, 0),
        ligne('recommandation', 5, 1, 1, 6300),
        ligne('non_renseignee', 4, 2, 2, 9000),
      ]),
    )
    expect(bilan.totaux).toEqual({ contacts: 29, mandats: 6, ventes: 3, honoraires: 15300 })
    // L'origine non renseignée ne peut pas être « la meilleure source ».
    expect(bilan.meilleure?.source).toBe('recommandation')
    expect(bilan.maxContacts).toBe(20)
  })

  it('ne désigne aucune source tant que rien n’a été rapporté', () => {
    expect(bilanSources(rangerSources([ligne('pige', 12)])).meilleure).toBeNull()
  })

  it('dit le rendement en « 1 mandat pour N contacts »', () => {
    expect(rendementSource({ contacts: 20, mandats: 3 })).toBe('1 mandat pour 7 contacts')
    expect(rendementSource({ contacts: 1, mandats: 2 })).toBe('1 mandat pour 1 contact')
    expect(rendementSource({ contacts: 9, mandats: 0 })).toBeNull()
  })
})

describe('délai de première réponse aux demandes entrantes', () => {
  const demande = (
    recueLe: string,
    reponduLe: string | null,
    contactId = 'c',
  ): DemandeEntrante => ({
    contactId,
    personne: 'Alix Spécimen',
    projetAcquereurId: null,
    recueLe,
    reponduLe,
  })

  it('compte les minutes, jamais en négatif', () => {
    expect(minutesEntre('2026-12-11T09:00:00Z', '2026-12-11T09:45:00Z')).toBe(45)
    expect(minutesEntre('2026-12-11T09:00:00Z', '2026-12-11T08:00:00Z')).toBe(0)
  })

  it('fait la moyenne des demandes répondues et liste les autres, la plus ancienne d’abord', () => {
    const delais = delaisDemandes([
      demande('2026-12-10T09:00:00Z', '2026-12-10T09:30:00Z'),
      demande('2026-12-10T10:00:00Z', '2026-12-10T13:30:00Z'),
      demande('2026-12-11T08:00:00Z', null, 'recent'),
      demande('2026-12-09T08:00:00Z', null, 'ancien'),
    ])
    expect(delais).toMatchObject({ demandes: 4, repondues: 2, moyenne: 120, dansLHeure: 1 })
    expect(delais.sansReponse.map((d) => d.contactId)).toEqual(['ancien', 'recent'])
  })

  it('n’a pas de moyenne sans réponse', () => {
    expect(delaisDemandes([demande('2026-12-10T09:00:00Z', null)]).moyenne).toBeNull()
  })

  it('écrit un délai lisible', () => {
    expect(formaterDelaiReponse(45)).toBe('45 min')
    expect(formaterDelaiReponse(120)).toBe('2 h')
    expect(formaterDelaiReponse(200)).toBe('3 h 20')
    expect(formaterDelaiReponse(65)).toBe('1 h 05')
    expect(formaterDelaiReponse(24 * 60)).toBe('1 j')
    expect(formaterDelaiReponse(52 * 60 + 10)).toBe('2 j 4 h')
  })
})

describe('recommandations', () => {
  const reco = (valeurs: Partial<Recommandation>): Recommandation => ({
    prescripteurId: 'p1',
    prescripteur: 'Camille Exemple',
    contactId: 'c1',
    personne: 'Noa Brouillon',
    recommandeLe: '2026-11-01',
    mandats: 0,
    ventes: 0,
    remercie: true,
    ...valeurs,
  })

  it('classe les prescripteurs de la période par ventes, mandats puis recommandations', () => {
    const classement = meilleursPrescripteurs(
      [
        reco({ prescripteurId: 'p1', prescripteur: 'Camille Exemple', contactId: 'a' }),
        reco({ prescripteurId: 'p1', prescripteur: 'Camille Exemple', contactId: 'b' }),
        reco({ prescripteurId: 'p2', prescripteur: 'Dominique Inventé', mandats: 1 }),
        reco({ prescripteurId: 'p3', prescripteur: 'Alix Postiche', mandats: 1, ventes: 1 }),
        // Hors période : ne compte pas.
        reco({
          prescripteurId: 'p4',
          prescripteur: 'Andréa Maquette',
          ventes: 3,
          recommandeLe: '2025-01-01',
        }),
      ],
      { debut: '2026-06-01', fin: '2026-12-12' },
    )
    expect(classement.map((p) => [p.id, p.recommandations, p.mandats, p.ventes])).toEqual([
      ['p3', 1, 1, 1],
      ['p2', 1, 1, 0],
      ['p1', 2, 0, 0],
    ])
  })

  it('liste les remerciements à faire de moins d’un an, le plus ancien oubli d’abord', () => {
    const aFaire = remerciementsAFaire(
      [
        reco({
          prescripteurId: 'p1',
          contactId: 'a',
          personne: 'A',
          recommandeLe: '2026-12-01',
          remercie: false,
        }),
        reco({
          prescripteurId: 'p1',
          contactId: 'b',
          personne: 'B',
          recommandeLe: '2026-12-08',
          remercie: false,
        }),
        reco({
          prescripteurId: 'p2',
          prescripteur: 'Alix Postiche',
          contactId: 'c',
          recommandeLe: '2026-10-01',
          remercie: false,
        }),
        // Déjà recontacté depuis : remerciement présumé fait.
        reco({ prescripteurId: 'p3', contactId: 'd', remercie: true }),
        // Plus d'un an : l'oubli n'est plus signalé.
        reco({ prescripteurId: 'p4', contactId: 'e', recommandeLe: '2025-11-01', remercie: false }),
      ],
      '2026-12-12',
    )
    expect(aFaire.map((r) => r.prescripteurId)).toEqual(['p2', 'p1'])
    expect(aFaire[1]?.recommandes.map((r) => r.personne)).toEqual(['B', 'A'])
  })
})

describe('chiffres des tuiles de l’onglet Sources (étape H.15)', () => {
  it('comptent comme leurs listes', () => {
    const recommandation = (
      prescripteurId: string,
      le: string,
      remercie = false,
    ): Recommandation => ({
      prescripteurId,
      prescripteur: prescripteurId,
      contactId: `${prescripteurId}-${le}`,
      personne: 'Personne fictive',
      recommandeLe: le,
      mandats: 0,
      ventes: 0,
      remercie,
    })
    const chiffres = chiffresSources(
      {
        demandes: [
          {
            contactId: 'c1',
            personne: 'A',
            projetAcquereurId: null,
            recueLe: '2026-12-01T09:00:00Z',
            reponduLe: null,
          },
        ],
        recommandations: [
          recommandation('p1', '2026-12-01'),
          recommandation('p1', '2026-11-01', true),
          recommandation('p2', '2026-01-10', true),
        ],
        sphere: { contacts: [], total: 7 },
      },
      { debut: '2026-09-21', fin: '2026-12-12' },
      '2026-12-12',
    )
    expect(chiffres).toEqual({ demandes: 1, prescripteurs: 1, remerciements: 1, sphere: 7 })
  })
})
