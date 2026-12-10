import { describe, expect, it } from 'vitest'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import { tacheEssai } from '../taches/tache-essai'
import type { TacheAffichee } from '../taches/taches'
import {
  adresseDuSite,
  adresseFlux,
  adresseWebcal,
  estRendezVous,
  evenementDepuisTache,
  fichierRendezVous,
  fluxActif,
  lienApplication,
  nomFichierRendezVous,
  type FluxAgenda,
} from './agenda'

const SITE = 'https://exemple.github.io/ImmoCRM/'
const JETON = 'a'.repeat(64)

function affichee(valeurs: Partial<TacheAffichee> = {}): TacheAffichee {
  const tache = tacheEssai({
    titre: 'Visite fictive',
    categorie: 'visite',
    echeance: '2026-12-14',
    heure: '14:30:00',
    duree: 45,
    motif: 'Note confidentielle : divorce en cours',
  })
  return { id: tache.id, tache, contact: null, bien: null, ...valeurs }
}

describe('adresseDuSite et lienApplication', () => {
  it('assemble l’adresse publique du site et les liens par ancre', () => {
    expect(adresseDuSite('https://exemple.github.io', '/ImmoCRM/')).toBe(SITE)
    expect(adresseDuSite('https://exemple.github.io/', 'ImmoCRM')).toBe(SITE)
    expect(adresseDuSite('http://localhost:5173', '/')).toBe('http://localhost:5173/')
    expect(lienApplication(SITE, '/biens/b1')).toBe(`${SITE}#/biens/b1`)
  })
})

describe('evenementDepuisTache', () => {
  it('une tâche sans heure n’est pas un rendez-vous', () => {
    const sansHeure = affichee({ tache: tacheEssai({ heure: null }) })
    expect(estRendezVous(sansHeure)).toBe(false)
    expect(evenementDepuisTache(sansHeure, SITE)).toBeNull()
    expect(fichierRendezVous(sansHeure, SITE, new Date())).toBeNull()
  })

  it('lien vers le bien, et lieu repris du bien quand aucun lieu n’est saisi', () => {
    const bien = bienEssai({ id: 'b1', code_postal: '69000', ville: 'Lyon' })
    const evenement = evenementDepuisTache(affichee({ bien }), SITE)
    expect(evenement).toMatchObject({
      titre: 'Visite fictive',
      date: '2026-12-14',
      heure: '14:30:00',
      duree: 45,
      lieu: "12 rue de l'Exemple, 69000 Lyon",
      lien: `${SITE}#/biens/b1`,
    })
  })

  it('lien vers le contact à défaut de bien, sinon vers la page Tâches', () => {
    const contact = contactEssai({ id: 'c1' })
    expect(evenementDepuisTache(affichee({ contact }), SITE)?.lien).toBe(`${SITE}#/contacts/c1`)
    expect(evenementDepuisTache(affichee(), SITE)?.lien).toBe(`${SITE}#/taches`)
  })

  it('n’emporte ni le motif, ni le téléphone, ni les notes du contact', () => {
    const contact = contactEssai({
      id: 'c1',
      telephones: [{ numero: '06 00 00 00 00', libelle: 'mobile' }] as never,
      notes: 'Note privée sur le contact',
    })
    const fichier = fichierRendezVous(affichee({ contact }), SITE, new Date()) ?? ''
    expect(fichier).toContain('BEGIN:VEVENT')
    expect(fichier).not.toContain('confidentielle')
    expect(fichier).not.toContain('06 00')
    expect(fichier).not.toContain('Note privée')
  })
})

describe('nomFichierRendezVous', () => {
  it('donne la date et l’heure', () => {
    expect(nomFichierRendezVous({ echeance: '2026-12-14', heure: '14:30:00' })).toBe(
      'rendez-vous-2026-12-14-14h30.ics',
    )
    expect(nomFichierRendezVous({ echeance: '2026-12-14', heure: null })).toBe(
      'rendez-vous-2026-12-14.ics',
    )
  })
})

describe('adresse du flux', () => {
  it('pointe vers la fonction Supabase « agenda », suivie du jeton', () => {
    const adresse = adresseFlux('https://projet-fictif.supabase.co/', JETON)
    expect(adresse).toBe(`https://projet-fictif.supabase.co/functions/v1/agenda/${JETON}.ics`)
    expect(adresseWebcal(adresse)).toBe(
      `webcal://projet-fictif.supabase.co/functions/v1/agenda/${JETON}.ics`,
    )
  })

  it('le flux est actif seulement avec un jeton', () => {
    const flux: FluxAgenda = {
      id: 'f',
      user_id: 'u',
      created_at: '',
      updated_at: '',
      jeton: JETON,
      jeton_cree_le: '2026-12-10T09:00:00Z',
      adresse_site: SITE,
      derniere_lecture_le: null,
    }
    expect(fluxActif(flux)).toBe(true)
    expect(fluxActif({ ...flux, jeton: null, jeton_cree_le: null })).toBe(false)
    expect(fluxActif(null)).toBe(false)
  })
})
