import { validerContour } from '../features/zones/contour'
import { exigencesEtape, type EtapeVendeur } from '../features/projets/pipeline-vendeur'
import {
  exigencesEtapeAcquereur,
  type EtapeAcquereur,
} from '../features/acquereurs/pipeline-acquereur'
import { describe, expect, it, vi } from 'vitest'
import {
  activitesAujourdhuiCharge,
  contactsAujourdhuiCharge,
  JEU_AUJOURDHUI_CHARGE,
  NOMBRE_LIGNES_AUJOURDHUI_CHARGE,
  tachesAujourdhuiCharge,
  activiteFictive,
  bienFictif,
  contactFictif,
  insererDonneesFictives,
  JEU_ZONES_OULLINS,
  JEUX_FICTIFS,
  JEU_PARCOURS_PROJETS,
  JEU_SUIVI_DOSSIERS,
  NOMBRE_ZONES_FICTIVES_OULLINS,
  ZONES_FICTIVES_OULLINS,
  NOMBRE_ACTIVITES_FICTIVES,
  NOMBRE_BIENS_FICTIFS,
  NOMBRE_CONTACTS_FICTIFS,
  NOMBRE_LIGNES_JOURNEE_FICTIVE,
  NOMBRE_LIGNES_PARCOURS_FICTIF,
  NOMBRE_LIGNES_SUIVI_FICTIF,
  NOMBRE_TACHES_FICTIVES,
  NOMBRE_PROJETS_VENDEURS_FICTIFS,
  NOMBRE_PROJETS_ACQUEREURS_FICTIFS,
  projetAcquereurFictif,
  projetVendeurFictif,
  tacheFictive,
  personneFictive,
  personnesFictives,
  telephoneFictif,
  type JeuFictif,
} from './donnees-fictives'
import {
  brouillonActiviteVide,
  estTypeActivite,
  preparerActivite,
} from '../features/activites/activites'
import { bienEssai } from '../features/biens/bien-essai'
import {
  brouillonBienDepuis,
  CATEGORIES_BIEN,
  preparerBien,
  TYPES_BIEN,
} from '../features/biens/biens'
import { blocDeTache } from '../features/aujourdhui/journee'
import { CATEGORIES_TACHE, brouillonTacheVide, preparerTache } from '../features/taches/taches'
import { trancheDe } from '../features/taches/echeances'
import { fauxClient, fauxClientTables } from './faux-client'

describe('personnes fictives', () => {
  it('sont clairement fausses : téléphone réservé, courriel en .invalid, ville inexistante', () => {
    for (const personne of personnesFictives(200)) {
      expect(personne.telephone).toMatch(/^06 39 98 \d{2} \d{2}$/)
      expect(personne.courriel).toMatch(/^[a-z]+\.[a-z]+\d+@exemple\.invalid$/)
      expect(personne.codePostal).toBe('00000')
      expect(personne.ville).toBe('Villefictive')
      expect(personne.adresse).toMatch(/^[1-9]\d? /)
    }
  })

  it('sont toujours les mêmes pour un même rang', () => {
    expect(personneFictive(3)).toEqual(personneFictive(3))
    expect(personneFictive(0)).toMatchObject({ prenom: 'Camille', nom: 'Fictif' })
  })

  it('ont des courriels tous différents', () => {
    const courriels = personnesFictives(200).map((personne) => personne.courriel)
    expect(new Set(courriels).size).toBe(200)
  })

  it('numérote les téléphones sur quatre chiffres', () => {
    expect(telephoneFictif(7)).toBe('06 39 98 00 07')
    expect(telephoneFictif(1234)).toBe('06 39 98 12 34')
  })
})

describe('insererDonneesFictives', () => {
  const jeu = (lignes: number): JeuFictif => ({
    libelle: 'Contacts',
    inserer: vi.fn(() => Promise.resolve({ ok: true as const, donnees: lignes })),
  })

  it('refuse sur le projet réel, sans rien envoyer', async () => {
    const { client, appels } = fauxClient({ data: null, error: null })
    const contacts = jeu(5)
    const bilan = await insererDonneesFictives(client, 'reel', [contacts])
    expect(bilan).toEqual({
      ok: false,
      message: 'Les données fictives ne peuvent être ajoutées que sur le projet de test.',
    })
    expect(contacts.inserer).not.toHaveBeenCalled()
    expect(appels).toEqual([])
  })

  it('insère tous les lots sur le projet de test et compte les lignes', async () => {
    const { client } = fauxClient({ data: null, error: null })
    const bilan = await insererDonneesFictives(client, 'test', [jeu(5), jeu(3)])
    expect(bilan).toEqual({ ok: true, lignes: 8 })
  })

  it('s’arrête au premier lot en échec et dit lequel', async () => {
    const { client } = fauxClient({ data: null, error: null })
    const enEchec: JeuFictif = {
      libelle: 'Biens',
      inserer: () =>
        Promise.resolve({
          ok: false as const,
          erreur: { genre: 'droits' as const, message: "Cette action n'est pas autorisée." },
        }),
    }
    const suivant = jeu(2)
    const bilan = await insererDonneesFictives(client, 'test', [enEchec, suivant])
    expect(bilan).toEqual({ ok: false, message: "Biens : Cette action n'est pas autorisée." })
    expect(suivant.inserer).not.toHaveBeenCalled()
  })
})

describe('contacts fictifs', () => {
  const contacts = Array.from({ length: NOMBRE_CONTACTS_FICTIFS }, (_, rang) => contactFictif(rang))

  it('sont clairement faux et marqués comme tels', () => {
    for (const contact of contacts) {
      expect(contact.telephones).toHaveLength(1)
      expect(contact.telephones?.[0]).toMatch(/^\+3363998\d{4}$/)
      expect(contact.courriels?.[0]).toMatch(/@exemple\.invalid$/)
      expect(contact.code_postal).toBe('00000')
      expect(contact.ville).toBe('Villefictive')
      expect(contact.etiquettes).toContain('fictif')
    }
  })

  it('respectent ce que la base accepte : un nom, des valeurs connues', () => {
    for (const contact of contacts) {
      if (contact.type === 'societe') expect(contact.raison_sociale).not.toBe('')
      else expect(contact.nom).not.toBe('')
      expect(['personne', 'societe']).toContain(contact.type)
      expect(['chaud', 'tiede', 'froid', 'veille']).toContain(contact.temperature)
      for (const role of contact.roles ?? []) {
        expect(['vendeur', 'acquereur', 'notaire', 'prescripteur', 'autre']).toContain(role)
      }
    }
  })

  it('couvrent les situations de consentement, avec une preuve pour chaque accord', () => {
    const personnes = contacts.filter((contact) => contact.type === 'personne')
    expect(personnes.some((c) => c.accord_appel === undefined)).toBe(true)
    expect(personnes.some((c) => c.accord_appel === 'oui')).toBe(true)
    expect(personnes.some((c) => c.accord_appel === 'non')).toBe(true)
    expect(personnes.some((c) => c.client_existant === true)).toBe(true)
    expect(personnes.some((c) => c.opposition_demarchage === true)).toBe(true)
    for (const contact of contacts) {
      if (contact.accord_appel !== 'oui') continue
      expect(contact.accord_appel_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(contact.accord_appel_preuve).not.toBe('')
    }
  })

  it('mélangent personnes et sociétés', () => {
    const types = new Set(contacts.map((contact) => contact.type))
    expect(types).toEqual(new Set(['personne', 'societe']))
  })

  it('font partie des lots insérés sur le projet de test', async () => {
    const { client, appels } = fauxClient({ data: { id: 'x' }, error: null })
    const bilan = await insererDonneesFictives(client, 'test')
    const attendues =
      NOMBRE_CONTACTS_FICTIFS +
      NOMBRE_BIENS_FICTIFS +
      NOMBRE_TACHES_FICTIVES +
      NOMBRE_ACTIVITES_FICTIVES +
      NOMBRE_LIGNES_JOURNEE_FICTIVE +
      NOMBRE_LIGNES_PARCOURS_FICTIF +
      NOMBRE_LIGNES_SUIVI_FICTIF +
      NOMBRE_ZONES_FICTIVES_OULLINS
    expect(bilan).toEqual({ ok: true, lignes: attendues })
    expect(appels.filter((appel) => appel[0] === 'insert')).toHaveLength(attendues)
  })
})

describe('biens fictifs', () => {
  const biens = Array.from({ length: NOMBRE_BIENS_FICTIFS }, (_, rang) => bienFictif(rang))

  it('sont clairement faux : ville inexistante, description qui le dit', () => {
    for (const bien of biens) {
      expect(bien.ville).toBe('Villefictive')
      expect(bien.code_postal).toBe('00000')
      expect(bien.description).toContain('fictif')
    }
  })

  it('couvrent tous les types de bien, principaux et secondaires', () => {
    expect(new Set(biens.map((bien) => bien.type))).toEqual(
      new Set(TYPES_BIEN.map((type) => type.valeur)),
    )
    expect(new Set(biens.map((bien) => bien.categorie).filter(Boolean))).toEqual(
      new Set(CATEGORIES_BIEN.map((categorie) => categorie.valeur)),
    )
  })

  it('ne remplissent que les champs de leur type', () => {
    // La position n'est pas un champ du formulaire : elle reste sur le bien (étape 3.7).
    const POSITION = ['latitude', 'longitude', 'position_source']
    for (const bien of biens) {
      const brouillon = brouillonBienDepuis(bienEssai(bien))
      const preparation = preparerBien(brouillon)
      const champs = Object.fromEntries(
        Object.entries(bien).filter(([cle]) => !POSITION.includes(cle)),
      )
      expect(preparation).toMatchObject({ ok: true, valeurs: champs })
    }
  })

  it('arrivent placés sur la carte, à des endroits distincts, sans passer par le service', () => {
    const positions = new Set(biens.map((bien) => `${bien.latitude},${bien.longitude}`))
    expect(positions.size).toBe(biens.length)
    for (const bien of biens) {
      expect(bien.position_source).toBe('manuelle')
      expect(bien.latitude).toBeCloseTo(46.8, 1)
      expect(bien.longitude).toBeCloseTo(1.7, 1)
    }
  })
})

describe('tâches fictives', () => {
  const liens = { contactId: 'c1', bienId: 'b1' }
  const taches = Array.from({ length: NOMBRE_TACHES_FICTIVES }, (_, rang) =>
    tacheFictive(rang, '2026-11-17', liens),
  )

  it('sont acceptées par les règles de saisie', () => {
    for (const tache of taches) {
      const resultat = preparerTache({
        ...brouillonTacheVide(tache.echeance),
        titre: tache.titre,
        heure: tache.heure ?? '',
        duree: tache.duree === null || tache.duree === undefined ? '' : String(tache.duree),
      })
      expect(resultat.ok).toBe(true)
      expect(tache.motif).toContain('fictive')
    }
  })

  it('couvrent les vues, un rendez-vous avec lieu et une récurrence', () => {
    const vues = new Set(taches.map((tache) => trancheDe(tache.echeance, '2026-11-17')))
    expect([...vues].sort()).toEqual(['aujourdhui', 'en_retard', 'plus_tard', 'semaine'])
    expect(taches.some((t) => t.heure !== undefined && t.lieu !== undefined)).toBe(true)
    const mensuelle = taches.find((t) => t.recurrence === 'mois')
    expect(mensuelle?.recurrence_ancre).toBe(mensuelle?.echeance)
    expect(
      taches.filter((t) => t.recurrence === undefined).every((t) => t.recurrence_ancre === null),
    ).toBe(true)
  })

  it('se lient au contact et au bien donnés', () => {
    expect(taches[0]).toMatchObject({ contact_id: 'c1', bien_id: null })
    expect(taches[3]).toMatchObject({ contact_id: 'c1', bien_id: 'b1' })
    expect(tacheFictive(0, '2026-11-17', { contactId: null, bienId: null }).contact_id).toBeNull()
  })
})

describe('activités fictives', () => {
  const liens = { contactId: 'c1', bienId: 'b1' }
  const activites = Array.from({ length: NOMBRE_ACTIVITES_FICTIVES }, (_, rang) =>
    activiteFictive(rang, '2026-11-17', liens),
  )

  it('sont acceptées par les règles de saisie, et jamais datées après aujourd’hui', () => {
    for (const activite of activites) {
      const date = activite.date_activite ?? ''
      const type = estTypeActivite(activite.type) ? activite.type : 'autre'
      const resultat = preparerActivite(
        {
          ...brouillonActiviteVide(type, { date, heure: activite.heure ?? '' }),
          compteRendu: activite.compte_rendu ?? '',
        },
        '2026-11-17',
      )
      expect(resultat.ok).toBe(true)
      expect(date <= '2026-11-17').toBe(true)
    }
  })

  it('sont clairement fictives', () => {
    for (const activite of activites) {
      if (activite.compte_rendu !== '') expect(activite.compte_rendu).toMatch(/fictif|fictive/i)
    }
  })

  it('lient une visite au contact et au bien, et le résultat seulement aux appels', () => {
    const visite = activites.find((activite) => activite.type === 'visite')
    expect(visite).toMatchObject({ contact_id: 'c1', bien_id: 'b1' })
    for (const activite of activites) {
      if (activite.type !== 'appel') expect(activite.resultat ?? null).toBeNull()
    }
    expect(activites.some((activite) => activite.contact_id === null)).toBe(true)
  })
})

describe('projets vendeurs fictifs', () => {
  const aujourdhui = '2026-11-17'
  const projets = Array.from({ length: NOMBRE_PROJETS_VENDEURS_FICTIFS }, (_, rang) =>
    projetVendeurFictif(rang, aujourdhui, { contactId: 'c', bienId: `b${rang}` }),
  )

  it('couvrent les quatre étapes en cours, avec ce que chaque étape exige', () => {
    expect(projets.map((projet) => projet.etape)).toEqual([
      'premier_contact',
      'decouverte',
      'estimation',
      'suivi',
    ])
    for (const projet of projets) {
      const exigences = exigencesEtape(projet.etape as EtapeVendeur).filter(
        (info) => info !== 'source',
      )
      for (const info of exigences) {
        const valeur = projet[info === 'motif_vente' ? 'motif_vente_choix' : info]
        expect(valeur === undefined || valeur === null || valeur === '').toBe(false)
      }
    }
  })

  it('sont datés dans le passé et ne gardent que des colonnes de la table', () => {
    for (const projet of projets) {
      expect(projet.etape_le !== undefined && projet.etape_le < aujourdhui).toBe(true)
      expect(Object.keys(projet)).not.toContain('jours')
      expect(Object.keys(projet)).not.toContain('contact')
    }
  })
})

describe('projets acquéreurs fictifs', () => {
  const aujourdhui = '2026-11-17'
  const projets = Array.from({ length: NOMBRE_PROJETS_ACQUEREURS_FICTIFS }, (_, rang) =>
    projetAcquereurFictif(rang, aujourdhui, {
      contactId: 'c',
      coAcquereurId: null,
      bienOrigineId: null,
    }),
  )

  it('sont créés au plus en sélection, avec ce que l’étape exige', () => {
    // Le projet « Visites » est créé en sélection : un bien lui est proposé avant d'y passer.
    expect(projets.map((projet) => projet.etape)).toEqual(['demande', 'selection', 'selection'])
    for (const projet of projets) {
      const exigences = exigencesEtapeAcquereur(projet.etape as EtapeAcquereur)
      for (const info of exigences) {
        if (info === 'biens_proposes') continue
        const valeur = projet[info]
        const vide =
          valeur === undefined || valeur === null || (Array.isArray(valeur) && valeur.length === 0)
        expect(vide).toBe(false)
      }
    }
  })

  it('ne gardent que des colonnes de la table, et une demande de portail a son heure', () => {
    for (const projet of projets) {
      expect(Object.keys(projet)).not.toContain('jours')
      expect(Object.keys(projet)).not.toContain('proposes')
      expect(projet.etape_le !== undefined && projet.etape_le <= aujourdhui).toBe(true)
    }
    expect(projets[0]?.recue_le).not.toBeNull()
  })
})

describe("cas d'essai « Aujourd'hui chargé »", () => {
  const aujourdhui = '2026-11-17'
  const contacts = contactsAujourdhuiCharge()
  const ids = contacts.map((_, rang) => `c${rang}`)
  const taches = tachesAujourdhuiCharge(aujourdhui, ids)
  const activites = activitesAujourdhuiCharge(aujourdhui, ids)

  /** Combien de tâches vont dans chaque bloc de l'écran, en retard et du jour. */
  function repartition(moment: 'en_retard' | 'du_jour') {
    const choisies = taches.filter((tache) =>
      moment === 'en_retard' ? tache.echeance < aujourdhui : tache.echeance === aujourdhui,
    )
    const compte = { agenda: 0, relances: 0, taches: 0 }
    for (const tache of choisies) {
      const bloc = blocDeTache(
        {
          echeance: tache.echeance,
          heure: tache.heure ?? null,
          categorie: tache.categorie ?? 'autre',
          etat: 'a_faire',
        },
        aujourdhui,
      )
      if (bloc !== null) compte[bloc] += 1
    }
    return { total: choisies.length, ...compte }
  }

  it('répartit 17 tâches en retard : 8 dans « À rappeler », 9 dans le bloc Tâches', () => {
    expect(repartition('en_retard')).toEqual({ total: 17, agenda: 0, relances: 8, taches: 9 })
  })

  it('répartit 5 tâches du jour : 1 dans l’agenda, 2 relances, 2 tâches', () => {
    expect(repartition('du_jour')).toEqual({ total: 5, agenda: 1, relances: 2, taches: 2 })
  })

  it('a des contacts fictifs aux rôles variés, tous d’accord pour être appelés', () => {
    expect(contacts.map((contact) => contact.roles)).toEqual([
      ['vendeur'],
      ['vendeur'],
      ['acquereur'],
      ['acquereur'],
      ['vendeur', 'acquereur'],
      [],
    ])
    for (const contact of contacts) {
      expect(contact.ville).toBe('Villefictive')
      expect(contact.courriels?.[0]).toMatch(/@exemple\.invalid$/)
      expect(contact.telephones?.[0]).toMatch(/^\+33639/)
      expect(contact.etiquettes).toContain('fictif')
      expect(contact.accord_appel).toBe('oui')
      expect(contact.accord_appel_preuve).not.toBe('')
    }
  })

  it('a des tâches acceptées par les règles de saisie, clairement fictives et liées', () => {
    const categories = CATEGORIES_TACHE.map((option) => option.valeur as string)
    for (const tache of taches) {
      const resultat = preparerTache({
        ...brouillonTacheVide(tache.echeance),
        titre: tache.titre,
        heure: tache.heure ?? '',
        duree: tache.duree === null || tache.duree === undefined ? '' : String(tache.duree),
      })
      expect(resultat.ok).toBe(true)
      expect(tache.titre).toContain('(fictif)')
      expect(categories).toContain(tache.categorie)
    }
    const relances = taches.filter((tache) => tache.categorie === 'relance')
    expect(relances.every((tache) => tache.contact_id !== null)).toBe(true)
  })

  it('donne un dernier échange à cinq contacts sur six, jamais daté après aujourd’hui', () => {
    expect(activites.map((activite) => activite.contact_id)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4'])
    for (const activite of activites) {
      const type = estTypeActivite(activite.type) ? activite.type : 'autre'
      const resultat = preparerActivite(
        {
          ...brouillonActiviteVide(type, {
            date: activite.date_activite ?? '',
            heure: activite.heure ?? '',
          }),
          compteRendu: activite.compte_rendu ?? '',
        },
        aujourdhui,
      )
      expect(resultat.ok).toBe(true)
      expect((activite.date_activite ?? '') <= aujourdhui).toBe(true)
      if (activite.type !== 'appel') expect(activite.resultat ?? null).toBeNull()
    }
  })

  it('n’est inséré que par son bouton, et seulement sur le projet de test', async () => {
    const { client, appels } = fauxClient({ data: { id: 'x' }, error: null })
    const bilan = await insererDonneesFictives(client, 'test', [JEU_AUJOURDHUI_CHARGE])
    expect(bilan).toEqual({ ok: true, lignes: NOMBRE_LIGNES_AUJOURDHUI_CHARGE })
    expect(appels.filter((appel) => appel[0] === 'insert')).toHaveLength(
      NOMBRE_LIGNES_AUJOURDHUI_CHARGE,
    )
    const reel = fauxClient({ data: { id: 'x' }, error: null })
    expect((await insererDonneesFictives(reel.client, 'reel', [JEU_AUJOURDHUI_CHARGE])).ok).toBe(
      false,
    )
    expect(reel.appels).toEqual([])
  })
})

describe('Lot « Parcours de projets »', () => {
  it('passe les étapes, perd et reprend le projet, change une réaction', async () => {
    const { client, appels } = fauxClient({ data: { id: 'x' }, error: null })
    const bilan = await insererDonneesFictives(client, 'test', [JEU_PARCOURS_PROJETS])
    expect(bilan).toEqual({ ok: true, lignes: NOMBRE_LIGNES_PARCOURS_FICTIF })
    const changements = appels
      .filter(([nom]) => nom === 'update')
      .map(([, valeurs]) => valeurs as Record<string, unknown>)
    expect(changements.flatMap(({ etape }) => (etape === undefined ? [] : [etape]))).toEqual([
      'estimation',
      'suivi',
    ])
    expect(appels.find(([nom]) => nom === 'rpc')?.slice(0, 2)).toEqual([
      'rpc',
      'sortir_projet_vendeur',
    ])
    expect(changements).toContainEqual({ etat: 'actif', motif_perte: null, motif_perte_detail: '' })
    expect(changements.flatMap(({ reaction }) => (reaction ? [reaction] : []))).toEqual(['refuse'])
  })
})

describe('Lot « Suivi des dossiers »', () => {
  it('repousse deux fois l’acte et une tâche, et note deux appels de pige identiques', async () => {
    const une = { data: { id: 'x' }, error: null }
    const { client, demandes } = fauxClientTables({
      contacts: une,
      biens: une,
      mandats: une,
      projets_acquereurs: une,
      activites: une,
      offres: une,
      offres_tours: une,
      accepter_offre: { data: [{ id: 'vente' }], error: null },
      transactions: une,
      taches: une,
      annonces_pige: une,
      pige_noter_appel: une,
    })
    const bilan = await insererDonneesFictives(client, 'test', [JEU_SUIVI_DOSSIERS])
    expect(bilan).toEqual({ ok: true, lignes: NOMBRE_LIGNES_SUIVI_FICTIF })
    const appels = demandes.flatMap((demande) => demande.appels)
    const crees = appels.filter(([nom]) => nom === 'insert')
    expect(crees).toHaveLength(NOMBRE_LIGNES_SUIVI_FICTIF)
    const changements = appels
      .filter(([nom]) => nom === 'update')
      .map(([, valeurs]) => valeurs as Record<string, unknown>)
    const dates = (colonne: string) =>
      changements.flatMap((valeurs) => (valeurs[colonne] ? [valeurs[colonne]] : []))
    expect(new Set(dates('acte_prevu_le')).size).toBe(3)
    expect(new Set(dates('echeance')).size).toBe(3)
    const appelsPige = appels.filter(
      ([nom, fonction]) => nom === 'rpc' && fonction === 'pige_noter_appel',
    )
    expect(appelsPige).toHaveLength(2)
    expect(appelsPige[0]).toEqual(appelsPige[1])
  })

  it('est dans la liste du bouton « Ajouter des données fictives »', () => {
    expect(JEUX_FICTIFS).toContain(JEU_SUIVI_DOSSIERS)
  })
})

describe("Lot « Zones d'Oullins »", () => {
  it('est dans la liste du bouton « Ajouter des données fictives »', () => {
    expect(JEUX_FICTIFS).toContain(JEU_ZONES_OULLINS)
  })

  it('compte 2 zones dessinées avec un contour et 8 rues', () => {
    expect(ZONES_FICTIVES_OULLINS.zones).toHaveLength(2)
    expect(ZONES_FICTIVES_OULLINS.rues).toHaveLength(8)
    expect(NOMBRE_ZONES_FICTIVES_OULLINS).toBe(10)
    for (const zone of ZONES_FICTIVES_OULLINS.zones) {
      expect(validerContour(zone.contour).ok).toBe(true)
    }
  })

  it('ne fait rien quand les zones fictives existent déjà', async () => {
    const requete = {
      select: () => requete,
      is: () => requete,
      eq: () => requete,
      then: (suite: (reponse: unknown) => unknown) =>
        Promise.resolve({ data: null, count: 2, error: null }).then(suite),
    }
    const client = { from: vi.fn(() => requete) }
    const resultat = await JEU_ZONES_OULLINS.inserer(client as never)
    expect(resultat).toEqual({ ok: true, donnees: 0 })
  })
})
