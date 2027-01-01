import { describe, expect, it } from 'vitest'
import { fauxClientTables } from '../../lib/faux-client'
import { lireJoursEtape } from './jours-etape'
import { ligneEssai } from './ligne-essai'

const AUJOURDHUI = '2027-06-18'
const projet = (id: string, etat = 'actif') => ({
  id,
  etape: 'estimation',
  etape_le: '2027-05-01',
  etat,
})
const etat = (valeur: string) => ({ etat: valeur, etape: 'estimation' })
const creation = (id: string) => [
  ligneEssai('2027-05-01', 'etape', null, 'estimation', { objet_id: id }),
  ligneEssai('2027-05-01', 'sortie', null, etat('actif'), { objet_id: id }),
]

describe('lireJoursEtape', () => {
  it('déduit la pause d’un projet repris, et laisse les autres à leur date', async () => {
    const { client } = fauxClientTables({
      historique: {
        data: [
          ...creation('repris'),
          ...creation('suivi'),
          ligneEssai('2027-05-06', 'sortie', etat('actif'), etat('perdu'), { objet_id: 'repris' }),
          ligneEssai('2027-06-14', 'sortie', etat('perdu'), etat('actif'), { objet_id: 'repris' }),
        ],
        error: null,
        count: null,
      },
    })
    const jours = await lireJoursEtape(
      client,
      'projets_vendeurs',
      [projet('repris'), projet('suivi')],
      AUJOURDHUI,
    )
    expect([...jours]).toEqual([['repris', 9]])
  })

  it('ne lit rien sans projet en cours', async () => {
    const { client, demandes } = fauxClientTables({})
    const jours = await lireJoursEtape(
      client,
      'projets_acquereurs',
      [projet('perdu', 'perdu')],
      AUJOURDHUI,
    )
    expect(jours.size).toBe(0)
    expect(demandes).toEqual([])
  })

  it('s’en passe quand l’historique est illisible', async () => {
    const { client } = fauxClientTables({
      historique: { data: null, error: { code: '42501', message: 'refus' }, status: 403 },
    })
    const jours = await lireJoursEtape(client, 'projets_vendeurs', [projet('repris')], AUJOURDHUI)
    expect(jours.size).toBe(0)
  })
})
