import { describe, expect, it } from 'vitest'
import {
  contoursChanges,
  datesCarte,
  phraseContours,
  phraseSituation,
  pointsAuJour,
  preparerPasse,
  rangerComme,
  valeurAuJour,
  type BienConnu,
  type LecturePasse,
} from './carte-passee'

const BIEN: BienConnu = {
  id: 'b1',
  created_at: '2027-01-10T09:00:00+00:00',
  archived_at: null,
  latitude: 45.7,
  longitude: 4.8,
  statut: 'vendu',
  type: 'maison',
  zone_id: 'rue',
  adresse_numero: 12,
  adresse_suffixe: '',
  position_source: 'adresse',
}

const ligne = (
  objet_id: string,
  champ: string,
  ancienne: string | null,
  nouvelle: string | null,
  jour: string,
  heure = '10:00:00',
) => ({ objet_id, champ, ancienne, nouvelle, jour, change_le: `${jour}T${heure}+00:00` })

const echange = (date_activite: string, reste: Partial<LecturePasse['echanges'][number]> = {}) => ({
  bien_id: null,
  contact_id: null,
  zone_id: null,
  type: 'appel',
  porte_resultat: null,
  porte_numero: '',
  date_activite,
  ...reste,
})

const lecture = (reste: Partial<LecturePasse> = {}): LecturePasse => ({
  biens: [BIEN],
  changementsBiens: [],
  liens: [],
  echanges: [],
  contactsEnVeille: [],
  changementsVeille: [],
  contactsArchives: [],
  changementsArchivage: [],
  ...reste,
})

const categorieAu = (lu: LecturePasse, jour: string, id = 'b1') =>
  pointsAuJour(preparerPasse(lu), jour).find((point) => point.id === id)?.categorie

describe('datesCarte', () => {
  it('va du début de l’historique à aujourd’hui, à chaque fin de mois', () => {
    expect(datesCarte('2026-12-31', '2027-04-12')).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-12',
    ])
  })
  it('ne montre pas deux fois un jour qui finit le mois', () => {
    expect(datesCarte('2026-12-31', '2027-01-31')).toEqual(['2026-12-31', '2027-01-31'])
    expect(datesCarte('2026-12-31', '2026-12-31')).toEqual(['2026-12-31'])
  })
  it('garde un début en cours de mois', () => {
    expect(datesCarte('2027-01-15', '2027-02-03')).toEqual([
      '2027-01-15',
      '2027-01-31',
      '2027-02-03',
    ])
  })
})

describe('valeurAuJour', () => {
  const changements = [
    { jour: '2027-02-03', avant: 'a', apres: 'b' },
    { jour: '2027-03-05', avant: 'b', apres: 'c' },
  ]
  it('rend la valeur d’avant le premier changement', () => {
    expect(valeurAuJour(changements, '2027-02-02', 'c')).toBe('a')
  })
  it('compte un changement dès son jour', () => {
    expect(valeurAuJour(changements, '2027-02-03', 'c')).toBe('b')
    expect(valeurAuJour(changements, '2027-03-04', 'c')).toBe('b')
    expect(valeurAuJour(changements, '2027-12-31', 'c')).toBe('c')
  })
  it('sans changement, rend la valeur d’aujourd’hui', () => {
    expect(valeurAuJour([], '2027-01-31', 'c')).toBe('c')
  })
})

describe('pointsAuJour : le statut', () => {
  const vie = lecture({
    changementsBiens: [
      // Dans le désordre : l'ordre vient de la date.
      ligne('b1', 'statut', 'en_mandat', 'vendu', '2027-05-20'),
      ligne('b1', 'statut', 'repere', 'en_estimation', '2027-02-10'),
      ligne('b1', 'statut', 'en_estimation', 'en_mandat', '2027-03-15'),
    ],
  })
  it('suit le bien de l’estimation au mandat, puis à la vente', () => {
    expect(categorieAu(vie, '2027-01-31')).toBe('jamais')
    expect(categorieAu(vie, '2027-02-28')).toBe('estimation')
    expect(categorieAu(vie, '2027-04-30')).toBe('mandat')
    expect(categorieAu(vie, '2027-05-31')).toBe('vendu')
  })
  it('garde le dernier statut d’une journée mouvementée', () => {
    const lu = lecture({
      changementsBiens: [
        ligne('b1', 'statut', 'en_estimation', 'en_mandat', '2027-02-10', '15:00:00'),
        ligne('b1', 'statut', 'repere', 'en_estimation', '2027-02-10', '09:00:00'),
      ],
    })
    expect(categorieAu(lu, '2027-02-10')).toBe('mandat')
  })
  it('n’affiche pas un bien pas encore enregistré, au jour de Paris', () => {
    const lu = lecture({ biens: [{ ...BIEN, created_at: '2027-01-31T23:30:00+00:00' }] })
    expect(categorieAu(lu, '2027-01-31')).toBeUndefined()
    expect(categorieAu(lu, '2027-02-01')).toBe('vendu')
  })
  it('n’affiche pas un bien sans position', () => {
    expect(categorieAu(lecture({ biens: [{ ...BIEN, latitude: null }] }), '2027-03-31')).toBe(
      undefined,
    )
  })
  it('remontre un bien archivé depuis, et cache celui qui l’était', () => {
    const archive = lecture({
      biens: [{ ...BIEN, archived_at: '2027-04-10T08:00:00+00:00' }],
      changementsBiens: [
        ligne('b1', 'archived_at', null, '2027-04-10T08:00:00+00:00', '2027-04-10'),
      ],
    })
    expect(categorieAu(archive, '2027-03-31')).toBe('vendu')
    expect(categorieAu(archive, '2027-04-30')).toBeUndefined()
    const restaure = lecture({
      changementsBiens: [
        ligne('b1', 'archived_at', '2027-01-15T08:00:00+00:00', null, '2027-04-10'),
      ],
    })
    expect(categorieAu(restaure, '2027-03-31')).toBeUndefined()
    expect(categorieAu(restaure, '2027-04-30')).toBe('vendu')
  })
  it('un bien archivé avant l’historique reste caché', () => {
    const lu = lecture({
      biens: [
        {
          ...BIEN,
          created_at: '2026-11-01T08:00:00+00:00',
          archived_at: '2026-12-01T08:00:00+00:00',
        },
      ],
    })
    expect(categorieAu(lu, '2027-01-31')).toBeUndefined()
  })
})

describe('pointsAuJour : les échanges connus', () => {
  const repere = { ...BIEN, statut: 'repere' }
  const lien = {
    bien_id: 'b1',
    contact_id: 'c1',
    created_at: '2027-01-10T09:00:00+00:00',
    archived_at: null,
  }
  it('« jamais contacté » jusqu’au premier échange sur le bien', () => {
    const lu = lecture({
      biens: [repere],
      echanges: [
        echange('2027-04-02', { bien_id: 'b1' }),
        echange('2027-02-20', { bien_id: 'b1' }),
      ],
    })
    expect(categorieAu(lu, '2027-01-31')).toBe('jamais')
    expect(categorieAu(lu, '2027-02-28')).toBe('contacte')
    const dernier = (jour: string) => pointsAuJour(preparerPasse(lu), jour)[0]?.dernierEchange
    expect(dernier('2027-01-31')).toBeNull()
    expect(dernier('2027-03-31')).toBe('2027-02-20')
    expect(dernier('2027-04-30')).toBe('2027-04-02')
  })
  it('compte les échanges avec un propriétaire, tant qu’il est relié au bien', () => {
    const avec = (reste: object) =>
      lecture({
        biens: [repere],
        liens: [{ ...lien, ...reste }],
        echanges: [echange('2027-01-20', { contact_id: 'c1' })],
      })
    expect(categorieAu(avec({}), '2027-01-31')).toBe('contacte')
    // Propriétaire ajouté en mars : en février, le CRM ne le savait pas.
    const ajoute = avec({ created_at: '2027-03-05T09:00:00+00:00' })
    expect(categorieAu(ajoute, '2027-02-28')).toBe('jamais')
    expect(categorieAu(ajoute, '2027-03-31')).toBe('contacte')
    const retire = avec({ archived_at: '2027-03-05T09:00:00+00:00' })
    expect(categorieAu(retire, '2027-02-28')).toBe('contacte')
    expect(categorieAu(retire, '2027-03-31')).toBe('jamais')
  })
  it('compte une porte frappée au même numéro, sauf si personne n’a répondu', () => {
    const porte = (reste: object) =>
      lecture({
        biens: [{ ...repere, adresse_suffixe: 'bis' }],
        echanges: [
          echange('2027-01-20', {
            zone_id: 'rue',
            type: 'porte_a_porte',
            porte_numero: '12 Bis',
            porte_resultat: 'pas_interesse',
            ...reste,
          }),
        ],
      })
    expect(categorieAu(porte({}), '2027-01-31')).toBe('contacte')
    expect(categorieAu(porte({ porte_resultat: 'absent' }), '2027-01-31')).toBe('jamais')
    expect(categorieAu(porte({ porte_numero: '14' }), '2027-01-31')).toBe('jamais')
    expect(categorieAu(porte({ zone_id: 'autre' }), '2027-01-31')).toBe('jamais')
  })
  it('suit la température « Veille » d’un propriétaire', () => {
    const lu = lecture({
      biens: [repere],
      liens: [lien],
      changementsVeille: [
        ligne('c1', 'temperature', 'chaud', 'veille', '2027-02-05'),
        ligne('c1', 'temperature', 'veille', 'tiede', '2027-04-05'),
      ],
    })
    expect(categorieAu(lu, '2027-01-31')).toBe('jamais')
    expect(categorieAu(lu, '2027-02-28')).toBe('veille')
    expect(categorieAu(lu, '2027-04-30')).toBe('jamais')
  })
  it('un propriétaire en veille archivé ne compte plus', () => {
    const lu = lecture({
      biens: [repere],
      liens: [lien],
      contactsEnVeille: ['c1'],
      contactsArchives: ['c1'],
      changementsArchivage: [
        ligne('c1', 'archived_at', null, '2027-03-05T09:00:00+00:00', '2027-03-05'),
      ],
    })
    expect(categorieAu(lu, '2027-02-28')).toBe('veille')
    expect(categorieAu(lu, '2027-03-31')).toBe('jamais')
  })
})

describe('rangerComme', () => {
  it('suit l’ordre de la carte du jour, pour des bulles stables, puis les biens archivés', () => {
    const passe = preparerPasse(
      lecture({ biens: ['a', 'b', 'c', 'd'].map((id) => ({ ...BIEN, id })) }),
    )
    const ordre = (['c', 'a', 'd'] as const).map((id) => ({ id }))
    expect(pointsAuJour(rangerComme(passe, ordre), '2027-03-31').map(({ id }) => id)).toEqual([
      'c',
      'a',
      'd',
      'b',
    ])
  })
})

describe('contoursChanges', () => {
  const carre = (cote: number) => ({
    type: 'Polygon',
    coordinates: [
      [
        [4.8, 45.7],
        [4.8 + cote, 45.7],
        [4.8 + cote, 45.7 + cote],
        [4.8, 45.7 + cote],
        [4.8, 45.7],
      ],
    ],
  })
  const zones = [
    { id: 'z1', nom: 'Nord' },
    { id: 'z2', nom: 'Sud' },
  ]
  const contour = (objet_id: string, de: number, vers: number, jour: string) => ({
    objet_id,
    ancienne: carre(de),
    nouvelle: carre(vers),
    jour,
    change_le: `${jour}T10:00:00+00:00`,
  })
  it('ne garde que les tracés changés après la date', () => {
    const lignes = [contour('z1', 0.01, 0.02, '2027-04-08'), contour('z9', 1, 2, '2027-04-08')]
    expect(contoursChanges(lignes, zones, '2027-03-31')).toEqual([
      { nom: 'Nord', jour: '2027-04-08', sens: 'agrandi' },
    ])
    expect(contoursChanges(lignes, zones, '2027-04-30')).toEqual([])
  })
  it('compare le tracé d’alors à celui d’aujourd’hui', () => {
    const aller = contour('z1', 0.01, 0.03, '2027-02-08')
    expect(
      contoursChanges([contour('z1', 0.03, 0.005, '2027-03-08'), aller], zones, '2027-01-31'),
    ).toEqual([{ nom: 'Nord', jour: '2027-03-08', sens: 'réduit' }])
    // Revenu au même tracé : rien n'a changé.
    expect(
      contoursChanges([aller, contour('z1', 0.03, 0.01, '2027-03-08')], zones, '2027-01-31'),
    ).toEqual([])
  })
  it('le dit en une phrase', () => {
    const nord = { nom: 'Nord', jour: '2027-04-08', sens: 'agrandi' } as const
    expect(phraseContours([], '2027-06-15')).toBeNull()
    expect(phraseContours([nord], '2027-06-15')).toBe(
      'Le contour de « Nord » affiché est celui d’aujourd’hui : il a été agrandi le 8 avril.',
    )
    expect(
      phraseContours(
        ['Nord', 'Sud', 'Est', 'Ouest', 'Centre'].map((nom) => ({ ...nord, nom })),
        '2027-06-15',
      ),
    ).toBe(
      'Les contours affichés sont ceux d’aujourd’hui : 5 ont changé depuis (Nord, Sud, Est et 2 autres).',
    )
  })
})

describe('phraseSituation', () => {
  const point = (statut: string, categorie: 'jamais' | 'contacte' | 'mandat' | 'vendu') => ({
    statut,
    categorie,
  })
  it('donne la situation d’alors, puis celle d’aujourd’hui', () => {
    expect(
      phraseSituation(point('en_mandat', 'mandat'), point('vendu', 'vendu'), '2027-03-31'),
    ).toBe('En mandat au 31 mars 2027, vendu aujourd’hui')
    expect(
      phraseSituation(point('repere', 'jamais'), point('repere', 'contacte'), '2027-03-31'),
    ).toBe('Jamais contacté au 31 mars 2027, déjà contacté aujourd’hui')
  })
  it('ne se répète pas, et dit quand la fiche est archivée', () => {
    expect(
      phraseSituation(point('en_mandat', 'mandat'), point('en_mandat', 'mandat'), '2027-03-31'),
    ).toBe('En mandat au 31 mars 2027, comme aujourd’hui')
    expect(phraseSituation(point('en_mandat', 'mandat'), undefined, '2027-03-31')).toBe(
      'En mandat au 31 mars 2027, fiche archivée depuis',
    )
  })
})
