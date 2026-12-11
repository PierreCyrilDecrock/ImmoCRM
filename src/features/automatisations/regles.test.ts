import { describe, expect, it } from 'vitest'
import {
  AUTOMATISATIONS_PAR_DEFAUT,
  ecartAuConseil,
  IDS_REGLES,
  libelleDuree,
  libelleDureeCourt,
  nombreReglagesModifies,
  phraseBarreReglages,
  phrasePerteReglages,
  phraseRegle,
  regle,
  regleModifiee,
  lireAutomatisations,
  memesAutomatisations,
  nomCourtRegle,
  nomRegle,
  origineTache,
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

  it('a un nom court pour chaque règle, pour la ligne d’une tâche', () => {
    expect(nomCourtRegle('checklist_mise_en_vente')).toBe('Mise en vente')
    expect(nomCourtRegle('compte_rendu_vendeur')).toBe('Compte rendu')
    expect(nomCourtRegle(null)).toBeNull()
    for (const r of REGLES) expect(r.nomCourt.length).toBeLessThanOrEqual(15)
  })
})

describe('origineTache', () => {
  const AUJOURDHUI = '2026-12-11'

  it('dit quelle règle a créé la tâche, et quel jour (à Paris)', () => {
    expect(
      origineTache(
        { automatisation: 'checklist_mise_en_vente', created_at: '2026-10-27T08:00:00Z' },
        AUJOURDHUI,
      ),
    ).toBe('Créée par la règle «\u00a0Checklist de mise en vente\u00a0», le 27 octobre')
    // 23 h 30 (UTC) le 31 décembre : déjà le 1er janvier à Paris, l'année d'avant.
    expect(
      origineTache(
        { automatisation: 'acte_signe', created_at: '2024-12-31T23:30:00Z' },
        AUJOURDHUI,
      ),
    ).toBe('Créée par la règle «\u00a0Acte signé\u00a0», le 1 janvier 2025')
  })

  it('ne dit rien d’une tâche saisie à la main', () => {
    expect(
      origineTache({ automatisation: null, created_at: '2026-10-27T08:00:00Z' }, AUJOURDHUI),
    ).toBeNull()
    expect(origineTache({ automatisation: 'inconnue', created_at: '' }, AUJOURDHUI)).toBeNull()
  })

  it('se passe de la date si elle est illisible', () => {
    expect(origineTache({ automatisation: 'visite_terminee', created_at: '' }, AUJOURDHUI)).toBe(
      'Créée par la règle «\u00a0Visite terminée\u00a0»',
    )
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

describe('une règle par ligne (étape G.5)', () => {
  it('dit chaque règle en une phrase courte « quand → alors »', () => {
    for (const r of REGLES) {
      const phrase = phraseRegle(r)
      expect(phrase).toContain(' → ')
      expect(phrase).not.toMatch(/[{}]/)
      // Une ligne de téléphone : deux lignes au plus sous le nom.
      expect(phrase.length).toBeLessThanOrEqual(60)
    }
    expect(phraseRegle(regle('relance_suivante'))).toBe(
      'Tâche d’un contact cochée → relance suivante proposée',
    )
  })

  it('cite la valeur réglée d’un délai, ou la conseillée si elle est illisible', () => {
    const compteRendu = regle('compte_rendu_vendeur')
    expect(phraseRegle(compteRendu)).toBe('Mandat actif → compte rendu au vendeur tous les 15 j')
    expect(phraseRegle(compteRendu, { active: true, delais: { frequence: 10 } })).toBe(
      'Mandat actif → compte rendu au vendeur tous les 10 j',
    )
    expect(phraseRegle(compteRendu, { active: true, delais: { frequence: Number.NaN } })).toBe(
      'Mandat actif → compte rendu au vendeur tous les 15 j',
    )
    expect(phraseRegle(regle('alertes_mandat'))).toBe('Fin de mandat à 30 j puis 15 j → alerte')
  })

  it('écrit un délai court', () => {
    expect(libelleDureeCourt(15, 'jours')).toBe('15 j')
    expect(libelleDureeCourt(0, 'jours')).toBe('le jour même')
    expect(libelleDureeCourt(6, 'mois')).toBe('6 mois')
    expect(libelleDureeCourt(5, 'pourcent')).toBe('5 %')
  })

  it('ne dit rien sous un délai conseillé, « Modifié · conseillé … » sinon', () => {
    const frequence = regle('compte_rendu_vendeur').delais[0]
    if (frequence === undefined) throw new Error('délai manquant')
    expect(ecartAuConseil(frequence, '15')).toBeNull()
    expect(ecartAuConseil(frequence, ' 15 ')).toBeNull()
    expect(ecartAuConseil(frequence, 15)).toBeNull()
    expect(ecartAuConseil(frequence, '10')).toBe('Modifié · conseillé 15 j')
    // Une saisie illisible : l'erreur du champ le dira, pas l'écart.
    expect(ecartAuConseil(frequence, '')).toBeNull()
    expect(ecartAuConseil(frequence, '1,5')).toBeNull()
  })

  it('marque « Modifié » la ligne d’une règle dont un délai s’écarte du conseil', () => {
    const r = regle('estimation_realisee')
    expect(regleModifiee(r, { avis_valeur: '2', rappel_vendeur: '7' })).toBe(false)
    expect(regleModifiee(r, { avis_valeur: '3', rappel_vendeur: '7' })).toBe(true)
    expect(regleModifiee(regle('revue_sans_action'), {})).toBe(false)
  })

  it('compte les réglages changés depuis l’enregistrement', () => {
    expect(nombreReglagesModifies(AUTOMATISATIONS_PAR_DEFAUT, AUTOMATISATIONS_PAR_DEFAUT)).toBe(0)
    const changes = avec('compte_rendu_vendeur', { delais: { frequence: 10 } })
    expect(nombreReglagesModifies(changes, AUTOMATISATIONS_PAR_DEFAUT)).toBe(1)
    const deux = structuredClone(changes)
    deux.acte_signe.active = false
    expect(nombreReglagesModifies(deux, AUTOMATISATIONS_PAR_DEFAUT)).toBe(2)
  })

  it('écrit la barre d’enregistrement, et rien quand rien n’a changé', () => {
    expect(phraseBarreReglages(0)).toBeNull()
    expect(phraseBarreReglages(1)).toBe('1 réglage modifié')
    expect(phraseBarreReglages(3)).toBe('3 réglages modifiés')
    expect(phrasePerteReglages(1)).toBe('Le réglage modifié sera perdu.')
    expect(phrasePerteReglages(3)).toBe('Les 3 réglages modifiés seront perdus.')
  })
})
