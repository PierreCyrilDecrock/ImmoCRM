import { describe, expect, it } from 'vitest'
import {
  enTeteJour,
  grilleSemaine,
  joursDeLaSemaine,
  libelleSemaine,
  lundiDe,
  modeDepuisAdresse,
  parametresSemaine,
  semaineDepuisAdresse,
} from './semaine'

// Lundi 14 décembre 2026.
const LUNDI = '2026-12-14'
const AUJOURDHUI = '2026-12-16'

function ligne(id: string, echeance: string, heure: string | null, etat = 'a_faire', priorite = 2) {
  return { id, tache: { echeance, heure, etat, priorite } }
}

describe('mode et semaine de l’adresse', () => {
  it('ouvre la liste, sauf `?mode=semaine`', () => {
    expect(modeDepuisAdresse(null)).toBe('liste')
    expect(modeDepuisAdresse('liste')).toBe('liste')
    expect(modeDepuisAdresse('n’importe quoi')).toBe('liste')
    expect(modeDepuisAdresse('semaine')).toBe('semaine')
  })

  it('ramène une date à son lundi, et prend la semaine en cours sinon', () => {
    expect(lundiDe('2026-12-20')).toBe(LUNDI)
    expect(lundiDe(LUNDI)).toBe(LUNDI)
    expect(semaineDepuisAdresse('2026-12-24', AUJOURDHUI)).toBe('2026-12-21')
    expect(semaineDepuisAdresse(null, AUJOURDHUI)).toBe(LUNDI)
    expect(semaineDepuisAdresse('2026-13-45', AUJOURDHUI)).toBe(LUNDI)
  })

  it('écrit le mode et la semaine, sauf la semaine en cours, et garde la vue', () => {
    const depart = new URLSearchParams('vue=terminees')
    expect(parametresSemaine(depart, 'semaine', LUNDI, AUJOURDHUI).toString()).toBe(
      'vue=terminees&mode=semaine',
    )
    expect(parametresSemaine(depart, 'semaine', '2026-12-21', AUJOURDHUI).toString()).toBe(
      'vue=terminees&mode=semaine&semaine=2026-12-21',
    )
    const semaine = new URLSearchParams('mode=semaine&semaine=2026-12-21')
    expect(parametresSemaine(semaine, 'liste', null, AUJOURDHUI).toString()).toBe('')
  })
})

describe('jours de la semaine', () => {
  it('va du lundi au dimanche, à travers les mois et les années', () => {
    expect(joursDeLaSemaine(LUNDI)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ])
    expect(joursDeLaSemaine('2026-12-28').at(-1)).toBe('2027-01-03')
  })

  it('se dit en mots', () => {
    expect(libelleSemaine(LUNDI)).toBe('14 – 20 décembre 2026')
    expect(libelleSemaine('2026-11-30')).toBe('30 nov. – 6 déc. 2026')
    expect(libelleSemaine('2026-12-28')).toBe('28 déc. 2026 – 3 janv. 2027')
  })
})

describe('grille de la semaine', () => {
  it('range un rendez-vous de jeudi 14 h dans la case du jeudi', () => {
    const grille = grilleSemaine([ligne('rdv', '2026-12-17', '14:00:00')], LUNDI)
    expect(grille).toHaveLength(7)
    expect(grille[3]?.date).toBe('2026-12-17')
    expect(grille[3]?.rendezVous.map((l) => l.id)).toEqual(['rdv'])
    expect(grille.filter((jour) => jour.rendezVous.length > 0)).toHaveLength(1)
  })

  it('met les rendez-vous par heure, puis les tâches sans heure, les closes en dernier', () => {
    const grille = grilleSemaine(
      [
        ligne('tard', LUNDI, '17:30:00'),
        ligne('close', LUNDI, null, 'faite', 1),
        ligne('basse', LUNDI, null, 'a_faire', 3),
        ligne('tot', LUNDI, '09:00:00'),
        ligne('haute', LUNDI, null, 'a_faire', 1),
      ],
      LUNDI,
    )
    expect(grille[0]?.rendezVous.map((l) => l.id)).toEqual(['tot', 'tard'])
    expect(grille[0]?.taches.map((l) => l.id)).toEqual(['haute', 'basse', 'close'])
  })

  it('laisse de côté ce qui tombe hors de la semaine', () => {
    const grille = grilleSemaine(
      [ligne('avant', '2026-12-13', null), ligne('apres', '2026-12-21', '10:00:00')],
      LUNDI,
    )
    expect(grille.every((jour) => jour.rendezVous.length + jour.taches.length === 0)).toBe(true)
  })
})

describe('en-tête d’une colonne', () => {
  it('donne le jour abrégé et son numéro', () => {
    expect(enTeteJour('2026-12-17')).toEqual({ jour: 'jeu.', numero: '17' })
    expect(enTeteJour('2027-01-03')).toEqual({ jour: 'dim.', numero: '3' })
  })
})
