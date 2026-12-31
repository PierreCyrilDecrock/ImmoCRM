import { describe, expect, it, vi } from 'vitest'
import { fauxClientTables, type ReponseSimulee } from '../../lib/faux-client'
import type { Dossier } from '../tableau-de-bord/pilotage'
import { calculerRevenu } from '../tableau-de-bord/revenu'
import { lireDossiers } from '../tableau-de-bord/pilotage'
import { lireHygiene } from '../tableau-de-bord/hygiene'
import { clePeriodes, periodesEnCours } from './periodes'
import { prendrePhotos } from './photos-chiffres'

// Le vrai client lit l'adresse de la page : absent ici, chaque lecture reçoit son faux client.
vi.mock('../../lib/supabase', () => ({ exigerSupabase: () => null }))

const JEUDI = '2026-12-31'
const lignes = (data: unknown[]): ReponseSimulee => ({ data, error: null })
const nombre = (count: number): ReponseSimulee => ({ data: null, error: null, count })
const PANNE: ReponseSimulee = { data: null, error: { message: 'refus simulé' }, status: 500 }

const OBJECTIF = {
  id: 'o',
  annee: 2026,
  honoraires_vises: 60000,
  honoraire_moyen: 6000,
  taux_contacts_estimations: 10,
  taux_estimations_mandats: 40,
  taux_mandats_ventes: 50,
  effort_appels: 40,
  effort_portes: null,
  effort_contacts: null,
  effort_estimations: null,
}

/** Une ligne de `pilotage_dossiers` : la base laisse vides les colonnes sans objet. */
const LIGNE_VIDE = Object.fromEntries(
  [
    'bien_id estime_le type etat_le motif part prevu_le fin_le encaisse_le compromis_le',
    'mandat_le nombre encaisse encaissement_prevu_le vendu',
  ].flatMap((noms) => noms.split(' ').map((nom) => [nom, null])),
)
const VENTE = {
  ...LIGNE_VIDE,
  genre: 'vente',
  id: 'v1',
  titre: '80 avenue du Test, Villefictive',
  personne: 'Noa Brouillon',
  le: '2026-12-01',
  etat: 'en_cours',
  honoraires: 9000,
  part: 6300,
  prevu_le: '2027-02-15',
}
const MANDAT = {
  ...LIGNE_VIDE,
  genre: 'mandat',
  id: 'm1',
  titre: '12 rue Exemple, Villefictive',
  personne: 'Camille Fictif',
  le: '2026-12-10',
  etat: 'actif',
  honoraires: 8000,
  vendu: false,
}

const ZONES = [
  { id: 'z1', nom: 'Centre inventé', type: 'zone', archived_at: null },
  { id: 'z2', nom: 'Nord inventé', type: 'zone', archived_at: null },
  { id: 'r1', nom: 'Rue Fictive', type: 'rue', archived_at: null },
]
const synthese = (zone_id: string, biens: number) => ({
  zone_id,
  biens,
  par_statut: { repere: biens },
  contacts: 3,
  derniere_action_le: '2026-12-20',
  derniere_action_type: 'appel',
  mandats: 1,
  ventes: 2,
})
const SYNTHESES = [synthese('z1', 5), synthese('z2', 0), synthese('r1', 9)]

/** Une base où tout se lit. Photos : celles de la semaine, celles du mois, puis les ajouts. */
function base(remplace: Record<string, ReponseSimulee | ReponseSimulee[]> = {}) {
  return fauxClientTables({
    photos_chiffres: [lignes([]), lignes([]), { data: null, error: null }],
    contacts: nombre(4),
    taches: nombre(2),
    vendeurs_sans_compte_rendu: lignes([
      {
        mandat_id: 'm1',
        bien_id: null,
        titre: 'X',
        contact_id: null,
        vendeur: 'Y',
        dernier_le: JEUDI,
      },
    ]),
    objectifs: lignes([OBJECTIF]),
    pilotage_dossiers: lignes([VENTE, MANDAT]),
    zones: lignes(ZONES),
    zones_synthese: lignes(SYNTHESES),
    ...remplace,
  })
}

type Ligne = { genre: string; periode: string; zone_id: string | null; chiffres: unknown }
const ajoutees = (demandes: { appels: unknown[][] }[]) =>
  demandes
    .flatMap((d) => d.appels)
    .filter(([nom]) => nom === 'upsert')
    .flatMap(([, valeurs]) => valeurs as Ligne[])

describe('periodesEnCours', () => {
  it('donne le lundi de la semaine et le premier du mois', () => {
    expect(periodesEnCours(JEUDI)).toEqual({ semaine: '2026-12-28', mois: '2026-12-01' })
    // Semaine à cheval sur deux années.
    expect(periodesEnCours('2027-01-01')).toEqual({ semaine: '2026-12-28', mois: '2027-01-01' })
    expect(periodesEnCours('2027-01-04').semaine).toBe('2027-01-04')
  })

  it('change de clé dès que l’une des deux périodes change', () => {
    expect(clePeriodes('2026-12-31')).not.toBe(clePeriodes('2027-01-01'))
    expect(clePeriodes('2027-01-01')).not.toBe(clePeriodes('2027-01-04'))
    expect(clePeriodes('2027-01-04')).toBe(clePeriodes('2027-01-10'))
  })
})

describe('prendrePhotos', () => {
  it('prend une photo par genre et par zone dessinée, sans nom ni adresse', async () => {
    const { client, demandes } = base()
    expect(await prendrePhotos(client, JEUDI)).toBe(true)
    const prises = ajoutees(demandes)
    expect(prises.filter((p) => p.genre === 'hygiene')).toEqual([
      {
        genre: 'hygiene',
        periode: '2026-12-28',
        zone_id: null,
        chiffres: { sans_action: 4, en_retard: 2, vendeurs: 1 },
      },
    ])
    expect(prises.filter((p) => p.genre === 'zone')).toEqual([
      {
        genre: 'zone',
        periode: '2026-12-01',
        zone_id: 'z1',
        chiffres: { biens: 5, contacts: 3, mandats: 1, ventes: 2 },
      },
      {
        genre: 'zone',
        periode: '2026-12-01',
        zone_id: 'z2',
        chiffres: { biens: 0, contacts: 3, mandats: 1, ventes: 2 },
      },
    ])
    expect(JSON.stringify(prises)).not.toMatch(/Brouillon|Fictif|Villefictive|inventé/)
  })

  it('garde les chiffres mêmes du tableau de bord', async () => {
    const { client, demandes } = base()
    await prendrePhotos(client, JEUDI)
    const prises = ajoutees(demandes)

    const ecran = base().client
    const dossiers = await lireDossiers(ecran, JEUDI)
    const hygiene = await lireHygiene(ecran, JEUDI)
    if (!dossiers.ok || !hygiene.ok) throw new Error('lecture de l’écran')
    const revenu = calculerRevenu(dossiers.donnees as Dossier[], JEUDI, OBJECTIF as never)

    const photo = prises.find((p) => p.genre === 'revenu')
    expect(photo?.chiffres).toEqual({ mois: revenu.projection.mois })
    // Le jeu d'essai a bien du signé et du potentiel, sur des mois différents.
    expect(revenu.projection.mois.some((m) => m.signe === 6300)).toBe(true)
    expect(revenu.projection.mois.some((m) => m.potentiel > 0)).toBe(true)
    expect(Object.values(prises.find((p) => p.genre === 'hygiene')?.chiffres ?? {})).toEqual(
      hygiene.donnees.compteurs.map((c) => c.nombre),
    )
  })

  it('à la deuxième ouverture, ne relit que les photos déjà prises', async () => {
    const { client, demandes } = base({
      photos_chiffres: [
        lignes([{ genre: 'hygiene' }, { genre: 'revenu' }]),
        lignes([{ genre: 'zone' }]),
      ],
    })
    expect(await prendrePhotos(client, JEUDI)).toBe(true)
    expect(demandes.map((d) => d.cible)).toEqual(['photos_chiffres', 'photos_chiffres'])
  })

  it('cherche les photos de la semaine et du mois séparément', async () => {
    // Semaine du 8 février 2027 : le 1er, un lundi, est à la fois un mois et la semaine passée.
    // La photo d'hygiène du 1er ne doit pas passer pour celle du 8.
    const { client, demandes } = base()
    await prendrePhotos(client, '2027-02-10')
    const conditions = demandes
      .slice(0, 2)
      .map((d) => d.appels.filter(([nom]) => nom === 'eq' || nom === 'in'))
    expect(conditions).toEqual([
      [
        ['in', 'genre', ['revenu', 'hygiene']],
        ['eq', 'periode', '2027-02-08'],
      ],
      [
        ['eq', 'genre', 'zone'],
        ['eq', 'periode', '2027-02-01'],
      ],
    ])
  })

  it('ne prend que ce qui manque', async () => {
    const { client, demandes } = base({
      photos_chiffres: [lignes([{ genre: 'revenu' }]), lignes([{ genre: 'zone' }]), lignes([])],
    })
    expect(await prendrePhotos(client, JEUDI)).toBe(true)
    expect(ajoutees(demandes).map((p) => p.genre)).toEqual(['hygiene'])
    expect(demandes.some((d) => d.cible === 'pilotage_dossiers')).toBe(false)
  })

  it.each([
    ['un compteur d’hygiène', { taches: PANNE }, 'hygiene'],
    ['les vendeurs sans compte rendu', { vendeurs_sans_compte_rendu: PANNE }, 'hygiene'],
    ['les objectifs', { objectifs: PANNE }, 'revenu'],
    ['les dossiers', { pilotage_dossiers: PANNE }, 'revenu'],
    ['les synthèses des zones', { zones_synthese: PANNE }, 'zone'],
    ['la synthèse d’une seule zone', { zones_synthese: lignes(SYNTHESES.slice(0, 1)) }, 'zone'],
  ])('n’enregistre rien si %s manque, et réessaiera', async (_quoi, remplace, genre) => {
    const { client, demandes } = base(remplace)
    expect(await prendrePhotos(client, JEUDI)).toBe(false)
    const genres = new Set(ajoutees(demandes).map((p) => p.genre))
    expect(genres.has(genre)).toBe(false)
    // Les autres photos, complètes, sont prises.
    expect(genres.size).toBe(2)
  })

  it('ne lit aucun chiffre si les photos déjà prises sont illisibles', async () => {
    const { client, demandes } = base({ photos_chiffres: 'panne' })
    expect(await prendrePhotos(client, JEUDI)).toBe(false)
    expect(demandes).toHaveLength(2)
  })

  it('réessaiera si l’enregistrement échoue', async () => {
    const { client } = base({ photos_chiffres: [lignes([]), lignes([]), PANNE] })
    expect(await prendrePhotos(client, JEUDI)).toBe(false)
  })

  it('sans zone dessinée, n’a rien à photographier pour le mois', async () => {
    const { client, demandes } = base({ zones: lignes([ZONES[2]]) })
    expect(await prendrePhotos(client, JEUDI)).toBe(true)
    expect(ajoutees(demandes).some((p) => p.genre === 'zone')).toBe(false)
  })
})
