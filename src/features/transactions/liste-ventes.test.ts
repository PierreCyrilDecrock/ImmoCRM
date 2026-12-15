import { describe, expect, it } from 'vitest'
import type { EcheanceVente, PieceVente } from './echeancier'
import {
  chiffresTuilesVentes,
  estTuileVentes,
  libelleCourtEcheance,
  nomCourt,
  ongletVentes,
  partiesCourtes,
  resumerVente,
  retenueParTuile,
  texteEcheance,
  textePieces,
  trierLignesVentes,
  type LigneVente,
  type ResumeVente,
} from './liste-ventes'
import { transactionEssai } from './transaction-essai'

// Lundi 14 décembre 2026.
const AUJOURDHUI = '2026-12-14'

function echeance(valeurs: Partial<EcheanceVente> = {}): EcheanceVente {
  return {
    id: 'e1',
    user_id: 'u',
    created_at: '2026-12-05T10:00:00Z',
    updated_at: '2026-12-05T10:00:00Z',
    archived_at: null,
    transaction_id: 't1',
    nature: 'depot_pret',
    libelle: 'Dépôt de la demande de prêt',
    echeance_le: '2026-12-10',
    faite_le: null,
    note: '',
    ...valeurs,
  }
}

function piece(id: string, recue: boolean, valeurs: Partial<PieceVente> = {}): PieceVente {
  return {
    id,
    user_id: 'u',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    archived_at: null,
    transaction_id: 't1',
    libelle: `Pièce ${id}`,
    detail: '',
    rang: 0,
    recue_le: recue ? '2026-12-02' : null,
    note: '',
    vigilance: false,
    ...valeurs,
  }
}

const sixPieces = (recues: number) =>
  ['a', 'b', 'c', 'd', 'e', 'f'].map((id, rang) => piece(id, rang < recues))

// Compromis signé le 5 déc. : rétractation jusqu'au 15 déc. inclus.
const auCompromis = transactionEssai({
  etape: 'compromis',
  etape_le: '2026-12-05',
  compromis_le: '2026-12-05',
  pret_limite_le: '2027-01-20',
  acte_prevu_le: '2027-03-05',
  honoraires_prevus: 10750,
})

describe('resumerVente', () => {
  it('un dépôt de prêt dépassé de 4 jours passe en tête, en rouge', () => {
    const resume = resumerVente(auCompromis, [echeance()], sixPieces(4), AUJOURDHUI)
    expect(resume.echeance).toEqual({ texte: 'Dépôt du prêt : dépassée de 4 j', depassee: true })
    expect(resume.depassees).toBe(1)
    expect(resume.pieces).toEqual({ recues: 4, total: 6 })
    expect(resume.piecesManquantes).toBe(2)
  })
  it('sans retard, la plus proche à venir ; la rétractation compte dans les 7 jours', () => {
    const resume = resumerVente(
      auCompromis,
      [echeance({ faite_le: '2026-12-09' })],
      sixPieces(6),
      AUJOURDHUI,
    )
    expect(resume.echeance?.texte).toBe('Rétractation · demain')
    expect(resume.echeance?.depassee).toBe(false)
    expect(resume.depassees).toBe(0)
    expect(resume.dansLaSemaine).toBe(1)
    expect(resume.piecesManquantes).toBe(0)
  })
  it('sans échéance datée, ce qu’attend l’étape', () => {
    const resume = resumerVente(transactionEssai(), [], [], AUJOURDHUI)
    expect(resume.echeance).toEqual({ texte: 'Compromis · date à noter', depassee: false })
    expect(resume.pieces).toBeNull()
  })
  it('à l’étape Honoraires, les honoraires à encaisser', () => {
    const vente = transactionEssai({ etape: 'honoraires', acte_le: '2026-12-01' })
    expect(resumerVente(vente, [], [], AUJOURDHUI).echeance?.texte).toBe('Honoraires à encaisser')
  })
})

describe('texteEcheance', () => {
  it('dit demain en mots, sinon le jour court', () => {
    expect(texteEcheance('Signature de l’acte', '2026-12-15', AUJOURDHUI).texte).toBe(
      'Acte · demain',
    )
    expect(texteEcheance('Obtention du prêt', '2026-12-18', AUJOURDHUI).texte).toBe(
      'Accord de prêt · ven. 18 déc.',
    )
  })
  it('garde un libellé saisi à la main', () => {
    expect(libelleCourtEcheance('Vente du studio')).toBe('Vente du studio')
  })
})

describe('textePieces', () => {
  it('écrit « 4 sur 6 », un tiret sans checklist', () => {
    expect(textePieces({ recues: 4, total: 6 })).toBe('4 sur 6')
    expect(textePieces(null)).toBe('—')
  })
})

function ligne(
  transaction: Partial<LigneVente['transaction']>,
  resume: Partial<ResumeVente>,
): LigneVente {
  return {
    transaction: { acte_le: null, honoraires_prevus: null, etape: 'compromis', ...transaction },
    resume: {
      echeance: null,
      pieces: null,
      depassees: 0,
      dansLaSemaine: 0,
      piecesManquantes: 0,
      ...resume,
    },
  }
}

describe('tuiles', () => {
  const lignes = [
    ligne({ honoraires_prevus: 10750 }, { depassees: 1, piecesManquantes: 2 }),
    ligne({ honoraires_prevus: 9900, etape: 'financement' }, { dansLaSemaine: 1 }),
    ligne({ honoraires_prevus: 17950, etape: 'acte' }, { dansLaSemaine: 1, piecesManquantes: 3 }),
    ligne({ honoraires_prevus: 8000, etape: 'honoraires', acte_le: '2026-12-01' }, {}),
  ]
  it('comptent les honoraires sans acte, les échéances et les pièces', () => {
    expect(chiffresTuilesVentes(lignes)).toEqual({
      honorairesAttente: 38600,
      depassees: 1,
      dansLaSemaine: 2,
      piecesManquantes: 5,
      ventesAvecPieces: 2,
    })
  })
  it('filtrent le tableau', () => {
    const garder = (tuile: Parameters<typeof retenueParTuile>[1]) =>
      lignes.filter((l) => retenueParTuile(l, tuile)).length
    expect(garder(null)).toBe(4)
    expect(garder('honoraires')).toBe(3)
    expect(garder('depassee')).toBe(1)
    expect(garder('semaine')).toBe(2)
    expect(garder('pieces')).toBe(2)
  })
  it('se lisent dans l’adresse', () => {
    expect(estTuileVentes('depassee')).toBe(true)
    expect(estTuileVentes('autre')).toBe(false)
    expect(estTuileVentes(null)).toBe(false)
  })
})

describe('trierLignesVentes', () => {
  it('met les ventes en retard en tête, puis suit les étapes', () => {
    const tries = trierLignesVentes([
      ligne({ etape: 'acte' }, {}),
      ligne({ etape: 'offre_acceptee' }, {}),
      ligne({ etape: 'financement' }, { depassees: 1 }),
    ])
    expect(tries.map((l) => l.transaction.etape)).toEqual(['financement', 'offre_acceptee', 'acte'])
  })
})

describe('noms', () => {
  const personne = (nom: string, prenom = 'Jeanne') => ({
    type: 'particulier',
    nom,
    prenom,
    raison_sociale: '',
  })
  it('nomme une vente par les noms de famille', () => {
    expect(partiesCourtes(personne('Bernard'), personne('Lemoine', 'Hugo'))).toBe(
      'Bernard → Lemoine',
    )
  })
  it('prend le prénom sans nom, la raison sociale d’une société, « ? » sans fiche', () => {
    expect(nomCourt(personne('', 'Léa'))).toBe('Léa')
    expect(nomCourt({ type: 'societe', nom: '', prenom: '', raison_sociale: 'SCI Fictive' })).toBe(
      'SCI Fictive',
    )
    expect(partiesCourtes(null, personne('Lemoine'))).toBe('? → Lemoine')
  })
})

describe('ongletVentes', () => {
  it('lit l’onglet de l’adresse', () => {
    expect(ongletVentes('vendues')).toBe('vendues')
    expect(ongletVentes('vendue')).toBeNull()
    expect(ongletVentes(null)).toBeNull()
  })
})
