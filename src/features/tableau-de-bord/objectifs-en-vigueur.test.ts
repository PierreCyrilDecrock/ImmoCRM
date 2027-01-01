import { describe, expect, it } from 'vitest'
import { ligneEssai } from '../historique/ligne-essai'
import type { Objectif } from '../objectifs/objectifs'
import {
  objectifsDesSemaines,
  passageObjectif,
  phrasePassage,
  totalObjectif,
} from './objectifs-en-vigueur'

const objectif = (annee: number, valeurs: Partial<Objectif> = {}): Objectif => ({
  id: `o${annee}`,
  user_id: 'u1',
  created_at: `${annee}-01-02T09:00:00Z`,
  updated_at: `${annee}-01-02T09:00:00Z`,
  annee,
  honoraires_vises: 90000,
  honoraire_moyen: 6000,
  taux_contacts_estimations: 10,
  taux_estimations_mandats: 40,
  taux_mandats_ventes: 50,
  effort_appels: 30,
  effort_portes: 60,
  effort_contacts: 4,
  effort_estimations: 1,
  ...valeurs,
})

const revision = (
  jour: string,
  champ: string,
  avant: number | null,
  apres: number | null,
  id = 'o2027',
) => ligneEssai(jour, champ, avant, apres, { objet: 'objectifs', objet_id: id, genre: 'valeur' })

const appels = (
  semaines: string[],
  objectifs: Objectif[],
  lignes: ReturnType<typeof revision>[],
  aujourdhui: string,
) =>
  objectifsDesSemaines(semaines, objectifs, lignes, aujourdhui).map((s) => [
    s.objectifs.appels,
    s.suppose,
  ])

describe('objectifsDesSemaines', () => {
  const lignes = [
    revision('2027-01-02', 'effort_appels', null, 20),
    revision('2027-05-05', 'effort_appels', 20, 30),
  ]

  it('compare chaque semaine à l’objectif en vigueur à sa fin', () => {
    // Changé le mercredi 5 mai : la semaine du 3 mai a déjà le nouvel objectif.
    expect(
      appels(['2027-04-26', '2027-05-03', '2027-05-10'], [objectif(2027)], lignes, '2027-05-12'),
    ).toEqual([
      [20, false],
      [30, false],
      [30, false],
    ])
  })

  it('changer l’objectif aujourd’hui ne modifie que la semaine en cours', () => {
    const semaines = ['2027-06-07', '2027-06-14']
    const avant = appels(semaines, [objectif(2027)], lignes, '2027-06-18')
    const apres = appels(
      semaines,
      [objectif(2027, { effort_appels: 50 })],
      [...lignes, revision('2027-06-18', 'effort_appels', 30, 50)],
      '2027-06-18',
    )
    expect(avant).toEqual([
      [30, false],
      [30, false],
    ])
    expect(apres).toEqual([
      [30, false],
      [50, false],
    ])
  })

  it('avant l’historique, montre le plus ancien objectif connu, et le signale', () => {
    const ancien = objectif(2026, { created_at: '2026-11-20T09:00:00Z', effort_appels: 45 })
    expect(
      appels(
        ['2026-11-02', '2026-12-14', '2026-12-28'],
        [ancien],
        [revision('2026-12-31', 'effort_appels', 40, 45, 'o2026')],
        '2026-12-31',
      ),
    ).toEqual([
      [40, true],
      [40, true],
      [45, false],
    ])
  })

  it('avant l’historique et sans objectif cette année-là, reprend celui de cette année', () => {
    const suite = [...lignes, revision('2027-02-10', 'effort_appels', 20, 35)]
    expect(appels(['2026-12-14'], [objectif(2027)], suite, '2027-02-12')).toEqual([[20, true]])
  })

  it('chaque année a son objectif ; la semaine à cheval garde celui de décembre à défaut', () => {
    const deux = [objectif(2026, { effort_appels: 15 }), objectif(2027)]
    expect(appels(['2026-12-28', '2027-01-04'], deux, lignes, '2027-01-08')).toEqual([
      [20, false],
      [20, false],
    ])
    const un = [objectif(2026, { effort_appels: 15 })]
    expect(appels(['2026-12-28', '2027-01-04'], un, [], '2027-01-08')).toEqual([
      [15, false],
      [null, false],
    ])
  })

  it('une semaine d’avant la création de l’objectif n’en a pas', () => {
    const tardif = objectif(2027, { created_at: '2027-02-10T23:30:00Z' })
    const cree = [revision('2027-02-11', 'effort_appels', null, 30)]
    expect(appels(['2027-02-01', '2027-02-08'], [tardif], cree, '2027-02-12')).toEqual([
      [null, false],
      [30, false],
    ])
  })

  it('un effort laissé vide suit le calcul avec les taux de l’époque', () => {
    const actuel = objectif(2027, { effort_contacts: null, taux_mandats_ventes: 25 })
    const revu = [revision('2027-03-10', 'taux_mandats_ventes', 50, 25)]
    const lus = objectifsDesSemaines(['2027-03-01', '2027-03-08'], [actuel], revu, '2027-03-12')
    // 15 ventes, 30 mandats, 75 estimations, 750 contacts : 15 par semaine ; puis le double.
    expect(lus.map((s) => s.objectifs.contacts)).toEqual([15, 29])
  })

  it('un objectif ajouté après coup n’existait pas avant', () => {
    const ajoute = [revision('2027-03-10', 'effort_portes', null, 60)]
    const lus = objectifsDesSemaines(
      ['2027-03-01', '2027-03-08'],
      [objectif(2027)],
      ajoute,
      '2027-03-12',
    )
    expect(lus.map((s) => s.objectifs.portes)).toEqual([null, 60])
  })
})

describe('totalObjectif', () => {
  it('additionne les objectifs de chaque semaine', () => {
    expect(totalObjectif([20, 20, 30])).toBe(70)
  })
  it('une semaine sans objectif reprend le premier connu', () => {
    expect(totalObjectif([null, 20, 30])).toBe(70)
    expect(totalObjectif([20, null, 30])).toBe(70)
    expect(totalObjectif([null, null])).toBeNull()
  })
})

describe('passageObjectif', () => {
  const semaines = ['2027-04-26', '2027-05-03', '2027-05-10']
  it('dit le dernier changement d’objectif visible', () => {
    expect(passageObjectif(semaines, [20, 30, 30])).toEqual({
      de: 20,
      vers: 30,
      semaine: '2027-05-03',
    })
  })
  it('ne dit rien sans changement, ni pour un premier objectif', () => {
    expect(passageObjectif(semaines, [30, 30, 30])).toBeNull()
    expect(passageObjectif(semaines, [null, 30, 30])).toBeNull()
  })
})

describe('phrasePassage', () => {
  it('finit par un seul point, même après un mois abrégé', () => {
    const passage = { de: 30, vers: 40, semaine: '2026-11-23' }
    expect(phrasePassage(passage, 'appels', '2027-01-01')).toBe(
      'Il est passé de 30 à 40 appels la semaine du 23 nov.',
    )
    expect(phrasePassage({ ...passage, semaine: '2027-06-14' }, 'appels', '2027-06-18')).toBe(
      'Il est passé de 30 à 40 appels la semaine du 14 juin.',
    )
  })
})
