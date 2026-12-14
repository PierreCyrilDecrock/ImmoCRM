import { describe, expect, it } from 'vitest'
import type { GroupeAlertes } from './lecture-journee'
import {
  annonceAlertes,
  famillesAlertes,
  idFamille,
  optionsOnglets,
  titreFamille,
  type ComptesJournee,
} from './onglets-journee'

const COMPTES: ComptesJournee = {
  rappels: 8,
  rappelsEnRetard: true,
  demandes: 2,
  demandesEnRetard: false,
  taches: 5,
  tachesEnRetard: false,
  urgentes: 2,
  aSurveiller: 7,
  aProposer: 3,
}

function groupe(cle: GroupeAlertes['cle'], total: number): GroupeAlertes {
  return { cle, titre: cle, alertes: [], total, enRetard: 0 }
}

describe('optionsOnglets', () => {
  it('donne les cinq onglets dans l’ordre de la maquette, avec leur chiffre', () => {
    const options = optionsOnglets(COMPTES)
    expect(options.map((option) => option.libelle)).toEqual([
      'À rappeler',
      'Nouvelles demandes',
      'Tâches',
      'Alertes',
      'Biens à proposer',
    ])
    expect(options.map((option) => option.compteur)).toEqual([8, 2, 5, 2, 3])
    expect(options[0]?.retard).toBe(true)
  })

  it('met deux chiffres sur Alertes : les urgentes en rouge, puis celles à surveiller', () => {
    const alertes = optionsOnglets(COMPTES)[3]
    expect(alertes).toMatchObject({
      compteur: 2,
      retard: true,
      compteurSecond: 7,
      annonce: '2 urgentes, 7 à surveiller',
    })
  })

  it('sans urgente, Alertes n’a que le chiffre gris des alertes à surveiller', () => {
    const alertes = optionsOnglets({ ...COMPTES, urgentes: 0 })[3]
    expect(alertes?.compteur).toBe(7)
    expect(alertes?.retard).toBe(false)
    expect(alertes?.compteurSecond).toBeUndefined()
  })

  it('garde un onglet vide avec 0, et n’écrit rien tant que rien n’est lu', () => {
    const vides = optionsOnglets({
      ...COMPTES,
      demandes: 0,
      aProposer: 0,
      urgentes: 0,
      aSurveiller: 0,
    })
    expect(vides).toHaveLength(5)
    expect(vides[1]?.compteur).toBe(0)
    expect(vides[3]?.compteur).toBe(0)
    expect(vides[3]?.annonce).toBe('aucune alerte')
    const lus = optionsOnglets({ ...COMPTES, rappels: null, urgentes: null })
    expect(lus[0]?.compteur).toBeNull()
    expect(lus[3]?.compteur).toBeNull()
  })
})

describe('annonceAlertes', () => {
  it('accorde le singulier', () => {
    expect(annonceAlertes(1, 0)).toBe('1 urgente')
    expect(annonceAlertes(0, 1)).toBe('1 à surveiller')
  })
})

describe('famillesAlertes', () => {
  it('range les obligations personnelles dans « Mon activité » et garde l’ordre des groupes', () => {
    const { urgentes, aSurveiller } = famillesAlertes({
      urgentes: [groupe('echeance_vente', 1), groupe('mandat_echeance', 1)],
      aSurveiller: [
        groupe('retractation', 1),
        groupe('formation_retard', 1),
        groupe('checklist_retard', 2),
        groupe('tri_inactives', 1),
        groupe('contact_sans_action', 4),
      ],
    })
    expect(urgentes.map((famille) => [famille.titre, famille.total])).toEqual([
      ['Ventes et conditions', 1],
      ['Mandats échus', 1],
    ])
    expect(aSurveiller.map((famille) => [famille.titre, famille.total])).toEqual([
      ['Rétractations', 1],
      ['Mon activité', 2],
      ['Mises en vente en retard', 2],
      ['Sans prochaine action', 4],
    ])
    expect(aSurveiller[1]?.groupes.map((g) => g.cle)).toEqual(['formation_retard', 'tri_inactives'])
  })

  it('nomme les mandats selon le niveau, et donne à chaque famille son ancre', () => {
    expect(titreFamille('mandats', 'a_surveiller')).toBe('Mandats à échéance')
    expect(idFamille('urgente', 'ventes')).toBe('alertes-urgente-ventes')
  })
})
