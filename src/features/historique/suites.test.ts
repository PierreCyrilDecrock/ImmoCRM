import { describe, expect, it } from 'vitest'
import { ligneEssai, VENTE_ESSAI } from './ligne-essai'
import { phrasePerte, reportsEcheance, suiteAccords, suiteSorties } from './suites'

const AUJOURDHUI = '2027-06-18'
const etat = (valeur: string, etape: string) => ({ etat: valeur, etape })

describe('reportsEcheance', () => {
  it('compte les reports et garde la première date', () => {
    const reports = reportsEcheance(VENTE_ESSAI, true, AUJOURDHUI)
    expect(reports?.resume).toBe('Repoussée 2 fois, prévue au départ le 30 avril')
    expect(reports?.suite.map(({ texte, valeur }) => [texte, valeur])).toEqual([
      ['Repoussée au 30 septembre', '+ 61 j'],
      ['Repoussée au 31 juillet', '+ 92 j'],
      ['Première échéance : 30 avril', undefined],
    ])
  })

  it('ne devine pas la date de départ d’un projet plus ancien que l’historique', () => {
    const ligne = ligneEssai('2027-04-22', 'echeance_souhaitee', '2027-03-31', '2027-08-31')
    expect(reportsEcheance([ligne], false, AUJOURDHUI)?.resume).toBe(
      'Repoussée une fois depuis le 31 décembre 2026',
    )
  })

  it('distingue une échéance avancée, et se tait pour une première date', () => {
    const avance = ligneEssai('2027-04-22', 'echeance_souhaitee', '2027-08-31', '2027-07-31')
    expect(reportsEcheance([avance], true, AUJOURDHUI)?.resume).toBe(
      'Avancée une fois, prévue au départ le 31 août',
    )
    const premiere = ligneEssai('2027-04-22', 'echeance_souhaitee', null, '2027-08-31')
    expect(reportsEcheance([premiere], true, AUJOURDHUI)).toBeNull()
  })
})

describe('phrasePerte', () => {
  it('date la perte, donne l’étape et compte les reprises', () => {
    const lignes = [
      ligneEssai('2027-02-09', 'sortie', etat('actif', 'decouverte'), etat('perdu', 'decouverte')),
      ligneEssai('2027-03-01', 'sortie', etat('perdu', 'decouverte'), etat('actif', 'decouverte')),
      ligneEssai('2027-04-09', 'sortie', etat('actif', 'estimation'), etat('perdu', 'estimation')),
    ]
    expect(phrasePerte(lignes.slice(2), AUJOURDHUI)).toBe('Perdu le 9 avril, à l’étape Estimation')
    expect(phrasePerte(lignes, AUJOURDHUI)).toBe(
      'Perdu le 9 avril, à l’étape Estimation. Déjà repris une fois',
    )
  })

  it('dit seulement « avant » quand la perte est plus ancienne que l’historique', () => {
    expect(phrasePerte([], AUJOURDHUI)).toBe('Perdu avant le 31 décembre 2026')
  })
})

describe('suiteSorties', () => {
  it('donne les pertes et les reprises, la plus récente d’abord', () => {
    expect(
      suiteSorties(VENTE_ESSAI, AUJOURDHUI).map(({ texte, detail }) => [texte, detail]),
    ).toEqual([
      ['Offre acceptée', undefined],
      ['Remis dans le pipeline à l’étape Estimation', undefined],
      ['Perdu à l’étape Estimation', 'Motif : Mandat signé ailleurs'],
    ])
  })
})

describe('suiteAccords', () => {
  const accord = (valeur: string, preuve = '') => ({
    accord_appel: valeur,
    accord_appel_date: null,
    accord_appel_preuve: preuve,
  })

  it('suit l’accord donné, retiré, et « Devient client »', () => {
    const lignes = [
      ligneEssai(
        '2027-01-26',
        'accord_appel',
        accord('inconnu'),
        accord('oui', 'Dit au téléphone'),
      ),
      ligneEssai('2027-04-20', 'client_existant', false, true),
      ligneEssai('2027-05-02', 'accord_appel', accord('oui', 'Dit au téléphone'), accord('non')),
      ligneEssai(
        '2027-05-03',
        'opposition_demarchage',
        { opposition_demarchage: false },
        { opposition_demarchage: true },
      ),
    ]
    expect(suiteAccords(lignes).map(({ texte }) => texte)).toEqual([
      'S’oppose au démarchage',
      'Accord retiré',
      'Devient client',
      'Accord donné',
    ])
    expect(suiteAccords(lignes)[3]?.detail).toBe('Dit au téléphone')
  })

  it('se tait pour la situation de départ et pour une preuve corrigée', () => {
    expect(suiteAccords([ligneEssai('2027-01-12', 'accord_appel', null, accord('oui'))])).toEqual(
      [],
    )
    const corrigee = ligneEssai(
      '2027-02-01',
      'accord_appel',
      accord('oui', 'Au téléphone'),
      accord('oui', 'Par écrit'),
    )
    expect(suiteAccords([corrigee])).toEqual([])
  })
})
