import { describe, expect, it } from 'vitest'
import { brouillonCampagneVide } from './campagnes'
import {
  avertissementZone,
  brouillonAuRetour,
  etatZoneCampagne,
  lireBrouillonGarde,
  mentionZone,
  phraseVisee,
  resumeZoneCampagne,
  serialiserBrouillon,
  type ZoneDeCampagne,
} from './zone-campagne'

const zone = (changements: Partial<ZoneDeCampagne> = {}): ZoneDeCampagne => ({
  id: 'z',
  nom: 'Thabor',
  type: 'zone',
  archived_at: null,
  contour_a_valider: false,
  ...changements,
})

describe('état de la zone d’une campagne', () => {
  it('distingue sans zone, rue, zone dessinée, archivée et à reprendre', () => {
    expect(etatZoneCampagne(undefined)).toBe('aucune')
    expect(etatZoneCampagne(null)).toBe('aucune')
    expect(etatZoneCampagne(zone({ type: 'rue', nom: 'Rue X' }))).toBe('rue')
    expect(etatZoneCampagne(zone())).toBe('active')
    expect(etatZoneCampagne(zone({ archived_at: '2026-12-01T00:00:00Z' }))).toBe('archivee')
    expect(etatZoneCampagne(zone({ type: 'quartier' }))).toBe('a_reprendre')
    expect(etatZoneCampagne(zone({ type: 'secteur' }))).toBe('a_reprendre')
    expect(etatZoneCampagne(zone({ contour_a_valider: true }))).toBe('a_reprendre')
  })

  it('une zone archivée l’emporte sur « à reprendre » ; une rue archivée reste archivée', () => {
    expect(etatZoneCampagne(zone({ type: 'quartier', archived_at: '2026-12-01T00:00:00Z' }))).toBe(
      'archivee',
    )
    expect(etatZoneCampagne(zone({ type: 'rue', archived_at: '2026-12-01T00:00:00Z' }))).toBe(
      'archivee',
    )
  })

  it('avertit pour une zone archivée ou à reprendre, en gardant son nom, et pas sinon', () => {
    expect(avertissementZone(zone({ archived_at: '2026-12-01T00:00:00Z' }))).toContain('Thabor')
    expect(avertissementZone(zone({ archived_at: '2026-12-01T00:00:00Z' }))).toContain('archivée')
    expect(avertissementZone(zone({ type: 'quartier' }))).toContain('à reprendre')
    expect(avertissementZone(zone({ type: 'quartier' }))).toContain('bilan reste consultable')
    expect(avertissementZone(zone())).toBeNull()
    // Une campagne encore sur une rue reste utilisable, sans avertissement.
    expect(avertissementZone(zone({ type: 'rue', nom: 'Rue X' }))).toBeNull()
    expect(avertissementZone(undefined)).toBeNull()
  })

  it('met une mention courte dans la liste', () => {
    expect(mentionZone(zone({ archived_at: '2026-12-01T00:00:00Z' }))).toBe('Archivée')
    expect(mentionZone(zone({ contour_a_valider: true }))).toBe('À reprendre')
    expect(mentionZone(zone())).toBeNull()
  })
})

describe('chiffres de la zone', () => {
  it('écrit « 18 rues · 41 biens » et accorde le singulier', () => {
    expect(resumeZoneCampagne(18, 41)).toBe('18 rues · 41 biens')
    expect(resumeZoneCampagne(1, 1)).toBe('1 rue · 1 bien')
    expect(resumeZoneCampagne(null, 41)).toBe('41 biens')
  })

  it('dit ce que vise la campagne selon son type', () => {
    const chiffres = { rues: 18, biens: 41, contacts: 13 }
    expect(phraseVisee('porte_a_porte', chiffres)).toBe('18 rues à parcourir')
    expect(phraseVisee('boitage', chiffres)).toBe('41 biens et 13 contacts')
    expect(phraseVisee('appels', chiffres)).toBe('41 biens et 13 contacts')
    expect(phraseVisee('pige', chiffres)).toBeNull()
    // Rues pas encore lues : on ne dit rien plutôt qu'un faux zéro.
    expect(phraseVisee('porte_a_porte', { ...chiffres, rues: null })).toBeNull()
    expect(phraseVisee('boitage', { rues: null, biens: 1, contacts: 1 })).toBe(
      '1 bien et 1 contact',
    )
  })
})

describe('brouillon gardé pendant le détour par la carte', () => {
  const garde = {
    brouillon: { ...brouillonCampagneVide('2026-12-20', 'porte_a_porte'), nom: 'Porte-à-porte' },
    nomLibre: false,
  }

  it('se garde et se relit à l’identique', () => {
    expect(lireBrouillonGarde(serialiserBrouillon(garde))).toEqual(garde)
  })

  it('refuse un texte absent, abîmé ou de mauvaise forme', () => {
    expect(lireBrouillonGarde(null)).toBeNull()
    expect(lireBrouillonGarde('pas du json')).toBeNull()
    expect(lireBrouillonGarde('{"brouillon":{},"nomLibre":false}')).toBeNull()
    expect(
      lireBrouillonGarde(
        JSON.stringify({ brouillon: { ...garde.brouillon, type: 'inconnu' }, nomLibre: false }),
      ),
    ).toBeNull()
  })

  it('au retour, choisit la zone enregistrée et suit le nom tant qu’il n’est pas touché', () => {
    const retour = brouillonAuRetour(garde, { id: 'z2', nom: 'Thabor' })
    expect(retour.brouillon.zone_id).toBe('z2')
    expect(retour.brouillon.nom).toBe('Porte-à-porte Thabor')
    expect(retour.brouillon.type).toBe('porte_a_porte')
  })

  it('au retour, garde le nom que l’utilisateur avait écrit', () => {
    const libre = { brouillon: { ...garde.brouillon, nom: 'Ma tournée' }, nomLibre: true }
    expect(brouillonAuRetour(libre, { id: 'z2', nom: 'Thabor' }).brouillon.nom).toBe('Ma tournée')
  })

  it('au retour sans zone enregistrée (tracé abandonné), rend le brouillon tel quel', () => {
    expect(brouillonAuRetour(garde, undefined)).toBe(garde)
  })
})
