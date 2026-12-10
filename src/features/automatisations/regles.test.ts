import { describe, expect, it } from 'vitest'
import {
  AUTOMATISATIONS_PAR_DEFAUT,
  IDS_REGLES,
  libelleDuree,
  lireAutomatisations,
  memesAutomatisations,
  nomRegle,
  REGLES,
  validerAutomatisations,
  versColonneAutomatisations,
  type ReglagesAutomatisations,
} from './regles'

/** Copie des réglages par défaut, avec une règle modifiée. */
function avec(
  id: keyof ReglagesAutomatisations,
  changement: Partial<ReglagesAutomatisations[keyof ReglagesAutomatisations]>,
): ReglagesAutomatisations {
  const copie = structuredClone(AUTOMATISATIONS_PAR_DEFAUT)
  copie[id] = { ...copie[id], ...changement }
  return copie
}

describe('catalogue des règles', () => {
  it('reprend les dix déclencheurs du cadrage (rapprochement : étape 2.7)', () => {
    expect(IDS_REGLES).toEqual([
      'relance_suivante',
      'estimation_realisee',
      'visite_terminee',
      'checklist_mise_en_vente',
      'rapprochement',
      'compte_rendu_vendeur',
      'alertes_mandat',
      'echeancier_compromis',
      'acte_signe',
      'revue_sans_action',
    ])
  })

  it('donne des délais conseillés compris dans leurs bornes', () => {
    for (const regle of REGLES) {
      for (const delai of regle.delais) {
        expect(delai.defaut).toBeGreaterThanOrEqual(delai.min)
        expect(delai.defaut).toBeLessThanOrEqual(delai.max)
        // La base refuse au-delà de 730.
        expect(delai.max).toBeLessThanOrEqual(730)
      }
    }
  })

  it('reprend les délais du cadrage', () => {
    expect(AUTOMATISATIONS_PAR_DEFAUT.estimation_realisee.delais).toEqual({
      avis_valeur: 2,
      rappel_vendeur: 7,
    })
    expect(AUTOMATISATIONS_PAR_DEFAUT.visite_terminee.delais).toEqual({
      compte_rendu: 0,
      rappel_acquereur: 1,
    })
    expect(AUTOMATISATIONS_PAR_DEFAUT.alertes_mandat.delais).toEqual({ premiere: 30, seconde: 15 })
    expect(AUTOMATISATIONS_PAR_DEFAUT.compte_rendu_vendeur.delais).toEqual({ frequence: 15 })
    expect(AUTOMATISATIONS_PAR_DEFAUT.acte_signe.delais).toEqual({
      avis_client: 7,
      recommandation: 30,
      nouvelles: 6,
    })
  })

  it('nomme la règle d’une tâche, et rien pour une tâche saisie à la main', () => {
    expect(nomRegle('estimation_realisee')).toBe('Estimation réalisée')
    expect(nomRegle(null)).toBeNull()
    expect(nomRegle('inconnue')).toBeNull()
  })
})

describe('lireAutomatisations', () => {
  it('rend toutes les règles actives, aux délais conseillés, quand rien n’est enregistré', () => {
    expect(lireAutomatisations({})).toEqual(AUTOMATISATIONS_PAR_DEFAUT)
    expect(lireAutomatisations(null)).toEqual(AUTOMATISATIONS_PAR_DEFAUT)
    expect(lireAutomatisations('n’importe quoi')).toEqual(AUTOMATISATIONS_PAR_DEFAUT)
  })

  it('lit une règle désactivée et un délai changé', () => {
    const lus = lireAutomatisations({
      visite_terminee: { active: false },
      estimation_realisee: { delais: { avis_valeur: 3 } },
    })
    expect(lus.visite_terminee.active).toBe(false)
    expect(lus.estimation_realisee).toEqual({
      active: true,
      delais: { avis_valeur: 3, rappel_vendeur: 7 },
    })
  })

  it('remplace un délai illisible ou hors bornes par le délai conseillé', () => {
    const lus = lireAutomatisations({
      estimation_realisee: { delais: { avis_valeur: 'deux', rappel_vendeur: 500 } },
    })
    expect(lus.estimation_realisee.delais).toEqual({ avis_valeur: 2, rappel_vendeur: 7 })
  })
})

describe('versColonneAutomatisations', () => {
  it('n’enregistre rien quand tout est conseillé', () => {
    expect(versColonneAutomatisations(AUTOMATISATIONS_PAR_DEFAUT)).toEqual({})
  })

  it('n’enregistre que les différences', () => {
    const reglages = avec('acte_signe', {
      active: false,
      delais: { avis_client: 10, recommandation: 30, nouvelles: 6 },
    })
    expect(versColonneAutomatisations(reglages)).toEqual({
      acte_signe: { active: false, delais: { avis_client: 10 } },
    })
  })

  it('se relit à l’identique', () => {
    const reglages = avec('compte_rendu_vendeur', { delais: { frequence: 21 } })
    expect(lireAutomatisations(versColonneAutomatisations(reglages))).toEqual(reglages)
    expect(memesAutomatisations(reglages, AUTOMATISATIONS_PAR_DEFAUT)).toBe(false)
    expect(memesAutomatisations(reglages, structuredClone(reglages))).toBe(true)
  })
})

describe('validerAutomatisations', () => {
  it('accepte les réglages conseillés', () => {
    expect(validerAutomatisations(AUTOMATISATIONS_PAR_DEFAUT)).toEqual({})
  })

  it('refuse un délai hors bornes ou non entier', () => {
    const erreurs = validerAutomatisations(
      avec('estimation_realisee', { delais: { avis_valeur: -1, rappel_vendeur: 2.5 } }),
    )
    expect(erreurs.estimation_realisee).toEqual({
      avis_valeur: 'Un nombre entier de 0 à 30 jours.',
      rappel_vendeur: 'Un nombre entier de 0 à 60 jours.',
    })
  })

  it('exige que la seconde alerte de mandat vienne après la première', () => {
    const erreurs = validerAutomatisations(
      avec('alertes_mandat', { delais: { premiere: 20, seconde: 20 } }),
    )
    expect(erreurs.alertes_mandat?.seconde).toMatch(/moins de jours/)
  })
})

describe('libelleDuree', () => {
  it('écrit les durées en clair', () => {
    expect(libelleDuree(0, 'jours')).toBe('le jour même')
    expect(libelleDuree(1, 'jours')).toBe('1 jour')
    expect(libelleDuree(7, 'jours')).toBe('7 jours')
    expect(libelleDuree(6, 'mois')).toBe('6 mois')
    expect(libelleDuree(5, 'pourcent')).toBe('5 %')
  })
})

describe('règle « Rapprochement acquéreurs-biens » (étape 2.7)', () => {
  it('marge de 5 % et 14 jours dans les Nouveautés, conseillés', () => {
    expect(AUTOMATISATIONS_PAR_DEFAUT.rapprochement).toEqual({
      active: true,
      delais: { marge: 5, jours: 14 },
    })
  })

  it('une marge hors de 0 à 30 % est refusée, en pourcentage', () => {
    const erreurs = validerAutomatisations(
      avec('rapprochement', { delais: { marge: 40, jours: 14 } }),
    )
    expect(erreurs.rapprochement?.marge).toBe('Un nombre entier de 0 à 30 %.')
  })
})
