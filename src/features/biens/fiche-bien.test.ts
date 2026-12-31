import { describe, expect, it } from 'vitest'
import { formaterPrix, formaterSurface } from '../../lib/nombres'
import { bienEssai } from './bien-essai'
import {
  accordAppelCourt,
  ANCIENS_ONGLETS_BIEN,
  avecPhoto,
  derniereVisite,
  LIBELLES_ONGLETS_BIEN,
  ligneDejaPropose,
  mentionsObligatoires,
  ONGLETS_BIEN,
  phraseDernierEchange,
  prixEtSurface,
  resumeEnTete,
  RIEN_D_AUTRE_BIEN,
  statutEnTete,
  typologie,
} from './fiche-bien'

describe('prixEtSurface', () => {
  it('donne le prix et la surface connus', () => {
    expect(prixEtSurface(bienEssai({ prix: 245000, surface: 82 }))).toBe(
      `${formaterPrix(245000)} · ${formaterSurface(82)}`,
    )
    expect(prixEtSurface(bienEssai({ prix: null, surface: 82 }))).toBe(formaterSurface(82))
    expect(prixEtSurface(bienEssai({ prix: null, surface: null }))).toBe('')
  })

  it('prend la surface du terrain pour un terrain', () => {
    expect(
      prixEtSurface(
        bienEssai({ type: 'terrain', categorie: null, prix: 60000, surface_terrain: 900 }),
      ),
    ).toBe(`${formaterPrix(60000)} · ${formaterSurface(900)}`)
  })
})

describe('haut de la fiche et « À venir »', () => {
  it('ne réserve la place de la photo que s’il y en a une', () => {
    expect(avecPhoto(null)).toBe(false)
    expect(avecPhoto(0)).toBe(false)
    expect(avecPhoto(3)).toBe(true)
  })

  it('dit simplement qu’il n’y a rien d’autre après la prochaine tâche', () => {
    expect(RIEN_D_AUTRE_BIEN).toBe('Rien d’autre de prévu.')
  })
})

describe('onglets', () => {
  it('ouvre sur la vue d’ensemble et garde les anciens liens', () => {
    expect(ONGLETS_BIEN[0]).toBe('vue')
    expect(ONGLETS_BIEN).toHaveLength(5)
    expect(ANCIENS_ONGLETS_BIEN.projets).toBe('acquereurs')
    expect(LIBELLES_ONGLETS_BIEN.details).toBe('Détails et photos')
  })
})

describe('en-tête', () => {
  it('résume un appartement en « T4 · 86 m² · prix »', () => {
    expect(resumeEnTete(bienEssai({ pieces: 4, surface: 86, prix: 289000 }))).toBe(
      `T4 · ${formaterSurface(86)} · ${formaterPrix(289000)}`,
    )
  })

  it('dit le type quand les pièces manquent, et la surface du terrain pour un terrain', () => {
    expect(typologie(bienEssai({ pieces: null }))).toBe('Appartement')
    expect(typologie(bienEssai({ type: 'maison', pieces: 5 }))).toBe('Maison 5 pièces')
    expect(typologie(bienEssai({ type: 'maison', pieces: 1 }))).toBe('Maison 1 pièce')
    expect(
      resumeEnTete(
        bienEssai({ type: 'terrain', categorie: null, prix: null, surface_terrain: 900 }),
      ),
    ).toBe(`Terrain · ${formaterSurface(900)}`)
  })

  it('précise la nature du mandat quand le bien est en mandat', () => {
    expect(statutEnTete('en_mandat', 'exclusif')).toBe('En mandat exclusif')
    expect(statutEnTete('en_mandat', 'semi_exclusif')).toBe('En mandat semi-exclusif')
    expect(statutEnTete('en_mandat', null)).toBe('En mandat')
    expect(statutEnTete('sous_offre', 'exclusif')).toBe('Sous offre')
  })
})

describe('accordAppelCourt', () => {
  it('dit l’accord en quelques mots, l’opposition d’abord', () => {
    expect(accordAppelCourt({ accord_appel: 'oui', opposition_demarchage: false })).toEqual({
      permis: true,
      texte: 'Accord d’appel',
    })
    expect(accordAppelCourt({ accord_appel: 'oui', opposition_demarchage: true }).permis).toBe(
      false,
    )
    expect(accordAppelCourt({ accord_appel: 'non', opposition_demarchage: false }).texte).toBe(
      'Refuse d’être appelé',
    )
    expect(accordAppelCourt({ accord_appel: 'inconnu', opposition_demarchage: false }).texte).toBe(
      'Pas demandé',
    )
  })
})

describe('phraseDernierEchange', () => {
  it('dit le type, la personne et le jour', () => {
    expect(
      phraseDernierEchange(
        { type: 'appel', date: '2026-12-14', avec: 'Camille Fictif' },
        '2026-12-14',
      ),
    ).toBe("Dernier échange : appel avec Camille Fictif, aujourd'hui.")
    expect(
      phraseDernierEchange({ type: 'note', date: '2026-12-11', avec: null }, '2026-12-14'),
    ).toBe('Dernier échange : note, il y a 3 jours.')
    expect(
      phraseDernierEchange({ type: 'sms', date: '2026-12-13', avec: null }, '2026-12-14'),
    ).toBe('Dernier échange : SMS, hier.')
  })
})

describe('mentionsObligatoires', () => {
  const honoraires = { honoraires_montant: null, honoraires_pourcentage: 5 }

  it('vérifie DPE, GES, honoraires et statut', () => {
    const mentions = mentionsObligatoires({
      bien: { type: 'appartement', dpe_classe: 'D', ges_classe: null },
      mandat: honoraires,
      mention: 'Agent commercial immatriculé au RSAC de Villefictive',
    })
    expect(mentions.map((m) => [m.cle, m.presente])).toEqual([
      ['dpe', true],
      ['ges', false],
      ['honoraires', true],
      ['statut', true],
    ])
  })

  it('ne demande pas de diagnostic pour un terrain, et les honoraires viennent du mandat', () => {
    const mentions = mentionsObligatoires({
      bien: { type: 'terrain', dpe_classe: null, ges_classe: null },
      mandat: null,
      mention: ' ',
    })
    expect(mentions.map((m) => [m.cle, m.presente])).toEqual([
      ['honoraires', false],
      ['statut', false],
    ])
  })
})

describe('acquéreurs déjà proposés', () => {
  it('écrit la date, la visite et la raison d’un refus', () => {
    expect(
      ligneDejaPropose(
        { propose_le: '2026-12-02', raison_refus_choix: [], raison_refus: '' },
        '2026-12-14',
        '2026-12-14',
      ),
    ).toBe('Proposé le 2 déc. · visité le 14 déc.')
    expect(
      ligneDejaPropose(
        {
          propose_le: '2026-12-03',
          raison_refus_choix: ['pas_stationnement'],
          raison_refus: 'deux voitures',
        },
        null,
        '2026-12-14',
      ),
    ).toBe('Proposé le 3 déc. · Pas de stationnement · deux voitures')
  })

  it('trouve la dernière visite par le projet, ou par le contact', () => {
    const visites = [
      { date_activite: '2026-12-10', projet_acquereur_id: 'p1', contact_id: 'c1' },
      { date_activite: '2026-12-14', projet_acquereur_id: 'p1', contact_id: 'c1' },
      { date_activite: '2026-12-12', projet_acquereur_id: null, contact_id: 'c2' },
      { date_activite: '2026-12-13', projet_acquereur_id: 'p9', contact_id: 'c2' },
    ]
    expect(derniereVisite(visites, { projetId: 'p1', contactId: 'c1' })).toBe('2026-12-14')
    expect(derniereVisite(visites, { projetId: 'p2', contactId: 'c2' })).toBe('2026-12-12')
    expect(derniereVisite(visites, { projetId: 'p3', contactId: null })).toBeNull()
  })
})
