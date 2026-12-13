import { describe, expect, it } from 'vitest'
import { dossier } from '../tableau-de-bord/jeu-pilotage-essai'
import {
  commissionDe,
  commissionsDeLAnnee,
  commissionsParMois,
  nomMois,
  totauxCommissions,
} from './commissions'
import { brouillonDepense, preparerDepense, type Depense } from './depenses'
import { celluleTableur, montantTableur, nomFichierTableur, tableurAnnee } from './export-tableur'
import { synthese } from './synthese'
import { brouillonTrajet, motifDuRendezVous, preparerTrajet } from './trajets'

/** Jeu fictif : adresses et noms inventés. */
const AUJOURDHUI = '2026-12-13'

const encaissee = dossier('vente', {
  id: 'v1',
  titre: '1 rue de l’Exemple, Villefictive',
  personne: 'Jeanne Fictif',
  etat: 'vendue',
  honoraires: 12000,
  part: 7000,
  finLe: '2026-03-02',
  encaisseLe: '2026-03-20',
  encaisse: 6500,
})
const sansMontantReel = dossier('vente', {
  id: 'v2',
  etat: 'vendue',
  honoraires: 9000,
  part: null,
  finLe: '2026-05-04',
  encaisseLe: '2026-05-10',
})
const enCours = dossier('vente', {
  id: 'v3',
  etat: 'en_cours',
  honoraires: 10000,
  part: 6000,
  prevuLe: '2026-11-15',
  encaissementPrevuLe: '2027-01-10',
})
const enCoursCetteAnnee = dossier('vente', {
  id: 'v4',
  etat: 'en_cours',
  honoraires: 8000,
  part: 5000,
  prevuLe: '2026-12-20',
})
const sansDate = dossier('vente', { id: 'v5', etat: 'en_cours', honoraires: null, part: null })
const annulee = dossier('vente', { id: 'v6', etat: 'annulee', honoraires: 5000 })
const mandat = dossier('mandat', { id: 'm1', etat: 'actif', honoraires: 15000 })
const DOSSIERS = [encaissee, sansMontantReel, enCours, enCoursCetteAnnee, sansDate, annulee, mandat]

describe('commissions', () => {
  it('calcule prévu, encaissé et écart', () => {
    expect(commissionDe(encaissee)).toMatchObject({
      prevu: 7000,
      encaisse: 6500,
      prevuLe: '2026-03-02',
      ecart: -500,
    })
    // Sans montant saisi, l'encaissé vaut le prévu (les honoraires, faute de part).
    expect(commissionDe(sansMontantReel)).toMatchObject({ prevu: 9000, encaisse: 9000, ecart: 0 })
    // La date d'encaissement prévue l'emporte sur l'acte prévu.
    expect(commissionDe(enCours)).toMatchObject({ prevuLe: '2027-01-10', encaisse: null })
  })

  it('range les commissions par année', () => {
    const annee = commissionsDeLAnnee(DOSSIERS, 2026, 2026)
    expect(annee.map((c) => c.vente.id)).toEqual(['v1', 'v2', 'v4', 'v5'])
    expect(commissionsDeLAnnee(DOSSIERS, 2027, 2026).map((c) => c.vente.id)).toEqual(['v3'])
    // Une vente sans date ne compte que dans l'année en cours.
    expect(commissionsDeLAnnee(DOSSIERS, 2025, 2026)).toEqual([])
  })

  it('totalise et répartit par mois', () => {
    const annee = commissionsDeLAnnee(DOSSIERS, 2026, 2026)
    expect(totauxCommissions(annee)).toEqual({
      prevu: 21000,
      encaisse: 15500,
      reste: 5000,
      ecart: -500,
      sansMontant: 1,
    })
    const mois = commissionsParMois(annee, 2026)
    expect(mois).toHaveLength(12)
    expect(mois[2]).toEqual({ mois: '2026-03', prevu: 7000, encaisse: 6500 })
    expect(mois[4]).toEqual({ mois: '2026-05', prevu: 9000, encaisse: 9000 })
    expect(mois[11]).toEqual({ mois: '2026-12', prevu: 5000, encaisse: 0 })
    expect(nomMois('2026-03')).toBe('mars')
  })
})

const depense = (valeurs: Partial<Depense>): Depense => ({
  id: 'd1',
  user_id: 'u',
  created_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-01-01T10:00:00Z',
  archived_at: null,
  depense_le: '2026-03-05',
  categorie: 'publicite',
  montant: 4590,
  note: 'Flyers fictifs',
  justificatif: null,
  justificatif_taille: null,
  ...valeurs,
})

describe('dépenses et trajets', () => {
  it('vérifie une dépense', () => {
    const vide = brouillonDepense(AUJOURDHUI)
    const refus = preparerDepense(vide, AUJOURDHUI)
    expect(refus.ok).toBe(false)
    if (!refus.ok) expect(Object.keys(refus.erreurs).sort()).toEqual(['categorie', 'montant'])
    expect(
      preparerDepense(
        { ...vide, montant: '12,5', categorie: 'diagnostics', note: ' DPE ' },
        AUJOURDHUI,
      ),
    ).toEqual({
      ok: true,
      valeurs: { montant: 1250, categorie: 'diagnostics', depense_le: AUJOURDHUI, note: 'DPE' },
    })
    const futur = preparerDepense(
      { ...vide, montant: '10', categorie: 'autres', le: '2026-12-14' },
      AUJOURDHUI,
    )
    expect(futur.ok).toBe(false)
    expect(brouillonDepense(AUJOURDHUI, depense({}))).toEqual({
      montant: '45,90',
      categorie: 'publicite',
      le: '2026-03-05',
      note: 'Flyers fictifs',
    })
  })

  it('vérifie un trajet, aller-retour doublé', () => {
    const brouillon = { ...brouillonTrajet(AUJOURDHUI), motif: 'Estimation', distance: '11,7' }
    expect(preparerTrajet(brouillon, AUJOURDHUI)).toEqual({
      ok: true,
      valeurs: { trajet_le: AUJOURDHUI, motif: 'Estimation', distance: 23.4, tache_id: null },
    })
    expect(preparerTrajet({ ...brouillon, allerRetour: false }, AUJOURDHUI)).toMatchObject({
      ok: true,
      valeurs: { distance: 11.7 },
    })
    expect(preparerTrajet({ ...brouillon, motif: ' ', distance: 'x' }, AUJOURDHUI).ok).toBe(false)
    expect(motifDuRendezVous({ titre: 'Estimation Fictif', lieu: '3 rue du Test' })).toBe(
      'Estimation Fictif — 3 rue du Test',
    )
  })
})

const DEPENSES = [
  depense({ depense_le: '2026-03-05', montant: 4590, justificatif: 'u/d1/a.jpg' }),
  depense({
    id: 'd2',
    depense_le: '2026-03-28',
    categorie: 'abonnements',
    montant: 2999,
    note: '',
  }),
  depense({ id: 'd3', depense_le: '2025-12-31', montant: 100000 }),
]
const TRAJETS = [
  { trajet_le: '2026-03-20', motif: 'Signature; acte', distance: 23.4, tache_id: 't1' },
  { trajet_le: '2026-03-21', motif: '=Visite', distance: 0.2, tache_id: null },
]

describe('synthèse', () => {
  it('fait encaissé moins frais, par mois et sur l’année', () => {
    const annee = commissionsDeLAnnee(DOSSIERS, 2026, 2026)
    const s = synthese(2026, annee, DEPENSES, TRAJETS)
    expect(s.mois[2]).toEqual({
      mois: '2026-03',
      encaisse: 650000,
      frais: 7589,
      solde: 642411,
      kilometres: 23.6,
    })
    expect(s.total).toEqual({
      encaisse: 1550000,
      frais: 7589,
      solde: 1542411,
      kilometres: 23.6,
    })
    expect(s.parCategorie.find((c) => c.categorie === 'publicite')?.montant).toBe(4590)
  })
})

describe('export tableur', () => {
  it('protège les cellules', () => {
    expect(celluleTableur('simple')).toBe('simple')
    expect(celluleTableur('a;b')).toBe('"a;b"')
    expect(celluleTableur('dit "oui"')).toBe('"dit ""oui"""')
    expect(celluleTableur('=SOMME(A1)')).toBe("'=SOMME(A1)")
    expect(montantTableur(123450)).toBe('1234,50')
    expect(montantTableur(-505)).toBe('-5,05')
    expect(nomFichierTableur(2026)).toBe('immocrm-commissions-frais-2026.csv')
  })

  it('écrit une ligne par mouvement de l’année, par date, puis le total', () => {
    const annee = commissionsDeLAnnee(DOSSIERS, 2026, 2026)
    const lignes = tableurAnnee(2026, annee, DEPENSES, TRAJETS).trimEnd().split('\r\n')
    expect(lignes[0]).toBe(
      'Date;Nature;Catégorie;Libellé;Encaissé (€);Dépense (€);Kilomètres;Justificatif',
    )
    expect(lignes.slice(1)).toEqual([
      '05/03/2026;Dépense;Publicité;Flyers fictifs;;45,90;;photo',
      '20/03/2026;Honoraires encaissés;Commission;Vente 1 rue de l’Exemple, Villefictive (Jeanne Fictif) — prévu 7000,00 €;6500,00;;;',
      '20/03/2026;Trajet;Rendez-vous;"Signature; acte";;;23,4;',
      "21/03/2026;Trajet;Déplacement;'=Visite;;;0,2;",
      '28/03/2026;Dépense;Abonnements;;;29,99;;non',
      '10/05/2026;Honoraires encaissés;Commission;Vente Bien sans adresse;9000,00;;;',
      'Total 2026;;;Suivi indicatif, pas une comptabilité;15500,00;75,89;23,6;',
    ])
  })
})
