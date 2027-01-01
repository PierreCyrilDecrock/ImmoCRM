import { describe, expect, it } from 'vitest'
import { LIBELLES_CHAMPS } from './historique'
import { ligneEssai } from './ligne-essai'
import { mentionSuivi, phraseChangement, phrasePrix } from './phrases'

const AUJOURDHUI = '2027-06-18'
const dire = (...args: Parameters<typeof ligneEssai>) =>
  phraseChangement(ligneEssai(...args), AUJOURDHUI)?.replace(/\s/g, ' ') ?? null

describe('phraseChangement', () => {
  it('se lit en français simple', () => {
    const jour = '2027-05-12'
    expect(dire(jour, 'temperature', 'tiede', 'chaud', { objet: 'contacts' })).toBe(
      'Température : tiède, puis chaud',
    )
    expect(dire(jour, 'statut', 'en_mandat', 'sous_offre', { objet: 'biens' })).toBe(
      'Statut : en mandat, puis sous offre',
    )
    expect(dire(jour, 'etape', 'suivi', 'mandat_signe')).toBe(
      'Projet de vente : suivi, puis mandat signé',
    )
    expect(dire(jour, 'etape', 'demande', 'qualification', { objet: 'projets_acquereurs' })).toBe(
      'Projet d’achat : demande, puis qualification',
    )
    expect(dire(jour, 'prix', 310000, null, { objet: 'biens' })).toBe(
      'Prix demandé effacé, il était de 310 000 €',
    )
    expect(dire(jour, 'prix', 239000, 229000, { objet: 'annonces_pige' })).toBe(
      'Prix de l’annonce : 239 000 €, puis 229 000 €',
    )
    expect(
      dire(
        jour,
        'etape',
        { etape: 'offre_acceptee', etat: 'en_cours' },
        { etape: 'compromis', etat: 'en_cours' },
        { objet: 'transactions' },
      ),
    ).toBe('Vente : offre acceptée, puis compromis')
  })

  it('raconte une perte, une mise de côté et une reprise', () => {
    const actif = { etat: 'actif', etape: 'suivi' }
    const perdu = { etat: 'perdu', etape: 'suivi', motif_perte: 'mandat_ailleurs' }
    expect(dire('2027-05-12', 'sortie', actif, perdu)).toBe(
      'Projet de vente perdu à l’étape Suivi : mandat signé ailleurs',
    )
    expect(dire('2027-05-12', 'sortie', perdu, actif)).toBe(
      'Projet de vente repris à l’étape Suivi',
    )
    expect(
      dire('2027-05-12', 'sortie', actif, {
        etat: 'a_recontacter',
        etape: 'suivi',
        recontacter_le: '2027-09-01',
      }),
    ).toBe('Projet de vente mis de côté à l’étape Suivi, à recontacter le 1 septembre')
  })

  it('tait un motif corrigé et le « gagné » que l’étape dit déjà', () => {
    const perdu = { etat: 'perdu', etape: 'suivi', motif_perte: 'abandon' }
    expect(dire('2027-05-12', 'sortie', perdu, { ...perdu, motif_perte: 'autre' })).toBeNull()
    expect(
      dire('2027-05-12', 'sortie', { etat: 'actif' }, { etat: 'gagne', etape: 'mandat_signe' }),
    ).toBeNull()
  })

  it('dit la classe d’un diagnostic, ou qu’il a été mis à jour', () => {
    const dpe = (classe: string, valeur: number) => ({ dpe_classe: classe, dpe_valeur: valeur })
    expect(dire('2027-05-12', 'dpe', dpe('E', 268), dpe('C', 172), { objet: 'biens' })).toBe(
      'Diagnostic énergie : E, puis C',
    )
    expect(dire('2027-05-12', 'dpe', dpe('C', 172), dpe('C', 170), { objet: 'biens' })).toBe(
      'Diagnostic énergie : classe C, diagnostic mis à jour',
    )
  })

  it('n’écrit jamais un nom de colonne', () => {
    expect(dire('2027-05-12', 'colonne_inconnue', 'a', 'b')).toBeNull()
    for (const champ of Object.keys(LIBELLES_CHAMPS)) {
      const phrase = dire('2027-05-12', champ, 'a', 'b', { objet: 'contacts' })
      expect(phrase ?? '').not.toMatch(/_/)
    }
  })
})

describe('phrasePrix', () => {
  it('donne l’ancien prix, le nouveau et le motif', () => {
    const baisse = { prix: 289000, motif: 'retours_visites', motif_detail: '' }
    expect(phrasePrix(baisse, 299000).replace(/\s/g, ' ')).toBe(
      'Prix demandé : 299 000 €, puis 289 000 €, retours des visites',
    )
    expect(
      phrasePrix({ prix: 289000, motif: null, motif_detail: '' }, null).replace(/\s/g, ' '),
    ).toBe('Prix demandé : 289 000 €')
  })
})

describe('mentionSuivi', () => {
  it('ne précise que ce qui le mérite', () => {
    expect(mentionSuivi({ created_at: '2027-01-12T09:00:00Z', anonymise_le: null })).toBeNull()
    expect(mentionSuivi({ created_at: '2026-10-12T09:00:00Z' })).toMatch(
      /^Suivi depuis le 31 décembre 2026/,
    )
    expect(
      mentionSuivi({ created_at: '2027-01-12T09:00:00Z', anonymise_le: '2027-06-01T09:00:00Z' }),
    ).toMatch(/^Fiche anonymisée/)
  })
})
