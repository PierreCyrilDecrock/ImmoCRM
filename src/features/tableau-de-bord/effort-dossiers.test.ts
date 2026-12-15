import { describe, expect, it } from 'vitest'
import { estAppelProspection, type ProjetOuvert } from './effort-dossiers'

const appel = (valeurs: Partial<Parameters<typeof estAppelProspection>[0]> = {}) => ({
  type: 'appel',
  contact_id: 'c1',
  projet_vendeur_id: null,
  projet_acquereur_id: null,
  date_activite: '2026-12-10',
  ...valeurs,
})

describe('appels de prospection (la règle d’effort_hebdomadaire)', () => {
  const projets: ProjetOuvert[] = [{ contactId: 'c1', ouvertLe: '2026-12-08' }]

  it('compte un appel à une personne sans projet ce jour-là', () => {
    expect(estAppelProspection(appel({ date_activite: '2026-12-07' }), [], projets)).toBe(true)
    expect(estAppelProspection(appel({ contact_id: 'c2' }), ['vendeur'], projets)).toBe(true)
    expect(estAppelProspection(appel({ contact_id: null }), null, [])).toBe(true)
  })

  it('écarte le suivi : projet ouvert, appel consigné depuis un projet, notaire, autre type', () => {
    expect(estAppelProspection(appel(), [], projets)).toBe(false)
    expect(estAppelProspection(appel({ date_activite: '2026-12-08' }), [], projets)).toBe(false)
    expect(estAppelProspection(appel({ contact_id: 'c2', projet_vendeur_id: 'pv' }), [], [])).toBe(
      false,
    )
    expect(estAppelProspection(appel({ contact_id: 'c2' }), ['notaire'], [])).toBe(false)
    expect(estAppelProspection(appel({ contact_id: 'c2', type: 'sms' }), [], [])).toBe(false)
  })
})
