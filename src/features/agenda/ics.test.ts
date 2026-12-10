import { describe, expect, it } from 'vitest'
import { DUREE_SANS_FIN } from '../aujourdhui/maintenant'
import { CATEGORIES_TACHE } from '../taches/taches'
import copieFonction from '../../../supabase/functions/agenda/ics.ts?raw'
import original from './ics.ts?raw'
import {
  calendrierIcs,
  descriptionEvenement,
  DUREE_PAR_DEFAUT_AGENDA,
  echapperTexteIcs,
  horairesIcs,
  horodatageIcs,
  LIBELLES_CATEGORIES_AGENDA,
  plierLigneIcs,
  type EvenementAgenda,
} from './ics'

const MAINTENANT = new Date(Date.UTC(2026, 11, 10, 8, 0, 0))

function evenement(valeurs: Partial<EvenementAgenda> = {}): EvenementAgenda {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    titre: 'Visite — appartement fictif',
    categorie: 'visite',
    date: '2026-12-14',
    heure: '14:30:00',
    duree: 45,
    lieu: '1 rue de l’Essai, 69000 Lyon',
    lien: 'https://exemple.github.io/ImmoCRM/#/biens/b1',
    modifieLe: '2026-12-10T09:00:00Z',
    ...valeurs,
  }
}

/** Les lignes logiques d'un fichier : retours CR LF, lignes pliées recollées. */
function lignes(fichier: string): string[] {
  return fichier.replace(/\r\n /g, '').split('\r\n')
}

describe('copie dans la fonction Supabase', () => {
  it('supabase/functions/agenda/ics.ts est identique à src/features/agenda/ics.ts', () => {
    // Après une modification de ics.ts : recopier le fichier, puis redéployer la fonction.
    expect(copieFonction).toBe(original)
  })
})

describe('cohérence avec l’application', () => {
  it('même durée par défaut que l’écran Aujourd’hui', () => {
    expect(DUREE_PAR_DEFAUT_AGENDA).toBe(DUREE_SANS_FIN)
  })

  it('mêmes libellés de catégorie que les tâches', () => {
    for (const { valeur, libelle } of CATEGORIES_TACHE) {
      expect(LIBELLES_CATEGORIES_AGENDA[valeur]).toBe(libelle)
    }
  })
})

describe('horairesIcs', () => {
  it('écrit l’heure de Paris telle quelle, fin = début + durée', () => {
    expect(horairesIcs('2026-12-14', '14:30:00', 45)).toEqual({
      debut: '20261214T143000',
      fin: '20261214T151500',
    })
  })

  it('durée absente : 30 minutes', () => {
    expect(horairesIcs('2026-12-14', '09:00', null)?.fin).toBe('20261214T093000')
  })

  it('passe minuit et la fin du mois ou de l’année', () => {
    expect(horairesIcs('2026-12-31', '23:30', 60)).toEqual({
      debut: '20261231T233000',
      fin: '20270101T003000',
    })
  })

  it('ne décale pas l’heure les jours de changement d’heure', () => {
    // Dimanche 29 mars 2026 (passage à l'heure d'été) et 25 octobre 2026 (retour).
    expect(horairesIcs('2026-03-29', '10:00', 60)).toEqual({
      debut: '20260329T100000',
      fin: '20260329T110000',
    })
    expect(horairesIcs('2026-10-25', '10:00', 60)).toEqual({
      debut: '20261025T100000',
      fin: '20261025T110000',
    })
  })

  it('refuse une date ou une heure illisible', () => {
    expect(horairesIcs('14/12/2026', '14:30', 30)).toBeNull()
    expect(horairesIcs('2026-12-14', '25:00', 30)).toBeNull()
    expect(horairesIcs('2026-13-01', '10:00', 30)).toBeNull()
  })
})

describe('echapperTexteIcs', () => {
  it('protège virgules, points-virgules, barres obliques inverses et retours à la ligne', () => {
    expect(echapperTexteIcs('A, B; C\\D\nE\r\nF')).toBe('A\\, B\\; C\\\\D\\nE\\nF')
  })
})

describe('plierLigneIcs', () => {
  it('laisse une ligne courte intacte', () => {
    expect(plierLigneIcs('SUMMARY:Visite')).toBe('SUMMARY:Visite')
  })

  it('plie à 75 octets, la suite commençant par une espace, sans couper un accent', () => {
    const ligne = `SUMMARY:${'é'.repeat(100)}`
    const pliee = plierLigneIcs(ligne)
    const encodeur = new TextEncoder()
    for (const morceau of pliee.split('\r\n')) {
      expect(encodeur.encode(morceau).length).toBeLessThanOrEqual(75)
    }
    expect(
      pliee
        .split('\r\n')
        .slice(1)
        .every((morceau) => morceau.startsWith(' ')),
    ).toBe(true)
    expect(pliee.replace(/\r\n /g, '')).toBe(ligne)
    expect(pliee).not.toContain('�')
  })
})

describe('horodatageIcs', () => {
  it('écrit un moment universel', () => {
    expect(horodatageIcs(MAINTENANT)).toBe('20261210T080000Z')
  })
})

describe('calendrierIcs', () => {
  it('produit un fichier complet : en-tête, fuseau de Paris, rendez-vous', () => {
    const fichier = calendrierIcs([evenement()], {
      nom: 'ImmoCRM',
      maintenant: MAINTENANT,
      flux: false,
    })
    expect(fichier.endsWith('\r\n')).toBe(true)
    const l = lignes(fichier)
    expect(l[0]).toBe('BEGIN:VCALENDAR')
    expect(l).toContain('VERSION:2.0')
    expect(l).toContain('BEGIN:VTIMEZONE')
    expect(l).toContain('TZID:Europe/Paris')
    expect(l).toContain('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU')
    expect(l).toContain('RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU')
    expect(l).toContain('UID:00000000-0000-4000-8000-000000000001@immocrm')
    expect(l).toContain('DTSTAMP:20261210T080000Z')
    expect(l).toContain('DTSTART;TZID=Europe/Paris:20261214T143000')
    expect(l).toContain('DTEND;TZID=Europe/Paris:20261214T151500')
    expect(l).toContain('SUMMARY:Visite — appartement fictif')
    expect(l).toContain('LOCATION:1 rue de l’Essai\\, 69000 Lyon')
    expect(l).toContain('URL:https://exemple.github.io/ImmoCRM/#/biens/b1')
    expect(l).toContain('CATEGORIES:Visite')
    expect(l).toContain('LAST-MODIFIED:20261210T090000Z')
    expect(l.at(-2)).toBe('END:VCALENDAR')
    // Un fichier à importer ne demande pas de relecture.
    expect(fichier).not.toContain('REFRESH-INTERVAL')
  })

  it('le flux demande à l’agenda de se relire toutes les heures', () => {
    const fichier = calendrierIcs([], { nom: 'ImmoCRM', maintenant: MAINTENANT, flux: true })
    expect(lignes(fichier)).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H')
    expect(lignes(fichier)).toContain('X-WR-CALNAME:ImmoCRM')
  })

  it('le numéro de version grandit quand le rendez-vous est modifié', () => {
    const version = (modifieLe: string) =>
      lignes(
        calendrierIcs([evenement({ modifieLe })], { nom: 'x', maintenant: MAINTENANT, flux: true }),
      )
        .find((ligne) => ligne.startsWith('SEQUENCE:'))
        ?.slice('SEQUENCE:'.length)
    expect(Number(version('2026-12-10T10:00:00Z'))).toBeGreaterThan(
      Number(version('2026-12-10T09:00:00Z')),
    )
  })

  it('écarte un rendez-vous illisible, omet lieu et lien absents', () => {
    const fichier = calendrierIcs(
      [evenement({ heure: '' }), evenement({ id: 'b', lieu: '  ', lien: null, titre: ' ' })],
      { nom: 'ImmoCRM', maintenant: MAINTENANT, flux: true },
    )
    const l = lignes(fichier)
    expect(l.filter((ligne) => ligne === 'BEGIN:VEVENT')).toHaveLength(1)
    expect(l).toContain('UID:b@immocrm')
    expect(l).toContain('SUMMARY:Rendez-vous')
    expect(l.some((ligne) => ligne.startsWith('LOCATION:'))).toBe(false)
    expect(l.some((ligne) => ligne.startsWith('URL:'))).toBe(false)
  })

  it('toutes les lignes tiennent en 75 octets', () => {
    const fichier = calendrierIcs([evenement({ titre: 'Très long titre '.repeat(20) })], {
      nom: 'ImmoCRM',
      maintenant: MAINTENANT,
      flux: true,
    })
    const encodeur = new TextEncoder()
    for (const ligne of fichier.split('\r\n')) {
      expect(encodeur.encode(ligne).length).toBeLessThanOrEqual(75)
    }
  })
})

describe('descriptionEvenement', () => {
  it('dit la catégorie, donne le lien et rappelle le sens unique', () => {
    const texte = descriptionEvenement({ categorie: 'estimation', lien: 'https://x/#/biens/1' })
    expect(texte).toContain('Estimation')
    expect(texte).toContain('Ouvrir la fiche : https://x/#/biens/1')
    expect(texte).toContain('n’y remonte pas')
  })
})
