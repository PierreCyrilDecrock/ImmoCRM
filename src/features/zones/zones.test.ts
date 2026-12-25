import { describe, expect, it } from 'vitest'
import {
  comparerZones,
  comptesStatuts,
  estTypeZone,
  libelleTypeZone,
  TYPES_ZONE,
  lireParStatut,
  nomAvecType,
  zonesRestaurables,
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

function zone(id: string, nom: string, type: string): Zone {
  return {
    id,
    user_id: 'u',
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
    archived_at: null,
    nom,
    type,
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

describe('ordre et noms des zones', () => {
  it('range les zones dessinées avant les rues, puis par nom', () => {
    const zones = [
      zone('r1', 'Rue des Essais', 'rue'),
      zone('r2', 'Avenue du Test', 'rue'),
      zone('z2', 'Zone Sud', 'zone'),
      zone('z1', 'Zone Nord', 'zone'),
    ]
    expect([...zones].sort(comparerZones).map((z) => z.id)).toEqual(['z1', 'z2', 'r2', 'r1'])
  })

  it('ne répète pas le type quand le nom le dit déjà', () => {
    expect(nomAvecType({ nom: 'Thabor', type: 'zone' })).toBe('Zone Thabor')
    expect(nomAvecType({ nom: 'rue des Lilas', type: 'rue' })).toBe('rue des Lilas')
    // Une rue porte le nom de sa voie, tiré des adresses : « Rue » n'y est jamais ajouté.
    for (const nom of ['Avenue du Banc', 'Impasse Témoin', 'Chemin Hors Zone', 'Les Jardins']) {
      expect(nomAvecType({ nom, type: 'rue' })).toBe(nom)
    }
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
      valeurs: { nom: 'Rue des Lilas', type: 'rue', commune: '', notes: '' },
    })
    expect(validerZone({ ...brouillonZoneVide('zone'), nom: 'Thabor' })).toEqual({
      ok: true,
      valeurs: { nom: 'Thabor', type: 'zone', commune: '', notes: '' },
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

  it('les deux seuls types sont la zone dessinée et la rue', () => {
    expect(TYPES_ZONE.map((t) => t.valeur)).toEqual(['zone', 'rue'])
    expect(estTypeZone('secteur')).toBe(false)
    expect(estTypeZone('quartier')).toBe(false)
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

describe('zones archivées qu’on peut restaurer', () => {
  it('garde les rues et les zones dessinées, la plus récemment archivée d’abord', () => {
    const rue = { ...zone('r', 'Rue Fictive', 'rue'), archived_at: '2026-12-01T10:00:00Z' }
    const dessinee = {
      ...zone('z', 'Zone Fictive', 'zone'),
      contour: { type: 'Polygon', coordinates: [] },
      archived_at: '2026-12-20T10:00:00Z',
    }
    // Un ancien secteur sans contour, archivé par la reprise : il ne se restaure pas.
    const ancien = {
      ...zone('a', 'Ancien secteur', 'zone'),
      contour: null,
      contour_a_valider: true,
      archived_at: '2026-11-01T10:00:00Z',
    }
    const active = zone('v', 'Zone active', 'zone')
    expect(zonesRestaurables([rue, ancien, active, dessinee]).map((z) => z.id)).toEqual(['z', 'r'])
  })
})
