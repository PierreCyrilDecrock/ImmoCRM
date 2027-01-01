import { describe, expect, it } from 'vitest'
import { ANNONCE_ESSAI, ligneEssai } from './ligne-essai'
import { baissesAnnonce } from './prix-annonce'

const JOUR = '2027-06-18'
const prix = (jour: string, de: number | null, vers: number | null) =>
  ligneEssai(jour, 'prix', de, vers, { objet: 'annonces_pige' })
// Les montants s'écrivent avec des espaces fines et insécables.
const simple = (texte: string | undefined) => texte?.replace(/[\u00a0\u202f]/g, ' ')

describe('baissesAnnonce', () => {
  it('compte les baisses, leur total et chaque prix', () => {
    const lues = baissesAnnonce([...ANNONCE_ESSAI].reverse(), JOUR)
    expect(simple(lues?.resume)).toBe('Prix baissé 2 fois : − 20 000 € depuis le 2 mars')
    expect(
      lues?.suite.map(({ texte, valeur, sousValeur }) =>
        [texte, simple(valeur), simple(sousValeur)].join('|'),
      ),
    ).toEqual([
      'Baisse|229 000 €|− 10 000 €',
      'Baisse|239 000 €|− 10 000 €',
      'Prix de départ|249 000 €|',
    ])
  })

  it('une seule baisse dit son montant et son jour', () => {
    expect(simple(baissesAnnonce(ANNONCE_ESSAI.slice(0, 2), JOUR)?.resume)).toBe(
      'Prix baissé de 10 000 € le 6 avril',
    )
  })

  it('se tait sans baisse', () => {
    expect(baissesAnnonce([], JOUR)).toBeNull()
    expect(baissesAnnonce(ANNONCE_ESSAI.slice(0, 1), JOUR)).toBeNull()
    expect(
      baissesAnnonce([prix('2027-03-02', null, 200000), prix('2027-04-02', 200000, 210000)], JOUR),
    ).toBeNull()
  })

  it('ne donne pas de total si une hausse a tout rattrapé', () => {
    const lues = baissesAnnonce([...ANNONCE_ESSAI, prix('2027-06-15', 229000, 255000)], JOUR)
    expect(lues?.resume).toBe('Prix baissé 2 fois depuis le 2 mars')
    expect(lues?.suite[0]?.texte).toBe('Hausse')
  })

  it('un prix effacé puis noté plus bas se compare au dernier prix connu', () => {
    const lues = baissesAnnonce(
      [
        prix('2027-03-02', null, 249000),
        prix('2027-04-01', 249000, null),
        prix('2027-04-06', null, 239000),
      ],
      JOUR,
    )
    expect(simple(lues?.resume)).toBe('Prix baissé de 10 000 € le 6 avril')
    expect(lues?.suite.map(({ texte }) => texte)).toEqual([
      'Baisse',
      'Prix effacé',
      'Prix de départ',
    ])
  })

  it('une annonce plus ancienne que l’historique ne devine pas son prix de départ', () => {
    const lues = baissesAnnonce(ANNONCE_ESSAI.slice(1), JOUR)
    expect(simple(lues?.resume)).toBe('Prix baissé 2 fois : − 20 000 € depuis le 31 décembre 2026')
    expect(lues?.suite.at(-1)?.texte).toBe('Prix connu')
  })
})
