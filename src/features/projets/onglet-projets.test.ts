import { describe, expect, it } from 'vitest'
import { ongletProjets } from './onglet-projets'

describe('ongletProjets', () => {
  it('reconnaît les deux onglets', () => {
    expect(ongletProjets('vendeurs')).toBe('vendeurs')
    expect(ongletProjets('acquereurs')).toBe('acquereurs')
  })

  it('ignore le reste, dont l’ancien onglet Transactions', () => {
    expect(ongletProjets('transactions')).toBeNull()
    expect(ongletProjets(null)).toBeNull()
    expect(ongletProjets(undefined)).toBeNull()
    expect(ongletProjets(3)).toBeNull()
  })
})
