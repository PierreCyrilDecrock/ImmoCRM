import { describe, expect, it } from 'vitest'
import { barreCompteRendu, libelleOuvrir, suiteEnvoi, type EtapeEnvoi } from './comptes-rendus'

/** Rejoue une suite d'événements depuis la préparation. */
function rejouer(...evenements: Parameters<typeof suiteEnvoi>[1][]): EtapeEnvoi {
  return evenements.reduce<EtapeEnvoi>(
    (etape, evenement) => suiteEnvoi(etape, evenement),
    'preparation',
  )
}

describe('suiteEnvoi', () => {
  it('pose la question au retour dans l’application après l’ouverture de Messages', () => {
    expect(rejouer('ouvrir')).toBe('ouvert')
    expect(rejouer('ouvrir', 'page_cachee')).toBe('parti')
    expect(rejouer('ouvrir', 'page_cachee', 'page_visible')).toBe('question')
  })

  it('pose aussi la question après avoir copié le texte et changé d’application', () => {
    expect(rejouer('copier', 'page_cachee', 'page_visible')).toBe('question')
  })

  it('ne pose pas la question si l’application n’a pas été quittée', () => {
    expect(rejouer('page_cachee', 'page_visible')).toBe('preparation')
    expect(rejouer('ouvrir', 'page_visible')).toBe('ouvert')
  })

  it('revient à la préparation sur « Pas encore », un autre canal ou un texte retouché', () => {
    expect(rejouer('ouvrir', 'page_cachee', 'page_visible', 'pas_encore')).toBe('preparation')
    expect(rejouer('ouvrir', 'canal')).toBe('preparation')
    expect(rejouer('ouvrir', 'page_cachee', 'texte')).toBe('preparation')
  })

  it('garde la question si l’on rouvre ou copie à nouveau', () => {
    const question = rejouer('ouvrir', 'page_cachee', 'page_visible')
    expect(suiteEnvoi(question, 'copier')).toBe('question')
    expect(suiteEnvoi(question, 'page_cachee')).toBe('question')
  })
})

describe('barre du compte rendu au téléphone', () => {
  it('nomme l’application d’envoi', () => {
    expect(libelleOuvrir('sms')).toBe('Ouvrir dans Messages')
    expect(libelleOuvrir('courriel')).toBe('Ouvrir dans Mail')
    expect(libelleOuvrir('autre')).toBeNull()
  })

  it('met « Ouvrir » en bleu quand un lien est possible, « Copier » sinon', () => {
    expect(barreCompteRendu('preparation', 'sms', true)).toEqual({
      mode: 'preparation',
      ouvrir: 'Ouvrir dans Messages',
      principal: 'ouvrir',
    })
    expect(barreCompteRendu('ouvert', 'sms', false)).toEqual({
      mode: 'preparation',
      ouvrir: null,
      principal: 'copier',
    })
    expect(barreCompteRendu('preparation', 'autre', true)).toEqual({
      mode: 'preparation',
      ouvrir: null,
      principal: 'copier',
    })
  })

  it('devient la question « Message envoyé ? » au retour', () => {
    expect(barreCompteRendu('question', 'courriel', true)).toEqual({ mode: 'question' })
  })
})
