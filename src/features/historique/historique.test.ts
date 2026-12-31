import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { listerHistoriqueContact, resumeChangement, texteValeur } from './historique'

describe('texteValeur', () => {
  it('écrit les valeurs comme à l’écran', () => {
    expect(texteValeur('temperature', 'tiede')).toBe('tiède')
    expect(texteValeur('roles', ['vendeur', 'acquereur'])).toBe('vendeur, acquéreur')
    expect(texteValeur('client_existant', false)).toBe('non')
    expect(texteValeur('prochaine_action_le', '2026-12-31')).toBe('31 décembre 2026')
  })

  it('dit « vide » plutôt que rien', () => {
    expect(texteValeur('source', null)).toBe('vide')
    expect(texteValeur('etiquettes', [])).toBe('vide')
    expect(texteValeur('source', { source: null, source_detail: '' })).toBe('vide')
  })

  it('réunit un groupe, la colonne principale d’abord', () => {
    expect(
      texteValeur('accord_appel', {
        accord_appel_date: '2026-12-01',
        accord_appel_preuve: 'Formulaire fictif',
        accord_appel: 'oui',
      }),
    ).toBe('oui, 1 décembre 2026, Formulaire fictif')
  })

  it('ne montre pas l’identifiant d’une autre fiche', () => {
    expect(texteValeur('recommande_par_id', '00000000-0000-4000-8000-000000000001')).toBe(
      'renseigné',
    )
  })
})

describe('resumeChangement', () => {
  const ligne = { jour: '2026-12-31', champ: 'temperature', nouvelle: 'chaud', origine: 'echange' }

  it('donne le jour, l’avant et l’après, et l’origine', () => {
    expect(resumeChangement({ ...ligne, ancienne: 'froid' })).toBe(
      '31 décembre 2026 — température : froid → chaud — lors d’un échange',
    )
  })

  it('écrit seule la valeur de départ', () => {
    expect(resumeChangement({ ...ligne, ancienne: null, origine: 'fiche' })).toBe(
      '31 décembre 2026 — température : chaud',
    )
  })
})

describe('listerHistoriqueContact', () => {
  it('lit les lignes rattachées à la personne', async () => {
    const { client, appels } = fauxClient({ data: [], error: null })
    const resultat = await listerHistoriqueContact(client, 'c1')
    expect(resultat).toEqual({ ok: true, donnees: [] })
    expect(appels).toContainEqual(['from', 'historique'])
    expect(appels).toContainEqual(['eq', 'contact_id', 'c1'])
  })
})
