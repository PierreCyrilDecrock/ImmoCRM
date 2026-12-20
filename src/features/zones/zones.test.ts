import { describe, expect, it } from 'vitest'
import {
  aplatirArbre,
  comptesStatuts,
  construireArbre,
  estTypeZone,
  libelleTypeZone,
  TYPES_ZONE,
  lireParStatut,
  nomAvecType,
  ordonnerBiensRue,
  phraseDerniereAction,
  rangerSyntheses,
  rangSuffixe,
  cheminZone,
  deduireImbrication,
  ordonnerImbrication,
  ordonnerRuesTraversees,
  zonesQuiContiennent,
  resumeCompteurs,
  SYNTHESE_VIDE,
  validerZone,
  zoneCorrespond,
  brouillonZoneVide,
  type BienRue,
  type Zone,
} from './zones'

function zone(id: string, nom: string, type: string, parent_id: string | null = null): Zone {
  return {
    id,
    user_id: 'u',
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
    archived_at: null,
    nom,
    type,
    parent_id,
    commune: 'Villefictive',
    notes: '',
    cle: '',
    contour: null,
    contour_a_valider: false,
  }
}

function bienRue(id: string, numero: number | null, suffixe = '', complement = ''): BienRue {
  return {
    bien_id: id,
    adresse: `${numero ?? ''} rue Fictive`,
    complement,
    etage: null,
    ville: 'Villefictive',
    type: 'maison',
    statut: 'repere',
    adresse_numero: numero,
    adresse_suffixe: suffixe,
    dernier_echange_le: null,
    dernier_echange_type: null,
    dernier_echange_texte: null,
  }
}

describe('arbre des zones', () => {
  const zones = [
    zone('r1', 'Rue des Essais', 'rue', 'q1'),
    zone('r2', 'Avenue du Test', 'rue', 'q1'),
    zone('r3', 'Impasse Fictive', 'rue'),
    zone('q1', 'Quartier Gare', 'quartier', 's1'),
    zone('s1', 'Secteur Nord', 'secteur'),
    zone('r4', 'Allée Seule', 'rue', 's1'),
    zone('q2', 'Quartier Orphelin', 'quartier'),
  ]

  it('range secteurs, quartiers et rues, les quartiers avant les rues, par nom', () => {
    const arbre = construireArbre(zones, new Map())
    expect(arbre.map((n) => n.zone.id)).toEqual(['s1', 'q2', 'r3'])
    const nord = arbre[0]
    expect(nord?.enfants.map((n) => n.zone.id)).toEqual(['q1', 'r4'])
    expect(nord?.enfants[0]?.enfants.map((n) => n.zone.nom)).toEqual([
      'Avenue du Test',
      'Rue des Essais',
    ])
    expect(aplatirArbre(arbre)).toHaveLength(7)
  })

  it('remonte au premier niveau une zone dont la parente est retirée', () => {
    const arbre = construireArbre(
      [zone('r1', 'Rue A', 'rue', 'q9'), { ...zone('q9', 'Q', 'quartier'), archived_at: 'x' }],
      new Map(),
    )
    expect(arbre.map((n) => n.zone.id)).toEqual(['r1'])
  })

  it('donne à chaque zone sa synthèse, vide par défaut', () => {
    const syntheses = new Map([['q1', { ...SYNTHESE_VIDE, biens: 3 }]])
    const arbre = construireArbre(zones, syntheses)
    const q1 = aplatirArbre(arbre).find((n) => n.zone.id === 'q1')
    expect(q1?.synthese.biens).toBe(3)
    expect(arbre[1]?.synthese).toBe(SYNTHESE_VIDE)
  })

  it('ne répète pas le type quand le nom le dit déjà', () => {
    expect(nomAvecType({ nom: 'Centre-ville', type: 'secteur' })).toBe('Secteur Centre-ville')
    expect(nomAvecType({ nom: 'quartier de la Gare', type: 'quartier' })).toBe(
      'quartier de la Gare',
    )
  })
})

describe('synthèse', () => {
  it('lit le décompte par statut sans se fier à la forme reçue', () => {
    expect(lireParStatut({ repere: 2, vendu: 1, faux: 'x', zero: 0 })).toEqual({
      repere: 2,
      vendu: 1,
    })
    expect(lireParStatut(null)).toEqual({})
    expect(lireParStatut([1, 2])).toEqual({})
  })

  it('range les lignes de la base par zone', () => {
    const parZone = rangerSyntheses([
      {
        zone_id: 'q1',
        biens: 7,
        par_statut: { repere: 4, en_veille: 2, en_mandat: 1 },
        contacts: 5,
        derniere_action_le: '2026-12-10',
        derniere_action_type: 'appel',
        mandats: 1,
        ventes: 0,
      },
    ])
    expect(parZone.get('q1')).toEqual({
      biens: 7,
      parStatut: { repere: 4, en_veille: 2, en_mandat: 1 },
      contacts: 5,
      derniereActionLe: '2026-12-10',
      derniereActionType: 'appel',
      mandats: 1,
      ventes: 0,
    })
  })

  it('écrit les statuts dans leur ordre, accordés', () => {
    expect(comptesStatuts({ vendu: 2, repere: 1, en_veille: 3, inconnu: 1 })).toEqual([
      { statut: 'repere', texte: '1 repéré', genre: 'neutre' },
      { statut: 'en_veille', texte: '3 en veille', genre: 'neutre' },
      { statut: 'vendu', texte: '2 vendus', genre: 'fort' },
      { statut: 'inconnu', texte: '1 inconnu', genre: 'neutre' },
    ])
  })

  it('résume les compteurs, et dit une zone vide calmement', () => {
    expect(resumeCompteurs(SYNTHESE_VIDE)).toBe('Aucun bien connu')
    expect(resumeCompteurs({ ...SYNTHESE_VIDE, biens: 7, contacts: 1, mandats: 2 })).toBe(
      '7 biens · 1 contact · 2 mandats · 0 vente',
    )
  })

  it('dit la dernière action en mots', () => {
    expect(phraseDerniereAction(SYNTHESE_VIDE, '2026-12-13')).toBeNull()
    expect(
      phraseDerniereAction(
        { ...SYNTHESE_VIDE, derniereActionLe: '2026-12-10', derniereActionType: 'appel' },
        '2026-12-13',
      ),
    ).toBe('Appel, il y a 3 jours')
  })
})

describe('biens d’une rue', () => {
  it('range les suffixes : sans, bis, ter, puis les lettres', () => {
    expect(['b', 'ter', '', 'bis', 'a'].sort((x, y) => rangSuffixe(x) - rangSuffixe(y))).toEqual([
      '',
      'bis',
      'ter',
      'a',
      'b',
    ])
  })

  it('classe les biens dans l’ordre des numéros, sans numéro à la fin', () => {
    const ordre = ordonnerBiensRue([
      bienRue('a', 14),
      bienRue('b', null),
      bienRue('c', 3, 'bis'),
      bienRue('d', 3),
      bienRue('e', 1),
      bienRue('f', 3, '', 'Bât. B'),
      bienRue('g', 3, '', 'Bât. A'),
    ])
    expect(ordre.map((b) => b.bien_id)).toEqual(['e', 'd', 'g', 'f', 'c', 'a', 'b'])
  })
})

describe('saisie d’une zone', () => {
  it('demande un nom', () => {
    expect(validerZone({ ...brouillonZoneVide(), nom: '   ' })).toEqual({
      ok: false,
      erreurs: { nom: 'Donnez un nom à la zone.' },
    })
  })

  it('nettoie les espaces, et aucune zone ne se range dans une autre', () => {
    expect(validerZone({ ...brouillonZoneVide(), nom: '  Rue   des Lilas ' })).toEqual({
      ok: true,
      valeurs: { nom: 'Rue des Lilas', type: 'rue', parent_id: null, commune: '', notes: '' },
    })
    expect(validerZone({ ...brouillonZoneVide('zone'), nom: 'Thabor' })).toEqual({
      ok: true,
      valeurs: { nom: 'Thabor', type: 'zone', parent_id: null, commune: '', notes: '' },
    })
  })
})

describe('zoneCorrespond', () => {
  it('cherche sans accents ni casse, dans le nom et la commune', () => {
    expect(zoneCorrespond({ nom: 'Quartier Sainte-Anne', commune: '' }, 'sainte anne')).toBe(true)
    expect(zoneCorrespond({ nom: 'Rue des Lilas', commune: 'Villefictive' }, 'villef')).toBe(true)
    expect(zoneCorrespond({ nom: 'Thabor', commune: '' }, 'gare')).toBe(false)
  })
})

describe('zone dessinée (type « zone »)', () => {
  it('est un type connu, nommé « Zone »', () => {
    expect(estTypeZone('zone')).toBe(true)
    expect(libelleTypeZone('zone')).toBe('Zone')
  })

  it('n’est pas un type à choisir à la main : elle se dessine sur la carte', () => {
    expect(TYPES_ZONE.map((t) => t.valeur)).toEqual(['secteur', 'quartier', 'rue'])
  })

  it('se range comme une racine de l’arbre, sans parent', () => {
    const racines = construireArbre(
      [zone('d', 'Zone dessinée', 'zone'), zone('r', 'Rue', 'rue')],
      new Map(),
    )
    expect(racines.map((n) => n.zone.id).sort()).toEqual(['d', 'r'])
  })
})

describe('imbrication déduite des biens', () => {
  const nom = (id: string, n: string) => ({ id, nom: n, commune: '' })
  const ens = (...ids: string[]) => new Set(ids)
  const zones = [
    nom('centre', 'Rennes centre'),
    nom('thabor', 'Thabor'),
    nom('jardin', 'Jardin'),
    nom('gare', 'Gare'),
    nom('vide', 'Vide'),
  ]
  const biens = new Map([
    ['centre', ens('b1', 'b2', 'b3', 'b4', 'b5', 'b6')],
    ['thabor', ens('b1', 'b2', 'b3')],
    ['jardin', ens('b1')],
    ['gare', ens('b5', 'b9')], // b9 est hors de toute autre zone
  ])

  it('indente une zone dont tous les biens sont dans une zone strictement plus grande', () => {
    const parents = deduireImbrication(zones, biens)
    expect(parents.get('thabor')).toBe('centre')
    expect(parents.get('centre')).toBeNull()
  })

  it('choisit la plus petite zone qui convient', () => {
    expect(deduireImbrication(zones, biens).get('jardin')).toBe('thabor')
  })

  it('n’indente pas une zone qui a un bien hors de l’autre (chevauchement)', () => {
    expect(deduireImbrication(zones, biens).get('gare')).toBeNull()
  })

  it('n’indente pas deux zones qui ont exactement les mêmes biens', () => {
    const parents = deduireImbrication(
      [nom('a', 'A'), nom('b', 'B')],
      new Map([
        ['a', ens('x', 'y')],
        ['b', ens('x', 'y')],
      ]),
    )
    expect(parents.get('a')).toBeNull()
    expect(parents.get('b')).toBeNull()
  })

  it('ne place pas une zone sans bien sous une autre', () => {
    expect(deduireImbrication(zones, biens).get('vide')).toBeNull()
  })

  it('à taille égale, prend la première par nom', () => {
    const parents = deduireImbrication(
      [nom('p', 'Petite'), nom('g2', 'B grande'), nom('g1', 'A grande')],
      new Map([
        ['p', ens('x')],
        ['g1', ens('x', 'y')],
        ['g2', ens('x', 'z')],
      ]),
    )
    expect(parents.get('p')).toBe('g1')
  })

  it('ordonne la liste : chaque zone suivie de celles qu’elle contient', () => {
    const parents = deduireImbrication(zones, biens)
    expect(ordonnerImbrication(zones, parents).map((l) => `${l.profondeur}:${l.zone.id}`)).toEqual([
      '0:gare',
      '0:centre',
      '1:thabor',
      '2:jardin',
      '0:vide',
    ])
  })

  it('remonte au premier niveau une zone dont le parent n’est pas dans la liste', () => {
    const parents = deduireImbrication(zones, biens)
    const sansCentre = zones.filter((z) => z.id !== 'centre')
    expect(
      ordonnerImbrication(sansCentre, parents).map((l) => `${l.profondeur}:${l.zone.id}`),
    ).toEqual(['0:gare', '0:thabor', '1:jardin', '0:vide'])
  })

  it('donne les zones qui contiennent une zone, de la plus proche à la plus haute', () => {
    const parents = deduireImbrication(zones, biens)
    expect(zonesQuiContiennent('jardin', parents)).toEqual(['thabor', 'centre'])
    expect(zonesQuiContiennent('centre', parents)).toEqual([])
  })
})

describe('liens vers une zone ou une rue', () => {
  it('garde l’adresse /zones/:id, la même pour une zone et pour une rue', () => {
    expect(cheminZone('abc-123')).toBe('/zones/abc-123')
  })
})

describe('rues traversées', () => {
  it('les plus fournies dans la zone d’abord, puis par nom', () => {
    const rue = (id: string, nom: string, dans: number) => ({
      id,
      nom,
      commune: '',
      biensDansLaZone: dans,
      biensDeLaRue: 10,
    })
    expect(
      ordonnerRuesTraversees([
        rue('c', 'Rue C', 1),
        rue('b', 'Rue B', 4),
        rue('a', 'Rue A', 4),
      ]).map((r) => r.id),
    ).toEqual(['a', 'b', 'c'])
  })
})
