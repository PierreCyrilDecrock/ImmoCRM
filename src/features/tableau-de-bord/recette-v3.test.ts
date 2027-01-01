import { describe, expect, it } from 'vitest'
import { lireDonneesCarte, type CategorieCarte } from '../carte/carte'
import { rangerBilans, resumeBilan, tauxRetour } from '../campagnes/campagnes'
import { calculerChaine, tauxReels, tauxReelsDisponibles } from '../objectifs/calcul'
import type { Objectif } from '../objectifs/objectifs'
import {
  comptesStatuts,
  phraseDerniereAction,
  rangerSyntheses,
  resumeCompteurs,
} from '../zones/zones'
import {
  objectifsEffort,
  phraseReste,
  regularite,
  repartitionTemps,
  pourcent,
  valeurSurObjectif,
  type SemaineEffort,
} from './effort'
import { compteursHygiene, hygieneParfaite, totalHygiene } from './hygiene'
import { bornesPeriode, lireDossier, type Dossier, type Taux } from './pilotage'
import { calculerRevenu } from './revenu'
import {
  bilanSources,
  delaisDemandes,
  formaterDelaiReponse,
  meilleursPrescripteurs,
  rangerSources,
  remerciementsAFaire,
  rendementSource,
} from './sources'
import { calculerTransformation, formaterDelai, texteTaux } from './transformation'

/**
 * Recette de la version 3 (étape 3.8) : chaque indicateur affiché, vérifié contre le jeu fictif
 * de `supabase/tests/indicateurs-v3.sql`. Ce test SQL vérifie, dans la base du projet de test,
 * ce que renvoient les fonctions du pilotage ; ce test-ci part de ces mêmes réponses (recopiées
 * ci-dessous, pour un dimanche 13 décembre 2026, lundi de la semaine : 7 décembre) et vérifie
 * ce que l'application en affiche. Tous les résultats attendus sont calculés à la main ; le
 * détail est dans docs/recette-v3.md, section 2.
 */

const J = '2026-12-13'
/** Un taux vide, si une étape manquait (elle ne manque pas : le test échouerait sur le texte). */
const AUCUN_TAUX: Taux = { genre: 'insuffisant', gagnes: 0, decides: 0 }
const L = '2026-12-07'

// ---------------------------------------------------------------------------
// Les réponses de la base pour le jeu fictif
// ---------------------------------------------------------------------------

/** effort_hebdomadaire : la semaine dernière (L-7) et la semaine en cours (L). */
const SEMAINE_DERNIERE: SemaineEffort = {
  semaine: '2026-11-30',
  appels: 3,
  portes: 4,
  contacts: 7,
  estimations: 1,
  temps: { prospection: 35, rendezVous: 60, visites: 60, suivi: 20, administratif: 10 },
  sansDuree: 1,
}
const SEMAINE_EN_COURS: SemaineEffort = {
  semaine: L,
  appels: 1,
  portes: 1,
  contacts: 1,
  estimations: 0,
  temps: { prospection: 7, rendezVous: 0, visites: 0, suivi: 0, administratif: 0 },
  sansDuree: 1,
}

/** L'objectif de l'année saisi pour la recette (écran Objectifs). */
const OBJECTIF: Objectif = {
  id: 'objectif-2026',
  user_id: 'compte',
  created_at: '2026-01-02T09:00:00Z',
  updated_at: '2026-01-02T09:00:00Z',
  annee: 2026,
  honoraires_vises: 60000,
  honoraire_moyen: 6000,
  taux_contacts_estimations: 10,
  taux_estimations_mandats: 50,
  taux_mandats_ventes: 60,
  effort_appels: 5,
  effort_portes: 4,
  effort_contacts: null,
  effort_estimations: null,
}

/** pilotage_dossiers, ligne par ligne. */
const vide = {
  id: null,
  bien_id: null,
  titre: null,
  personne: null,
  estime_le: null,
  type: null,
  etat: null,
  etat_le: null,
  motif: null,
  honoraires: null,
  part: null,
  prevu_le: null,
  fin_le: null,
  encaisse_le: null,
  compromis_le: null,
  mandat_le: null,
  vendu: null,
  nombre: null,
  encaisse: null,
  encaissement_prevu_le: null,
}
const LIGNES_PILOTAGE = [
  // Projets de vente, créés aujourd'hui (le jour où le jeu est saisi).
  {
    ...vide,
    genre: 'projet_vendeur',
    id: 'pv1',
    bien_id: 'b1',
    personne: 'Anne Fauxpige',
    le: J,
    estime_le: '2026-10-29',
    etat: 'gagne',
  },
  {
    ...vide,
    genre: 'projet_vendeur',
    id: 'pv2',
    bien_id: 'b2',
    personne: 'Fabien Fauxreco',
    le: J,
    estime_le: '2026-12-03',
    etat: 'gagne',
  },
  {
    ...vide,
    genre: 'projet_vendeur',
    id: 'pv3',
    bien_id: 'b8',
    personne: 'Bruno Fauxporte',
    le: J,
    estime_le: '2026-11-13',
    etat: 'perdu',
    motif: 'vente_particuliers',
  },
  // Mandats : M1 simple J-40, M2 exclusif L-20 (300 000 € à 5 %).
  {
    ...vide,
    genre: 'mandat',
    id: 'm1',
    bien_id: 'b1',
    le: '2026-11-03',
    type: 'simple',
    etat: 'actif',
    honoraires: 10000,
    prevu_le: '2027-02-03',
    vendu: false,
  },
  {
    ...vide,
    genre: 'mandat',
    id: 'm2',
    bien_id: 'b2',
    le: '2026-11-17',
    type: 'exclusif',
    etat: 'actif',
    honoraires: 15000,
    prevu_le: '2027-02-17',
    vendu: true,
  },
  // La vente V1 : offre acceptée L-9, acte prévu J+60.
  {
    ...vide,
    genre: 'vente',
    id: 'v1',
    bien_id: 'b2',
    personne: 'Fabien Fauxreco',
    le: '2026-11-28',
    etat: 'en_cours',
    honoraires: 15000,
    part: 10500,
    prevu_le: '2027-02-11',
    mandat_le: '2026-11-17',
  },
  {
    ...vide,
    genre: 'offre',
    id: 'o1',
    bien_id: 'b2',
    personne: 'Hugo Fauxacheteur',
    le: '2026-11-27',
    etat: 'acceptee',
    etat_le: '2026-11-28',
  },
  // Visites : deux sur B1 le L-3, une sur B2 le L-12.
  {
    ...vide,
    genre: 'visites',
    bien_id: 'b1',
    titre: '5 rue des Faux-Essais, Fauxville',
    le: '2026-12-04',
    nombre: 2,
  },
  {
    ...vide,
    genre: 'visites',
    bien_id: 'b2',
    titre: '7 bis rue des Faux-Essais, Fauxville',
    le: '2026-11-25',
    nombre: 1,
  },
]
const DOSSIERS: Dossier[] = LIGNES_PILOTAGE.flatMap((ligne) => {
  const dossier = lireDossier(ligne)
  return dossier === null ? [] : [dossier]
})

// ---------------------------------------------------------------------------
// Effort
// ---------------------------------------------------------------------------

describe('Effort : la semaine face à l’objectif', () => {
  const objectifs = objectifsEffort(OBJECTIF)

  it('prend appels et portes saisis, contacts et estimations du calcul de l’objectif', () => {
    // 60 000 € ÷ 6 000 € = 10 ventes ; ÷ 60 % = 17 mandats ; ÷ 50 % = 34 estimations ;
    // ÷ 10 % = 340 contacts. Par semaine : 340 ÷ 52 = 6,5 → 7 ; 34 ÷ 52 = 0,65 → 1.
    expect(objectifs).toEqual({ appels: 5, portes: 4, contacts: 7, estimations: 1 })
  })

  it('montre la semaine dernière : 3 appels sur 5, le reste atteint', () => {
    expect(valeurSurObjectif(SEMAINE_DERNIERE.appels, objectifs.appels)).toBe('3 sur 5')
    expect(phraseReste(SEMAINE_DERNIERE.appels, objectifs.appels)).toBe('encore 2')
    expect(phraseReste(SEMAINE_DERNIERE.portes, objectifs.portes)).toBe('objectif atteint')
    expect(phraseReste(SEMAINE_DERNIERE.contacts, objectifs.contacts)).toBe('objectif atteint')
    expect(phraseReste(SEMAINE_DERNIERE.estimations, objectifs.estimations)).toBe(
      'objectif atteint',
    )
  })

  it('montre la semaine en cours et la régularité des semaines passées', () => {
    expect(valeurSurObjectif(SEMAINE_EN_COURS.appels, objectifs.appels)).toBe('1 sur 5')
    expect(phraseReste(SEMAINE_EN_COURS.portes, objectifs.portes)).toBe('encore 3')
    expect(
      regularite([SEMAINE_DERNIERE, SEMAINE_EN_COURS], 'appels', [
        objectifs.appels,
        objectifs.appels,
      ]),
    ).toEqual({
      atteintes: 0,
      total: 1,
      moyenne: 3,
    })
  })

  it('répartit le temps de la semaine dernière : 185 minutes', () => {
    const { parts, total, sansDuree } = repartitionTemps([SEMAINE_DERNIERE])
    expect(total).toBe(185)
    expect(sansDuree).toBe(1)
    // 35/185 = 18,9 % ; 60/185 = 32,4 % ; 20/185 = 10,8 % ; 10/185 = 5,4 %.
    expect(parts.map((p) => `${p.cle} ${pourcent(p.part)}`)).toEqual([
      'prospection 19 %',
      'rendezVous 32 %',
      'visites 32 %',
      'suivi 11 %',
      'administratif 5 %',
    ])
  })
})

// ---------------------------------------------------------------------------
// Objectifs
// ---------------------------------------------------------------------------

describe('Objectifs : les taux réels du jeu', () => {
  it('sont proposés : la première fiche date de plus de trois mois', () => {
    // Première fiche J-400 = 8 novembre 2025 ; trois mois plus tard : 8 février 2026.
    expect(tauxReelsDisponibles('2025-11-08', J)).toBe(true)
  })

  it('valent 12,5 %, 100 % (plafonné) et 50 %', () => {
    // 8 contacts → 1 estimation : 12,5 % ; 1 estimation → 2 mandats : 200 %, plafonné à 100 % ;
    // 2 mandats → 1 vente : 50 %.
    expect(
      tauxReels({
        premiereDonnee: '2025-11-08',
        debut: '2025-12-13',
        fin: J,
        contacts: 8,
        estimations: 1,
        mandats: 2,
        ventes: 1,
      }),
    ).toEqual({ contactsEstimations: 12.5, estimationsMandats: 100, mandatsVentes: 50 })
  })

  it('remontent le pipeline de l’objectif saisi', () => {
    const chaine = calculerChaine({
      honorairesVises: 60000,
      honoraireMoyen: 6000,
      taux: { contactsEstimations: 10, estimationsMandats: 50, mandatsVentes: 60 },
    })
    expect(chaine?.ventes.an).toBe(10)
    expect(chaine?.mandats.an).toBe(17)
    expect(chaine?.estimations.an).toBe(34)
    expect(chaine?.contacts.an).toBe(340)
  })
})

// ---------------------------------------------------------------------------
// Transformation
// ---------------------------------------------------------------------------

describe('Transformation sur 12 mois', () => {
  const t = calculerTransformation(DOSSIERS, bornesPeriode('12m', J))
  const etape = (cle: string) => t.etapes.find((e) => e.cle === cle)

  it('lit les neuf lignes de la base', () => {
    expect(DOSSIERS).toHaveLength(9)
  })

  it('compte chaque étape, en nombres bruts sous cinq dossiers tranchés', () => {
    // Les trois projets ont une estimation : 3 sur 3.
    expect(texteTaux(etape('projets_estimations')?.taux ?? AUCUN_TAUX)).toBe('3 sur 3')
    // Estimations → mandats : Anne et Fabien signent, Bruno est perdu.
    const estimations = etape('estimations_mandats')
    expect([estimations?.gagnes, estimations?.perdus, estimations?.enCours]).toEqual([2, 1, 0])
    expect(texteTaux(estimations?.taux ?? AUCUN_TAUX)).toBe('2 sur 3')
    // Mandats → ventes : M2 vendu, M1 en cours.
    const mandats = etape('mandats_ventes')
    expect([mandats?.gagnes, mandats?.perdus, mandats?.enCours]).toEqual([1, 0, 1])
    // Ventes → actes : V1 en cours, rien de tranché.
    expect(texteTaux(etape('ventes_actes')?.taux ?? AUCUN_TAUX)).toBe('—')
  })

  it('ne désigne pas d’étape faible avec si peu de dossiers, mais garde le motif', () => {
    expect(t.faible).toBeNull()
    expect(t.motifs).toEqual([{ motif: 'Vente entre particuliers', nombre: 1 }])
  })

  it('compte 1 exclusif sur 2 mandats, 3 visites pour 1 offre, 11 jours de délai', () => {
    expect([t.exclusifs.exclusifs, t.exclusifs.simples]).toEqual([1, 1])
    expect(texteTaux(t.exclusifs.taux)).toBe('1 sur 2')
    expect([t.visites.visites, t.visites.offres, t.visites.ratio]).toEqual([3, 1, null])
    // Mandat M2 signé le 17/11, offre acceptée le 28/11 : 11 jours.
    expect(t.delai.ventes.map((v) => formaterDelai(v.jours))).toEqual(['11 jours'])
    expect(t.delai.moyenne).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Revenu
// ---------------------------------------------------------------------------

describe('Revenu', () => {
  it('sans objectif : 10 500 € en attente d’acte, 7 000 € de portefeuille non pondéré', () => {
    const r = calculerRevenu(DOSSIERS, J, null)
    expect([r.enAttente.total, r.enAttente.compromis, r.enAttente.sansMontant]).toEqual([
      10500, 0, 0,
    ])
    expect(r.aEncaisser.total).toBe(0)
    expect(r.encaisse.total).toBe(0)
    // Portefeuille : M1 seul (M2 a sa vente), 10 000 € × part moyenne 70 % (10 500 / 15 000).
    expect(r.portefeuille.partMoyenne).toBeCloseTo(0.7)
    expect(r.portefeuille.brut).toBe(7000)
    // Un seul mandat tranché : pas de taux réel ; sans objectif, pas de pondération.
    expect(r.portefeuille.taux).toEqual({ source: 'aucun', valeur: null })
    expect(r.portefeuille.pondere).toBeNull()
  })

  it('avec l’objectif : portefeuille pondéré à 60 %, trésorerie à 3 et 6 mois', () => {
    const r = calculerRevenu(DOSSIERS, J, OBJECTIF)
    expect(r.encaisse.objectif).toBe(60000)
    expect(r.encaisse.part).toBe(0)
    expect(r.portefeuille.taux).toEqual({ source: 'objectif', valeur: 60 })
    expect(r.portefeuille.pondere).toBe(4200)
    // V1 : acte prévu le 11/02/2027, 10 500 € signés. M1 : signé le 03/11/2026, + 90 jours
    // (délai par défaut) = 01/02/2027, + 90 jours = 02/05/2027 ; 10 000 × 0,7 × 0,6 = 4 200 €.
    const [trois, six] = r.projection.horizons
    expect([trois?.jusquAu, trois?.signe, trois?.potentiel]).toEqual(['2027-03-13', 10500, 0])
    expect([six?.jusquAu, six?.signe, six?.potentiel]).toEqual(['2027-06-13', 10500, 4200])
    expect(six?.encaissements.map((e) => e.le)).toEqual(['2027-02-11', '2027-05-02'])
  })
})

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

describe('Sources sur 60 jours', () => {
  const lignes = rangerSources([
    { source: 'boitage', contacts: 2, mandats: 0, ventes: 0, honoraires: 0 },
    { source: 'demande_entrante', contacts: 1, mandats: 0, ventes: 0, honoraires: 0 },
    { source: 'non_renseignee', contacts: 1, mandats: 0, ventes: 0, honoraires: 0 },
    { source: 'pige', contacts: 1, mandats: 1, ventes: 0, honoraires: 0 },
    { source: 'porte_a_porte', contacts: 1, mandats: 0, ventes: 0, honoraires: 0 },
    { source: 'recommandation', contacts: 1, mandats: 1, ventes: 1, honoraires: 10500 },
    { source: 'reseaux_sociaux_site', contacts: 1, mandats: 0, ventes: 0, honoraires: 0 },
  ])

  it('range les huit origines, la sphère à zéro comprise', () => {
    expect(lignes.map((l) => `${l.source} ${l.contacts}/${l.mandats}/${l.ventes}`)).toEqual([
      'pige 1/1/0',
      'porte_a_porte 1/0/0',
      'boitage 2/0/0',
      'recommandation 1/1/1',
      'demande_entrante 1/0/0',
      'reseaux_sociaux_site 1/0/0',
      'sphere_personnelle 0/0/0',
      'non_renseignee 1/0/0',
    ])
  })

  it('totalise et désigne la recommandation comme meilleure source', () => {
    const bilan = bilanSources(lignes)
    expect(bilan.totaux).toEqual({ contacts: 8, mandats: 2, ventes: 1, honoraires: 10500 })
    expect(bilan.meilleure?.source).toBe('recommandation')
    expect(bilan.maxContacts).toBe(2)
    expect(rendementSource(lignes[0] ?? { contacts: 0, mandats: 0 })).toBe(
      '1 mandat pour 1 contact',
    )
  })

  it('mesure le délai de réponse aux demandes : 45 min et 4 h, moyenne 2 h 23', () => {
    const delais = delaisDemandes([
      // Gaëlle : reçue le 04/12 à 9 h (Paris), rappelée à 9 h 45.
      {
        contactId: 'c7',
        personne: 'Gaëlle Fauxdemande',
        projetAcquereurId: null,
        recueLe: '2026-12-04T08:00:00Z',
        reponduLe: '2026-12-04T08:45:00Z',
      },
      // Hugo : reçue le 13/11 à 10 h, rappelé à 14 h.
      {
        contactId: 'c8',
        personne: 'Hugo Fauxacheteur',
        projetAcquereurId: 'pa1',
        recueLe: '2026-11-13T09:00:00Z',
        reponduLe: '2026-11-13T13:00:00Z',
      },
    ])
    expect([delais.demandes, delais.repondues, delais.dansLHeure]).toEqual([2, 2, 1])
    // (45 + 240) ÷ 2 = 142,5 → 143 minutes.
    expect(delais.moyenne).toBe(143)
    expect(formaterDelaiReponse(delais.moyenne ?? 0)).toBe('2 h 23')
  })

  it('classe Emma première prescriptrice et rappelle de la remercier', () => {
    const recommandations = [
      {
        prescripteurId: 'c5',
        prescripteur: 'Emma Fauxsphere',
        contactId: 'c6',
        personne: 'Fabien Fauxreco',
        recommandeLe: '2026-12-03',
        mandats: 1,
        ventes: 1,
        remercie: false,
      },
    ]
    expect(meilleursPrescripteurs(recommandations, bornesPeriode('12m', J))).toEqual([
      { id: 'c5', nom: 'Emma Fauxsphere', recommandations: 1, mandats: 1, ventes: 1 },
    ])
    expect(remerciementsAFaire(recommandations, J)).toEqual([
      {
        prescripteurId: 'c5',
        prescripteur: 'Emma Fauxsphere',
        recommandes: [{ contactId: 'c6', personne: 'Fabien Fauxreco', le: '2026-12-03' }],
      },
    ])
  })
})

// ---------------------------------------------------------------------------
// Hygiène
// ---------------------------------------------------------------------------

describe('Hygiène', () => {
  it('compte 6 contacts sans action, 1 tâche en retard, 1 vendeur sans compte rendu', () => {
    const compteurs = compteursHygiene({ sansAction: 6, enRetard: 1, vendeurs: 1 })
    expect(compteurs.map((c) => c.nombre)).toEqual([6, 1, 1])
    expect(totalHygiene(compteurs)).toBe(8)
    expect(hygieneParfaite(compteurs)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Zones, campagnes, carte
// ---------------------------------------------------------------------------

describe('Zones', () => {
  const syntheses = rangerSyntheses([
    {
      zone_id: 'r1',
      biens: 4,
      par_statut: { repere: 2, en_mandat: 1, sous_offre: 1 },
      contacts: 3,
      derniere_action_le: J,
      derniere_action_type: 'appel',
      mandats: 2,
      ventes: 1,
    },
    {
      zone_id: 'r2',
      biens: 4,
      par_statut: { repere: 2, retire: 1, en_veille: 1 },
      contacts: 3,
      derniere_action_le: null,
      derniere_action_type: null,
      mandats: 0,
      ventes: 0,
    },
    {
      zone_id: 'q1',
      biens: 8,
      par_statut: { repere: 4, en_veille: 1, en_mandat: 1, sous_offre: 1, retire: 1 },
      contacts: 6,
      derniere_action_le: J,
      derniere_action_type: 'appel',
      mandats: 2,
      ventes: 1,
    },
  ])

  it('résume chaque rue et le quartier qui les cumule', () => {
    const r1 = syntheses.get('r1')
    const r2 = syntheses.get('r2')
    const q1 = syntheses.get('q1')
    expect(r1 && resumeCompteurs(r1)).toBe('4 biens · 3 contacts · 2 mandats · 1 vente')
    expect(r1 && comptesStatuts(r1.parStatut).map((c) => c.texte)).toEqual([
      '2 repérés',
      '1 en mandat',
      '1 sous offre',
    ])
    expect(r1 && phraseDerniereAction(r1, J)).toBe("Appel, aujourd'hui")
    expect(r2 && resumeCompteurs(r2)).toBe('4 biens · 3 contacts · 0 mandat · 0 vente')
    expect(r2 && phraseDerniereAction(r2, J)).toBeNull()
    expect(q1 && resumeCompteurs(q1)).toBe('8 biens · 6 contacts · 2 mandats · 1 vente')
  })
})

describe('Campagnes', () => {
  const bilans = rangerBilans([
    {
      campagne_id: 'k1',
      portes: 5,
      portes_absent: 2,
      portes_pas_interesse: 1,
      portes_a_revoir: 1,
      portes_contact_cree: 1,
      appels: 0,
      annonces: 0,
      rendez_vous: 0,
      contacts: 1,
      estimations: 0,
      mandats: 0,
      derniere_activite_le: L,
    },
    {
      campagne_id: 'k2',
      portes: 0,
      portes_absent: 0,
      portes_pas_interesse: 0,
      portes_a_revoir: 0,
      portes_contact_cree: 0,
      appels: 0,
      annonces: 0,
      rendez_vous: 0,
      contacts: 2,
      estimations: 0,
      mandats: 0,
      derniere_activite_le: null,
    },
    {
      campagne_id: 'k3',
      portes: 0,
      portes_absent: 0,
      portes_pas_interesse: 0,
      portes_a_revoir: 0,
      portes_contact_cree: 0,
      appels: 1,
      annonces: 2,
      rendez_vous: 1,
      contacts: 0,
      estimations: 0,
      mandats: 0,
      derniere_activite_le: J,
    },
  ])
  const bilan = (id: string) => bilans.get(id)

  it('donne au boitage un taux de retour de 1 % (2 contacts pour 200 exemplaires)', () => {
    expect(tauxRetour(2, 200)).toBe(1)
    const k2 = bilan('k2')
    expect(k2 && resumeBilan({ type: 'boitage', exemplaires: 200 }, k2)).toBe(
      'retour 1 % · 200 exemplaires · 2 contacts',
    )
  })

  it('résume le porte-à-porte et la pige', () => {
    const k1 = bilan('k1')
    const k3 = bilan('k3')
    expect(k1?.portesParResultat).toEqual({
      absent: 2,
      pas_interesse: 1,
      a_revoir: 1,
      contact_cree: 1,
    })
    expect(k1 && resumeBilan({ type: 'porte_a_porte', exemplaires: null }, k1)).toBe(
      '5 portes · 1 contact',
    )
    expect(k3 && resumeBilan({ type: 'pige', exemplaires: null }, k3)).toBe(
      '2 annonces · 0 contact · 1 rendez-vous',
    )
  })
})

describe('Carte du secteur', () => {
  // carte_biens : les six biens placés (statut, rue, dernier échange, propriétaire en veille).
  const carte = lireDonneesCarte({
    points: [
      ['b4', 45.713, 4.813, 'repere', 'maison', 'r1', null, false],
      ['b5', 45.714, 4.814, 'en_veille', 'maison', 'r2', null, true],
      ['b3', 45.712, 4.812, 'repere', 'maison', 'r1', '2026-12-01', false],
      ['b6', 45.715, 4.815, 'repere', 'terrain', 'r2', null, true],
      ['b1', 45.71, 4.81, 'en_mandat', 'maison', 'r1', J, false],
      ['b2', 45.711, 4.811, 'sous_offre', 'appartement', 'r1', '2026-12-03', false],
    ],
    a_placer: 2,
  })

  it('colore chaque bien : jamais contacté, déjà contacté, en veille, en mandat', () => {
    expect(carte.points.map((p) => `${p.id} ${p.categorie}`)).toEqual([
      'b4 jamais', // porte « 1 » : personne n'a répondu
      'b5 veille',
      'b3 contacte', // porte « 3 » : « pas intéressé »
      'b6 veille', // repéré, propriétaire en veille (corrigé par la recette)
      'b1 mandat',
      'b2 mandat', // sous offre
    ])
    const parCategorie = new Map<CategorieCarte, number>()
    for (const p of carte.points)
      parCategorie.set(p.categorie, (parCategorie.get(p.categorie) ?? 0) + 1)
    expect(Object.fromEntries(parCategorie)).toEqual({
      jamais: 1,
      veille: 2,
      contacte: 1,
      mandat: 2,
    })
    expect(carte.aPlacer).toBe(2)
  })
})
