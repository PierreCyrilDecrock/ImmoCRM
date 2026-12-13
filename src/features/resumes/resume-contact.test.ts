import { describe, expect, it } from 'vitest'
import { projetAcquereurEssai } from '../acquereurs/projet-acquereur-essai'
import { activiteEssai } from '../activites/activite-essai'
import type { ActiviteAffichee } from '../activites/activites'
import { bienEssai } from '../biens/bien-essai'
import { contactEssai } from '../contacts/contact-essai'
import type { DonneesContact } from '../contacts/export-contact'
import { tacheEssai } from '../taches/tache-essai'
import {
  bienSansAdresse,
  erreurReponse,
  lireLignesResume,
  MAX_ACTIVITES_DEMANDE,
  nettoyerReponse,
  preparerDemande,
  reperesCites,
  resumeAJour,
  sourcesDuResume,
} from './resume-contact'

const contact = contactEssai({
  id: 'c1',
  prenom: 'Camille',
  nom: 'Fictif',
  telephones: ['+33639980001'],
  courriels: ['camille.fictif@exemple.invalid'],
  adresse: "1 rue de l'Exemple",
  ville: 'Villefictive',
  roles: ['acquereur'],
  temperature: 'chaud',
  notes: 'Préfère être appelée le soir.',
})

const vide: DonneesContact = {
  contact,
  fichesFusionnees: [],
  appels: [],
  biens: [],
  taches: [],
  activites: [],
  projetsVendeurs: [],
  projetsAcquereurs: [],
  mandats: [],
  offres: [],
  ventes: [],
  resume: null,
}

function activite(id: string, jour: string, valeurs: Parameters<typeof activiteEssai>[0] = {}) {
  const ligne = activiteEssai({ id, date_activite: jour, contact_id: 'c1', ...valeurs })
  return { id, activite: ligne, contact, bien: null } satisfies ActiviteAffichee
}

describe('preparerDemande', () => {
  it('donne les consignes et le format des cinq lignes', () => {
    const { texte } = preparerDemande(vide, '2026-12-13')
    expect(texte).toContain('exactement cinq lignes')
    for (const libelle of ['Qui :', 'Projet :', 'Où on en est :', 'Promis :', 'À aborder :'])
      expect(texte).toContain(libelle)
    expect(texte).toContain('N’invente rien')
    expect(texte).toContain('Rien d’enregistré.')
    expect(texte).toContain('Nous sommes le 13 décembre 2026')
  })

  it('décrit la fiche sans téléphone, courriel ni adresse', () => {
    const { texte } = preparerDemande(vide, '2026-12-13')
    expect(texte).toContain('Nom : Camille Fictif')
    expect(texte).toContain('Commune : Villefictive')
    expect(texte).toContain('Préfère être appelée le soir.')
    expect(texte).not.toContain('0639980001')
    expect(texte).not.toContain('639980001')
    expect(texte).not.toContain('exemple.invalid')
    expect(texte).not.toContain("rue de l'Exemple")
  })

  it('dit simplement qu’une fiche presque vide n’a rien', () => {
    const { texte, activitesIds } = preparerDemande(vide, '2026-12-13')
    expect(texte).toContain('Aucune activité.')
    expect(texte).toMatch(/PROJETS, MANDATS, OFFRES ET VENTES EN COURS ===\nAucun\./)
    expect(texte).toMatch(/TÂCHES ET RENDEZ-VOUS À VENIR ===\nAucune\./)
    expect(activitesIds).toEqual([])
  })

  it('numérote les activités du journal, la plus récente d’abord, sans les retirées', () => {
    const { texte, activitesIds } = preparerDemande(
      {
        ...vide,
        activites: [
          activite('a-vieille', '2026-11-01', { compte_rendu: 'Premier appel fictif.' }),
          activite('a-recente', '2026-12-10', {
            type: 'appel',
            resultat: 'joint',
            compte_rendu: 'Promis : envoyer deux biens fictifs.',
          }),
          activite('a-retiree', '2026-12-11', { archived_at: '2026-12-12T08:00:00Z' }),
        ],
      },
      '2026-12-13',
    )
    expect(activitesIds).toEqual(['a-recente', 'a-vieille'])
    expect(texte).toMatch(/\[A1\] 10 décembre 2026.*envoyer deux biens fictifs/)
    expect(texte).toMatch(/\[A2\] 1(er)? novembre 2026.*Premier appel fictif/)
    expect(texte).not.toContain('[A3]')
  })

  it(`ne fournit que les ${MAX_ACTIVITES_DEMANDE} dernières activités, et le dit`, () => {
    const activites = Array.from({ length: MAX_ACTIVITES_DEMANDE + 5 }, (_, rang) =>
      activite(
        `a${rang}`,
        `2026-0${1 + Math.floor(rang / 28)}-${String(1 + (rang % 28)).padStart(2, '0')}`,
      ),
    )
    const { texte, activitesIds } = preparerDemande({ ...vide, activites }, '2026-12-13')
    expect(activitesIds).toHaveLength(MAX_ACTIVITES_DEMANDE)
    expect(texte).toContain(`LES ${MAX_ACTIVITES_DEMANDE} DERNIÈRES ACTIVITÉS SUR 45`)
  })

  it('ajoute le projet d’achat en cours et les tâches à faire, retards signalés', () => {
    const { texte } = preparerDemande(
      {
        ...vide,
        projetsAcquereurs: [
          {
            affiche: {
              id: 'pa1',
              projet: projetAcquereurEssai({ budget_max: 300000, secteurs: ['Centre fictif'] }),
              contact,
              coAcquereur: null,
              bienOrigine: null,
              prochaine: null,
              nbProposes: 0,
            },
            proposes: [],
          },
        ],
        taches: [
          {
            id: 't1',
            tache: tacheEssai({ titre: 'Envoyer la sélection', echeance: '2026-12-10' }),
            contact,
            bien: null,
          },
          {
            id: 't2',
            tache: tacheEssai({ titre: 'Tâche close', echeance: '2026-12-20', etat: 'faite' }),
            contact,
            bien: null,
          },
        ],
      },
      '2026-12-13',
    )
    expect(texte).toMatch(/- Achat — .*secteurs : Centre fictif/)
    expect(texte).toMatch(/10 décembre 2026 \(en retard\).*Envoyer la sélection/)
    expect(texte).not.toContain('Tâche close')
  })
})

describe('bienSansAdresse', () => {
  it('décrit le bien sans sa rue', () => {
    const bien = bienEssai({
      type: 'maison',
      categorie: 'ancien',
      pieces: 5,
      surface: 120,
      ville: 'Villefictive',
      adresse: '3 chemin Fictif',
    })
    expect(bienSansAdresse(bien)).toBe('Maison ancienne, 5 pièces, 120 m², à Villefictive')
  })
})

describe('resumeAJour', () => {
  const resume = { activites_nombre: 2, activites_maj_le: '2026-12-10T09:00:00.123456+00:00' }

  it('à jour tant que le journal n’a pas changé', () => {
    expect(resumeAJour(resume, { nombre: 2, majLe: '2026-12-10T09:00:00.123456+00:00' })).toBe(true)
  })

  it('dépassé dès qu’une activité est ajoutée', () => {
    expect(resumeAJour(resume, { nombre: 3, majLe: '2026-12-13T10:00:00+00:00' })).toBe(false)
  })

  it('dépassé quand une activité est modifiée ou retirée (même nombre)', () => {
    expect(resumeAJour(resume, { nombre: 2, majLe: '2026-12-13T10:00:00+00:00' })).toBe(false)
  })

  it('un résumé fait sur un journal vide est dépassé à la première activité', () => {
    const vierge = { activites_nombre: 0, activites_maj_le: null }
    expect(resumeAJour(vierge, { nombre: 0, majLe: null })).toBe(true)
    expect(resumeAJour(vierge, { nombre: 1, majLe: '2026-12-13T10:00:00+00:00' })).toBe(false)
  })
})

describe('lecture de la réponse', () => {
  const reponse = [
    '**Qui :** Camille Fictif, acquéreuse fictive [A2].',
    '- Projet : appartement, budget 300 000 € [A1].',
    '3. Où on en est : sélection en cours',
    'depuis le dernier appel [A1, A3].',
    'A aborder : confirmer la visite.',
    'Promis : envoyer deux biens [A1].',
  ].join('\n')

  it('nettoie le gras et les blocs de code', () => {
    expect(nettoyerReponse('```\n**Qui :** x\n```')).toBe('Qui : x')
    expect(nettoyerReponse('   \n ')).toBeNull()
  })

  it('reconnaît les cinq lignes malgré puces, numéros, accents et retours à la ligne', () => {
    const lignes = lireLignesResume(nettoyerReponse(reponse) ?? '')
    expect(lignes.map((l) => l.cle)).toEqual(['qui', 'projet', 'etat', 'aborder', 'promis'])
    expect(lignes[2]?.texte).toBe('sélection en cours depuis le dernier appel [A1, A3].')
    expect(lignes[3]?.libelle).toBe('À aborder')
  })

  it('rend un texte sans libellé tel quel', () => {
    expect(lireLignesResume('Un résumé libre.')).toEqual([])
  })

  it('relève les repères cités, sans doublon', () => {
    expect(reperesCites(reponse)).toEqual([2, 1, 3])
  })

  it('renvoie aux activités citées, ou à toutes si aucune ne l’est', () => {
    expect(sourcesDuResume(reponse, ['x', 'y', 'z'])).toEqual([
      { repere: 1, id: 'x' },
      { repere: 2, id: 'y' },
      { repere: 3, id: 'z' },
    ])
    expect(sourcesDuResume('Qui : [A9] [A2]', ['x', 'y'])).toEqual([{ repere: 2, id: 'y' }])
    expect(sourcesDuResume('Qui : rien', ['x', 'y'])).toHaveLength(2)
  })

  it('refuse une réponse vide ou trop longue', () => {
    expect(erreurReponse('  ')).toBe("Collez ici la réponse de l'IA.")
    expect(erreurReponse('x'.repeat(4001))).toContain('trop longue')
    expect(erreurReponse('Qui : x')).toBeNull()
  })
})
