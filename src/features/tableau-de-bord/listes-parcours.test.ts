import { describe, expect, it } from 'vitest'
import type { Dossier } from './pilotage'
import { lireCleIndicateur, listeIndicateur, ongletDeLIndicateur } from './dossiers-indicateur'
import { estListeParcours, lienParcours, listeParcours } from './listes-parcours'
import type { Parcours, ProjetParcours } from './parcours-projets'

const projet = (id: string): ProjetParcours => ({
  id,
  etape: 'suivi',
  etape_le: '2027-05-01',
  etat: 'actif',
  contact_id: null,
  bien_id: null,
})

const passage = (id: string, jours: number) => ({
  projet: projet(id),
  jours,
  finLe: '2027-05-01',
})

const perte = (id: string, jour: string, etape: string, repriseLe: string | null = null) => ({
  projet: projet(id),
  jour,
  etape,
  motif: 'agence_concurrente',
  repriseLe,
})

const parcours: Parcours = {
  depuis: '2026-07-01',
  durees: [
    {
      etape: 'estimation',
      libelle: 'Estimation',
      passages: [1, 2, 4, 8, 9].map((jours) => passage(`p${jours}`, jours)),
      mediane: 4,
      enCours: [{ projet: projet('encore'), jours: 40 }],
      debutsInconnus: 2,
    },
    {
      etape: 'suivi',
      libelle: 'Suivi',
      passages: [passage('seul', 12)],
      mediane: null,
      enCours: [],
      debutsInconnus: 0,
    },
  ],
  plusLongue: null,
  pertes: [
    perte('a', '2027-06-08', 'suivi'),
    perte('b', '2027-05-20', 'estimation', '2027-06-01'),
    perte('a', '2027-05-02', 'suivi', '2027-05-10'),
  ],
  parMois: [],
  parEtape: [],
  etapesFaibles: [],
  reprises: [
    perte('b', '2027-05-20', 'estimation', '2027-06-01'),
    perte('a', '2027-05-02', 'suivi', '2027-05-10'),
  ],
  pertesSansDate: 0,
}
const AUJ = '2027-06-18'

describe('listes du parcours des projets', () => {
  it('redit la médiane, et range à part les projets encore dans l’étape', () => {
    const liste = listeParcours('durees-vendeurs', parcours, { etape: 'estimation' }, AUJ)
    expect(liste.nombre).toBe('4 j')
    expect(liste.groupes.map(({ titre, lignes }) => [titre, lignes.length])).toEqual([
      ['Étape finie, de la plus courte à la plus longue', 5],
      ['Encore dans l’étape : pas comptés', 1],
    ])
    expect(liste.groupes[0]?.lignes[2]?.fin).toBe('4 j')
    expect(liste.explication).toContain('2 projets')
  })

  it('donne le nombre de projets quand il y en a trop peu pour une médiane', () => {
    const liste = listeParcours('durees-vendeurs', parcours, { etape: 'suivi' }, AUJ)
    expect(liste.nombre).toBe(1)
    expect(liste.resume).toContain('trop peu')
  })

  it('montre les pertes d’un mois ou d’une étape, une ligne par perte', () => {
    expect(listeParcours('pertes-vendeurs', parcours, {}, AUJ).nombre).toBe(3)
    expect(listeParcours('pertes-vendeurs', parcours, { mois: '2027-05' }, AUJ).nombre).toBe(2)
    const suivi = listeParcours('pertes-vendeurs', parcours, { etape: 'suivi' }, AUJ)
    expect(suivi.nombre).toBe(2)
    const cles = suivi.groupes.flatMap(({ lignes }) => lignes.map(({ cle }) => cle))
    expect(new Set(cles).size).toBe(2)
  })

  it('ne garde que les projets repris dans leur liste', () => {
    const liste = listeParcours('reprises-vendeurs', parcours, {}, AUJ)
    expect(liste.nombre).toBe(2)
    expect(liste.groupes[0]?.lignes[0]?.detail).toContain('Repris le 1 juin')
  })

  it('ignore une étape ou un mois inconnus dans l’adresse', () => {
    const liste = listeParcours('durees-vendeurs', parcours, { etape: 'nimporte' }, AUJ)
    expect(liste.groupes).toEqual([])
  })

  it('écrit et relit les adresses', () => {
    expect(lienParcours('pertes-acquereurs', '12s', { etape: 'selection', mois: '2027-05' })).toBe(
      '/tableau-de-bord/pertes-acquereurs?periode=12s&etape=selection&mois=2027-05',
    )
    const cle = lireCleIndicateur('durees-acquereurs')
    expect(cle).toBe('durees-acquereurs')
    expect(cle !== null && estListeParcours(cle)).toBe(true)
    expect(ongletDeLIndicateur('pertes-vendeurs')).toBe('transformation')
  })
})

describe('encaissements d’un mois', () => {
  const vente = (id: string, encaisseLe: string, encaisse: number, etat = 'encaissee') =>
    ({
      genre: 'vente',
      id,
      bienId: null,
      titre: '1 rue de l’Essai',
      personne: 'Camille Fictif',
      le: '2027-01-10',
      etat,
      encaisseLe,
      encaisse,
      honoraires: null,
      part: null,
      estimeLe: null,
      type: null,
      etatLe: null,
      motif: null,
      prevuLe: null,
      finLe: null,
      compromisLe: null,
      mandatLe: null,
      vendu: false,
      nombre: 0,
      encaissementPrevuLe: null,
    }) satisfies Dossier

  it('liste les ventes encaissées ce mois-là', () => {
    const dossiers = [
      vente('v1', '2027-05-02', 4000),
      vente('v2', '2027-05-31', 1400),
      vente('v3', '2027-06-01', 9000),
      vente('v4', '2027-05-12', 9000, 'annulee'),
    ]
    const liste = listeIndicateur('encaisse-mois', dossiers, '12s', AUJ, null, '2027-05')
    expect(liste.titre).toBe('Encaissé en mai 2027')
    expect(String(liste.nombre).replace(/\s/g, ' ')).toBe('5 400 €')
    expect(liste.groupes[0]?.lignes).toHaveLength(2)
    expect(ongletDeLIndicateur('encaisse-mois')).toBe('revenu')
  })
})
