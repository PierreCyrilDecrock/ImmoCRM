import { describe, expect, it } from 'vitest'
import { ligneEssai } from '../historique/ligne-essai'
import { calculerParcours, mediane, type ProjetParcours } from './parcours-projets'

const etat = (valeur: string, etape: string, motif: string | null = null) => ({
  etat: valeur,
  etape,
  motif_perte: motif,
  recontacter_le: null,
})

/** Les lignes d'un projet de vente créé un jour, puis passé d'étape en étape. */
function vente(id: string, suite: readonly (readonly [string, string])[]) {
  return suite.map(([jour, etape], rang) =>
    ligneEssai(jour, 'etape', rang === 0 ? null : (suite[rang - 1]?.[1] ?? null), etape, {
      objet_id: id,
    }),
  )
}

const sortie = (
  id: string,
  jour: string,
  de: string,
  vers: string,
  etape: string,
  motif?: string,
) => ligneEssai(jour, 'sortie', etat(de, etape), etat(vers, etape, motif ?? null), { objet_id: id })

const projet = (
  id: string,
  etape: string,
  valeur = 'actif',
  le = '2027-01-01',
): ProjetParcours => ({
  id,
  etape,
  etape_le: le,
  etat: valeur,
  contact_id: null,
  bien_id: null,
})

const AUJ = '2027-06-18'
const duree = (parcours: ReturnType<typeof calculerParcours>, etape: string) =>
  parcours.durees.find((d) => d.etape === etape)

describe('mediane', () => {
  it('prend le milieu, ou la moyenne des deux du milieu', () => {
    expect(mediane([30, 4, 9])).toBe(9)
    expect(mediane([1, 2, 3, 10])).toBe(2.5)
    expect(mediane([])).toBeNull()
  })
})

describe('calculerParcours : durées', () => {
  // Trois projets vérifiés à la main : Découverte du 5 au 14 janvier (9 j), du 1er au 21
  // février (20 j), et du 28 février au 3 mars (3 j, février a 28 jours en 2027).
  const trois = [
    ...vente('a', [
      ['2027-01-05', 'decouverte'],
      ['2027-01-14', 'estimation'],
    ]),
    ...vente('b', [
      ['2027-02-01', 'decouverte'],
      ['2027-02-21', 'estimation'],
    ]),
    ...vente('c', [
      ['2027-02-28', 'decouverte'],
      ['2027-03-03', 'estimation'],
    ]),
  ]
  const projets = ['a', 'b', 'c'].map((id) => projet(id, 'estimation'))

  it('donne la durée de chaque projet, sans médiane sous cinq projets', () => {
    const decouverte = duree(calculerParcours('vendeurs', projets, trois, AUJ), 'decouverte')
    expect(decouverte?.passages.map((p) => [p.projet.id, p.jours])).toEqual([
      ['c', 3],
      ['a', 9],
      ['b', 20],
    ])
    expect(decouverte?.mediane).toBeNull()
  })

  it('donne une médiane dès cinq projets', () => {
    const lignes = [
      ...trois,
      ...vente('d', [
        ['2027-03-01', 'decouverte'],
        ['2027-03-31', 'estimation'],
      ]),
      ...vente('e', [
        ['2027-04-01', 'decouverte'],
        ['2027-04-08', 'estimation'],
      ]),
    ]
    const tous = [...projets, projet('d', 'estimation'), projet('e', 'estimation')]
    const parcours = calculerParcours('vendeurs', tous, lignes, AUJ)
    // 3, 7, 9, 20, 30
    expect(duree(parcours, 'decouverte')?.mediane).toBe(9)
    expect(parcours.plusLongue?.etape).toBe('decouverte')
  })

  it('ne compte pas une étape encore en cours, ni un projet mis de côté', () => {
    const lignes = [
      ...vente('a', [['2027-01-05', 'decouverte']]),
      ...vente('b', [['2027-01-05', 'decouverte']]),
      sortie('b', '2027-02-05', 'actif', 'a_recontacter', 'decouverte'),
    ]
    const decouverte = duree(
      calculerParcours(
        'vendeurs',
        [projet('a', 'decouverte'), projet('b', 'decouverte', 'a_recontacter')],
        lignes,
        AUJ,
      ),
      'decouverte',
    )
    expect(decouverte?.passages).toEqual([])
    expect(decouverte?.enCours.map((p) => p.projet.id)).toEqual(['a', 'b'])
  })

  it('compte l’étape d’un projet perdu : elle est finie', () => {
    const lignes = [
      ...vente('a', [['2027-01-05', 'decouverte']]),
      sortie('a', '2027-01-25', 'actif', 'perdu', 'decouverte'),
    ]
    const parcours = calculerParcours('vendeurs', [projet('a', 'decouverte', 'perdu')], lignes, AUJ)
    expect(duree(parcours, 'decouverte')?.passages[0]?.jours).toBe(20)
  })

  it('écarte une durée dont le début est inconnu, et la compte à part', () => {
    const lignes = [
      ligneEssai('2027-01-10', 'etape', 'decouverte', 'estimation', { objet_id: 'a' }),
    ]
    const parcours = calculerParcours('vendeurs', [projet('a', 'estimation')], lignes, AUJ)
    expect(duree(parcours, 'decouverte')?.passages).toEqual([])
    expect(duree(parcours, 'decouverte')?.debutsInconnus).toBe(1)
  })

  it('garde les douze derniers mois, et passe le changement d’année', () => {
    const lignes = [
      // Finie en juin 2026 : hors des douze mois (juillet 2026 à juin 2027).
      ...vente('a', [
        ['2026-06-01', 'decouverte'],
        ['2026-06-30', 'estimation'],
      ]),
      ...vente('b', [
        ['2026-12-28', 'decouverte'],
        ['2027-01-02', 'estimation'],
      ]),
    ]
    const parcours = calculerParcours(
      'vendeurs',
      [projet('a', 'estimation'), projet('b', 'estimation')],
      lignes,
      AUJ,
    )
    expect(duree(parcours, 'decouverte')?.passages.map((p) => p.jours)).toEqual([5])
  })

  it('montre les étapes de chaque côté, sans « Mandat signé »', () => {
    expect(calculerParcours('vendeurs', [], [], AUJ).durees.map((d) => d.libelle)).toEqual([
      'Premier contact',
      'Découverte',
      'Estimation',
      'Suivi',
    ])
    expect(calculerParcours('acquereurs', [], [], AUJ).durees.map((d) => d.libelle)).toEqual([
      'Demande',
      'Qualification',
      'Sélection',
      'Visites',
    ])
  })
})

describe('calculerParcours : pertes', () => {
  const lignes = [
    sortie('a', '2027-03-31', 'actif', 'perdu', 'estimation', 'abandon'),
    sortie('a', '2027-04-20', 'perdu', 'actif', 'estimation'),
    sortie('a', '2027-06-02', 'actif', 'perdu', 'suivi', 'mandat_ailleurs'),
    sortie('b', '2027-06-10', 'actif', 'perdu', 'estimation'),
    // Perdu puis remis le même jour : rien ne s'est passé.
    sortie('c', '2027-06-11', 'actif', 'perdu', 'estimation'),
    ligneEssai('2027-06-11', 'sortie', etat('perdu', 'estimation'), etat('actif', 'estimation'), {
      objet_id: 'c',
      change_le: '2027-06-11T11:00:00+00:00',
    }),
  ]
  const projets = [
    projet('a', 'suivi', 'perdu'),
    projet('b', 'estimation', 'perdu'),
    projet('c', 'estimation'),
    projet('ancien', 'estimation', 'perdu'),
  ]
  const parcours = calculerParcours('vendeurs', projets, lignes, AUJ)

  it('date chaque perte, la plus récente d’abord, et reconnaît une reprise', () => {
    expect(parcours.pertes.map((p) => [p.projet.id, p.jour, p.etape, p.repriseLe])).toEqual([
      ['b', '2027-06-10', 'estimation', null],
      ['a', '2027-06-02', 'suivi', null],
      ['a', '2027-03-31', 'estimation', '2027-04-20'],
    ])
    expect(parcours.reprises).toHaveLength(1)
  })

  it('compte les pertes par mois depuis le début de l’historique, mois vides compris', () => {
    expect(parcours.parMois.map((m) => [m.mois, m.nombre])).toEqual([
      ['2026-12', 0],
      ['2027-01', 0],
      ['2027-02', 0],
      ['2027-03', 1],
      ['2027-04', 0],
      ['2027-05', 0],
      ['2027-06', 2],
    ])
  })

  it('dit l’étape où les projets se perdent', () => {
    expect(parcours.parEtape.map((e) => [e.etape, e.nombre])).toEqual([
      ['estimation', 2],
      ['suivi', 1],
    ])
    expect(parcours.etapesFaibles.map((e) => e.etape)).toEqual(['estimation'])
  })

  it('compte à part un projet perdu avant l’historique', () => {
    expect(parcours.pertesSansDate).toBe(1)
  })

  it('range une perte d’après minuit à Paris dans le mois qui commence', () => {
    const minuit = calculerParcours(
      'vendeurs',
      [projet('a', 'suivi', 'perdu')],
      [
        ligneEssai('2027-06-01', 'sortie', etat('actif', 'suivi'), etat('perdu', 'suivi'), {
          objet_id: 'a',
          change_le: '2027-05-31T22:30:00+00:00',
        }),
      ],
      AUJ,
    )
    expect(minuit.parMois.at(-1)).toEqual({ mois: '2027-06', nombre: 1 })
  })

  it('ne montre pas plus de douze mois', () => {
    const plusTard = calculerParcours('vendeurs', projets, lignes, '2028-02-10')
    expect(plusTard.parMois).toHaveLength(12)
    expect(plusTard.parMois[0]?.mois).toBe('2027-03')
    expect(calculerParcours('vendeurs', projets, lignes, '2028-04-10').pertes).toHaveLength(2)
  })
})
