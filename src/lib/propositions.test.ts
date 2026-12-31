import { describe, expect, it } from 'vitest'
import {
  avecAutre,
  basculerChoix,
  estCorrection,
  estVide,
  MOTIFS_PRIX,
  MOTIFS_VENTE,
  POINTS_NEGATIFS,
  propositionAEnregistrer,
  propositionDepuis,
  texteMotifPrix,
  texteMotifVente,
  textePointsNegatifs,
  texteRaisonRefus,
  type GroupePropositions,
} from './propositions'

const libelles = (groupes: readonly GroupePropositions<string>[]) =>
  groupes.map((groupe) => [groupe.titre ?? '', groupe.options.map((option) => option.libelle)])

describe('listes de la maquette', () => {
  it('garde les libellés, les groupes et l’ordre', () => {
    expect(libelles(MOTIFS_VENTE)).toEqual([
      [
        '',
        [
          'Mutation',
          'Agrandissement',
          'Achat d’un autre bien',
          'Séparation',
          'Succession',
          'Retraite',
          'Investissement',
          'Logement trop grand',
          'Raison financière',
          'Charges ou travaux trop lourds',
          'Autre',
        ],
      ],
    ])
    expect(libelles(POINTS_NEGATIFS)).toEqual([
      ['Prix', ['Prix trop élevé', 'Charges ou taxe foncière']],
      [
        'Le bien',
        [
          'Travaux à prévoir',
          'Trop petit',
          'Agencement',
          'Manque de lumière',
          'Performance énergétique',
        ],
      ],
      [
        'Extérieur et immeuble',
        ['Pas d’extérieur', 'Pas de stationnement', 'Étage ou ascenseur', 'Copropriété'],
      ],
      ['Environnement', ['Bruit', 'Vis-à-vis', 'Quartier', 'Trop loin']],
      ['', ['Autre']],
    ])
    expect(libelles(MOTIFS_PRIX)).toEqual([
      [
        '',
        [
          'Retours des visites',
          'Bien sans offre depuis longtemps',
          'Nouvelle estimation',
          'Demande du vendeur',
          'Correction d’une erreur',
          'Autre',
        ],
      ],
    ])
  })
})

describe('basculerChoix', () => {
  it('remplace le choix d’une liste à un seul choix, et l’enlève au second toucher', () => {
    expect(basculerChoix(MOTIFS_VENTE, ['mutation'], 'retraite', false)).toEqual(['retraite'])
    expect(basculerChoix(MOTIFS_VENTE, ['retraite'], 'retraite', false)).toEqual([])
  })

  it('ajoute dans l’ordre de la liste quand plusieurs choix sont possibles', () => {
    expect(basculerChoix(POINTS_NEGATIFS, ['bruit'], 'prix_trop_eleve', true)).toEqual([
      'prix_trop_eleve',
      'bruit',
    ])
    expect(basculerChoix(POINTS_NEGATIFS, ['prix_trop_eleve', 'bruit'], 'bruit', true)).toEqual([
      'prix_trop_eleve',
    ])
  })
})

describe('lecture et enregistrement', () => {
  it('range un ancien texte sous « Autre », sans le perdre', () => {
    expect(propositionDepuis(MOTIFS_VENTE, null, 'Rapprochement')).toEqual({
      choix: ['autre'],
      precision: 'Rapprochement',
    })
    expect(propositionDepuis(MOTIFS_VENTE, null, '')).toEqual({ choix: [], precision: '' })
  })

  it('écarte un code inconnu', () => {
    expect(propositionDepuis(POINTS_NEGATIFS, ['bruit', 'inconnu'], '').choix).toEqual(['bruit'])
  })

  it('coupe la précision et laisse « Autre » sans précision', () => {
    expect(propositionAEnregistrer(MOTIFS_PRIX, { choix: ['autre'], precision: '  ' }, 10)).toEqual(
      { choix: ['autre'], precision: '' },
    )
    expect(
      propositionAEnregistrer(MOTIFS_PRIX, { choix: ['sans_offre'], precision: 'x'.repeat(20) }, 10)
        .precision,
    ).toHaveLength(10)
  })

  it('reconnaît une proposition vide, et « Autre »', () => {
    expect(estVide({ choix: [], precision: '  ' })).toBe(true)
    expect(estVide({ choix: ['autre'], precision: '' })).toBe(false)
    expect(avecAutre({ choix: ['autre'], precision: '' })).toBe(true)
  })
})

describe('en une ligne', () => {
  it('montre un ancien motif écrit à la main comme avant', () => {
    expect(texteMotifVente({ motif_vente_choix: 'autre', motif_vente: 'Départ à Nantes' })).toBe(
      'Départ à Nantes',
    )
    expect(texteMotifVente({ motif_vente_choix: null, motif_vente: 'Départ à Nantes' })).toBe(
      'Départ à Nantes',
    )
    expect(texteMotifVente({ motif_vente_choix: 'autre', motif_vente: '' })).toBe('Autre')
    expect(texteMotifVente({ motif_vente_choix: null, motif_vente: ' ' })).toBe('')
  })

  it('joint les choix, puis la précision', () => {
    expect(
      textePointsNegatifs({
        visite_points_negatifs_choix: ['bruit', 'prix_trop_eleve'],
        visite_points_negatifs: 'La chambre donne sur la rue',
      }),
    ).toBe('Prix trop élevé, Bruit · La chambre donne sur la rue')
    expect(texteRaisonRefus({ raison_refus_choix: ['trop_petit'], raison_refus: '' })).toBe(
      'Trop petit',
    )
    expect(texteMotifPrix('correction_erreur', '')).toBe('Correction d’une erreur')
    expect(texteMotifPrix(null, '')).toBe('')
  })

  it('reconnaît une correction', () => {
    expect(estCorrection('correction_erreur')).toBe(true)
    expect(estCorrection(null)).toBe(false)
  })
})
