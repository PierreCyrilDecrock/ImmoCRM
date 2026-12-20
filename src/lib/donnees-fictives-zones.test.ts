import { describe, expect, it } from 'vitest'
import {
  ANNONCES_PIGE_ZONES,
  BIENS_ZONES,
  bienZonesFictif,
  CAMPAGNES_ZONES,
  CONTACTS_ZONES,
  contactZonesFictif,
  ECHANGES_ZONES,
  JEU_ZONES,
  MARQUE_BIEN_ZONES,
  NOMBRE_LIGNES_ZONES_FICTIVES,
  PROPRIETAIRES_SUPPLEMENTAIRES,
  RANGEMENT_RUES,
} from './donnees-fictives-zones'
import { JEUX_FICTIFS } from './donnees-fictives'
import { fauxClient } from './faux-client'

const adresses = BIENS_ZONES.map((b) => b.adresse)
const nombre = (groupe: string) => BIENS_ZONES.filter((b) => b.groupe === groupe).length

describe('biens fictifs des zones', () => {
  it('suivent le jeu du script SQL : 6 proches, 2 proches, 4 isolés, 2 au centre, 3 sans position', () => {
    expect(BIENS_ZONES).toHaveLength(17)
    expect([
      nombre('six'),
      nombre('deux'),
      nombre('isole'),
      nombre('commune'),
      nombre('sans_position'),
    ]).toEqual([6, 2, 4, 2, 3])
    expect(new Set(adresses).size).toBe(17)
  })

  it('placent le groupe de 6 à moins de 60 m les uns des autres', () => {
    const six = BIENS_ZONES.filter((b) => b.groupe === 'six').flatMap((b) =>
      b.position ? [b.position] : [],
    )
    expect(six).toHaveLength(6)
    for (const a of six) {
      for (const b of six) {
        const dy = (a.latitude - b.latitude) * 111_000
        const dx = (a.longitude - b.longitude) * 111_000 * Math.cos((45.716 * Math.PI) / 180)
        expect(Math.hypot(dx, dy)).toBeLessThan(60)
      }
    }
  })

  it('marquent « commune » les positions approximatives, et laissent vide la position des autres sans coordonnées', () => {
    for (const bien of BIENS_ZONES) {
      const fiche = bienZonesFictif(bien)
      if (bien.groupe === 'commune') expect(fiche.position_source).toBe('commune')
      if (bien.groupe === 'sans_position') {
        expect(fiche.latitude).toBeNull()
        expect(fiche.longitude).toBeNull()
        expect(fiche.position_source).toBeNull()
      }
      expect(fiche.description).toBe(MARQUE_BIEN_ZONES)
      expect(fiche.ville).toBe('Oullins')
    }
  })
})

describe('zones, campagnes et contacts fictifs', () => {
  it('rangent 6 rues sur 8 et gardent 2 rues sans parent', () => {
    const rues = new Set(adresses.map((a) => a.replace(/^\d+\s+/, '')))
    expect(rues.size).toBe(8)
    const rangees = new Set(RANGEMENT_RUES.map((r) => r.adresse.replace(/^\d+\s+/, '')))
    expect(rangees.size).toBe(6)
    for (const r of RANGEMENT_RUES) expect(adresses).toContain(r.adresse)
  })

  it('ont 6 campagnes (dont une sans zone) et 2 annonces de pige', () => {
    expect(CAMPAGNES_ZONES).toHaveLength(6)
    expect(CAMPAGNES_ZONES.filter((c) => c.zone === null)).toHaveLength(1)
    expect(new Set(CAMPAGNES_ZONES.map((c) => c.type))).toEqual(
      new Set(['boitage', 'porte_a_porte', 'appels', 'pige']),
    )
    expect(ANNONCES_PIGE_ZONES).toHaveLength(2)
  })

  it('ont 9 contacts clairement faux : 06 39 98, .invalid, étiquette « fictif »', () => {
    expect(CONTACTS_ZONES).toHaveLength(9)
    const aujourdhui = '2026-12-20'
    for (const [rang, contact] of CONTACTS_ZONES.entries()) {
      const fiche = contactZonesFictif(contact, aujourdhui, null)
      expect(fiche.telephones).toEqual([expect.stringMatching(/^\+3363998\d{4}$/)])
      expect(fiche.courriels?.[0]).toMatch(/^[a-z]+\.[a-z]+@exemple\.invalid$/)
      expect(fiche.etiquettes).toContain('fictif')
      if (rang >= 0 && fiche.accord_appel === 'oui') expect(fiche.accord_appel_preuve).not.toBe('')
    }
    expect(new Set(CONTACTS_ZONES.map((c) => c.fin)).size).toBe(9)
  })

  it('varient les consentements et lient chaque campagne à des contacts', () => {
    expect(new Set(CONTACTS_ZONES.map((c) => c.accord))).toEqual(new Set(['inconnu', 'oui', 'non']))
    expect(CONTACTS_ZONES.some((c) => c.opposition)).toBe(true)
    expect(CONTACTS_ZONES.some((c) => c.client)).toBe(true)
    for (const c of CONTACTS_ZONES) if (c.bien !== null) expect(adresses).toContain(c.bien)
    for (const p of PROPRIETAIRES_SUPPLEMENTAIRES) expect(adresses).toContain(p.adresse)
    for (const e of ECHANGES_ZONES) expect(adresses).toContain(e.adresse)
  })

  it('compte 51 lignes, rues créées par la base comprises', () => {
    expect(NOMBRE_LIGNES_ZONES_FICTIVES).toBe(2 + 3 + 8 + 17 + 6 + 2 + 9 + 8 + 1 + 3)
  })
})

describe('lot « Zones »', () => {
  it('est le dernier des lots du bouton « Données fictives »', () => {
    expect(JEUX_FICTIFS.at(-1)).toBe(JEU_ZONES)
  })

  it('ne rajoute rien si le lot est déjà chargé', async () => {
    const { client, appels } = fauxClient({ data: [{ id: 'b1' }], error: null })
    const bilan = await JEU_ZONES.inserer(client)
    expect(bilan).toEqual({ ok: true, donnees: 0 })
    expect(appels.some((a) => a[0] === 'insert')).toBe(false)
  })

  it("s'arrête avec le message de la base si une création échoue", async () => {
    const { client } = fauxClient({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    })
    const bilan = await JEU_ZONES.inserer(client)
    expect(bilan.ok).toBe(false)
  })
})
