import { describe, expect, it } from 'vitest'
import { contactEssai } from './contact-essai'
import {
  celluleDernierEchange,
  celluleProchaineAction,
  depuisQuandCourt,
  detailLigneContact,
  detailSansAction,
  ligneGriseContact,
  repereContact,
  retardEnMots,
  retardRelance,
  rolesDuContact,
  teinteRole,
} from './ligne-contact'

const AUJOURDHUI = '2026-11-24'

describe('rôle et teinte', () => {
  it('dit les rôles, ou « Prospect » sans rôle', () => {
    expect(rolesDuContact({ roles: ['vendeur'] })).toBe('Vendeur')
    expect(rolesDuContact({ roles: ['vendeur', 'acquereur'] })).toBe('Vendeur · Acquéreur')
    expect(rolesDuContact({ roles: [] })).toBe('Prospect')
  })

  it('colore les initiales selon le rôle : vendeur, acquéreur, sinon gris', () => {
    expect(teinteRole({ roles: ['vendeur'] })).toBe('vendeur')
    expect(teinteRole({ roles: ['acquereur'] })).toBe('acquereur')
    expect(teinteRole({ roles: ['acquereur', 'vendeur'] })).toBe('vendeur')
    expect(teinteRole({ roles: [] })).toBe('prospect')
    expect(teinteRole({ roles: ['notaire'] })).toBe('prospect')
    expect(teinteRole(null)).toBe('prospect')
  })
})

describe('dernier échange', () => {
  it('dit depuis quand, en court', () => {
    expect(depuisQuandCourt(0)).toBe("aujourd'hui")
    expect(depuisQuandCourt(1)).toBe('hier')
    expect(depuisQuandCourt(7)).toBe('il y a 7 j')
    expect(depuisQuandCourt(59)).toBe('il y a 59 j')
    expect(depuisQuandCourt(95)).toBe('il y a 3 mois')
    expect(depuisQuandCourt(400)).toBe("il y a plus d'un an")
  })

  it('écrit le rôle puis la date du dernier échange au journal', () => {
    const fiche = contactEssai({ roles: ['vendeur'], dernier_contact_le: '2026-11-23' })
    // La date de la fiche (accord, opposition, collecte…) n'est pas un échange.
    expect(detailLigneContact(fiche, AUJOURDHUI, '2026-11-17')).toBe(
      'Vendeur · dernier échange il y a 7 j',
    )
  })

  it('dit « Jamais contacté » sans échange au journal, quelle que soit la date de la fiche', () => {
    const accordNote = contactEssai({
      collecte_date: '2026-10-01',
      accord_appel_date: AUJOURDHUI,
      dernier_contact_le: AUJOURDHUI,
    })
    expect(detailLigneContact(accordNote, AUJOURDHUI, null)).toBe('Prospect · Jamais contacté')
    // Pas encore de réponse (ou lecture en échec) : on ne dit rien plutôt que de dire faux.
    expect(detailLigneContact(accordNote, AUJOURDHUI, undefined)).toBe('Prospect')
  })
})

describe('vue « Sans prochaine action »', () => {
  it('rappelle la confirmation, sinon le dernier échange', () => {
    const base = { roles: ['acquereur'] }
    expect(
      detailSansAction(
        contactEssai({ ...base, sans_prochaine_action_le: '2026-11-12' }),
        AUJOURDHUI,
        undefined,
      ),
    ).toBe('Acquéreur · Confirmé le jeu. 12 nov.')
    expect(detailSansAction(contactEssai(base), AUJOURDHUI, '2026-11-23')).toBe(
      'Acquéreur · dernier échange hier',
    )
  })
})

describe('retard dans la ligne grise', () => {
  it('écrit le retard en mots courts', () => {
    expect(retardEnMots(1)).toEqual({ texte: '1 j', annonce: 'un jour' })
    expect(retardEnMots(3)).toEqual({ texte: '3 j', annonce: '3 jours' })
    expect(retardEnMots(59)).toEqual({ texte: '59 j', annonce: '59 jours' })
    expect(retardEnMots(75)).toEqual({ texte: '2 mois', annonce: '2 mois' })
    expect(retardEnMots(400)).toEqual({ texte: "plus d'un an", annonce: "plus d'un an" })
  })

  it('dit « relance en retard de 3 j », seulement pour une échéance passée', () => {
    expect(retardRelance('2026-11-21', AUJOURDHUI)).toEqual({
      texte: 'relance en retard de 3 j',
      annonce: 'relance en retard de 3 jours',
    })
    expect(retardRelance('2026-11-23', AUJOURDHUI)).toEqual({
      texte: 'relance en retard de 1 j',
      annonce: "relance en retard d'un jour",
    })
    expect(retardRelance(AUJOURDHUI, AUJOURDHUI)).toBeNull()
    expect(retardRelance('2026-11-30', AUJOURDHUI)).toBeNull()
    expect(retardRelance(null, AUJOURDHUI)).toBeNull()
  })

  it('remplace le dernier échange par le retard', () => {
    const fiche = contactEssai({
      roles: ['acquereur'],
      collecte_date: '2026-10-01',
      dernier_contact_le: '2026-11-17',
      prochaine_action_le: '2026-11-21',
    })
    expect(ligneGriseContact(fiche, AUJOURDHUI, undefined)).toEqual({
      debut: 'Acquéreur',
      retard: { texte: 'relance en retard de 3 j', annonce: 'relance en retard de 3 jours' },
    })
  })

  it('ne change rien sans retard', () => {
    const fiche = contactEssai({
      roles: ['vendeur'],
      collecte_date: '2026-10-01',
      dernier_contact_le: '2026-11-17',
      prochaine_action_le: AUJOURDHUI,
    })
    expect(ligneGriseContact(fiche, AUJOURDHUI, '2026-11-17')).toEqual({
      debut: 'Vendeur · dernier échange il y a 7 j',
      retard: null,
    })
    const confirmee = contactEssai({
      roles: ['vendeur'],
      prochaine_action_le: null,
      sans_prochaine_action_le: '2026-11-12',
    })
    expect(ligneGriseContact(confirmee, AUJOURDHUI, undefined, true).debut).toBe(
      'Vendeur · Confirmé le jeu. 12 nov.',
    )
  })
})

describe('repère à droite', () => {
  it('montre toujours la température, même en retard', () => {
    const fiche = contactEssai({ prochaine_action_le: '2026-11-21', temperature: 'chaud' })
    expect(repereContact(fiche)).toEqual({ temperature: 'chaud', texte: 'Chaud' })
    const sansAction = contactEssai({ prochaine_action_le: null, temperature: 'veille' })
    expect(repereContact(sansAction)).toMatchObject({ texte: 'Veille' })
  })

  it('ne montre rien sans température', () => {
    expect(repereContact(contactEssai({ temperature: null }))).toBeNull()
  })
})

describe('colonnes du tableau (étape H.7)', () => {
  it('dit la prochaine action : retard en rouge, jour, ou « Aucune »', () => {
    expect(
      celluleProchaineAction(contactEssai({ prochaine_action_le: '2026-11-22' }), AUJOURDHUI),
    ).toEqual({
      texte: 'Relance en retard de 2 j',
      annonce: 'Relance en retard de 2 jours',
      genre: 'retard',
    })
    expect(
      celluleProchaineAction(contactEssai({ prochaine_action_le: AUJOURDHUI }), AUJOURDHUI).texte,
    ).toBe("Aujourd'hui")
    expect(
      celluleProchaineAction(contactEssai({ prochaine_action_le: '2026-11-25' }), AUJOURDHUI).texte,
    ).toBe('Demain')
    expect(
      celluleProchaineAction(contactEssai({ prochaine_action_le: '2026-12-17' }), AUJOURDHUI),
    ).toEqual({
      texte: 'jeu. 17 déc.',
      annonce: 'jeu. 17 déc.',
      genre: 'prevue',
    })
    expect(celluleProchaineAction(contactEssai({ prochaine_action_le: null }), AUJOURDHUI)).toEqual(
      {
        texte: 'Aucune',
        annonce: 'Aucune',
        genre: 'aucune',
      },
    )
  })

  it('dit « Confirmé le… » dans l’onglet Sans prochaine action', () => {
    const confirme = contactEssai({
      prochaine_action_le: null,
      sans_prochaine_action_le: '2026-11-12',
    })
    expect(celluleProchaineAction(confirme, AUJOURDHUI, true).texte).toBe(
      'Confirmé le jeu. 12 nov.',
    )
    expect(celluleProchaineAction(confirme, AUJOURDHUI, false).texte).toBe('Aucune')
    // La base garde un instant : son jour à Paris (23 h 30 UTC le 11 = le 12 à Paris).
    const instant = { ...confirme, sans_prochaine_action_le: '2026-11-11T23:30:00+00:00' }
    expect(celluleProchaineAction(instant, AUJOURDHUI, true).texte).toBe('Confirmé le jeu. 12 nov.')
  })

  it('dit le dernier échange, « Jamais contacté », ou rien tant qu’on ne sait pas', () => {
    expect(celluleDernierEchange('2026-11-16', AUJOURDHUI)).toBe('Il y a 8 j')
    expect(celluleDernierEchange(AUJOURDHUI, AUJOURDHUI)).toBe("Aujourd'hui")
    expect(celluleDernierEchange(null, AUJOURDHUI)).toBe('Jamais contacté')
    expect(celluleDernierEchange(undefined, AUJOURDHUI)).toBeNull()
  })
})
