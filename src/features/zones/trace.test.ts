import { describe, expect, it } from 'vitest'
import { MESSAGES_CONTOUR, type Sommet } from './contour'
import {
  annulerSommet,
  demandeNouveauTrace,
  demandeRetourCampagne,
  ETAT_NOUVELLE_ZONE_CAMPAGNE,
  ETAT_NOUVELLE_ZONE,
  assezDeSommets,
  consigneTactile,
  consigneTrace,
  deplacerSommet,
  erreurDuTrace,
  fermerTrace,
  phraseRuesTouchees,
  poserSommet,
  TRACE_VIDE,
  type EtatTrace,
} from './trace'

const poser = (trace: EtatTrace, ...sommets: Sommet[]) =>
  sommets.reduce((t, s) => poserSommet(t, s), trace)

const CARRE: Sommet[] = [
  [0, 0],
  [0, 10],
  [10, 10],
  [10, 0],
]

describe('poser et annuler des sommets', () => {
  it('pose les sommets dans l’ordre, sans doublon consécutif', () => {
    const trace = poser(TRACE_VIDE, [1, 1], [1, 1], [2, 2])
    expect(trace.sommets).toEqual([
      [1, 1],
      [2, 2],
    ])
  })

  it('défait le dernier sommet, jusqu’à zéro, et rouvre un tracé fermé', () => {
    let trace = poser(TRACE_VIDE, ...CARRE)
    const fermeture = fermerTrace(trace)
    expect(fermeture.ok).toBe(true)
    if (!fermeture.ok) return
    trace = fermeture.trace
    expect(trace.ferme).toBe(true)
    trace = annulerSommet(trace)
    expect(trace).toEqual({ sommets: CARRE.slice(0, 3), ferme: false })
    for (let i = 0; i < 5; i += 1) trace = annulerSommet(trace)
    expect(trace).toEqual(TRACE_VIDE)
  })

  it('ne pose plus de sommet sur un tracé fermé', () => {
    const trace: EtatTrace = { sommets: CARRE, ferme: true }
    expect(poserSommet(trace, [5, 5])).toBe(trace)
  })

  it('ne dépasse pas 500 sommets', () => {
    const sommets: Sommet[] = Array.from({ length: 500 }, (_, i) => [i / 1000, 0])
    const trace: EtatTrace = { sommets, ferme: false }
    expect(poserSommet(trace, [9, 9])).toBe(trace)
  })

  it('déplace un sommet', () => {
    const trace = deplacerSommet({ sommets: CARRE, ferme: true }, 2, [20, 20])
    expect(trace.sommets[2]).toEqual([20, 20])
    expect(deplacerSommet(trace, 9, [0, 0])).toBe(trace)
  })
})

describe('fermer le tracé', () => {
  it('refuse moins de trois sommets', () => {
    const resultat = fermerTrace(poser(TRACE_VIDE, [0, 0], [1, 1]))
    expect(resultat).toEqual({ ok: false, message: MESSAGES_CONTOUR.troisPoints })
  })

  it('refuse un tracé en « 8 » avec un message clair, et le laisse ouvert', () => {
    const huit = poser(TRACE_VIDE, [0, 0], [10, 10], [0, 10], [10, 0])
    expect(fermerTrace(huit)).toEqual({ ok: false, message: MESSAGES_CONTOUR.croise })
    expect(huit.ferme).toBe(false)
  })

  it('refuse des points alignés', () => {
    const resultat = fermerTrace(poser(TRACE_VIDE, [0, 0], [5, 5], [10, 10]))
    expect(resultat).toEqual({ ok: false, message: MESSAGES_CONTOUR.sansSurface })
  })

  it('signale un tracé fermé devenu croisé après une retouche', () => {
    const trace: EtatTrace = { sommets: CARRE, ferme: true }
    expect(erreurDuTrace(trace)).toBeNull()
    const croise = deplacerSommet(trace, 2, [-5, 5])
    expect(erreurDuTrace(croise)).toBe(MESSAGES_CONTOUR.croise)
    expect(erreurDuTrace({ sommets: CARRE, ferme: false })).toBeNull()
  })
})

describe('consignes et décompte', () => {
  it('suit l’avancement du tracé', () => {
    expect(consigneTrace(TRACE_VIDE, false)).toBe(
      'Cliquez sur la carte pour poser les sommets de la zone.',
    )
    expect(consigneTrace(poser(TRACE_VIDE, ...CARRE), false)).toBe(
      'Cliquez sur le premier point (ou « Terminer ») pour fermer.',
    )
    expect(consigneTrace({ sommets: CARRE, ferme: true }, false)).toContain('Tracé fermé.')
    expect(consigneTactile(consigneTrace(TRACE_VIDE, false))).toContain('Touchez la carte')
  })

  it('compte à partir de trois sommets', () => {
    expect(assezDeSommets(poser(TRACE_VIDE, [0, 0], [1, 1]))).toBe(false)
    expect(assezDeSommets(poser(TRACE_VIDE, ...CARRE))).toBe(true)
  })

  it('liste huit rues au plus', () => {
    expect(phraseRuesTouchees([])).toBeNull()
    expect(phraseRuesTouchees(['Rue B', 'Rue A'])).toBe('Rues touchées : Rue A, Rue B')
    const dix = Array.from({ length: 10 }, (_, i) => `Rue ${String.fromCharCode(65 + i)}`)
    expect(phraseRuesTouchees(dix)).toBe(
      'Rues touchées : Rue A, Rue B, Rue C, Rue D, Rue E, Rue F, Rue G, Rue H, …',
    )
  })
})

describe('ouverture de la carte en mode tracé depuis Zones', () => {
  it('reconnaît la demande rangée dans la navigation', () => {
    expect(demandeNouveauTrace(ETAT_NOUVELLE_ZONE)).toBe(true)
    expect(demandeNouveauTrace({ nouvelleZone: true, titre: 'x' })).toBe(true)
  })
  it('ignore toute autre navigation', () => {
    expect(demandeNouveauTrace(null)).toBe(false)
    expect(demandeNouveauTrace(undefined)).toBe(false)
    expect(demandeNouveauTrace({ titre: 'x' })).toBe(false)
    expect(demandeNouveauTrace({ nouvelleZone: 'oui' })).toBe(false)
  })
})

describe('retour à la fenêtre de campagne (étape I.5)', () => {
  it('reconnaît la demande venue de « Dessiner une nouvelle zone… »', () => {
    expect(demandeRetourCampagne(ETAT_NOUVELLE_ZONE_CAMPAGNE)).toBe(true)
    expect(demandeNouveauTrace(ETAT_NOUVELLE_ZONE_CAMPAGNE)).toBe(true)
  })
  it('« Nouvelle zone sur la carte » ne ramène pas aux campagnes', () => {
    expect(demandeRetourCampagne(ETAT_NOUVELLE_ZONE)).toBe(false)
    expect(demandeRetourCampagne(null)).toBe(false)
    expect(demandeRetourCampagne({ retourCampagne: true })).toBe(false)
  })
})
