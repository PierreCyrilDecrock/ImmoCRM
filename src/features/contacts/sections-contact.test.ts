import { describe, expect, it } from 'vitest'
import { idSection, SECTIONS_CONTACT, sectionDemandee } from './sections-contact'

describe('sections du formulaire Contact', () => {
  it('suit l’ordre de la maquette c04', () => {
    expect(SECTIONS_CONTACT.map((section) => section.libelle)).toEqual([
      'Identité',
      'Coordonnées',
      'Rôles et suivi',
      'Origine',
      'Consentement',
      'À savoir',
    ])
  })

  it('lit l’ancre de l’adresse', () => {
    expect(sectionDemandee('#consentement')).toBe('consentement')
    expect(sectionDemandee('a-savoir')).toBe('a-savoir')
    expect(sectionDemandee('')).toBeNull()
    expect(sectionDemandee('#autre')).toBeNull()
    expect(idSection('roles')).toBe('section-roles')
  })
})
