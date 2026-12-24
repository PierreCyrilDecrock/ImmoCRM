import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import {
  actionsPermises,
  anciennete,
  dateLimite,
  dureeLisible,
  finConservation,
  lireVentesDuContact,
  prochainTri,
  resumeFicheInactive,
  separer,
  triAFaire,
  type FicheInactive,
} from './fiches-inactives'

const AUJOURDHUI = '2026-12-13'

function fiche(valeurs: Partial<FicheInactive> = {}): FicheInactive {
  return {
    id: 'c1',
    type: 'personne',
    civilite: null,
    prenom: 'Octave',
    nom: 'Testancien',
    raison_sociale: '',
    roles: ['vendeur'],
    source: 'boitage',
    dernier_contact_le: '2022-09-01',
    prochaine_action_le: null,
    archived_at: null,
    ventes: 0,
    vente_en_cours: false,
    derniere_vente_le: null,
    ...valeurs,
  }
}

describe('durée d’inactivité', () => {
  it('3 ans par défaut, repère de la CNIL', () => {
    expect(dureeLisible(undefined)).toBe('36')
    expect(dureeLisible(17)).toBe('36')
    expect(dureeLisible(60)).toBe('60')
  })

  it('date limite : le même jour, autant de mois plus tôt', () => {
    expect(dateLimite(AUJOURDHUI, 36)).toBe('2023-12-13')
    expect(dateLimite('2027-02-28', 12)).toBe('2026-02-28')
  })
})

describe('actions permises', () => {
  it('un prospect : relancer, anonymiser ou supprimer', () => {
    expect(actionsPermises(fiche(), AUJOURDHUI)).toEqual({
      relancer: true,
      anonymiser: true,
      supprimer: true,
      raison: null,
    })
  })

  it('une relance déjà prévue : pas de seconde relance', () => {
    expect(actionsPermises(fiche({ prochaine_action_le: '2026-12-20' }), AUJOURDHUI).relancer).toBe(
      false,
    )
  })

  it('une vente en cours : rien à effacer', () => {
    const actions = actionsPermises(fiche({ ventes: 1, vente_en_cours: true }), AUJOURDHUI)
    expect(actions.anonymiser).toBe(false)
    expect(actions.supprimer).toBe(false)
    expect(actions.raison).toMatch(/vente est en cours/)
  })

  it('une vente de moins de 5 ans : à garder, avec la date', () => {
    const actions = actionsPermises(
      fiche({ ventes: 1, derniere_vente_le: '2023-03-10' }),
      AUJOURDHUI,
    )
    expect(actions.anonymiser).toBe(false)
    expect(actions.raison).toContain('10 mars 2028')
  })

  it('une vente de plus de 5 ans : anonymiser, jamais supprimer', () => {
    expect(
      actionsPermises(fiche({ ventes: 2, derniere_vente_le: '2021-06-30' }), AUJOURDHUI),
    ).toEqual({ relancer: true, anonymiser: true, supprimer: false, raison: null })
  })

  it('fin de conservation : 5 ans après la dernière vente', () => {
    expect(finConservation({ ventes: 1, derniere_vente_le: '2024-02-29' })).toBe('2029-02-28')
    expect(finConservation({ ventes: 0, derniere_vente_le: null })).toBeNull()
  })
})

describe('séparation', () => {
  it('les clients ayant une vente sont à part', () => {
    const { prospects, clients } = separer([
      fiche({ id: 'p' }),
      fiche({ id: 'c', ventes: 1, derniere_vente_le: '2020-01-01' }),
    ])
    expect(prospects.map((f) => f.id)).toEqual(['p'])
    expect(clients.map((f) => f.id)).toEqual(['c'])
  })
})

describe('tri trimestriel', () => {
  it('à faire s’il n’a jamais été fait', () => {
    expect(triAFaire(null, AUJOURDHUI)).toBe(true)
    expect(prochainTri(null, AUJOURDHUI)).toBe(AUJOURDHUI)
  })

  it('revient au bout d’un trimestre', () => {
    expect(triAFaire('2026-10-01', AUJOURDHUI)).toBe(false)
    expect(triAFaire('2026-09-13', AUJOURDHUI)).toBe(true)
    expect(prochainTri('2026-10-01', AUJOURDHUI)).toBe('2026-12-31')
  })
})

describe('ancienneté', () => {
  it('en années et en mois', () => {
    expect(anciennete('2022-09-01', AUJOURDHUI)).toBe('il y a 4 ans et 3 mois')
    expect(anciennete('2023-12-13', AUJOURDHUI)).toBe('il y a 3 ans')
    expect(anciennete('2023-12-14', AUJOURDHUI)).toBe('il y a 2 ans et 11 mois')
    expect(anciennete('2026-12-01', AUJOURDHUI)).toBe('il y a moins d’un mois')
  })
})

describe('ligne d’une fiche inactive', () => {
  it('rôles, dernier échange et source', () => {
    expect(resumeFicheInactive(fiche({ dernier_contact_le: '2023-10-02' }), AUJOURDHUI)).toBe(
      'Vendeur · dernier échange le 2 oct. 2023 · boitage',
    )
  })

  it('sans rôle ni source', () => {
    expect(
      resumeFicheInactive(
        fiche({ roles: [], dernier_contact_le: '2023-05-05', source: null }),
        AUJOURDHUI,
      ),
    ).toBe('Prospect · dernier échange le 5 mai 2023')
  })
})

describe('ventes d’une fiche', () => {
  it('lit les ventes d’une personne pour appliquer la règle de conservation', async () => {
    const { client, appels } = fauxClient({
      data: [{ nombre: 2, en_cours: false, derniere_le: '2019-05-01' }],
      error: null,
    })
    expect(await lireVentesDuContact(client, 'abc')).toEqual({
      ok: true,
      donnees: { ventes: 2, vente_en_cours: false, derniere_vente_le: '2019-05-01' },
    })
    expect(appels).toContainEqual(['rpc', 'contact_ventes', { p_id: 'abc' }])
  })

  it('signale une lecture qui échoue, sans supposer qu’il n’y a aucune vente', async () => {
    const { client } = fauxClient('panne')
    expect((await lireVentesDuContact(client, 'abc')).ok).toBe(false)
  })
})
