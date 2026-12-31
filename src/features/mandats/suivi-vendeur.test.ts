import { describe, expect, it } from 'vitest'
import {
  canalPropose,
  compteRenduAFaire,
  debutPeriode,
  etatCompteRendu,
  evolutionProposee,
  gesteCompteRendu,
  gestesMandat,
  lienCourrielAvecTexte,
  lienSmsAvecTexte,
  palierEcheance,
  phraseEcheance,
  phraseSansNouvelles,
  quandCompteRendu,
  quandProchainCompteRendu,
  resumeCompteRendu,
  resumePeriode,
  retourVisite,
  retourVisiteSansDate,
  texteCompteRendu,
  titreCompteRenduDu,
  tonCompteRendu,
  tuileCompteRendu,
  visitesDepuis,
  type VisiteFaite,
} from './suivi-vendeur'

function visite(valeurs: Partial<VisiteFaite> = {}): VisiteFaite {
  return {
    date_activite: '2026-12-05',
    heure: '17:30:00',
    compte_rendu: '',
    visite_interet: null,
    visite_suite: null,
    visite_points_positifs: '',
    visite_points_negatifs_choix: [],
    visite_points_negatifs: '',
    ...valeurs,
  }
}

describe('palierEcheance', () => {
  it('range les jours restants en paliers 30, 15 et échu', () => {
    expect(palierEcheance(30)).toBe(30)
    expect(palierEcheance(29)).toBe(30)
    expect(palierEcheance(16)).toBe(30)
    expect(palierEcheance(15)).toBe(15)
    expect(palierEcheance(0)).toBe(15)
    expect(palierEcheance(-1)).toBe(0)
  })
})

describe('phraseEcheance', () => {
  it('dit dans combien de jours le mandat finit', () => {
    expect(phraseEcheance('2027-01-08', '2026-12-10')).toBe(
      'Finit dans 29 jours, le 8 janvier 2027',
    )
    expect(phraseEcheance('2026-12-11', '2026-12-10')).toBe('Finit demain')
    expect(phraseEcheance('2026-12-10', '2026-12-10')).toBe('Finit aujourd’hui')
  })

  it('signale un mandat échu', () => {
    expect(phraseEcheance('2026-12-09', '2026-12-10')).toBe(
      'Échu depuis hier : renouvelez-le ou clôturez-le',
    )
    expect(phraseEcheance('2026-12-05', '2026-12-10')).toBe(
      'Échu depuis 5 jours : renouvelez-le ou clôturez-le',
    )
  })
})

describe('phraseSansNouvelles', () => {
  it('compte les jours depuis la dernière nouvelle', () => {
    expect(phraseSansNouvelles('2026-11-22', '2026-11-22', '2026-12-10')).toBe(
      'Sans nouvelles depuis 18 jours',
    )
  })

  it('parle du début du mandat sans aucun échange', () => {
    expect(phraseSansNouvelles('2026-11-10', null, '2026-12-10')).toBe(
      'Aucune nouvelle depuis le début du mandat, il y a 30 jours',
    )
  })
})

describe('debutPeriode', () => {
  const mandat = { date_debut: '2026-11-01', date_signature: '2026-10-30' }

  it('part du début du mandat sans compte rendu', () => {
    expect(debutPeriode(mandat, null)).toEqual({
      jour: '2026-11-01',
      instant: '2026-10-31T23:00:00.000Z',
    })
  })

  it('part du dernier compte rendu envoyé, au jour de Paris', () => {
    expect(debutPeriode(mandat, { envoye_le: '2026-11-20T23:30:00Z' })).toEqual({
      jour: '2026-11-21',
      instant: '2026-11-20T23:30:00Z',
    })
  })
})

describe('visitesDepuis', () => {
  it('garde les visites faites après l’instant, dans l’ordre', () => {
    const visites = [
      visite({ date_activite: '2026-12-08', heure: '10:00:00' }),
      visite({ date_activite: '2026-11-20', heure: '18:00:00' }),
      visite({ date_activite: '2026-12-02', heure: '09:00:00' }),
    ]
    // Compte rendu envoyé le 20 novembre à 19 h (Paris) : la visite de 18 h y figurait déjà.
    const retenues = visitesDepuis(visites, '2026-11-20T18:00:00Z')
    expect(retenues.map((v) => v.date_activite)).toEqual(['2026-12-02', '2026-12-08'])
  })
})

describe('retourVisite', () => {
  it('résume l’intérêt, la suite et les points relevés, sans nom', () => {
    expect(
      retourVisite(
        visite({
          visite_interet: 'fort',
          visite_suite: 'contre_visite',
          visite_points_positifs: 'Lumineux',
          visite_points_negatifs: 'Cuisine à refaire',
        }),
      ),
    ).toBe('5 décembre 2026 : intérêt fort, contre-visite. + Lumineux ; − Cuisine à refaire')
  })

  it('reprend le compte rendu libre faute de points relevés', () => {
    expect(retourVisite(visite({ compte_rendu: 'Visite rapide.' }))).toBe(
      '5 décembre 2026. Visite rapide.',
    )
  })

  it('se passe de la date quand elle est déjà écrite', () => {
    expect(
      retourVisiteSansDate(visite({ visite_interet: 'fort', visite_points_positifs: 'Lumineux' })),
    ).toBe('Intérêt fort. + Lumineux')
    expect(retourVisiteSansDate(visite({ compte_rendu: 'Visite rapide.' }))).toBe('Visite rapide.')
    expect(retourVisiteSansDate(visite())).toBe('')
  })
})

describe('evolutionProposee', () => {
  it('annonce une offre envisagée', () => {
    expect(
      evolutionProposee({
        visites: [visite({ visite_suite: 'offre' })],
        demandes: 0,
        joursEnVente: 20,
      }),
    ).toMatch(/offre/)
  })

  it('propose d’ajuster le prix quand il revient dans les retours', () => {
    expect(
      evolutionProposee({
        visites: [
          visite({ visite_points_negatifs: 'Trop cher pour le quartier' }),
          visite({ visite_points_negatifs_choix: ['prix_trop_eleve'] }),
        ],
        demandes: 1,
        joursEnVente: 40,
      }),
    ).toMatch(/ajuster le prix/)
  })

  it('annonce le prochain point à la fréquence réglée', () => {
    expect(
      evolutionProposee({ visites: [visite()], demandes: 1, joursEnVente: 40, frequence: 30 }),
    ).toContain('dans 30 jours')
  })

  it('propose de revoir le prix ou l’annonce sans visite ni demande après un mois', () => {
    expect(evolutionProposee({ visites: [], demandes: 0, joursEnVente: 45 })).toMatch(
      /revoir ensemble le prix/,
    )
    expect(evolutionProposee({ visites: [], demandes: 0, joursEnVente: 10 })).toMatch(
      /vient d’être mis en vente/,
    )
  })

  it('poursuit au même prix sinon', () => {
    expect(
      evolutionProposee({
        visites: [visite({ visite_interet: 'moyen' })],
        demandes: 2,
        joursEnVente: 40,
      }),
    ).toMatch(/au prix actuel/)
  })
})

describe('texteCompteRendu', () => {
  it('ne fait jamais partir vos notes internes au vendeur', () => {
    const texte = texteCompteRendu({
      prenom: 'Lucie',
      adresse: '12 rue de l’Exemple',
      depuis: '2026-11-25',
      visites: [visite({ compte_rendu: 'Budget trop juste, couple indécis (note interne).' })],
      visitesPrevues: 0,
      demandes: 0,
      evolution: 'Suite.',
      signature: '',
    })
    expect(texte).not.toContain('note interne')
    expect(texte).toContain('- 5 décembre 2026')
  })

  it('reprend les visites, leurs retours, les demandes et la suite', () => {
    const texte = texteCompteRendu({
      prenom: 'Lucie',
      adresse: '12 rue de l’Exemple',
      depuis: '2026-11-25',
      visites: [visite({ visite_interet: 'fort', visite_points_positifs: 'Lumineux' })],
      visitesPrevues: 1,
      demandes: 2,
      evolution: 'Nous poursuivons.',
      signature: 'Camille Fictif',
    })
    expect(texte).toBe(
      [
        'Bonjour Lucie,',
        '',
        'Voici le point sur la vente de votre bien, 12 rue de l’Exemple, depuis le 25 novembre 2026.',
        '',
        'Visites : 1.',
        'Retours des visiteurs :',
        '- 5 décembre 2026 : intérêt fort. + Lumineux',
        'À venir : 1 visite prévue.',
        'Demandes reçues : 2.',
        '',
        'Nous poursuivons.',
        '',
        'Je reste à votre disposition.',
        'Camille Fictif',
      ].join('\n'),
    )
  })

  it('dit qu’il n’y a eu ni visite ni demande', () => {
    const texte = texteCompteRendu({
      prenom: '',
      adresse: '3 place Fictive',
      depuis: '2026-11-25',
      visites: [],
      visitesPrevues: 0,
      demandes: 0,
      evolution: 'Suite.',
      signature: '',
    })
    expect(texte).toContain('Bonjour,')
    expect(texte).toContain('Visites : aucune sur la période.')
    expect(texte).toContain('Demandes reçues : aucune sur la période.')
    expect(texte).not.toContain('À venir')
  })
})

describe('liens d’envoi', () => {
  it('ouvre l’application de SMS avec le texte', () => {
    expect(lienSmsAvecTexte('06 39 98 01 23', 'Bonjour,\nle point')).toBe(
      'sms:+33639980123?&body=Bonjour%2C%0Ale%20point',
    )
  })

  it('ouvre la messagerie avec l’objet et le texte', () => {
    expect(lienCourrielAvecTexte('vendeur@exemple.test', 'Point', 'Bonjour')).toBe(
      'mailto:vendeur@exemple.test?subject=Point&body=Bonjour',
    )
  })

  it('propose le SMS, sinon le courriel, sinon autre', () => {
    expect(canalPropose({ telephones: ['0639980123'], courriels: [] })).toBe('sms')
    expect(canalPropose({ telephones: [], courriels: ['a@exemple.test'] })).toBe('courriel')
    expect(canalPropose({ telephones: [], courriels: [] })).toBe('autre')
    expect(canalPropose(null)).toBe('autre')
  })
})

describe('resumeCompteRendu', () => {
  it('résume un compte rendu envoyé', () => {
    expect(resumeCompteRendu({ nb_visites: 2, canal: 'sms' })).toBe('2 visites · envoyé par SMS')
    expect(resumeCompteRendu({ nb_visites: 0, canal: 'courriel' })).toBe(
      '0 visite · envoyé par courriel',
    )
  })
})

describe('état du prochain compte rendu', () => {
  const AUJOURDHUI = '2026-12-11'

  it('distingue à venir, dû et en retard', () => {
    expect(etatCompteRendu(null, AUJOURDHUI)).toEqual({ genre: 'aucun' })
    expect(etatCompteRendu('2026-12-15', AUJOURDHUI)).toEqual({ genre: 'a_venir', jours: 4 })
    expect(etatCompteRendu('2026-12-11', AUJOURDHUI)).toEqual({ genre: 'du' })
    expect(etatCompteRendu('2026-12-08', AUJOURDHUI)).toEqual({ genre: 'en_retard', jours: 3 })
  })

  it('n’est à faire que dû ou en retard', () => {
    expect(compteRenduAFaire({ genre: 'du' })).toBe(true)
    expect(compteRenduAFaire({ genre: 'en_retard', jours: 1 })).toBe(true)
    expect(compteRenduAFaire({ genre: 'a_venir', jours: 1 })).toBe(false)
    expect(compteRenduAFaire({ genre: 'aucun' })).toBe(false)
  })

  it('dit quand, en mots', () => {
    expect(quandCompteRendu({ genre: 'du' })).toBe('Aujourd’hui')
    expect(quandCompteRendu({ genre: 'a_venir', jours: 1 })).toBe('Demain')
    expect(quandCompteRendu({ genre: 'a_venir', jours: 4 })).toBe('Dans 4 jours')
    expect(quandCompteRendu({ genre: 'en_retard', jours: 3 })).toBe('En retard de 3 j')
    expect(quandCompteRendu({ genre: 'aucun' })).toBe('')
  })

  it('dit le prochain compte rendu dans la phrase de la fiche', () => {
    const jour = '2026-12-14'
    expect(quandProchainCompteRendu({ genre: 'du' }, jour, jour)).toBe('aujourd’hui')
    expect(quandProchainCompteRendu({ genre: 'en_retard', jours: 3 }, '2026-12-11', jour)).toBe(
      'en retard de 3 j',
    )
    expect(quandProchainCompteRendu({ genre: 'a_venir', jours: 1 }, '2026-12-15', jour)).toBe(
      'demain',
    )
    expect(quandProchainCompteRendu({ genre: 'a_venir', jours: 14 }, '2026-12-28', jour)).toBe(
      '28 déc., dans 14 jours',
    )
    expect(quandProchainCompteRendu({ genre: 'aucun' }, null, jour)).toBe('')
  })

  it('titre la carte selon l’urgence', () => {
    expect(titreCompteRenduDu({ genre: 'du' })).toBe('à envoyer aujourd’hui')
    expect(titreCompteRenduDu({ genre: 'en_retard', jours: 3 })).toBe('en retard de 3 j')
  })

  it('passe la tuile en ambre quand le compte rendu est à faire', () => {
    expect(tuileCompteRendu(0, { genre: 'du' })).toEqual({
      nom: 'Compte rendu',
      valeur: '0 · dû',
      ton: 'alerte',
    })
    expect(tuileCompteRendu(2, { genre: 'en_retard', jours: 3 }).valeur).toBe('2 · dû')
    expect(tuileCompteRendu(2, { genre: 'a_venir', jours: 4 })).toEqual({
      nom: 'Compte rendu',
      valeur: '2',
      ton: 'normal',
    })
    expect(tuileCompteRendu(null, { genre: 'aucun' }).valeur).toBe('—')
  })

  it('résume ce que le texte reprendra', () => {
    expect(
      resumePeriode({ depuis: '2026-11-26', visites: 1, visitesPrevues: 0, demandes: 0 }),
    ).toBe('Depuis le 26 novembre 2026 · 1 visite · aucune demande')
    expect(
      resumePeriode({ depuis: '2026-11-26', visites: 0, visitesPrevues: 2, demandes: 3 }),
    ).toBe('Depuis le 26 novembre 2026 · aucune visite · 2 visites prévues · 3 demandes')
  })
})

describe('ce qui demande un geste sur un mandat (proposition 8)', () => {
  const AUJOURDHUI = '2026-12-11'
  const mandat = {
    hors_etablissement: false,
    demande_expresse: false,
    date_signature: '2026-10-27',
    etat: 'actif',
    archived_at: null,
  }
  const suivi = {
    mandat,
    compteRendu: { genre: 'a_venir', jours: 4 } as const,
    miseEnVente: { faites: 6, total: 6 },
    etapeVente: null,
  }
  const textes = (s: Parameters<typeof gestesMandat>[0]) =>
    gestesMandat(s, AUJOURDHUI).map((geste) => geste.texte)

  it('colore l’état du compte rendu', () => {
    expect(tonCompteRendu({ genre: 'du' })).toBe('alerte')
    expect(tonCompteRendu({ genre: 'en_retard', jours: 3 })).toBe('danger')
    expect(tonCompteRendu({ genre: 'a_venir', jours: 4 })).toBe('neutre')
    expect(tonCompteRendu({ genre: 'aucun' })).toBe('neutre')
  })

  it('signale le compte rendu seulement quand il est à faire', () => {
    expect(gesteCompteRendu({ genre: 'du' })).toEqual({
      texte: 'Compte rendu auj.',
      annonce: 'Compte rendu au vendeur à envoyer aujourd’hui',
      ton: 'alerte',
    })
    expect(gesteCompteRendu({ genre: 'en_retard', jours: 3 })).toEqual({
      texte: 'Compte rendu, 3 j de retard',
      annonce: 'Compte rendu au vendeur en retard de 3 jours',
      ton: 'danger',
    })
    expect(gesteCompteRendu({ genre: 'a_venir', jours: 1 })).toBeNull()
    expect(gesteCompteRendu({ genre: 'aucun' })).toBeNull()
  })

  it('ne dit rien quand tout suit son cours', () => {
    expect(textes(suivi)).toEqual([])
    expect(textes({ ...suivi, miseEnVente: null })).toEqual([])
    expect(textes({ ...suivi, miseEnVente: { faites: 0, total: 0 } })).toEqual([])
  })

  it('met le compte rendu dû d’abord, puis la mise en vente pas finie', () => {
    expect(
      textes({ ...suivi, compteRendu: { genre: 'du' }, miseEnVente: { faites: 0, total: 6 } }),
    ).toEqual(['Compte rendu auj.', 'Mise en vente 0/6'])
  })

  it('dit la vente en cours à la place de la mise en vente', () => {
    const enVente = { ...suivi, miseEnVente: { faites: 2, total: 6 } }
    expect(textes({ ...enVente, etapeVente: 'compromis' })).toEqual(['Sous compromis'])
    expect(textes({ ...enVente, etapeVente: 'financement' })).toEqual(['Sous compromis'])
    expect(textes({ ...enVente, etapeVente: 'acte' })).toEqual(['Sous compromis'])
    expect(textes({ ...enVente, etapeVente: 'offre_acceptee' })).toEqual(['Offre acceptée'])
  })

  it('signale la diffusion bloquée pendant la rétractation du vendeur', () => {
    const horsEtablissement = { ...mandat, hors_etablissement: true, date_signature: '2026-12-08' }
    expect(textes({ ...suivi, mandat: horsEtablissement })).toEqual(['Diffusion bloquée'])
    expect(textes({ ...suivi, mandat: { ...horsEtablissement, demande_expresse: true } })).toEqual(
      [],
    )
  })
})
