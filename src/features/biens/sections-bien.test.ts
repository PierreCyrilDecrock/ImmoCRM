import { describe, expect, it } from 'vitest'
import { idSectionBien, sectionBienDemandee, SECTIONS_BIEN, sectionsDuType } from './sections-bien'

describe('sections du formulaire d’un bien', () => {
  it('suit l’ordre de la maquette b06', () => {
    expect(SECTIONS_BIEN.map((section) => section.libelle)).toEqual([
      'Adresse',
      'Le bien',
      'Prix',
      'Diagnostics',
      'Propriétaires',
      'Description',
    ])
  })

  it('retire les diagnostics d’un terrain, comme ses champs', () => {
    expect(sectionsDuType('terrain').map((section) => section.id)).not.toContain('diagnostics')
    expect(sectionsDuType('appartement').map((section) => section.id)).toContain('diagnostics')
    expect(sectionsDuType('')).toHaveLength(6)
  })

  it('lit l’ancre de l’adresse', () => {
    expect(sectionBienDemandee('#diagnostics')).toBe('diagnostics')
    expect(sectionBienDemandee('le-bien')).toBe('le-bien')
    expect(sectionBienDemandee('#ailleurs')).toBeNull()
    expect(idSectionBien('prix')).toBe('section-prix')
  })
})
