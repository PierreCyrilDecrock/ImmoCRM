import { describe, expect, it } from 'vitest'
import { fauxClient } from '../../lib/faux-client'
import type { Objectif } from '../objectifs/objectifs'
import {
  dureeArrondie,
  finDeLaSemaine,
  hautDeLAxe,
  hautHistorique,
  lireEffort,
  objectifAtteint,
  objectifDeLAnnee,
  objectifsEffort,
  partObjectif,
  phraseReste,
  pourcent,
  regularite,
  repartitionTemps,
  SANS_OBJECTIF,
  semaineCourante,
  semainesDeLaPeriode,
  semainesPassees,
  sommeEffort,
  motIndicateur,
  valeurSurObjectif,
  type SemaineEffort,
} from './effort'

function objectif(valeurs: Partial<Objectif> = {}): Objectif {
  return {
    id: 'o1',
    user_id: 'u1',
    created_at: '2026-01-02T08:00:00Z',
    updated_at: '2026-01-02T08:00:00Z',
    annee: 2026,
    honoraires_vises: 60_000,
    honoraire_moyen: 6_000,
    taux_contacts_estimations: 10,
    taux_estimations_mandats: 40,
    taux_mandats_ventes: 50,
    effort_appels: 50,
    effort_portes: 30,
    effort_contacts: null,
    effort_estimations: null,
    ...valeurs,
  }
}

const TEMPS_VIDE = { prospection: 0, rendezVous: 0, visites: 0, suivi: 0, administratif: 0 }

function semaine(lundi: string, valeurs: Partial<SemaineEffort> = {}): SemaineEffort {
  return {
    semaine: lundi,
    appels: 0,
    portes: 0,
    contacts: 0,
    estimations: 0,
    temps: TEMPS_VIDE,
    sansDuree: 0,
    ...valeurs,
  }
}

describe('objectif hebdomadaire', () => {
  it('reprend les chiffres saisis, et le calcul pour contacts et estimations laissés vides', () => {
    // 60 000 € ÷ 6 000 € = 10 ventes ; 20 mandats ; 50 estimations ; 500 contacts par an.
    expect(objectifsEffort(objectif())).toEqual({
      appels: 50,
      portes: 30,
      contacts: 10, // 500 ÷ 52 = 9,6 → 10
      estimations: 1, // 50 ÷ 52 = 0,96 → 1
    })
  })

  it('un chiffre saisi l’emporte sur le calcul', () => {
    const lu = objectifsEffort(objectif({ effort_contacts: 15, effort_estimations: 3 }))
    expect(lu.contacts).toBe(15)
    expect(lu.estimations).toBe(3)
  })

  it('sans objectif enregistré, aucun objectif', () => {
    expect(objectifsEffort(null)).toEqual(SANS_OBJECTIF)
  })

  it('appels et portes vides restent sans objectif', () => {
    const lu = objectifsEffort(objectif({ effort_appels: null, effort_portes: null }))
    expect(lu.appels).toBeNull()
    expect(lu.portes).toBeNull()
  })

  it('prend l’objectif de l’année en cours', () => {
    const liste = [objectif({ annee: 2026 }), objectif({ id: 'o2', annee: 2027 })]
    expect(objectifDeLAnnee(liste, '2027-01-04')?.id).toBe('o2')
    expect(objectifDeLAnnee(liste, '2028-01-04')).toBeNull()
  })
})

describe('comparaison à l’objectif', () => {
  it('atteint dès que le nombre égale l’objectif', () => {
    expect(objectifAtteint(40, 40)).toBe(true)
    expect(objectifAtteint(39, 40)).toBe(false)
    expect(objectifAtteint(5, null)).toBe(false)
  })

  it('part faite, bornée entre 0 et 1', () => {
    expect(partObjectif(10, 40)).toBe(0.25)
    expect(partObjectif(60, 40)).toBe(1)
    expect(partObjectif(0, 0)).toBe(1)
    expect(partObjectif(3, null)).toBeNull()
  })

  it('écrit le nombre et ce qu’il reste', () => {
    expect(valeurSurObjectif(12, 40)).toBe('12 sur 40')
    expect(valeurSurObjectif(3, null)).toBe('3')
    expect(phraseReste(12, 40)).toBe('encore 28')
    expect(phraseReste(40, 40)).toBe('objectif atteint')
    expect(phraseReste(45, 40)).toBe('objectif dépassé de 5')
    expect(phraseReste(3, null)).toBeNull()
  })

  it('trois appels de plus font monter le compteur de trois', () => {
    const avant = semaine('2026-12-07', { appels: 4 })
    const apres = { ...avant, appels: avant.appels + 3 }
    expect(valeurSurObjectif(apres.appels, 50)).toBe('7 sur 50')
    expect(phraseReste(apres.appels, 50)).toBe('encore 43')
  })
})

describe('historique', () => {
  const douze = Array.from({ length: 12 }, (_, rang) =>
    semaine(`2026-${rang < 4 ? '09' : rang < 9 ? '10' : '11'}-0${(rang % 9) + 1}`, {
      appels: rang % 3 === 0 ? 0 : 50,
    }),
  )

  it('la semaine en cours est la dernière ; les passées, les autres', () => {
    expect(semaineCourante(douze)).toBe(douze[11])
    expect(semainesPassees(douze)).toHaveLength(11)
    expect(semaineCourante([])).toBeNull()
  })

  it('compte les semaines passées qui atteignent l’objectif, et la moyenne', () => {
    // Rangs 0 à 10 : 0, 3, 6 et 9 sont à zéro → 7 semaines à 50 sur 11.
    const toutes = (objectif: number | null) => douze.map(() => objectif)
    expect(regularite(douze, 'appels', toutes(50))).toEqual({
      atteintes: 7,
      total: 11,
      moyenne: 31.8,
    })
    expect(regularite(douze, 'appels', toutes(null)).atteintes).toBeNull()
  })

  it('compare chaque semaine à son objectif, et laisse de côté celles qui n’en ont pas', () => {
    const quatre = [20, 20, 20, 5].map((appels, rang) =>
      semaine(`2027-02-0${rang + 1}`, { appels }),
    )
    // 20 sur 20 : atteint ; 20 sur 30 : manqué ; sans objectif ; la dernière est en cours.
    expect(regularite(quatre, 'appels', [20, 30, null, 5])).toEqual({
      atteintes: 1,
      total: 2,
      moyenne: 20,
    })
  })

  it('arrondit le haut de l’axe à un nombre rond', () => {
    expect(hautDeLAxe(0)).toBe(1)
    expect(hautDeLAxe(3)).toBe(5)
    expect(hautDeLAxe(12)).toBe(20)
    expect(hautDeLAxe(50)).toBe(50)
    expect(hautDeLAxe(51)).toBe(100)
  })

  it('l’axe monte jusqu’à l’objectif, même si aucune semaine ne l’atteint', () => {
    expect(hautHistorique([semaine('2026-12-07', { portes: 4 })], 'portes', [30])).toBe(50)
    expect(hautHistorique([semaine('2026-12-07')], 'portes', [null])).toBe(1)
  })

  it('une semaine va du lundi au dimanche', () => {
    expect(finDeLaSemaine('2026-12-07')).toBe('2026-12-13')
    expect(finDeLaSemaine('2026-12-28')).toBe('2027-01-03')
  })
})

describe('temps passé', () => {
  it('additionne les semaines, dans l’ordre fixe des types', () => {
    const semaines = [
      semaine('2026-11-30', {
        temps: { ...TEMPS_VIDE, prospection: 90, rendezVous: 60 },
        sansDuree: 2,
      }),
      semaine('2026-12-07', {
        temps: { ...TEMPS_VIDE, prospection: 30, visites: 60 },
        sansDuree: 1,
      }),
    ]
    const { parts, total, sansDuree } = repartitionTemps(semaines)
    expect(total).toBe(240)
    expect(sansDuree).toBe(3)
    expect(parts.map((part) => [part.cle, part.minutes, part.part])).toEqual([
      ['prospection', 120, 0.5],
      ['rendezVous', 60, 0.25],
      ['visites', 60, 0.25],
      ['suivi', 0, 0],
      ['administratif', 0, 0],
    ])
  })

  it('sans durée saisie, toutes les parts sont à zéro', () => {
    const { parts, total } = repartitionTemps([semaine('2026-12-07')])
    expect(total).toBe(0)
    expect(parts.every((part) => part.part === 0)).toBe(true)
  })

  it('écrit les durées et les parts', () => {
    expect(dureeArrondie(45)).toBe('45 min')
    expect(dureeArrondie(210)).toBe('3 h 30')
    expect(dureeArrondie(2530)).toBe('42 h')
    expect(pourcent(0.344)).toBe('34 %')
    expect(pourcent(0.001)).toBe('moins de 1 %')
    expect(pourcent(0)).toBe('0 %')
  })
})

describe('lecture', () => {
  it('lit les semaines de la base et les met en forme', async () => {
    const { client, appels } = fauxClient({
      data: [
        {
          semaine: '2026-12-07',
          appels: 3,
          portes: 1,
          contacts: 2,
          estimations: 0,
          minutes_prospection: 90,
          minutes_rendez_vous: 60,
          minutes_visites: 45,
          minutes_suivi: 20,
          minutes_administratif: 5,
          sans_duree: 4,
        },
      ],
      error: null,
    })
    expect(await lireEffort(client)).toEqual({
      ok: true,
      donnees: [
        {
          semaine: '2026-12-07',
          appels: 3,
          portes: 1,
          contacts: 2,
          estimations: 0,
          temps: { prospection: 90, rendezVous: 60, visites: 45, suivi: 20, administratif: 5 },
          sansDuree: 4,
        },
      ],
    })
    expect(appels[0]).toEqual(['rpc', 'effort_hebdomadaire', { p_semaines: 12 }])
  })

  it('transmet l’erreur en français', async () => {
    const { client } = fauxClient('panne')
    const resultat = await lireEffort(client)
    expect(resultat.ok === false && resultat.erreur.genre).toBe('reseau')
  })
})

describe('période du tableau de bord (étape H.15)', () => {
  it('compte la semaine en cours, douze semaines, ou les semaines de l’année depuis celle du 1er janvier', () => {
    // Mardi 15 décembre 2026 : semaine du lundi 14 au dimanche 20.
    expect(semainesDeLaPeriode('semaine', '2026-12-15')).toEqual({
      nombre: 1,
      debut: '2026-12-14',
      fin: '2026-12-20',
    })
    expect(semainesDeLaPeriode('12s', '2026-12-15')).toEqual({
      nombre: 12,
      debut: '2026-09-28',
      fin: '2026-12-20',
    })
    // Le 1er janvier 2026 est un jeudi : sa semaine commence le lundi 29 décembre 2025.
    expect(semainesDeLaPeriode('annee', '2026-12-15')).toEqual({
      nombre: 51,
      debut: '2025-12-29',
      fin: '2026-12-20',
    })
    expect(semainesDeLaPeriode('annee', '2026-01-01').nombre).toBe(1)
  })

  it('additionne les dernières semaines de l’historique', () => {
    const semaines = [
      semaine('2026-11-30', { appels: 10, portes: 4 }),
      semaine('2026-12-07', { appels: 20, contacts: 2 }),
      semaine('2026-12-14', { appels: 5, estimations: 1 }),
    ]
    expect(sommeEffort(semaines, 1)).toEqual({ appels: 5, portes: 0, contacts: 0, estimations: 1 })
    expect(sommeEffort(semaines, 2)).toEqual({ appels: 25, portes: 0, contacts: 2, estimations: 1 })
    expect(sommeEffort(semaines, 12)).toEqual({
      appels: 35,
      portes: 4,
      contacts: 2,
      estimations: 1,
    })
  })
})

describe('nom d’un compteur', () => {
  const portes = { singulier: 'porte', pluriel: 'portes' }

  it('s’accorde quand aucun objectif ne le suit', () => {
    expect(motIndicateur(portes, 0, null)).toBe('porte')
    expect(motIndicateur(portes, 1, null)).toBe('porte')
    expect(motIndicateur(portes, 2, null)).toBe('portes')
  })

  it('reste au pluriel face à un objectif : « 1/20 portes »', () => {
    expect(motIndicateur(portes, 1, 20)).toBe('portes')
  })
})
