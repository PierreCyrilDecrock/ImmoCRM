import { describe, expect, it } from 'vitest'
import { lireCsv, type CollectionEntites } from '../donnees-territoire/lib.ts'
import {
  additionner,
  agregerVentes,
  alleger,
  colonneDpe,
  ecrireJeu,
  ecrireParcelles,
  indexerUnites,
  indicateursLogement,
  mediane,
  pourcentage,
  sommesLogement,
  uniteDuPoint,
  ventesDuFichier,
  VENTES_MINIMUM,
} from './lib.ts'

describe('statistiques', () => {
  it('médiane', () => {
    expect(mediane([])).toBeNull()
    expect(mediane([3, 1, 2])).toBe(2)
    expect(mediane([1, 2, 3, 10])).toBe(2.5)
  })
  it('pourcentage', () => {
    expect(pourcentage(1, 3)).toBe(33)
    expect(pourcentage(null, 3)).toBeNull()
    expect(pourcentage(1, 0)).toBeNull()
  })
})

const carre: CollectionEntites = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { code: 'A' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
            [0, 0],
          ],
          [
            [4, 4],
            [6, 4],
            [6, 6],
            [4, 6],
            [4, 4],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { code: 'B' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [10, 0],
            [20, 0],
            [20, 10],
            [10, 10],
            [10, 0],
          ],
        ],
      },
    },
  ],
}

describe('uniteDuPoint', () => {
  const unites = indexerUnites(carre)
  it('trouve l’unité qui contient le point', () => {
    expect(uniteDuPoint(2, 2, unites)).toBe('A')
    expect(uniteDuPoint(15, 5, unites)).toBe('B')
  })
  it('ignore un point dans un trou ou hors de tout', () => {
    expect(uniteDuPoint(5, 5, unites)).toBeNull()
    expect(uniteDuPoint(50, 50, unites)).toBeNull()
  })
})

const EN_TETE =
  'id_mutation,nature_mutation,valeur_fonciere,code_commune,type_local,surface_reelle_bati,longitude,latitude'
function dvf(...lignes: string[]) {
  return lireCsv([EN_TETE, ...lignes].join('\n'))
}

describe('ventesDuFichier', () => {
  it('garde une vente d’un seul appartement avec son prix au m²', () => {
    const ventes = ventesDuFichier(dvf('m1,Vente,200000,69149,Appartement,50,4.8,45.7'))
    expect(ventes).toEqual([
      { type: 'appartement', prixM2: 4000, longitude: 4.8, latitude: 45.7, commune: '69149' },
    ])
  })
  it('compte une maison, et ignore une dépendance', () => {
    const ventes = ventesDuFichier(
      dvf(
        'm1,Vente,300000,69149,Maison,100,4.8,45.7',
        'm1,Vente,300000,69149,Dépendance,,4.8,45.7',
      ),
    )
    expect(ventes).toHaveLength(1)
    expect(ventes[0]?.type).toBe('maison')
  })
  it('écarte les ventes de plusieurs logements, les autres natures et les prix absurdes', () => {
    expect(
      ventesDuFichier(
        dvf(
          'm1,Vente,400000,69149,Appartement,50,4.8,45.7',
          'm1,Vente,400000,69149,Appartement,60,4.8,45.7',
        ),
      ),
    ).toEqual([])
    expect(ventesDuFichier(dvf('m2,Echange,200000,69149,Appartement,50,4.8,45.7'))).toEqual([])
    expect(ventesDuFichier(dvf('m3,Vente,1000,69149,Appartement,50,4.8,45.7'))).toEqual([])
    expect(ventesDuFichier(dvf('m4,Vente,200000,69149,Appartement,5,4.8,45.7'))).toEqual([])
    expect(ventesDuFichier(dvf('m5,Vente,200000,69149,Appartement,50,,'))).toEqual([])
  })
})

describe('agregerVentes', () => {
  const vente = (type: 'appartement' | 'maison', prixM2: number, unite = 'U') => ({
    type,
    prixM2,
    unite,
  })
  it('publie la médiane arrondie à 10 € seulement à partir du minimum de ventes', () => {
    const assez = Array.from({ length: VENTES_MINIMUM }, (_, i) => vente('appartement', 3000 + i))
    const [prixApp, prixMaison, nb] =
      agregerVentes([...assez, vente('maison', 5000)]).get('U') ?? []
    expect(prixApp).toBe(3000)
    expect(prixMaison).toBeNull()
    expect(nb).toBe(VENTES_MINIMUM + 1)
  })
  it('ne publie jamais le prix d’une vente isolée', () => {
    expect(agregerVentes([vente('appartement', 3333)]).get('U')).toEqual([null, null, 1])
  })
})

describe('logement', () => {
  const ligne = {
    'Logements (princ)': '1000',
    'Logements vacants (princ)': '70',
    'Maisons (princ)': '200',
    'Appartements (princ)': '700',
    'Résid principales (princ)': '900',
    'Résid princ avt 1919 (princ)': '100',
    'Résid princ 1919 à 1945 (princ)': '80',
    'Résid princ avt 2021 (princ)': '900',
    'Ménages (princ)': '900',
    'Ménages emménagés depuis 10 ans ou plus (princ)': '450',
    'Résid princ combustible principal chauffage fioul (princ)': '27',
  }
  it('calcule les cinq indicateurs', () => {
    expect(indicateursLogement(sommesLogement(ligne))).toEqual([7, 22, 20, 50, 3])
  })
  it('additionne des IRIS et propage un chiffre manquant', () => {
    const a = sommesLogement(ligne)
    expect(additionner([a, a]).logements).toBe(2000)
    const b = { ...a, logements: null }
    expect(additionner([a, b]).logements).toBeNull()
    expect(indicateursLogement(additionner([a, b]))[0]).toBeNull()
  })
})

describe('colonneDpe', () => {
  const table = lireCsv('code_insee,nb_dpe\n69149,10')
  it('trouve une colonne sans tenir compte de la casse', () => {
    expect(colonneDpe(table, ['code_insee'])).toBe('code_insee')
  })
  it('dit quelles colonnes existent quand l’une manque', () => {
    expect(() => colonneDpe(table, ['absente'])).toThrow(/code_insee, nb_dpe/)
  })
})

describe('parcelles', () => {
  const brut: CollectionEntites = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          section: 'AB',
          numero: '0264',
          contenance: 120,
          proprietaire: 'NE DOIT PAS PASSER',
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [4.0, 45.0],
              [4.001, 45.0],
              [4.001, 45.001],
              [4.0, 45.001],
              [4.0, 45.0],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: { section: '', numero: '1' },
        geometry: carre.features[0]!.geometry,
      },
    ],
  }
  it('ne garde que la référence, la surface et le contour', () => {
    const resultat = alleger(brut, 1)
    expect(resultat.features).toHaveLength(1)
    expect(resultat.features[0]?.properties).toEqual({ ref: 'AB 264', surface: 120 })
    expect(ecrireParcelles(resultat)).not.toContain('NE DOIT PAS PASSER')
  })
})

describe('ecrireJeu', () => {
  it('trie par code et reste compact', () => {
    const texte = ecrireJeu({
      id: 'x',
      millesime: '2025',
      indicateurs: ['a'],
      communes: { '2': [1], '1': [null] },
      iris: {},
    })
    expect(texte.indexOf('"1"')).toBeLessThan(texte.indexOf('"2"'))
    expect(texte.endsWith('\n')).toBe(true)
  })
})
