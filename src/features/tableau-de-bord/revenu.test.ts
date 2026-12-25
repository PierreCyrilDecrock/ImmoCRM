import { describe, expect, it } from 'vitest'
import {
  lienIndicateur,
  lienOnglet,
  lireCleIndicateur,
  listeIndicateur,
  ongletDeLIndicateur,
} from './dossiers-indicateur'
import { calculerTransformation, chiffresTransformation } from './transformation'
import { bornesPeriode } from './pilotage'
import { formaterPrix } from '../../lib/nombres'
import { AUJOURDHUI, dossier, JEU, MANDATS, OBJECTIF_2026, PROJETS } from './jeu-pilotage-essai'
import {
  encaisseSurLAnnee,
  calculerRevenu,
  delaisMesures,
  encaissementsAttendus,
  honorairesAEncaisser,
  honorairesEnAttente,
  partMoyenne,
  portefeuille,
  projection,
  tauxPonderation,
} from './revenu'

describe('honoraires en attente d’acte (jeu fictif connu)', () => {
  const attente = honorairesEnAttente(JEU)

  it('liste les ventes en cours seulement, par date d’acte prévue, les dates inconnues à la fin', () => {
    expect(attente.dossiers.map((v) => v.id)).toEqual(['V2', 'V4'])
    expect(attente.dossiers[0]?.prevuLe).toBe('2027-01-20')
  })

  it('additionne la part quand elle est saisie, sinon les honoraires : 5 000 + 6 000', () => {
    expect(attente.total).toBe(11000)
    expect(attente.compromis).toBe(5000)
    expect(attente.sansMontant).toBe(0)
  })

  it('la liste « honoraires en attente d’acte » donne les bonnes transactions', () => {
    const liste = listeIndicateur('attente-acte', JEU, '12m', AUJOURDHUI, OBJECTIF_2026)
    const lignes = liste.groupes.flatMap((g) => g.lignes)
    expect(lignes.map((l) => l.vers)).toEqual(['/ventes/V2', '/ventes/V4'])
    expect(lignes[0]?.detail).toContain('acte prévu le 20 janv.')
    expect(lignes[1]?.detail).toContain('date d’acte à fixer')
    expect(lignes[1]?.detail).toContain('compromis à signer')
    expect(lignes.map((l) => l.fin)).toEqual(['5 000 €', '6 000 €'])
    expect(liste.selonPeriode).toBe(false)
  })
})

describe('acte signé, honoraires pas encore encaissés', () => {
  // Ce que la base enregistre après « Passer à Honoraires » : l'acte est daté, rien n'est
  // encaissé, et la vente reste « en_cours » jusqu'à l'encaissement (migration 0022).
  const signee = dossier('vente', {
    id: 'V9',
    le: '2026-09-01',
    etat: 'en_cours',
    compromisLe: '2026-09-15',
    prevuLe: '2026-12-10',
    finLe: '2026-12-10',
    honoraires: 7000,
  })

  it('passe de « en attente d’acte » à « à encaisser »', () => {
    expect(honorairesEnAttente([signee]).dossiers).toEqual([])
    expect(honorairesAEncaisser([signee]).total).toBe(7000)
  })

  it('n’est plus à encaisser une fois les honoraires reçus', () => {
    const recue = { ...signee, etat: 'vendue', encaisseLe: '2026-12-12' }
    expect(honorairesAEncaisser([recue]).dossiers).toEqual([])
    expect(honorairesEnAttente([recue]).dossiers).toEqual([])
  })

  it('compte dans le délai mesuré de l’offre à l’acte', () => {
    const signees = [1, 2, 3, 4, 5].map((n) => ({ ...signee, id: `V${n}`, finLe: '2026-10-01' }))
    expect(delaisMesures(signees)).toMatchObject({ offreActe: 30, offreActeMesure: true })
  })

  it('la liste de la projection dit qu’il reste à encaisser', () => {
    const liste = listeIndicateur('projection-3', [signee], '12m', AUJOURDHUI, null)
    expect(liste.groupes.flatMap((g) => g.lignes)[0]?.detail).toContain('acte signé, à encaisser')
  })
})

describe('chiffre d’affaires encaissé', () => {
  it('7 000 € encaissés en 2026, soit 7 000 ÷ 60 000 de l’objectif', () => {
    const { encaisse } = calculerRevenu(JEU, AUJOURDHUI, OBJECTIF_2026)
    expect(encaisse.total).toBe(7000)
    expect(encaisse.part).toBeCloseTo(7000 / 60000)
    expect(encaisse.dossiers.map((v) => v.id)).toEqual(['V1'])
  })

  it('sans objectif de l’année, pas de comparaison', () => {
    const { encaisse } = calculerRevenu(JEU, '2027-03-01', OBJECTIF_2026)
    expect(encaisse.objectif).toBeNull()
    expect(encaisse.part).toBeNull()
    expect(encaisse.total).toBe(0)
  })
})

describe('portefeuille de mandats', () => {
  it('part moyenne : (7 000 + 5 000) ÷ (10 000 + 8 000) = 2/3', () => {
    expect(partMoyenne(JEU)).toBeCloseTo(2 / 3)
    expect(partMoyenne(MANDATS)).toBeNull()
  })

  it('trop peu de mandats tranchés : le taux de l’objectif (50 %) pondère', () => {
    expect(tauxPonderation(JEU, AUJOURDHUI, OBJECTIF_2026)).toEqual({
      source: 'objectif',
      valeur: 50,
    })
    expect(tauxPonderation(JEU, AUJOURDHUI, null)).toEqual({ source: 'aucun', valeur: null })
  })

  it('M4 (12 000 €) et M5 (sans montant) : 12 000 × 2/3 = 8 000 brut, 4 000 pondéré', () => {
    const pf = portefeuille(JEU, AUJOURDHUI, OBJECTIF_2026)
    expect(pf.dossiers.map((m) => m.id)).toEqual(['M4', 'M5'])
    expect(pf).toMatchObject({ total: 12000, sansMontant: 1, brut: 8000, pondere: 4000 })
  })

  it('sans taux, le portefeuille reste brut', () => {
    expect(portefeuille(JEU, AUJOURDHUI, null).pondere).toBeNull()
  })

  it('avec assez de mandats tranchés, le taux réel prend le relais', () => {
    const tranches = [
      ...MANDATS,
      ...['A', 'B', 'C'].map((id) =>
        dossier('mandat', { id, le: '2026-05-01', etat: 'expire', honoraires: 1000 }),
      ),
    ]
    // 2 vendus sur 6 tranchés (M1, M2 vendus ; M3, A, B, C perdus) : 33,3 %.
    expect(tauxPonderation(tranches, AUJOURDHUI, OBJECTIF_2026)).toEqual({
      source: 'reel',
      valeur: 33.3,
    })
  })
})

describe('projection de trésorerie (jeu fictif connu)', () => {
  it('délais : 80 jours mesurés du mandat à l’offre, 90 par défaut de l’offre à l’acte', () => {
    expect(delaisMesures(JEU)).toEqual({
      mandatOffre: 80,
      mandatOffreMesure: true,
      offreActe: 90,
      offreActeMesure: false,
    })
  })

  it('place chaque encaissement : V2 à l’acte prévu, V4 à l’offre + 90 j, M4 pondéré', () => {
    expect(
      encaissementsAttendus(JEU, AUJOURDHUI, OBJECTIF_2026).map((e) => [
        e.dossier.id,
        e.le,
        e.montant,
        e.certitude,
      ]),
    ).toEqual([
      ['V2', '2027-01-20', 5000, 'signe'],
      ['V4', '2027-02-28', 6000, 'signe'],
      // Signé le 1er sept. + 80 j = 20 nov., dépassé : aujourd'hui + 90 j = 12 mars.
      ['M4', '2027-03-12', 4000, 'potentiel'],
    ])
  })

  it('à 3 mois : 11 000 € signés et 4 000 € potentiels ; un mois par colonne', () => {
    const p = projection(JEU, AUJOURDHUI, OBJECTIF_2026)
    expect(p.horizons.map((h) => [h.mois, h.jusquAu, h.signe, h.potentiel])).toEqual([
      [3, '2027-03-12', 11000, 4000],
      [6, '2027-06-12', 11000, 4000],
    ])
    expect(p.mois.map((m) => m.mois)).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
    ])
    expect(p.mois.slice(1, 4)).toEqual([
      { mois: '2027-01', signe: 5000, potentiel: 0 },
      { mois: '2027-02', signe: 6000, potentiel: 0 },
      { mois: '2027-03', signe: 0, potentiel: 4000 },
    ])
  })

  it('un acte signé non encaissé compte aujourd’hui ; une date d’acte dépassée aussi', () => {
    const jeu = [
      dossier('vente', {
        id: 'S',
        le: '2026-08-01',
        etat: 'en_cours',
        finLe: '2026-12-01',
        part: 3000,
      }),
      dossier('vente', {
        id: 'R',
        le: '2026-08-01',
        etat: 'en_cours',
        prevuLe: '2026-12-01',
        part: 2000,
      }),
    ]
    expect(encaissementsAttendus(jeu, AUJOURDHUI, null).map((e) => [e.dossier.id, e.le])).toEqual([
      ['S', AUJOURDHUI],
      ['R', AUJOURDHUI],
    ])
  })
})

describe('listes des indicateurs', () => {
  it('l’adresse porte l’indicateur et la période', () => {
    expect(lienIndicateur('etape-estimations_mandats', '6m')).toBe(
      '/tableau-de-bord/etape-estimations_mandats?periode=6m',
    )
  })

  it('une étape liste ses dossiers par issue, les perdus avec leur motif', () => {
    const liste = listeIndicateur('etape-estimations_mandats', JEU, '12m', AUJOURDHUI, null)
    expect(liste.groupes.map((g) => [g.titre, g.lignes.length])).toEqual([
      ['Perdus', 3],
      ['En cours', 1],
      ['Gagnés', 2],
    ])
    expect(liste.groupes[0]?.lignes[0]?.detail).toContain('Mandat signé ailleurs')
    expect(liste.groupes[0]?.lignes[0]?.vers).toBe('/projets/vendeurs/P3')
  })

  it('les motifs de perte rangent les dossiers perdus', () => {
    const liste = listeIndicateur('motifs', JEU, '12m', AUJOURDHUI, null)
    expect(liste.groupes[0]?.titre).toBe('Mandat signé ailleurs')
    expect(liste.groupes[0]?.lignes).toHaveLength(2)
    expect(liste.groupes.flatMap((g) => g.lignes)).toHaveLength(6)
  })

  it('la projection à 3 mois sépare le signé du potentiel', () => {
    const liste = listeIndicateur('projection-3', JEU, '12m', AUJOURDHUI, OBJECTIF_2026)
    expect(liste.groupes.map((g) => g.lignes.map((l) => l.vers))).toEqual([
      ['/ventes/V2', '/ventes/V4'],
      ['/mandats/M4'],
    ])
  })

  it('le portefeuille dit que son total ne compte que la part du mandataire', () => {
    const part = portefeuille(JEU, AUJOURDHUI, OBJECTIF_2026).partMoyenne
    expect(part).not.toBeNull()
    const liste = listeIndicateur('portefeuille', JEU, '12m', AUJOURDHUI, OBJECTIF_2026)
    expect(liste.explication).toContain(`votre part moyenne, ${Math.round((part ?? 0) * 100)} %`)
  })

  it('sans dossier, les listes sont vides', () => {
    const liste = listeIndicateur('portefeuille', PROJETS.slice(0, 0), '12m', AUJOURDHUI, null)
    expect(liste.groupes.every((g) => g.lignes.length === 0)).toBe(true)
  })
})

describe('montant réellement encaissé (étape 4.4)', () => {
  it('compte ce qui est reçu dans le chiffre d’affaires, et place la vente à son encaissement prévu', () => {
    const recue = dossier('vente', {
      id: 'r1',
      etat: 'vendue',
      honoraires: 10000,
      part: 6000,
      finLe: '2026-06-01',
      encaisseLe: '2026-06-15',
      encaisse: 5500,
    })
    expect(encaisseSurLAnnee([recue], AUJOURDHUI, null).total).toBe(5500)
    const liste = listeIndicateur('encaisse', [recue], '12m', AUJOURDHUI, null)
    expect(liste.groupes.flatMap((g) => g.lignes).map((l) => l.fin)).toEqual([formaterPrix(5500)])
    expect(encaisseSurLAnnee([{ ...recue, encaisse: null }], AUJOURDHUI, null).total).toBe(6000)
    const attendue = dossier('vente', {
      id: 'r2',
      etat: 'en_cours',
      part: 4000,
      prevuLe: '2027-01-05',
      encaissementPrevuLe: '2027-02-10',
    })
    const [encaissement] = encaissementsAttendus([attendue], AUJOURDHUI, null)
    expect(encaissement?.le).toBe('2027-02-10')
  })
})

describe('chaque liste redit le chiffre de sa tuile (étape H.15)', () => {
  const t = calculerTransformation(JEU, bornesPeriode('12m', AUJOURDHUI))
  const chiffres = chiffresTransformation(t)
  const revenu = calculerRevenu(JEU, AUJOURDHUI, OBJECTIF_2026)
  const liste = (cle: Parameters<typeof listeIndicateur>[0]) =>
    listeIndicateur(cle, JEU, '12m', AUJOURDHUI, OBJECTIF_2026)
  const lignes = (cle: Parameters<typeof listeIndicateur>[0]) =>
    liste(cle).groupes.flatMap((g) => g.lignes).length

  it('Transformation : dossiers perdus, exclusifs, visites, délai', () => {
    expect(liste('motifs').nombre).toBe(chiffres.perdus)
    expect(lignes('motifs')).toBe(chiffres.perdus)
    expect(liste('exclusifs').nombre).toBe(chiffres.exclusifs)
    expect(lignes('exclusifs')).toBe(t.exclusifs.mandats.length)
    expect(liste('visites').nombre).toBe(chiffres.visites)
    expect(liste('delai').nombre).toBe(chiffres.delai)
    expect(liste('etape-estimations_mandats').nombre).toBe(6)
  })

  it('Revenu : les montants des tuiles', () => {
    expect(liste('attente-acte').nombre).toBe(formaterPrix(revenu.enAttente.total))
    expect(lignes('attente-acte')).toBe(revenu.enAttente.dossiers.length)
    expect(liste('encaisse').nombre).toBe(formaterPrix(revenu.encaisse.total))
    expect(liste('portefeuille').nombre).toBe(
      formaterPrix(revenu.portefeuille.pondere ?? revenu.portefeuille.brut),
    )
    const trois = revenu.projection.horizons.find((h) => h.mois === 3)
    expect(liste('projection-3').nombre).toBe(
      formaterPrix((trois?.signe ?? 0) + (trois?.potentiel ?? 0)),
    )
  })

  it('lit les nouvelles clés et retrouve l’onglet d’où vient la liste', () => {
    expect(lireCleIndicateur('effort-appels')).toBe('effort-appels')
    expect(lireCleIndicateur('sources-sphere')).toBe('sources-sphere')
    expect(lireCleIndicateur('effort-inconnu')).toBeNull()
    expect(ongletDeLIndicateur('effort-portes')).toBe('effort')
    expect(ongletDeLIndicateur('sources-demandes')).toBe('sources')
    expect(ongletDeLIndicateur('projection-6')).toBe('revenu')
    expect(ongletDeLIndicateur('motifs')).toBe('transformation')
    expect(lienOnglet('effort', '12s')).toBe('/tableau-de-bord?periode=12s')
    expect(lienOnglet('hygiene', 'annee')).toBe('/tableau-de-bord?onglet=hygiene&periode=annee')
  })
})
