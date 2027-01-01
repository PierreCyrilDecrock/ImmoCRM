import { describe, expect, it } from 'vitest'
import { activiteEssai } from '../activites/activite-essai'
import { joursComplets } from '../activites/periodes'
import { parJour } from '../activites/activites'
import { parJourMele } from '../activites/fil-mele'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import { fauxClientTables } from '../../lib/faux-client'
import { critereDeFiche } from './critere-fiche'
import {
  changementsUtiles,
  existeChangement,
  limiteFil,
  lirePageHistorique,
  lirePagePrix,
  prixPrecedents,
  type Changement,
  type ChangementLu,
} from './fil-changements'
import { ligneEssai } from './ligne-essai'

const AUJOURDHUI = '2027-06-18'
const reponse = (data: unknown[]) => ({ data, error: null })

function changement(id: string, jour: string, heure: string): Changement {
  return { id, jour, moment: `${jour}T${heure}:00+02:00`, qui: null, texte: id }
}
function echange(id: string, jour: string, heure?: string) {
  const activite = activiteEssai({ id, date_activite: jour, heure })
  return { id, activite, contact: null, bien: null }
}

describe('parJourMele', () => {
  const echanges = [
    echange('e1', '2027-06-04', '11:20:00'),
    echange('e2', '2027-06-04', '09:00:00'),
    echange('e3', '2027-05-14', '17:00:00'),
  ]
  const lire = (changements: Changement[]) =>
    parJourMele(echanges, changements).map(({ date, elements }) => [
      date,
      elements.map((e) => (e.genre === 'echange' ? e.echange.id : e.changement.id)).join(' '),
    ])

  it('sans changement, rend exactement le fil d’avant', () => {
    const mele = parJourMele(echanges, []).map(({ date, elements }) => ({
      date,
      activites: elements.map((e) => (e.genre === 'echange' ? e.echange : null)),
    }))
    expect(mele).toEqual(parJour(echanges))
  })

  it('glisse chaque changement à son jour et à son heure, sans bouger les échanges', () => {
    expect(
      lire([
        changement('c1', '2027-06-04', '10:00'),
        changement('c2', '2027-06-04', '11:20'),
        changement('c3', '2027-05-20', '08:00'),
      ]),
    ).toEqual([
      ['2027-06-04', 'c2 e1 c1 e2'],
      ['2027-05-20', 'c3'],
      ['2027-05-14', 'e3'],
    ])
  })
})

describe('limiteFil', () => {
  it('ne montre que les jours lus en entier dans toutes les listes', () => {
    expect(
      limiteFil([
        { dernier: '2027-05-01', resteALire: true },
        { dernier: '2027-05-20', resteALire: true },
        { dernier: '2027-06-10', resteALire: false },
      ]),
    ).toEqual({ depuis: '2027-05-21', aLire: [1] })
  })

  it('montre tout quand il ne reste rien à lire', () => {
    expect(limiteFil([{ dernier: '2027-05-01', resteALire: false }])).toEqual({
      depuis: null,
      aLire: [],
    })
    expect(limiteFil([])).toEqual({ depuis: null, aLire: [] })
  })

  it('coupe le Journal au même endroit que sans changement', () => {
    const lignes = [echange('a', '2027-06-04'), echange('b', '2027-06-03')]
    const { depuis } = limiteFil([{ dernier: '2027-06-03', resteALire: true }])
    const gardes = lignes.filter((l) => l.activite.date_activite >= (depuis ?? ''))
    expect(gardes).toEqual(joursComplets(lignes, true))
  })
})

describe('changementsUtiles', () => {
  const lu = (id: string, heure: string, de: string, vers: string): ChangementLu => ({
    ...changement(id, '2027-06-04', heure),
    suivi: { cle: 'c1:temperature', de, vers },
  })

  it('retire un aller-retour du même jour et les lignes muettes', () => {
    const muette = { ...changement('m', '2027-06-04', '08:00'), texte: null }
    expect(
      changementsUtiles([lu('b', '11:00', 'chaud', 'tiede'), lu('a', '10:00', 'tiede', 'chaud')]),
    ).toEqual([])
    expect(
      changementsUtiles([muette, lu('a', '10:00', 'tiede', 'chaud')]).map((c) => c.id),
    ).toEqual(['a'])
  })
})

describe('lirePageHistorique', () => {
  it('ne lit que les vrais changements, des seuls champs affichés, 50 à la fois', async () => {
    const ligne = ligneEssai('2027-04-02', 'temperature', 'froid', 'chaud', {
      objet: 'contacts',
      objet_id: 'c1',
      contact_id: 'c1',
    })
    const { client, demandes } = fauxClientTables({ historique: reponse([ligne]) })
    const critere = critereDeFiche({ contact: contactEssai({ id: 'c1' }) })
    const page = await lirePageHistorique(client, critere, 50, AUJOURDHUI)
    expect(page.ok && page.donnees.lignes[0]?.texte).toBe('Température : froid, puis chaud')
    expect(demandes).toHaveLength(1)
    const appels = demandes[0]?.appels
    expect(appels).toContainEqual(['not', 'ancienne', 'is', null])
    expect(appels).toContainEqual(['eq', 'contact_id', 'c1'])
    expect(appels).toContainEqual(['in', 'champ', ['temperature', 'etape', 'sortie']])
    expect(appels).toContainEqual(['range', 50, 99])
  })

  it('nomme la personne, le bien ou l’annonce dans le Journal', async () => {
    const lignes = [
      ligneEssai('2027-04-02', 'temperature', 'froid', 'chaud', {
        objet: 'contacts',
        objet_id: 'c1',
        contact_id: 'c1',
      }),
      ligneEssai('2027-04-03', 'statut', 'repere', 'en_veille', { objet: 'biens', objet_id: 'b1' }),
      ligneEssai('2027-04-04', 'prix', 239000, 229000, {
        objet: 'annonces_pige',
        objet_id: 'an1',
        contact_id: 'c1',
      }),
    ]
    const { client } = fauxClientTables({
      historique: reponse(lignes),
      contacts: reponse([contactEssai({ id: 'c1', prenom: 'Camille', nom: 'Fictif' })]),
      biens: reponse([bienEssai({ id: 'b1', adresse: '12 rue de l’Exemple' })]),
      annonces_pige: reponse([{ id: 'an1', adresse: '6 allée du Test' }]),
    })
    const critere = { champs: ['temperature', 'statut', 'prix'], biens: null, noms: true }
    const page = await lirePageHistorique(client, critere, 0, AUJOURDHUI)
    expect(page.ok && page.donnees.lignes.map(({ qui }) => qui)).toEqual([
      'Camille Fictif',
      expect.stringContaining('12 rue de l’Exemple'),
      '6 allée du Test',
    ])
  })

  it('rend l’erreur de lecture sans rien inventer', async () => {
    const { client } = fauxClientTables({ historique: 'panne' })
    const critere = { champs: ['etape'], biens: [] }
    expect((await lirePageHistorique(client, critere, 0, AUJOURDHUI)).ok).toBe(false)
  })
})

describe('lirePagePrix', () => {
  const prix = (id: string, jour: string, montant: number) => ({
    id,
    bien_id: 'b1',
    prix: montant,
    motif: null,
    motif_detail: '',
    origine: 'bien',
    created_at: `${jour}T10:00:00+00:00`,
  })

  it('donne le prix remplacé et tait celui de la création de la fiche', async () => {
    const lignes = [prix('p2', '2027-05-14', 289000), prix('p1', '2027-01-12', 299000)]
    const { client } = fauxClientTables({
      biens_prix: reponse(lignes),
      biens: reponse([bienEssai({ id: 'b1', created_at: '2027-01-12T09:00:00+00:00' })]),
    })
    const page = await lirePagePrix(client, { champs: [], biens: ['b1'] }, 0)
    expect(
      page.ok && page.donnees.lignes.map(({ texte }) => texte?.replace(/\s/g, ' ') ?? null),
    ).toEqual(['Prix demandé : 299 000 €, puis 289 000 €', null])
  })

  it('ne lit rien pour un contact sans bien', async () => {
    const { client, demandes } = fauxClientTables({})
    expect((await lirePagePrix(client, { champs: [], biens: [] }, 0)).ok).toBe(true)
    expect(demandes).toEqual([])
  })

  it('suit chaque bien à part', () => {
    const autre = { ...prix('x1', '2027-03-01', 150000), bien_id: 'b2' }
    const precedents = prixPrecedents([
      prix('p2', '2027-05-14', 289000),
      autre,
      prix('p1', '2027-01-12', 299000),
    ])
    expect([...precedents]).toEqual([
      ['p1', null],
      ['x1', null],
      ['p2', 299000],
    ])
  })
})

describe('existeChangement', () => {
  const critere = { champs: ['etape'], biens: [] }

  it('ne propose pas le filtre à une fiche qui n’a jamais changé', async () => {
    const { client } = fauxClientTables({ historique: reponse([]) })
    expect(await existeChangement(client, critere)).toBe(false)
  })

  it('le propose au premier changement, et dans le doute', async () => {
    const ligne = ligneEssai('2027-04-02', 'etape', 'suivi', 'estimation')
    expect(
      await existeChangement(fauxClientTables({ historique: reponse([ligne]) }).client, critere),
    ).toBe(true)
    expect(await existeChangement(fauxClientTables({ historique: 'panne' }).client, critere)).toBe(
      true,
    )
  })
})

describe('critereDeFiche', () => {
  it('suit le statut, le prix et les diagnostics d’un bien', () => {
    expect(critereDeFiche({ bien: bienEssai({ id: 'b1' }) })).toEqual({
      fiches: ['b1'],
      champs: ['statut', 'dpe', 'ges', 'prix'],
      biens: ['b1'],
    })
  })

  it('suit un projet, la température de la personne et le prix du bien', () => {
    const projet = {
      lien: { genre: 'vendeur' as const, id: 'p1' },
      contact: contactEssai({ id: 'c1' }),
      bien: null,
    }
    expect(critereDeFiche({ projet })).toMatchObject({ fiches: ['p1', 'c1'], biens: [] })
  })
})
