import { describe, expect, it } from 'vitest'
import {
  chiffresParCommune,
  chiffresParIris,
  COLONNES_INSEE_2023,
  codeIris,
  communeDeIris,
  construireCouche,
  detecterSeparateur,
  ecrireCouche,
  lireCsv,
  lireNombre,
  mentionCarte,
  partProprietaires,
  reunirTables,
  redigerLisezMoi,
  simplifierAnneau,
  simplifierGeometrie,
  tableDesChiffres,
  trouverPropriete,
  verifierColonnes,
  type Position,
} from './lib.ts'

describe('lireCsv', () => {
  it("lit un CSV de l'INSEE : point-virgule, guillemets, BOM, fins de ligne Windows", () => {
    const table = lireCsv(
      '\uFEFFIRIS;P23_POP;LIBIRIS\r\n"690290101";"1 234,5";"Centre; nord"\r\n690290102;ns;\r\n',
    )
    expect(table.colonnes).toEqual(['IRIS', 'P23_POP', 'LIBIRIS'])
    expect(table.lignes).toHaveLength(2)
    expect(table.lignes[0]).toEqual({
      IRIS: '690290101',
      P23_POP: '1 234,5',
      LIBIRIS: 'Centre; nord',
    })
    expect(table.lignes[1]?.LIBIRIS).toBe('')
  })
  it('détecte la virgule', () => {
    expect(detecterSeparateur('a,b,c')).toBe(',')
    expect(detecterSeparateur('a;b;c')).toBe(';')
  })
})

describe('lireNombre', () => {
  it('lit les nombres, écarte le secret statistique', () => {
    expect(lireNombre('1 234,5')).toBe(1234.5)
    expect(lireNombre('12')).toBe(12)
    expect(lireNombre('ns')).toBeNull()
    expect(lireNombre('')).toBeNull()
    expect(lireNombre(undefined)).toBeNull()
  })
})

describe('chiffres par IRIS', () => {
  const population = lireCsv(
    'Code géographique;Population (princ)\n690000101;2000\n690000102;1000\n690010101;500\n',
  )
  const logement = lireCsv(
    'Code géographique;Résid principales (princ);Résid princ occupées Propriétaires (princ)\n690000101;800;400\n690000102;400;ns\n690010101;0;0\n',
  )
  it('joint population et logement par code', () => {
    const chiffres = chiffresParIris(population, logement, COLONNES_INSEE_2023)
    expect(chiffres.get('690000101')).toEqual({
      habitants: 2000,
      residencesPrincipales: 800,
      proprietaires: 400,
    })
    expect(chiffres.get('690000102')?.proprietaires).toBeNull()
  })
  it('calcule la part de propriétaires, sans diviser par zéro', () => {
    expect(partProprietaires(400, 800)).toBe(50)
    expect(partProprietaires(1, 3)).toBe(33)
    expect(partProprietaires(0, 0)).toBeNull()
    expect(partProprietaires(null, 10)).toBeNull()
  })
  it('additionne par commune, et ne donne pas un total faux quand un chiffre manque', () => {
    const parCommune = chiffresParCommune(
      chiffresParIris(population, logement, COLONNES_INSEE_2023),
    )
    expect(communeDeIris('690000101')).toBe('69000')
    expect(parCommune.get('69000')?.habitants).toBe(3000)
    expect(parCommune.get('69000')?.proprietaires).toBeNull()
    expect(parCommune.get('69001')?.habitants).toBe(500)
  })
  it('écrit la table lue par le site, triée', () => {
    const chiffres = chiffresParIris(population, logement, COLONNES_INSEE_2023)
    expect(tableDesChiffres(chiffres, new Set(['690000102', '690000101', 'inconnu']))).toEqual({
      '690000101': [2000, 50],
      '690000102': [1000, null],
    })
  })
  it("complète le code d'une commune non irisée et rassemble les onglets", () => {
    expect(codeIris('69003')).toBe('690030000')
    expect(codeIris('690030101')).toBe('690030101')
    const tables = reunirTables([
      lireCsv('Code géographique;Population (princ)\n690000101;10\n'),
      lireCsv('Code géographique;Population (princ)\n69003;20\n'),
    ])
    const chiffres = chiffresParIris(
      tables,
      lireCsv(
        'Code géographique;Résid principales (princ);Résid princ occupées Propriétaires (princ)\n69003;8;4\n',
      ),
      COLONNES_INSEE_2023,
    )
    expect(chiffres.get('690030000')).toEqual({
      habitants: 20,
      residencesPrincipales: 8,
      proprietaires: 4,
    })
    expect(chiffres.get('690000101')?.habitants).toBe(10)
  })
  it('nomme la colonne manquante et les colonnes présentes', () => {
    expect(() => verifierColonnes(lireCsv('A;B\n1;2\n'), ['A', 'C'], 'le fichier x')).toThrow(
      /C.*Colonnes présentes : A, B/s,
    )
  })
})

describe('simplification', () => {
  // Un carré de ~100 m de côté dont un côté a un léger décrochement de 1 m.
  const lon = 4.8
  const lat = 45.7
  const d = 0.001
  const anneau: Position[] = [
    [lon, lat],
    [lon + d / 2, lat + 0.00001],
    [lon + d, lat],
    [lon + d, lat + d],
    [lon, lat + d],
    [lon, lat],
  ]
  it('retire un point qui dévie de moins que la tolérance, garde les coins', () => {
    const simple = simplifierAnneau(anneau, 5)
    expect(simple).toHaveLength(5)
    expect(simple[0]).toEqual(simple[simple.length - 1])
  })
  it('garde ce qui dévie plus que la tolérance', () => {
    expect(simplifierAnneau(anneau, 0.1)).toHaveLength(6)
  })
  it('arrondit à 5 décimales et supprime une entité réduite à rien', () => {
    const g = simplifierGeometrie({ type: 'Polygon', coordinates: [anneau] }, 5)
    expect(g?.type).toBe('Polygon')
    const minuscule: Position[] = [
      [4.8, 45.7],
      [4.8000001, 45.7],
      [4.8000001, 45.7000001],
      [4.8, 45.7],
    ]
    expect(simplifierGeometrie({ type: 'Polygon', coordinates: [minuscule] }, 5)?.type).toBe(
      'Polygon',
    )
  })
})

describe('construireCouche', () => {
  const fichier = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          CODE_IRIS: '690000102',
          NOM_IRIS: 'Fictif B',
          NOM_COM: 'Ville fictive',
          secret: 'x',
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [4.8, 45.7],
              [4.81, 45.7],
              [4.81, 45.71],
              [4.8, 45.71],
              [4.8, 45.7],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: { CODE_IRIS: '690000101', NOM_IRIS: 'Fictif A' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [4.7, 45.7],
              [4.71, 45.7],
              [4.71, 45.71],
              [4.7, 45.71],
              [4.7, 45.7],
            ],
          ],
        },
      },
      { type: 'Feature', properties: { CODE_IRIS: '1' }, geometry: null },
    ],
  }
  const noms = { code: ['code_iris'], nom: ['nom_iris'], commune: ['nom_com'] }
  it('garde code, nom, commune, trie par code, écarte le reste', () => {
    const couche = construireCouche(fichier, noms, 5)
    expect(couche.features.map((e) => e.properties)).toEqual([
      { code: '690000101', nom: 'Fictif A' },
      { code: '690000102', nom: 'Fictif B', commune: 'Ville fictive' },
    ])
    expect(ecrireCouche(couche)).not.toContain('secret')
    expect(() => JSON.parse(ecrireCouche(couche))).not.toThrow()
  })
  it('refuse un fichier qui n’est pas du GeoJSON', () => {
    expect(() => construireCouche({}, noms, 5)).toThrow(/GeoJSON/)
  })
  it('retrouve une propriété sans tenir compte de la casse', () => {
    expect(trouverPropriete({ Code_Iris: 12 }, ['code_iris'])).toBe('12')
    expect(trouverPropriete({ a: 1 }, ['b'])).toBeNull()
  })
})

describe('LISEZ-MOI', () => {
  const p = {
    millesime: '2023',
    dateTelechargement: '20/12/2026',
    couches: ['communes', 'iris'] as const,
    tailles: { 'iris.geojson': 1_500_000, 'index.json': 200 },
    toleranceMetres: 5,
    sourceQuartiers: null,
  }
  it('donne les rubriques demandées', () => {
    const texte = redigerLisezMoi(p)
    for (const rubrique of [
      'Sources et licences',
      'Millésime et dates',
      'Transformations',
      'Mention à afficher',
    ]) {
      expect(texte).toContain(rubrique)
    }
    expect(texte).toContain('20/12/2026')
    expect(texte).toContain('1,5 Mo')
    expect(texte).toContain('aucun fichier')
    expect(texte).toContain(mentionCarte(p))
  })
})
