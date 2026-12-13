import { describe, expect, it } from 'vitest'
import { CATEGORIES_TACHE } from '../taches/taches'
import copieFonction from '../../../supabase/functions/rappel-matin/courriel.ts?raw'
import original from './courriel-matin.ts?raw'
import {
  courrielMatin,
  heureLisible,
  jourLisible,
  LIBELLES_CATEGORIES_MATIN,
  lienApplication,
  ligneRendezVous,
  objetCourriel,
  type ResumeMatin,
} from './courriel-matin'

function resume(valeurs: Partial<ResumeMatin> = {}): ResumeMatin {
  return {
    jour: '2026-12-14',
    essai: false,
    adresse_site: 'https://exemple.github.io/ImmoCRM/',
    rendez_vous: [
      { heure: '09:30', categorie: 'visite', duree: 45 },
      { heure: '14:00', categorie: 'estimation', duree: null },
    ],
    relances: 5,
    taches: 3,
    alertes_urgentes: 1,
    ...valeurs,
  }
}

describe('copie dans la fonction Supabase', () => {
  it('supabase/functions/rappel-matin/courriel.ts est identique à courriel-matin.ts', () => {
    // Après une modification de courriel-matin.ts : recopier le fichier, puis redéployer.
    expect(copieFonction).toBe(original)
  })
})

describe('libellés', () => {
  it('connaît toutes les catégories de tâche, avec les mêmes libellés', () => {
    for (const categorie of CATEGORIES_TACHE) {
      expect(LIBELLES_CATEGORIES_MATIN[categorie.valeur]).toBe(categorie.libelle)
    }
  })

  it('écrit le jour en toutes lettres', () => {
    expect(jourLisible('2026-12-14')).toBe('lundi 14 décembre')
    expect(jourLisible('2027-01-01')).toBe('vendredi 1er janvier')
    expect(jourLisible('demain')).toBe('demain')
  })

  it('écrit l’heure à la française', () => {
    expect(heureLisible('09:30')).toBe('9 h 30')
    expect(heureLisible('14:00')).toBe('14 h')
    expect(heureLisible('14:00:00')).toBe('14 h')
  })

  it('décrit un rendez-vous sans rien de confidentiel', () => {
    expect(ligneRendezVous({ heure: '09:30', categorie: 'visite', duree: 45 })).toBe(
      '9 h 30 · Visite (45 min)',
    )
    expect(ligneRendezVous({ heure: '08:00', categorie: 'inconnue', duree: null })).toBe(
      '8 h · Rendez-vous',
    )
  })
})

describe('lien vers l’application', () => {
  it('ouvre l’écran Aujourd’hui', () => {
    expect(lienApplication('https://exemple.github.io/ImmoCRM/')).toBe(
      'https://exemple.github.io/ImmoCRM/#/',
    )
    expect(lienApplication('https://crm.exemple.fr')).toBe('https://crm.exemple.fr/#/')
  })

  it('aucun lien sans adresse valable', () => {
    expect(lienApplication('')).toBe('')
    expect(lienApplication('javascript:alert(1)')).toBe('')
  })
})

describe('objet', () => {
  it('dit le jour et ce qui compte', () => {
    expect(objetCourriel(resume())).toBe(
      'Votre journée du lundi 14 décembre : 2 rendez-vous, 5 relances, 1 alerte urgente',
    )
  })

  it('une journée calme', () => {
    expect(
      objetCourriel(resume({ rendez_vous: [], relances: 0, taches: 2, alertes_urgentes: 0 })),
    ).toBe('Votre journée du lundi 14 décembre : rien d’urgent')
  })

  it('un essai se reconnaît', () => {
    expect(objetCourriel(resume({ essai: true }))).toMatch(/^\[Essai\] /)
  })
})

describe('courriel', () => {
  it('reprend les blocs de l’écran Aujourd’hui', () => {
    const { texte, html } = courrielMatin(resume())
    expect(texte).toContain('• Rendez-vous : 2')
    expect(texte).toContain('    9 h 30 · Visite (45 min)')
    expect(texte).toContain('• Relances à faire : 5')
    expect(texte).toContain('• Autres tâches : 3')
    expect(texte).toContain('• Alertes urgentes : 1')
    expect(texte).toContain('Ouvrir ImmoCRM : https://exemple.github.io/ImmoCRM/#/')
    expect(html).toContain('href="https://exemple.github.io/ImmoCRM/#/"')
    expect(html).toContain('<strong>Relances à faire : 5</strong>')
  })

  it('rappelle qu’il ne contient aucun détail confidentiel', () => {
    expect(courrielMatin(resume()).texte).toContain('aucun nom ni aucune coordonnée')
  })

  it('sans adresse du site, pas de lien', () => {
    const { texte, html } = courrielMatin(resume({ adresse_site: '' }))
    expect(texte).not.toContain('Ouvrir ImmoCRM')
    expect(html).not.toContain('<a ')
  })

  it('échappe ce qui viendrait de la base', () => {
    const { html } = courrielMatin(
      resume({ rendez_vous: [{ heure: '<b>', categorie: 'visite', duree: null }] }),
    )
    expect(html).not.toContain('<b>')
    expect(html).toContain('&lt;b&gt;')
  })
})
