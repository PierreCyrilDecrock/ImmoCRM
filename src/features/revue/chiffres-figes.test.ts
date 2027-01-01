import { describe, expect, it } from 'vitest'
import { lireChiffresRevue, phraseHygieneFigee } from './chiffres-figes'

const chiffres = {
  effort: { appels: 27, portes: 45, contacts: 5, estimations: 1 },
  objectifs: { appels: 30, portes: null, contacts: 4, estimations: 1 },
  hygiene: { sans_action: 5, en_retard: 2, vendeurs: 1 },
}

describe('lireChiffresRevue', () => {
  it('relit les chiffres figés, objectif absent compris', () => {
    expect(lireChiffresRevue(chiffres)).toEqual(chiffres)
  })
  it('une ancienne revue, ou un contenu incomplet, n’en a pas', () => {
    expect(lireChiffresRevue(null)).toBeNull()
    expect(lireChiffresRevue({})).toBeNull()
    expect(lireChiffresRevue({ ...chiffres, effort: { appels: 27 } })).toBeNull()
    expect(lireChiffresRevue({ ...chiffres, objectifs: { appels: 'x' } })).toBeNull()
  })
})

describe('phraseHygieneFigee', () => {
  it('dit les trois compteurs en clair', () => {
    expect(phraseHygieneFigee(chiffres.hygiene)).toBe(
      '5 contacts sans prochaine action, 2 tâches en retard, 1 vendeur sans compte rendu récent',
    )
    expect(phraseHygieneFigee({ sans_action: 0, en_retard: 0, vendeurs: 0 })).toBe(
      'Aucun contact sans suite, aucun retard, aucun compte rendu manquant',
    )
  })
})
