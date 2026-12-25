import { describe, expect, it } from 'vitest'
import { oppositionsParNumero } from './opposition-portes'

const rue = { id: 'r1', nom: 'Rue des Essais', commune: 'Oullins' }

function personne(id: string, nom: string, adresse = '', ville = '') {
  return {
    id,
    type: 'particulier',
    civilite: '',
    prenom: 'Camille',
    nom,
    raison_sociale: '',
    adresse,
    ville,
  }
}

describe('oppositions au démarchage derrière les portes d’une rue', () => {
  it('retrouve le propriétaire d’un bien de la rue, à son numéro', () => {
    const trouvees = oppositionsParNumero(rue, {
      opposes: [personne('c1', 'Fictif')],
      liens: [
        { bien_id: 'b1', contact_id: 'c1' },
        { bien_id: 'b2', contact_id: 'c1' },
      ],
      biens: [
        { id: 'b1', zone_id: 'r1', adresse: '11 bis Rue des Essais' },
        { id: 'b2', zone_id: 'autre', adresse: '4 Rue Ailleurs' },
      ],
    })
    expect([...trouvees]).toEqual([['11 bis', ['Camille Fictif']]])
  })

  it('retrouve aussi la personne qui habite à cette adresse, sans bien à son nom', () => {
    const trouvees = oppositionsParNumero(rue, {
      opposes: [
        personne('c1', 'Habitant', '7, rue des essais', 'Oullins'),
        personne('c2', 'Homonyme', '7 Rue des Essais', 'Une Autre Ville'),
        personne('c3', 'Voisine', '7 Rue des Essais du Haut', 'Oullins'),
      ],
      liens: [],
      biens: [],
    })
    expect([...trouvees]).toEqual([['7', ['Camille Habitant']]])
  })

  it('ne nomme qu’une fois une personne propriétaire et habitante', () => {
    const trouvees = oppositionsParNumero(rue, {
      opposes: [personne('c1', 'Fictif', '11 Rue des Essais')],
      liens: [{ bien_id: 'b1', contact_id: 'c1' }],
      biens: [{ id: 'b1', zone_id: 'r1', adresse: '11 Rue des Essais' }],
    })
    expect(trouvees.get('11')).toEqual(['Camille Fictif'])
  })
})
