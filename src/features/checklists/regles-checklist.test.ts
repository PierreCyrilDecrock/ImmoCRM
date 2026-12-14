import { describe, expect, it } from 'vitest'
import { mandatEssai } from '../mandats/mandat-essai'
import {
  avancementChecklist,
  blocageLigne,
  brouillonLigne,
  brouillonLigneModele,
  delaiLigne,
  delaiLigneCourt,
  deplacerLigne,
  diffusionPossibleLe,
  etatLigne,
  libelleDelai,
  manquesAnnonce,
  mentionManquante,
  ordonnerLignes,
  phraseAnnonceIncomplete,
  phraseAvancement,
  phraseLigne,
  preparerLigne,
  preparerLigneModele,
  rangSuivant,
} from './regles-checklist'

const BIEN_COMPLET = { type: 'appartement', dpe_classe: 'D', ges_classe: 'C' }
const MANDAT_COMPLET = { prix_vente: 250000, honoraires_montant: 10000, honoraires_pourcentage: 4 }
const MENTION = 'Agent commercial immobilier fictif, immatriculé au RSAC de Fictiville'

describe('manquesAnnonce', () => {
  it('ne trouve rien à redire à une fiche complète', () => {
    expect(
      manquesAnnonce({ mandat: MANDAT_COMPLET, bien: BIEN_COMPLET, mention: MENTION }),
    ).toEqual([])
  })

  it('refuse une annonce sans DPE, avec la liste des manques', () => {
    const manques = manquesAnnonce({
      mandat: MANDAT_COMPLET,
      bien: { ...BIEN_COMPLET, dpe_classe: null },
      mention: MENTION,
    })
    expect(manques).toEqual(['la classe énergie (DPE) du bien'])
    expect(phraseAnnonceIncomplete(manques)).toBe(
      'L’annonce n’est pas prête : il manque la classe énergie (DPE) du bien.',
    )
  })

  it('liste tout ce qui manque, dans l’ordre de la base', () => {
    expect(
      manquesAnnonce({
        mandat: { prix_vente: 0, honoraires_montant: null, honoraires_pourcentage: null },
        bien: { type: 'maison', dpe_classe: null, ges_classe: null },
        mention: '   ',
      }),
    ).toEqual([
      'le prix',
      'les honoraires et qui les paie',
      'la classe énergie (DPE) du bien',
      'la classe climat (GES) du bien',
      'la mention de votre statut d’agent commercial (Réglages)',
    ])
  })

  it('accepte des honoraires en pourcentage seulement', () => {
    expect(
      manquesAnnonce({
        mandat: { ...MANDAT_COMPLET, honoraires_montant: null },
        bien: BIEN_COMPLET,
        mention: MENTION,
      }),
    ).toEqual([])
  })

  it('n’exige ni DPE ni GES pour un terrain', () => {
    expect(
      manquesAnnonce({
        mandat: MANDAT_COMPLET,
        bien: { type: 'terrain', dpe_classe: null, ges_classe: null },
        mention: MENTION,
      }),
    ).toEqual([])
  })

  it('n’écrit rien quand rien ne manque', () => {
    expect(phraseAnnonceIncomplete([])).toBe('')
  })
})

describe('diffusionPossibleLe', () => {
  it('bloque la diffusion d’un mandat signé hors établissement jusqu’au lendemain du délai', () => {
    // Signé le jeudi 10 décembre 2026 : délai jusqu’au jeudi 24 décembre inclus.
    const mandat = mandatEssai({ hors_etablissement: true, date_signature: '2026-12-10' })
    expect(diffusionPossibleLe(mandat, '2026-12-10')).toBe('2026-12-25')
    expect(diffusionPossibleLe(mandat, '2026-12-24')).toBe('2026-12-25')
    expect(diffusionPossibleLe(mandat, '2026-12-25')).toBeNull()
  })

  it('ne bloque pas après une demande expresse du vendeur', () => {
    const mandat = mandatEssai({
      hors_etablissement: true,
      date_signature: '2026-12-10',
      demande_expresse: true,
      demande_expresse_le: '2026-12-11',
    })
    expect(diffusionPossibleLe(mandat, '2026-12-11')).toBeNull()
  })

  it('ne bloque pas un mandat signé en agence', () => {
    expect(diffusionPossibleLe(mandatEssai({ date_signature: '2026-12-10' }), '2026-12-10')).toBe(
      null,
    )
  })
})

describe('blocageLigne', () => {
  const mandatComplet = mandatEssai({ hors_etablissement: true, date_signature: '2026-12-10' })
  const contexte = {
    mandat: MANDAT_COMPLET,
    bien: { ...BIEN_COMPLET, ges_classe: null },
    mention: MENTION,
    mandatComplet,
    aujourdhui: '2026-12-12',
  }

  it('explique pourquoi l’annonce ne peut pas être cochée', () => {
    expect(blocageLigne({ controle: 'annonce', faite_le: null }, contexte)).toBe(
      'L’annonce n’est pas prête : il manque la classe climat (GES) du bien.',
    )
  })

  it('explique pourquoi la diffusion attend', () => {
    expect(blocageLigne({ controle: 'diffusion', faite_le: null }, contexte)).toBe(
      'Diffusion bloquée jusqu’à la fin du délai de rétractation : pas avant le 25 décembre 2026, sauf demande expresse du vendeur.',
    )
  })

  it('laisse libres les autres lignes et les lignes déjà faites', () => {
    expect(blocageLigne({ controle: null, faite_le: null }, contexte)).toBeNull()
    expect(blocageLigne({ controle: 'annonce', faite_le: '2026-12-11' }, contexte)).toBeNull()
  })
})

describe('avancement et état des lignes', () => {
  const lignes = [
    { faite_le: '2026-12-11', archived_at: null },
    { faite_le: null, archived_at: null },
    { faite_le: '2026-12-11', archived_at: '2026-12-11T10:00:00Z' },
  ]

  it('compte les lignes faites, sans les lignes retirées', () => {
    expect(avancementChecklist(lignes)).toEqual({ faites: 1, total: 2 })
    expect(phraseAvancement({ faites: 1, total: 2 })).toBe('1 sur 2')
    expect(phraseAvancement({ faites: 6, total: 6 })).toBe('Terminée')
    expect(phraseAvancement({ faites: 0, total: 0 })).toBe('Aucune ligne')
  })

  it('date chaque ligne', () => {
    const aujourdhui = '2026-12-12'
    expect(etatLigne({ faite_le: null, echeance_le: null }, aujourdhui)).toBe('sans_date')
    expect(etatLigne({ faite_le: null, echeance_le: '2026-12-11' }, aujourdhui)).toBe('en_retard')
    expect(etatLigne({ faite_le: null, echeance_le: '2026-12-12' }, aujourdhui)).toBe('a_venir')
    expect(phraseLigne({ faite_le: '2026-12-11', echeance_le: null }, aujourdhui)).toBe(
      'Fait le 11 décembre 2026',
    )
    expect(phraseLigne({ faite_le: null, echeance_le: '2026-12-11' }, aujourdhui)).toBe(
      'En retard (prévu le 11 décembre 2026)',
    )
    expect(phraseLigne({ faite_le: null, echeance_le: null }, aujourdhui)).toBeNull()
  })

  it('place une ligne ajoutée après la dernière', () => {
    expect(rangSuivant([])).toBe(0)
    expect(rangSuivant([{ rang: 0 }, { rang: 4 }])).toBe(5)
  })
})

describe('deplacerLigne', () => {
  const lignes = [
    { id: 'a', rang: 0 },
    { id: 'b', rang: 1 },
    { id: 'c', rang: 2 },
  ]

  it('échange deux lignes voisines', () => {
    expect(deplacerLigne(lignes, 1, -1)).toEqual([
      { id: 'b', rang: 0 },
      { id: 'a', rang: 1 },
    ])
  })

  it('renumérote des rangs en désordre', () => {
    expect(
      deplacerLigne(
        [
          { id: 'a', rang: 3 },
          { id: 'b', rang: 3 },
        ],
        0,
        1,
      ),
    ).toEqual([
      { id: 'b', rang: 0 },
      { id: 'a', rang: 1 },
    ])
  })

  it('ne sort pas de la liste', () => {
    expect(deplacerLigne(lignes, 0, -1)).toEqual([])
    expect(deplacerLigne(lignes, 2, 1)).toEqual([])
  })
})

describe('saisie d’une ligne de checklist', () => {
  const aujourdhui = '2026-12-12'

  it('prépare une ligne datée, donc une tâche', () => {
    const brouillon = { ...brouillonLigne(null, aujourdhui), libelle: '  Visite virtuelle ' }
    expect(brouillon.echeanceLe).toBe('2026-12-19')
    expect(preparerLigne({ ...brouillon, avecEcheance: true }, aujourdhui)).toEqual({
      ok: true,
      valeurs: { libelle: 'Visite virtuelle', echeance_le: '2026-12-19', faite_le: null, note: '' },
    })
  })

  it('refuse un nom vide et une date future pour « fait »', () => {
    const resultat = preparerLigne(
      { ...brouillonLigne(null, aujourdhui), faite: true, faiteLe: '2026-12-13' },
      aujourdhui,
    )
    expect(resultat).toEqual({
      ok: false,
      erreurs: {
        libelle: 'Donnez un nom à la ligne.',
        faiteLe: 'Cette date ne peut pas être dans le futur.',
      },
    })
  })
})

describe('saisie d’une ligne de modèle', () => {
  it('lit le délai de la mise en vente', () => {
    expect(
      preparerLigneModele(
        { ...brouillonLigneModele(null), libelle: 'Photos', delai: '7' },
        'mise_en_vente',
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        libelle: 'Photos',
        detail: '',
        delai_jours: 7,
        condition: 'toujours',
        vigilance: false,
      },
    })
  })

  it('refuse un délai illisible', () => {
    const resultat = preparerLigneModele(
      { ...brouillonLigneModele(null), libelle: 'Photos', delai: '400' },
      'mise_en_vente',
    )
    expect(resultat.ok).toBe(false)
  })

  it('garde la condition des pièces, sans délai', () => {
    expect(
      preparerLigneModele(
        {
          libelle: 'Plan de bornage',
          detail: 'Géomètre',
          delai: '5',
          condition: 'terrain',
          vigilance: false,
        },
        'pieces_vente',
      ),
    ).toEqual({
      ok: true,
      valeurs: {
        libelle: 'Plan de bornage',
        detail: 'Géomètre',
        delai_jours: null,
        condition: 'terrain',
        vigilance: false,
      },
    })
  })

  it('dit le délai en mots', () => {
    expect(libelleDelai(null)).toBe('Sans date')
    expect(libelleDelai(0)).toBe('Le jour de la signature')
    expect(libelleDelai(1)).toBe('1 jour après la signature')
    expect(libelleDelai(15)).toBe('15 jours après la signature')
  })
})

describe('ordre et délais de la checklist', () => {
  const AUJOURDHUI = '2026-12-11'
  const ligne = (
    libelle: string,
    rang: number,
    echeance_le: string | null,
    faite_le: string | null = null,
  ) => ({ libelle, rang, echeance_le, faite_le })

  it('range les lignes à faire par échéance, puis sans date, puis les faites', () => {
    const lignes = [
      ligne('Diagnostics commandés', 0, '2026-12-14'),
      ligne('Diagnostics reçus', 1, '2026-12-28'),
      ligne('Photos', 2, '2026-12-18', '2026-12-10'),
      ligne('Annonce rédigée', 3, '2026-12-21'),
      ligne('Panneau posé', 4, null),
      ligne('Diffusion lancée', 5, '2026-12-18'),
      ligne('Visite virtuelle', 6, '2026-12-14'),
    ]
    expect(ordonnerLignes(lignes).map((l) => l.libelle)).toEqual([
      'Diagnostics commandés',
      'Visite virtuelle',
      'Diffusion lancée',
      'Annonce rédigée',
      'Diagnostics reçus',
      'Panneau posé',
      'Photos',
    ])
  })

  it('ne modifie pas la liste reçue', () => {
    const lignes = [ligne('B', 1, '2026-12-20'), ligne('A', 0, '2026-12-12')]
    ordonnerLignes(lignes)
    expect(lignes[0]?.libelle).toBe('B')
  })

  it('dit le délai relatif d’une ligne à faire', () => {
    expect(delaiLigne(ligne('x', 0, '2026-12-25'), AUJOURDHUI)).toEqual({
      texte: 'dans 14 j',
      ton: 'normal',
    })
    expect(delaiLigne(ligne('x', 0, '2026-12-18'), AUJOURDHUI)).toEqual({
      texte: 'dans 7 j',
      ton: 'normal',
    })
    expect(delaiLigne(ligne('x', 0, '2026-12-14'), AUJOURDHUI)).toEqual({
      texte: 'dans 3 j',
      ton: 'alerte',
    })
    expect(delaiLigne(ligne('x', 0, '2026-12-12'), AUJOURDHUI)?.texte).toBe('demain')
    expect(delaiLigne(ligne('x', 0, '2026-12-11'), AUJOURDHUI)).toEqual({
      texte: 'aujourd’hui',
      ton: 'alerte',
    })
    expect(delaiLigne(ligne('x', 0, '2026-12-09'), AUJOURDHUI)).toEqual({
      texte: '2 j de retard',
      ton: 'danger',
    })
  })

  it('ne donne pas de délai à une ligne faite ou sans date', () => {
    expect(delaiLigne(ligne('x', 0, '2026-12-09', '2026-12-08'), AUJOURDHUI)).toBeNull()
    expect(delaiLigne(ligne('x', 0, null), AUJOURDHUI)).toBeNull()
  })

  it('repère la mention d’agent commercial manquante', () => {
    expect(mentionManquante('  ')).toBe(true)
    expect(mentionManquante(MENTION)).toBe(false)
  })
})

describe('delaiLigneCourt', () => {
  const ligne = (echeance_le: string | null, faite_le: string | null = null) => ({
    echeance_le,
    faite_le,
  })

  it('dit le délai d’une ligne à faire en quelques mots', () => {
    expect(delaiLigneCourt(ligne('2026-12-15'), '2026-12-14')).toBe('dans 1 j')
    expect(delaiLigneCourt(ligne('2026-12-14'), '2026-12-14')).toBe('aujourd’hui')
    expect(delaiLigneCourt(ligne('2026-12-12'), '2026-12-14')).toBe('en retard de 2 j')
  })

  it('ne dit rien d’une ligne faite ou sans date', () => {
    expect(delaiLigneCourt(ligne('2026-12-15', '2026-12-13'), '2026-12-14')).toBeNull()
    expect(delaiLigneCourt(ligne(null), '2026-12-14')).toBeNull()
  })
})
