import { describe, expect, it } from 'vitest'
import {
  adresseFonction,
  adresseFonctionValable,
  etatRappel,
  HEURE_PAR_DEFAUT,
  heureChoisie,
  HEURES_RAPPEL,
  type RappelMatin,
} from './rappel-matin'

function rappel(valeurs: Partial<RappelMatin> = {}): RappelMatin {
  return {
    id: 'r1',
    user_id: 'u1',
    created_at: '2026-12-13T08:00:00Z',
    updated_at: '2026-12-13T08:00:00Z',
    actif: true,
    heure: '07:30:00',
    adresse_site: 'https://exemple.invalid/ImmoCRM/',
    adresse_fonction: 'https://abcdefghijklmnopqrst.supabase.co/functions/v1/rappel-matin',
    essai_demande_le: null,
    dernier_envoi_le: null,
    dernier_essai_le: null,
    derniere_erreur: '',
    ...valeurs,
  }
}

describe('heures proposées', () => {
  it('vont de 5 h à 11 h 45 par quart d’heure', () => {
    expect(HEURES_RAPPEL).toHaveLength(28)
    expect(HEURES_RAPPEL[0]).toEqual({ valeur: '05:00', libelle: '5 h' })
    expect(HEURES_RAPPEL[3]).toEqual({ valeur: '05:45', libelle: '5 h 45' })
    expect(HEURES_RAPPEL.at(-1)).toEqual({ valeur: '11:45', libelle: '11 h 45' })
  })

  it('l’heure lue en base est ramenée à « hh:mm », sinon celle par défaut', () => {
    expect(heureChoisie('08:15:00')).toBe('08:15')
    expect(heureChoisie('08:10')).toBe(HEURE_PAR_DEFAUT)
    expect(heureChoisie(null)).toBe(HEURE_PAR_DEFAUT)
  })
})

describe('adresse de la fonction d’envoi', () => {
  it('se déduit de l’adresse du projet Supabase', () => {
    const adresse = adresseFonction('https://abcdefghijklmnopqrst.supabase.co/')
    expect(adresse).toBe('https://abcdefghijklmnopqrst.supabase.co/functions/v1/rappel-matin')
    expect(adresseFonctionValable(adresse)).toBe(true)
  })

  it('refuse une adresse hors de Supabase', () => {
    expect(adresseFonctionValable('https://exemple.invalid/functions/v1/rappel-matin')).toBe(false)
  })
})

describe('etatRappel', () => {
  it('sans réglage, le rappel est inactif', () => {
    expect(etatRappel(null)).toEqual({ genre: 'inactif' })
    expect(etatRappel(rappel({ actif: false }))).toEqual({ genre: 'inactif' })
  })

  it('un essai demandé est en attente', () => {
    expect(etatRappel(rappel({ essai_demande_le: '2026-12-13T08:00:00Z' })).genre).toBe(
      'essai_en_attente',
    )
  })

  it('actif mais jamais parti', () => {
    expect(etatRappel(rappel())).toEqual({ genre: 'jamais_parti' })
  })

  it('distingue un envoi réussi d’un échec', () => {
    expect(etatRappel(rappel({ dernier_essai_le: '2026-12-13T06:30:00Z' }))).toEqual({
      genre: 'parti',
      le: '2026-12-13T06:30:00Z',
    })
    expect(
      etatRappel(rappel({ dernier_essai_le: '2026-12-13T06:30:00Z', derniere_erreur: 'Refusé' })),
    ).toEqual({ genre: 'echec', le: '2026-12-13T06:30:00Z', message: 'Refusé' })
  })
})
