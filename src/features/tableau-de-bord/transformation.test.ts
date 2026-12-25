import { describe, expect, it } from 'vitest'
import { AUJOURDHUI, dossier, JEU } from './jeu-pilotage-essai'
import { lireCleIndicateur } from './dossiers-indicateur'
import {
  bornesPeriode,
  calculerTaux,
  lienDossier,
  lireDossier,
  lirePeriode,
  phraseManque,
} from './pilotage'
import {
  issueDansEtape,
  calculerEtape,
  calculerTransformation,
  compterMotifs,
  etapeFaible,
  chiffresTransformation,
  formaterDelai,
  texteTaux,
} from './transformation'

const PERIODE_12M = bornesPeriode('12m', AUJOURDHUI)

describe('périodes', () => {
  it('va du lendemain du même jour il y a 3, 6 ou 12 mois jusqu’à aujourd’hui', () => {
    expect(bornesPeriode('3m', AUJOURDHUI)).toMatchObject({ debut: '2026-09-13', fin: AUJOURDHUI })
    expect(bornesPeriode('6m', AUJOURDHUI)).toMatchObject({ debut: '2026-06-13' })
    expect(PERIODE_12M).toMatchObject({ debut: '2025-12-13', fin: AUJOURDHUI })
    expect(bornesPeriode('annee', AUJOURDHUI)).toMatchObject({ debut: '2026-01-01' })
  })

  it('va du lundi de la semaine, du lundi d’il y a onze semaines ou du 1er janvier (H.15)', () => {
    // Le 12 décembre 2026 est un samedi : la semaine commence le lundi 7.
    expect(bornesPeriode('semaine', AUJOURDHUI)).toMatchObject({
      debut: '2026-12-07',
      fin: AUJOURDHUI,
      libelle: 'cette semaine',
    })
    expect(bornesPeriode('12s', AUJOURDHUI)).toMatchObject({
      debut: '2026-09-21',
      fin: AUJOURDHUI,
      libelle: 'les 12 dernières semaines',
    })
    expect(bornesPeriode('semaine', '2026-12-07')).toMatchObject({ debut: '2026-12-07' })
  })

  it('lit la période de l’adresse, 12 semaines par défaut ; les anciennes en mois mènent à la plus proche', () => {
    expect(lirePeriode('semaine')).toBe('semaine')
    expect(lirePeriode('annee')).toBe('annee')
    expect(lirePeriode('3m')).toBe('12s')
    expect(lirePeriode('6m')).toBe('12s')
    expect(lirePeriode('12m')).toBe('annee')
    expect(lirePeriode('n’importe quoi')).toBe('12s')
    expect(lirePeriode(null)).toBe('12s')
  })
})

describe('taux qui ont un sens', () => {
  it('se calcule à partir de cinq dossiers tranchés', () => {
    expect(calculerTaux(2, 5)).toEqual({ genre: 'taux', valeur: 40, gagnes: 2, decides: 5 })
    expect(calculerTaux(6, 7)).toMatchObject({ genre: 'taux', valeur: 85.7 })
  })

  it('refuse le pourcentage en dessous : « 1 sur 1 » n’est pas « 100 % »', () => {
    const taux = calculerTaux(1, 1)
    expect(taux.genre).toBe('insuffisant')
    expect(texteTaux(taux)).toBe('1 sur 1')
    expect(texteTaux(calculerTaux(0, 0))).toBe('—')
    expect(phraseManque(1)).toBe('encore 4 dossiers tranchés')
    expect(phraseManque(4)).toBe('encore 1 dossier tranché')
  })

  it('écrit un taux à la française', () => {
    expect(texteTaux(calculerTaux(6, 7))).toBe('85,7 %')
    expect(texteTaux(calculerTaux(2, 5))).toBe('40 %')
  })
})

describe('étapes du parcours (jeu fictif connu, 12 mois)', () => {
  it('projets de vente → estimations : 6 estimés, 1 perdu, 1 en cours, soit 6 sur 7 = 85,7 %', () => {
    const etape = calculerEtape('projets_estimations', JEU, PERIODE_12M)
    expect([etape.gagnes, etape.perdus, etape.enCours]).toEqual([6, 1, 1])
    expect(etape.taux).toMatchObject({ genre: 'taux', valeur: 85.7 })
    expect(etape.motifs).toEqual([{ motif: 'Projet abandonné', nombre: 1 }])
  })

  it('estimations → mandats : 2 mandats sur 5 tranchés = 40 % ; le projet hors période est écarté', () => {
    const etape = calculerEtape('estimations_mandats', JEU, PERIODE_12M)
    expect(etape.dossiers.map((d) => d.dossier.id)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'])
    expect([etape.gagnes, etape.perdus, etape.enCours]).toEqual([2, 3, 1])
    expect(etape.taux).toMatchObject({ genre: 'taux', valeur: 40 })
    expect(etape.motifs).toEqual([
      { motif: 'Mandat signé ailleurs', nombre: 2 },
      { motif: 'Vente entre particuliers', nombre: 1 },
    ])
  })

  it('mandats → ventes : 2 sur 3 tranchés, trop peu pour un taux', () => {
    const etape = calculerEtape('mandats_ventes', JEU, PERIODE_12M)
    expect([etape.gagnes, etape.perdus, etape.enCours]).toEqual([2, 1, 2])
    expect(etape.taux).toEqual({ genre: 'insuffisant', gagnes: 2, decides: 3 })
    expect(etape.motifs).toEqual([{ motif: 'Mandat expiré sans vente', nombre: 1 }])
  })

  it('ventes → actes : 1 acte, 1 annulation (refus de prêt), 2 en cours', () => {
    const etape = calculerEtape('ventes_actes', JEU, PERIODE_12M)
    expect([etape.gagnes, etape.perdus, etape.enCours]).toEqual([1, 1, 2])
    expect(etape.motifs).toEqual([{ motif: 'Refus de prêt', nombre: 1 }])
  })

  it('montre l’étape où les dossiers se perdent : estimations → mandats', () => {
    const { etapes, faible } = calculerTransformation(JEU, PERIODE_12M)
    expect(faible?.cle).toBe('estimations_mandats')
    expect(etapeFaible(etapes.filter((e) => e.cle === 'mandats_ventes'))).toBeNull()
  })

  it('range les motifs du plus fréquent au moins fréquent, toutes étapes confondues', () => {
    expect(calculerTransformation(JEU, PERIODE_12M).motifs.map((m) => m.nombre)).toEqual([
      2, 1, 1, 1, 1,
    ])
    expect(compterMotifs(['b', 'a', 'b'])).toEqual([
      { motif: 'b', nombre: 2 },
      { motif: 'a', nombre: 1 },
    ])
  })

  it('sur 6 mois, il ne reste que les projets P6 à P8 et les mandats M4 et M5', () => {
    const t = calculerTransformation(JEU, bornesPeriode('6m', AUJOURDHUI))
    expect(t.etapes[0]?.dossiers.map((d) => d.dossier.id)).toEqual(['P6', 'P7', 'P8'])
    expect(t.etapes[2]?.dossiers.map((d) => d.dossier.id)).toEqual(['M4', 'M5'])
    expect(t.faible).toBeNull()
  })
})

describe('ventes → actes : acte signé avant l’encaissement', () => {
  it('compte comme gagnée dès que l’acte est daté', () => {
    // La vente reste « en_cours » dans la base jusqu'à l'encaissement des honoraires.
    const signee = dossier('vente', { id: 'V9', etat: 'en_cours', finLe: '2026-12-10' })
    expect(issueDansEtape('ventes_actes', signee)).toBe('gagne')
    expect(issueDansEtape('ventes_actes', { ...signee, finLe: null })).toBe('en_cours')
  })
})

describe('autres indicateurs (jeu fictif connu, 12 mois)', () => {
  const t = calculerTransformation(JEU, PERIODE_12M)

  it('part de mandats exclusifs : 2 sur 5 = 40 %, 1 semi-exclusif, 2 simples', () => {
    expect(t.exclusifs).toMatchObject({ exclusifs: 2, semiExclusifs: 1, simples: 2 })
    expect(t.exclusifs.taux).toMatchObject({ genre: 'taux', valeur: 40 })
  })

  it('visites par offre : 9 visites pour 3 offres = 3 ; l’offre de 2025 est écartée', () => {
    expect(t.visites).toMatchObject({ visites: 9, offres: 3, ratio: 3 })
    expect(t.visites.biens.map((b) => [b.bienId, b.visites, b.offres])).toEqual([
      ['B1', 5, 2],
      ['B2', 4, 1],
    ])
  })

  it('visites par offre : pas de moyenne en dessous de trois offres', () => {
    const peu = calculerTransformation(
      [
        dossier('offre', { bienId: 'B', le: AUJOURDHUI }),
        dossier('visites', { bienId: 'B', le: AUJOURDHUI, nombre: 8 }),
      ],
      PERIODE_12M,
    )
    expect(peu.visites.ratio).toBeNull()
  })

  it('délai moyen de vente : (59 + 60 + 121) ÷ 3 = 80 jours, sans la vente annulée', () => {
    expect(t.delai.ventes.map((v) => [v.vente.id, v.jours])).toEqual([
      ['V1', 59],
      ['V2', 60],
      ['V4', 121],
    ])
    expect(t.delai.moyenne).toBe(80)
  })

  it('écrit un délai en jours, puis en mois', () => {
    expect(formaterDelai(1)).toBe('1 jour')
    expect(formaterDelai(45)).toBe('45 jours')
    expect(formaterDelai(80)).toBe('2 mois et demi')
    expect(formaterDelai(121)).toBe('4 mois')
  })
})

describe('avec très peu de données', () => {
  it('aucune étape n’a de taux, aucune n’est désignée comme faible', () => {
    const t = calculerTransformation(
      [
        dossier('projet_vendeur', {
          id: 'X',
          le: '2026-11-01',
          estimeLe: '2026-11-02',
          etat: 'gagne',
        }),
      ],
      PERIODE_12M,
    )
    expect(t.etapes.every((e) => e.taux.genre === 'insuffisant')).toBe(true)
    expect(texteTaux(t.etapes[1]?.taux ?? calculerTaux(0, 0))).toBe('1 sur 1')
    expect(t.faible).toBeNull()
    expect(t.delai.moyenne).toBeNull()
    expect(t.exclusifs.taux.genre).toBe('insuffisant')
  })
})

describe('lecture et liens', () => {
  it('met en forme une ligne de la base, et écarte une ligne illisible', () => {
    const vide = {
      genre: 'mandat',
      id: 'M',
      bien_id: 'B',
      titre: 'Titre',
      personne: '',
      le: '2026-01-01',
      estime_le: null,
      type: 'simple',
      etat: 'actif',
      etat_le: null,
      motif: null,
      honoraires: 5000,
      part: null,
      prevu_le: null,
      fin_le: null,
      encaisse_le: null,
      compromis_le: null,
      mandat_le: null,
      vendu: null,
      nombre: null,
      encaisse: null,
      encaissement_prevu_le: null,
    }
    expect(lireDossier(vide)).toMatchObject({
      genre: 'mandat',
      personne: null,
      vendu: false,
      nombre: 0,
    })
    expect(lireDossier({ ...vide, genre: 'inconnu' })).toBeNull()
    expect(lireDossier({ ...vide, le: null })).toBeNull()
  })

  it('mène chaque dossier à sa fiche', () => {
    expect(lienDossier({ genre: 'projet_vendeur', id: 'P', bienId: 'B' })).toBe(
      '/projets/vendeurs/P',
    )
    expect(lienDossier({ genre: 'mandat', id: 'M', bienId: 'B' })).toBe('/mandats/M')
    expect(lienDossier({ genre: 'vente', id: 'V', bienId: 'B' })).toBe('/ventes/V')
    expect(lienDossier({ genre: 'visites', id: null, bienId: 'B' })).toBe('/biens/B')
    expect(lireCleIndicateur('attente-acte')).toBe('attente-acte')
    expect(lireCleIndicateur('rien')).toBeNull()
  })
})

describe('chiffres des tuiles de l’onglet Transformation (H.15)', () => {
  it('redit chaque tuile comme sa liste : exclusifs « n sur m », perdus en nombre', () => {
    const t = calculerTransformation(JEU, PERIODE_12M)
    const chiffres = chiffresTransformation(t)
    expect(chiffres.exclusifs).toBe(
      t.exclusifs.mandats.length === 0
        ? '0'
        : `${t.exclusifs.exclusifs} sur ${t.exclusifs.mandats.length}`,
    )
    expect(chiffres.perdus).toBe(t.etapes.reduce((n, e) => n + e.perdus, 0))
    expect(chiffres.delai).toBe(t.delai.moyenne === null ? '—' : formaterDelai(t.delai.moyenne))
  })

  it('écrit un tiret sans offre, et « 0 » sans mandat', () => {
    const t = calculerTransformation([], PERIODE_12M)
    expect(chiffresTransformation(t)).toEqual({
      exclusifs: '0',
      visites: '—',
      delai: '—',
      perdus: 0,
    })
  })
})
