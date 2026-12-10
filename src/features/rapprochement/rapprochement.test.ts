import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import { formaterPrix } from '../../lib/nombres'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import {
  grouperParBien,
  libelleEvenement,
  proposerBienCorrespondant,
  texteTacheProposition,
  type LigneRapprochementNouveau,
} from './rapprochement'

const bien = bienEssai({ id: 'b1', adresse: '1 rue Fictive', prix: 235000 })
const contact = contactEssai({ id: 'c1', prenom: 'Camille', nom: 'Fictif' })

describe('texteTacheProposition', () => {
  it('un premier envoi : qui, quoi, et le score', () => {
    expect(texteTacheProposition({ bien, contact, score: 86, prixPropose: null })).toEqual({
      titre: 'Proposer 1 rue Fictive à Camille Fictif',
      motif: 'Correspond à 86 % à sa recherche.',
    })
  })

  it('une reproposition rappelle la baisse de prix', () => {
    const { motif } = texteTacheProposition({ bien, contact, score: 98, prixPropose: 250000 })
    expect(motif).toBe(
      `Correspond à 98 % à sa recherche. Baisse de prix : proposé à ${formaterPrix(250000)}, désormais ${formaterPrix(235000)}.`,
    )
  })
})

describe('proposerBienCorrespondant', () => {
  it('appelle la base en une opération, avec le titre et le motif de la tâche', async () => {
    const { client, appels } = fauxClient({ data: [{ id: 't1' }], error: null })
    const resultat = await proposerBienCorrespondant(client, {
      projetId: 'p1',
      bien,
      contact,
      score: 86,
      prixPropose: null,
    })
    expect(resultat.ok).toBe(true)
    expect(appels[0]).toEqual([
      'rpc',
      'proposer_bien_correspondant',
      {
        p_projet: 'p1',
        p_bien: 'b1',
        p_titre: 'Proposer 1 rue Fictive à Camille Fictif',
        p_motif: 'Correspond à 86 % à sa recherche.',
      },
    ])
  })

  it('transmet le refus de la base', async () => {
    const { client } = fauxClient({
      data: null,
      error: { code: '22023', message: 'Ce bien est déjà dans la sélection de cet acquéreur.' },
    })
    const resultat = await proposerBienCorrespondant(client, {
      projetId: 'p1',
      bien,
      contact,
      score: 86,
      prixPropose: null,
    })
    expect(resultat.ok).toBe(false)
    expect(!resultat.ok && resultat.erreur.message).toBe(
      'Ce bien est déjà dans la sélection de cet acquéreur.',
    )
  })
})

function ligne(valeurs: Partial<LigneRapprochementNouveau>): LigneRapprochementNouveau {
  return {
    bien_id: 'b1',
    evenement: 'mandat',
    evenement_le: '2026-12-10',
    ancien_prix: null,
    projet_acquereur_id: 'p1',
    contact_id: 'c1',
    score: 90,
    prix_propose: null,
    total: 3,
    ...valeurs,
  }
}

describe('grouperParBien', () => {
  it('un groupe par bien, les acquéreurs dans l’ordre reçu', () => {
    const groupes = grouperParBien(
      [
        ligne({ projet_acquereur_id: 'p1', score: 98 }),
        ligne({ projet_acquereur_id: 'p2', contact_id: 'inconnu', score: 64 }),
        ligne({
          bien_id: 'b2',
          evenement: 'baisse',
          ancien_prix: 300000,
          projet_acquereur_id: 'p3',
        }),
      ],
      {
        contact: (id) => (id === 'c1' ? contact : null),
        bien: (id) => (id === 'b1' ? bien : null),
      },
    )
    expect(groupes).toHaveLength(2)
    expect(groupes[0]).toMatchObject({ bienId: 'b1', bien, evenement: 'mandat' })
    expect(groupes[0]?.acquereurs.map((a) => [a.projetId, a.score, a.contact?.id ?? null])).toEqual(
      [
        ['p1', 98, 'c1'],
        ['p2', 64, null],
      ],
    )
    expect(groupes[1]).toMatchObject({
      bienId: 'b2',
      bien: null,
      evenement: 'baisse',
      ancienPrix: 300000,
    })
  })
})

describe('libelleEvenement', () => {
  it('dit ce qui s’est passé', () => {
    const jour = () => '10 déc.'
    expect(libelleEvenement({ evenement: 'mandat', ancienPrix: null, prix: 250000 }, jour)).toBe(
      'Entré en mandat le 10 déc.',
    )
    expect(libelleEvenement({ evenement: 'baisse', ancienPrix: 250000, prix: 235000 }, jour)).toBe(
      `Baisse de prix : ${formaterPrix(250000)} → ${formaterPrix(235000)}`,
    )
    expect(libelleEvenement({ evenement: 'baisse', ancienPrix: null, prix: null }, jour)).toBe(
      'Baisse de prix le 10 déc.',
    )
  })
})
