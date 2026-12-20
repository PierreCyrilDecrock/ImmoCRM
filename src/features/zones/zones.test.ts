import { describe, expect, it } from 'vitest'
import {
  ancetresZone,
  aplatirArbre,
  comptesStatuts,
  construireArbre,
  estTypeZone,
  libelleTypeZone,
  TYPES_ZONE,
  filtrerArbre,
  lireParStatut,
  nomAvecType,
  ordonnerBiensRue,
  parentsPossibles,
  phraseDerniereAction,
  rangerSyntheses,
  rangSuffixe,
  resumeCompteurs,
  SYNTHESE_VIDE,
  validerZone,
  zoneCorrespond,
  zonesARegrouper,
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

  it('filtre les branches sur le nom, sans accent ni majuscule', () => {
    const arbre = construireArbre(zones, new Map())
    const filtre = filtrerArbre(arbre, 'allee')
    expect(filtre.map((n) => n.zone.id)).toEqual(['s1'])
    expect(filtre[0]?.enfants.map((n) => n.zone.id)).toEqual(['r4'])
    expect(filtrerArbre(arbre, '  ')).toHaveLength(3)
  })

  it('donne les zones qui en contiennent une, de la plus haute à la plus proche', () => {
    const rue = zones[0] as Zone
    expect(ancetresZone(rue, zones).map((z) => z.id)).toEqual(['s1', 'q1'])
  })

  it('propose où ranger une zone selon son type', () => {
    expect(parentsPossibles('secteur', zones)).toEqual([])
    expect(parentsPossibles('quartier', zones).map((p) => p.valeur)).toEqual(['s1'])
    expect(parentsPossibles('rue', zones)).toEqual([
      { valeur: 's1', libelle: 'Secteur Nord' },
      { valeur: 'q1', libelle: 'Quartier Gare, dans Secteur Nord' },
      { valeur: 'q2', libelle: 'Quartier Orphelin' },
    ])
  })

  it('ne répète pas le type quand le nom le dit déjà', () => {
    expect(nomAvecType({ nom: 'Centre-ville', type: 'secteur' })).toBe('Secteur Centre-ville')
    expect(nomAvecType({ nom: 'quartier de la Gare', type: 'quartier' })).toBe(
      'quartier de la Gare',
    )
  })

  it('propose les rues à regrouper, celles sans zone d’abord', () => {
    const q2 = zones[6] as Zone
    expect(zonesARegrouper(q2, zones).map((r) => [r.zone.id, r.actuelle])).toEqual([
      ['r3', null],
      ['r4', 'Secteur Nord'],
      ['r2', 'Quartier Gare'],
      ['r1', 'Quartier Gare'],
    ])
    const s1 = zones[4] as Zone
    expect(zonesARegrouper(s1, zones).map((r) => r.zone.id)).toEqual(['q2', 'r3', 'r2', 'r1'])
    expect(zonesARegrouper(zones[0] as Zone, zones)).toEqual([])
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

  it('nettoie les espaces, et un secteur ne se range nulle part', () => {
    expect(
      validerZone({ ...brouillonZoneVide('secteur'), nom: '  Secteur   Nord ', parent_id: 'x' }),
    ).toEqual({
      ok: true,
      valeurs: { nom: 'Secteur Nord', type: 'secteur', parent_id: null, commune: '', notes: '' },
    })
    expect(validerZone({ ...brouillonZoneVide('quartier'), nom: 'Gare', parent_id: 's1' })).toEqual(
      {
        ok: true,
        valeurs: { nom: 'Gare', type: 'quartier', parent_id: 's1', commune: '', notes: '' },
      },
    )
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

  it('ne se choisit pas dans la fenêtre de création : l\u2019écran ne la montre pas encore', () => {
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
