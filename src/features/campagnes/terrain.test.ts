import { describe, expect, it } from 'vitest'
import {
  dejaEnregistree,
  garderEnAttente,
  ilYaMinutes,
  lireEnAttente,
  porteDeSaisie,
  rueEtCote,
  toucherTropProche,
} from './terrain'

describe('terrain', () => {
  it('écrit la rue et le côté', () => {
    expect(rueEtCote('rue de Paris', 'pairs')).toBe('rue de Paris · côté pair')
    expect(rueEtCote('rue de Paris', 'tous')).toBe('rue de Paris · les deux côtés')
  })
  it('dit depuis quand une porte est notée', () => {
    const t = 1_800_000_000_000
    expect(ilYaMinutes(t, t + 20_000)).toBe('à l’instant')
    expect(ilYaMinutes(t, t + 3 * 60_000)).toBe('il y a 3 min')
    expect(ilYaMinutes(t, t + 61 * 60_000)).toBe('il y a 1 h')
    expect(ilYaMinutes(t + 5000, t)).toBe('à l’instant')
  })
})

describe('portes pas encore enregistrées', () => {
  // 10 décembre 2026, 14 h 30 à Paris.
  const le = Date.parse('2026-12-10T13:30:20Z')
  const porte = { cle: 2, rueId: 'r1', numero: '12', resultat: 'absent' as const, le }

  it('ne garde sur le téléphone que ce qui n’est pas enregistré, sans nom de personne', () => {
    const texte = garderEnAttente([
      { ...porte, etat: 'erreur', nomContact: 'Camille Fictif', message: 'Réseau.' },
      { ...porte, cle: 1, numero: '10', etat: 'ok' },
      { ...porte, cle: 3, numero: '14', etat: 'envoi', contactId: 'c1' },
    ])
    expect(texte).not.toContain('Camille')
    expect(lireEnAttente(texte)).toEqual([
      porte,
      { ...porte, cle: 3, numero: '14', contactId: 'c1' },
    ])
    expect(garderEnAttente([{ ...porte, etat: 'ok' }])).toBeNull()
  })

  it('ignore un contenu illisible', () => {
    for (const brut of [null, '', 'pas du JSON', '{}', '[1]', '[{"numero":"12"}]']) {
      expect(lireEnAttente(brut)).toEqual([])
    }
  })

  it('reconnaît une porte que la base avait tout de même reçue', () => {
    const recue = {
      id: 'a1',
      zone_id: 'r1',
      porte_numero: '12',
      porte_resultat: 'absent',
      contact_id: null,
      date_activite: '2026-12-10',
      heure: '14:30:00',
      created_at: '2026-12-10T13:30:21Z',
    }
    expect(dejaEnregistree(porte, [recue])).toBe(true)
    expect(dejaEnregistree(porte, [{ ...recue, heure: '09:00:00' }])).toBe(false)
    expect(dejaEnregistree(porte, [{ ...recue, porte_numero: '14' }])).toBe(false)
    expect(dejaEnregistree(porte, [{ ...recue, zone_id: 'r2' }])).toBe(false)
  })
})

describe('double toucher sur un résultat', () => {
  it('ignore un second toucher dans la demi-seconde', () => {
    expect(toucherTropProche(null, 1000)).toBe(false)
    expect(toucherTropProche(1000, 1200)).toBe(true)
    expect(toucherTropProche(1000, 1600)).toBe(false)
  })
})

describe('porte en attente', () => {
  it('compte comme un passage, au jour et à l’heure de la saisie', () => {
    const le = Date.parse('2026-12-10T13:30:20Z')
    const porte = porteDeSaisie({ cle: 4, rueId: 'r1', numero: '3', resultat: 'a_revoir', le })
    expect(porte).toMatchObject({
      id: 'attente-4',
      zone_id: 'r1',
      porte_numero: '3',
      porte_resultat: 'a_revoir',
      date_activite: '2026-12-10',
      heure: '14:30',
    })
  })
})
