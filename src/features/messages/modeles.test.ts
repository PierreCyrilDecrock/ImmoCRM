import { describe, expect, it } from 'vitest'
import {
  brouillonModele,
  brouillonModeleModifie,
  contexteExemple,
  demandeLeSuivi,
  jourRendezVous,
  messageFaitLaTache,
  modeleConseille,
  modelesProposes,
  normaliserVariable,
  prospectionPermise,
  remplir,
  texteJournal,
  usageAnnonce,
  usageConseille,
  validerModele,
  valeursModele,
  valeursVariables,
  variablesDuTexte,
  variablesRestantes,
  type ContexteMessage,
  type ModeleMessage,
} from './modeles'

const AUJOURDHUI = '2026-12-10'

const CONFIRMATION =
  'Bonjour {prénom}, je vous confirme la visite du bien situé {adresse du bien}, ' +
  '{date du rendez-vous} à {heure du rendez-vous}. En cas d’empêchement, merci de me ' +
  'prévenir. À bientôt, {signature}'

const contexte: ContexteMessage = {
  contact: {
    type: 'personne',
    civilite: 'm',
    prenom: 'Dominique',
    nom: 'Essai',
    raison_sociale: '',
  },
  bien: {
    adresse: '8 impasse des Tests',
    complement: '',
    code_postal: '69600',
    ville: 'Oullins',
    type: 'maison',
    categorie: 'ancien',
    prix: 420000,
    surface: 110.5,
  },
  rendezVous: { echeance: '2026-12-17', heure: '14:30:00', lieu: '' },
  nbVisites: 3,
  signature: 'Alex Mandataire',
}

function modele(partiel: Partial<ModeleMessage>): ModeleMessage {
  return {
    id: partiel.id ?? 'm',
    user_id: 'u',
    created_at: '',
    updated_at: '',
    archived_at: null,
    nom: 'Modèle',
    canal: 'sms',
    objet: '',
    texte: 'Bonjour',
    usage: null,
    prospection: false,
    ...partiel,
  }
}

describe('variables', () => {
  it('se lisent sans accent, sans majuscule, sans espace en trop', () => {
    expect(normaliserVariable(' Prénom ')).toBe('prenom')
    expect(normaliserVariable('Heure  du RENDEZ-VOUS')).toBe('heure du rendez-vous')
  })

  it('sont listées une fois, connues ou non', () => {
    expect(variablesDuTexte('{prénom} {Prenom} {code promo}')).toEqual([
      { ecrite: 'prénom', connue: true },
      { ecrite: 'code promo', connue: false },
    ])
  })
})

describe('remplir', () => {
  it('remplit la confirmation de visite avec le prénom, l’adresse et l’heure', () => {
    const { texte, manquantes } = remplir(CONFIRMATION, valeursVariables(contexte, AUJOURDHUI))
    expect(manquantes).toEqual([])
    expect(texte).toBe(
      'Bonjour Dominique, je vous confirme la visite du bien situé 8 impasse des Tests, ' +
        '69600 Oullins, jeudi 17 décembre à 14 h 30. En cas d’empêchement, merci de me ' +
        'prévenir. À bientôt, Alex Mandataire',
    )
  })

  it('laisse entre accolades ce qui manque, et le signale', () => {
    const { texte, manquantes } = remplir(
      'Le {date du rendez-vous} à {Heure du rendez-vous}, {code}',
      valeursVariables({ ...contexte, rendezVous: null }, AUJOURDHUI),
    )
    expect(texte).toBe('Le {date du rendez-vous} à {Heure du rendez-vous}, {code}')
    expect(manquantes).toEqual(['date du rendez-vous', 'heure du rendez-vous'])
  })

  it('met en forme le bien : type, surface, prix, visites', () => {
    const valeurs = valeursVariables(contexte, AUJOURDHUI)
    expect(remplir('{type du bien}, {surface}, {prix}, {nombre de visites}', valeurs).texte).toBe(
      `maison ancienne, 110,5 m², ${new Intl.NumberFormat('fr-FR').format(420000)} €, 3`,
    )
  })

  it('donne la civilité en toutes lettres et le lieu par défaut à l’adresse du bien', () => {
    const valeurs = valeursVariables(contexte, AUJOURDHUI)
    expect(remplir('{civilité} {nom} — {lieu du rendez-vous}', valeurs).texte).toBe(
      'Monsieur Essai — 8 impasse des Tests, 69600 Oullins',
    )
    const ailleurs = valeursVariables(
      { ...contexte, rendezVous: { echeance: AUJOURDHUI, heure: '09:00:00', lieu: 'À l’agence' } },
      AUJOURDHUI,
    )
    expect(remplir('{lieu du rendez-vous} à {heure du rendez-vous}', ailleurs).texte).toBe(
      'À l’agence à 9 h',
    )
  })

  it('prend le nom d’une société quand il n’y a pas de prénom', () => {
    const valeurs = valeursVariables(
      {
        ...contexte,
        contact: {
          type: 'societe',
          civilite: null,
          prenom: '',
          nom: '',
          raison_sociale: 'SCI Exemple',
        },
      },
      AUJOURDHUI,
    )
    expect(remplir('Bonjour {prénom}', valeurs).texte).toBe('Bonjour SCI Exemple')
  })

  it('n’écrit l’année du rendez-vous que si elle change', () => {
    expect(jourRendezVous('2026-12-17', AUJOURDHUI)).toBe('jeudi 17 décembre')
    expect(jourRendezVous('2027-01-05', AUJOURDHUI)).toBe('mardi 5 janvier 2027')
  })

  it('remplit le compte rendu avec le suivi préparé', () => {
    const exemple = contexteExemple('', AUJOURDHUI)
    const { texte, manquantes } = remplir(
      'Depuis le {début de la période}.\n{bilan des visites}\n{signature}',
      valeursVariables(
        { ...exemple, suivi: { ...exemple.suivi!, debut: '2026-12-01' } },
        AUJOURDHUI,
      ),
    )
    expect(manquantes).toEqual([])
    expect(texte.startsWith('Depuis le 1er décembre 2026.\nVisites : 2.')).toBe(true)
    expect(texte.endsWith('Votre nom')).toBe(true)
  })

  it('repère les variables restées dans un texte corrigé', () => {
    expect(variablesRestantes('Bonjour {Prénom}, {code}')).toEqual(['prénom'])
    expect(demandeLeSuivi('Bonjour {bilan des visites}')).toBe(true)
    expect(demandeLeSuivi(CONFIRMATION)).toBe(false)
  })
})

describe('saisie d’un modèle', () => {
  const brouillon = {
    nom: 'Test',
    canal: 'sms' as const,
    objet: '',
    texte: 'Bonjour {prénom}',
    prospection: false,
  }

  it('accepte un modèle complet', () => {
    expect(validerModele(brouillon)).toEqual({})
  })

  it('refuse un nom ou un texte vide, et une variable inconnue', () => {
    expect(validerModele({ ...brouillon, nom: ' ', texte: '' })).toEqual({
      nom: 'Donnez un nom au modèle.',
      texte: 'Écrivez le texte du message.',
    })
    expect(validerModele({ ...brouillon, texte: 'Bonjour {prenon}' }).texte).toBe(
      'Variable inconnue : {prenon}. Choisissez-la dans la liste des variables.',
    )
  })

  it('n’envoie l’objet que pour un courriel', () => {
    expect(valeursModele({ ...brouillon, objet: 'Sujet' }).objet).toBe('')
    expect(valeursModele({ ...brouillon, canal: 'courriel', objet: ' Sujet ' }).objet).toBe('Sujet')
  })
})

describe('consentement', () => {
  const nouvelles = modele({
    id: 'n',
    usage: 'nouvelles',
    nom: 'Prise de nouvelles',
    prospection: true,
  })
  const visite = modele({ id: 'v', usage: 'confirmation_visite', nom: 'Confirmation de visite' })
  const perso = modele({ id: 'p', nom: 'Anniversaire' })
  const archive = modele({ id: 'a', nom: 'Ancien', archived_at: '2026-01-01' })

  it('écarte la prospection pour un contact opposé au démarchage ou qui a refusé', () => {
    expect(prospectionPermise({ opposition_demarchage: true, accord_appel: 'oui' })).toBe(false)
    expect(prospectionPermise({ opposition_demarchage: false, accord_appel: 'non' })).toBe(false)
    expect(prospectionPermise({ opposition_demarchage: false, accord_appel: 'inconnu' })).toBe(true)
    const { proposes, ecartes } = modelesProposes([nouvelles, visite, perso, archive], {
      opposition_demarchage: true,
      accord_appel: 'inconnu',
    })
    expect(proposes.map((m) => m.id)).toEqual(['v', 'p'])
    expect(ecartes).toBe(1)
  })

  it('propose tout, dans l’ordre d’un dossier, à un contact sans refus', () => {
    const { proposes, ecartes } = modelesProposes([perso, nouvelles, visite], {
      opposition_demarchage: false,
      accord_appel: 'oui',
    })
    expect(proposes.map((m) => m.id)).toEqual(['v', 'n', 'p'])
    expect(ecartes).toBe(0)
  })
})

describe('modèle adapté à une tâche', () => {
  const base = {
    automatisation: null,
    automatisation_cle: null,
    categorie: 'relance',
    heure: null,
    titre: 'Rappeler',
    bien_id: null,
    projet_acquereur_id: null,
    compte_rendu_mandat_id: null,
  }

  it('suit la règle qui a créé la tâche', () => {
    expect(
      usageConseille(
        {
          ...base,
          automatisation: 'estimation_realisee',
          automatisation_cle: 'estimation_realisee:x:2026-12-10:avis_valeur',
        },
        null,
      ),
    ).toBe('avis_valeur')
    expect(
      usageConseille(
        {
          ...base,
          automatisation: 'acte_signe',
          automatisation_cle: 'acte_signe:t:c:recommandation',
        },
        null,
      ),
    ).toBe('recommandation')
    expect(
      usageConseille(
        {
          ...base,
          automatisation: 'acte_signe',
          automatisation_cle: 'acte_signe:t:c:anniversaire',
        },
        null,
      ),
    ).toBe('nouvelles')
    expect(
      usageConseille(
        { ...base, automatisation: 'acte_signe', automatisation_cle: 'acte_signe:t:c:avis_client' },
        null,
      ),
    ).toBe('avis_client')
  })

  it('reconnaît une visite, un rendez-vous, une proposition et une veille', () => {
    expect(usageConseille({ ...base, categorie: 'visite', heure: '10:00:00' }, null)).toBe(
      'confirmation_visite',
    )
    expect(usageConseille({ ...base, categorie: 'estimation', heure: '10:00:00' }, null)).toBe(
      'rappel_rendez_vous',
    )
    expect(
      usageConseille(
        { ...base, titre: 'Proposer 8 impasse des Tests', bien_id: 'b', projet_acquereur_id: 'p' },
        null,
      ),
    ).toBe('proposition_bien')
    expect(usageConseille(base, { temperature: 'veille' })).toBe('nouvelles')
    expect(usageConseille(base, { temperature: 'chaud' })).toBeNull()
  })

  it('annonce le modèle sur la ligne, sauf compte rendu et prospection refusée', () => {
    const accepte = { temperature: 'veille', opposition_demarchage: false, accord_appel: 'oui' }
    const refuse = { ...accepte, opposition_demarchage: true }
    const avis = {
      ...base,
      automatisation: 'estimation_realisee',
      automatisation_cle: 'estimation_realisee:x:2026-12-10:avis_valeur',
    }
    expect(usageAnnonce(avis, accepte)).toBe('avis_valeur')
    expect(usageAnnonce(base, accepte)).toBe('nouvelles')
    expect(usageAnnonce(base, refuse)).toBeNull()
    expect(usageAnnonce({ ...base, compte_rendu_mandat_id: 'm' }, accepte)).toBeNull()
    expect(usageAnnonce(base, { ...accepte, temperature: 'chaud' })).toBeNull()
  })

  it('dit si le message fait la tâche', () => {
    expect(messageFaitLaTache('avis_valeur')).toBe(true)
    expect(messageFaitLaTache('confirmation_visite')).toBe(false)
    expect(messageFaitLaTache(null)).toBe(false)
  })

  it('présélectionne le modèle de cet usage, s’il est proposé', () => {
    const avis = modele({ id: 'a', usage: 'avis_valeur' })
    expect(modeleConseille([avis], 'avis_valeur')?.id).toBe('a')
    expect(modeleConseille([avis], 'nouvelles')).toBeNull()
  })
})

describe('journal', () => {
  it('garde l’objet d’un courriel avant le texte', () => {
    expect(texteJournal('courriel', 'Avis de valeur', ' Bonjour ')).toBe(
      'Objet : Avis de valeur\n\nBonjour',
    )
    expect(texteJournal('sms', 'Ignoré', 'Bonjour')).toBe('Bonjour')
  })
})

describe('saisie d’un modèle non enregistrée', () => {
  it('un nouveau modèle vide n’a rien à perdre ; un caractère suffit ensuite', () => {
    const vide = brouillonModele(null)
    expect(brouillonModeleModifie(vide, null)).toBe(false)
    expect(brouillonModeleModifie({ ...vide, texte: 'B' }, null)).toBe(true)
    expect(brouillonModeleModifie({ ...vide, prospection: true }, null)).toBe(true)
  })
})
