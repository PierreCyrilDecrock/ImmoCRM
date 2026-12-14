import { describe, expect, it } from 'vitest'
import { bienEssai } from './bien-essai'
import { FILTRES_BIENS_VIDES } from './filtres'
import {
  adresseBiens,
  AUTRES_STATUTS,
  cheminVueBiens,
  filtresDuMenu,
  lireAffichageBiens,
  pastilleDuStatut,
  resumeCarteBien,
  statutDeCarte,
  ligneBien,
  prixDeListe,
  typeCourt,
  typeEtSurface,
  vueBiensLue,
} from './liste-biens'

// Le séparateur de milliers français est une espace insécable : on la ramène à une espace.
const lisible = (texte: string) => texte.replace(/\s/g, ' ')

describe('prix d’une ligne', () => {
  it('écrit le prix en euros', () => {
    const prix = prixDeListe(285000)
    expect(lisible(prix.texte)).toBe('285 000 €')
    expect(prix.aFixer).toBe(false)
  })

  it('dit « Prix à fixer » quand il manque', () => {
    expect(prixDeListe(null)).toEqual({ texte: 'Prix à fixer', aFixer: true })
  })

  it('garde un prix nul : il est renseigné', () => {
    expect(prixDeListe(0).aFixer).toBe(false)
  })
})

describe('type court', () => {
  it('écrit « T3 » pour un appartement dont on connaît les pièces', () => {
    expect(typeCourt({ type: 'appartement', pieces: 3 })).toBe('T3')
    expect(typeCourt({ type: 'appartement', pieces: 1 })).toBe('T1')
  })

  it('garde « Appartement » sans nombre de pièces', () => {
    expect(typeCourt({ type: 'appartement', pieces: null })).toBe('Appartement')
    expect(typeCourt({ type: 'appartement', pieces: 0 })).toBe('Appartement')
  })

  it('nomme les autres types d’un mot', () => {
    expect(typeCourt({ type: 'maison', pieces: 5 })).toBe('Maison')
    expect(typeCourt({ type: 'terrain', pieces: null })).toBe('Terrain')
    expect(typeCourt({ type: 'commerce', pieces: 2 })).toBe('Commerce')
  })
})

describe('type et surface', () => {
  it('joint le type court et la surface', () => {
    expect(lisible(typeEtSurface(bienEssai({ pieces: 3, surface: 64 })))).toBe('T3 · 64 m²')
    expect(lisible(typeEtSurface(bienEssai({ type: 'maison', pieces: 5, surface: 118 })))).toBe(
      'Maison · 118 m²',
    )
  })

  it('prend la surface du terrain pour un terrain', () => {
    const terrain = bienEssai({
      type: 'terrain',
      categorie: null,
      surface: 10,
      surface_terrain: 1200,
    })
    expect(lisible(typeEtSurface(terrain))).toBe('Terrain · 1 200 m²')
  })

  it('écrit les décimales à la française', () => {
    expect(lisible(typeEtSurface(bienEssai({ pieces: 2, surface: 45.5 })))).toBe('T2 · 45,5 m²')
  })

  it('montre le type seul sans surface', () => {
    expect(typeEtSurface(bienEssai({ type: 'maison', surface: null }))).toBe('Maison')
  })
})

describe('ligne d’un bien', () => {
  it('donne l’adresse, le prix, le type et la surface, puis la commune', () => {
    const ligne = ligneBien(
      bienEssai({
        adresse: '8 impasse des Essais',
        code_postal: '00000',
        ville: 'Villefictive',
        prix: 320000,
        pieces: 4,
        surface: 82,
      }),
    )
    expect(ligne.adresse).toBe('8 impasse des Essais')
    expect(lisible(ligne.prix.texte)).toBe('320 000 €')
    expect(lisible(ligne.typeEtSurface)).toBe('T4 · 82 m²')
    expect(ligne.commune).toBe('00000 Villefictive')
  })

  it('n’a pas de troisième ligne sans commune', () => {
    expect(ligneBien(bienEssai()).commune).toBeNull()
    expect(ligneBien(bienEssai({ ville: 'Villefictive' })).commune).toBe('Villefictive')
  })
})

describe('vues de la page Biens', () => {
  it('lit la vue dans l’adresse, « Biens » par défaut', () => {
    expect(vueBiensLue('mandats')).toBe('mandats')
    expect(vueBiensLue(null)).toBe('biens')
    expect(vueBiensLue('autre')).toBe('biens')
    expect(vueBiensLue('archives')).toBe('archives')
  })

  it('donne l’adresse de chaque vue', () => {
    expect(cheminVueBiens('mandats')).toBe('/biens?vue=mandats')
    expect(cheminVueBiens('biens')).toBe('/biens')
    expect(cheminVueBiens('archives')).toBe('/biens?vue=archives')
  })
})

describe('cartes de la vue Biens', () => {
  const t4 = bienEssai({ type: 'appartement', pieces: 4, surface: 86 })

  it('ajoute la nature du mandat en cours au résumé', () => {
    expect(lisible(resumeCarteBien(t4, { type: 'exclusif', date_fin: '2027-03-14' }))).toBe(
      'T4 · 86 m² · exclusif',
    )
    expect(lisible(resumeCarteBien(t4, { type: 'semi_exclusif', date_fin: null }))).toBe(
      'T4 · 86 m² · semi-exclusif',
    )
  })

  it('se passe du mandat quand le bien n’en a pas', () => {
    expect(lisible(resumeCarteBien(t4, undefined))).toBe('T4 · 86 m²')
  })

  it('signale un mandat échu en rouge', () => {
    const enMandat = bienEssai({ statut: 'en_mandat' })
    expect(
      statutDeCarte(enMandat, { type: 'simple', date_fin: '2026-12-12' }, '2026-12-14'),
    ).toEqual({
      libelle: 'Mandat échu',
      genre: 'danger',
    })
  })

  it('garde le statut du bien tant que le mandat court', () => {
    const enMandat = bienEssai({ statut: 'en_mandat' })
    expect(
      statutDeCarte(enMandat, { type: 'simple', date_fin: '2026-12-14' }, '2026-12-14').libelle,
    ).toBe('En mandat')
    expect(statutDeCarte(enMandat, undefined, '2026-12-14').libelle).toBe('En mandat')
    expect(statutDeCarte(bienEssai({ statut: 'vendu' }), undefined, '2026-12-14').genre).toBe(
      'fort',
    )
  })
})

describe('filtres de la vue Biens', () => {
  it('trouve la pastille d’un statut, ou aucune pour un statut du menu', () => {
    expect(pastilleDuStatut('')).toBe('')
    expect(pastilleDuStatut('en_mandat')).toBe('en_mandat')
    expect(pastilleDuStatut('repere')).toBeNull()
  })

  it('range dans le menu les statuts sans pastille', () => {
    expect(AUTRES_STATUTS.map((s) => s.valeur)).toEqual(['repere', 'en_veille', 'retire'])
  })

  it('compte les filtres du menu sans les pastilles', () => {
    expect(filtresDuMenu(FILTRES_BIENS_VIDES)).toBe(0)
    expect(filtresDuMenu({ ...FILTRES_BIENS_VIDES, statut: 'en_mandat' })).toBe(0)
    expect(filtresDuMenu({ ...FILTRES_BIENS_VIDES, statut: 'en_veille', type: 'maison' })).toBe(2)
    expect(filtresDuMenu({ ...FILTRES_BIENS_VIDES, prixMin: '200000', prixMax: 'abc' })).toBe(1)
  })

  it('garde les cartes par défaut, le tableau s’il a été choisi', () => {
    expect(lireAffichageBiens(null)).toBe('cartes')
    expect(lireAffichageBiens('tableau')).toBe('tableau')
    expect(lireAffichageBiens('autre')).toBe('cartes')
  })
})

describe('retour de la fiche vers la page Biens', () => {
  it('garde l’onglet, rien d’autre', () => {
    expect(adresseBiens('?vue=archives')).toBe('/biens?vue=archives')
    expect(adresseBiens('?vue=mandats&tuile=echus')).toBe('/biens?vue=mandats')
    expect(adresseBiens('')).toBe('/biens')
    expect(adresseBiens('?vue=inconnue')).toBe('/biens')
  })
})
