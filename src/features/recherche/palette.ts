import type { NomIcone } from '../../components/Icone'
import { ENTREES_NAVIGATION } from '../../lib/navigation'
import { formaterPrix } from '../../lib/nombres'
import { normaliserRecherche } from '../../lib/recherche'
import { statutAffiche, type Bien } from '../biens/biens'
import { libelleRole, libelleTemperature, type Contact } from '../contacts/contacts'
import { formaterTelephone } from '../contacts/telephone'

/**
 * La recherche ⌘K (étape H.3, maquette q04) : une seule fenêtre qui trouve un contact, un bien
 * ou une page. Ce fichier en tient la logique pure : les pages de « Aller à », les lignes de
 * détail des contacts et des biens, le déplacement aux flèches.
 */

/** Une page de « Aller à » : son adresse, son nom, et d'autres mots qui la trouvent. */
export type PageAllerA = {
  chemin: string
  libelle: string
  icone: NomIcone
  /** Autres mots qui la désignent (« finances » pour Commissions et frais). */
  motsCles?: string
}

/** Mots de plus pour quelques pages, dits comme on les cherche. */
const MOTS_CLES: Readonly<Record<string, string>> = {
  '/': 'accueil matin rappeler alertes',
  '/taches': 'agenda rendez-vous semaine',
  '/biens': 'mandats',
  '/projets': 'pipelines vendeurs acquereurs',
  '/ventes': 'transactions compromis notaire',
  '/tableau-de-bord': 'indicateurs statistiques',
  '/revue': 'vendredi semaine',
  '/finances': 'depenses frais trajets kilometres',
  '/formation': 'mon activite echeances',
  '/fiches-inactives': 'rgpd anonymiser',
}

/**
 * Les pages de « Aller à » : toutes celles de la navigation, Réglages compris, puis celles qui
 * n'y sont pas mais qu'on doit pouvoir trouver (Composants, hors navigation depuis H.2).
 */
export const PAGES_ALLER_A: readonly PageAllerA[] = [
  ...ENTREES_NAVIGATION.map((entree) => ({
    chemin: entree.chemin,
    libelle: entree.libelle,
    icone: entree.icone,
    motsCles: MOTS_CLES[entree.chemin],
  })),
  { chemin: '/revue/passees', libelle: 'Revues passées', icone: 'calendrier' },
  { chemin: '/reglages/automatisations', libelle: 'Automatisations', icone: 'reglages' },
  {
    chemin: '/reglages/modeles',
    libelle: 'Modèles de messages',
    icone: 'reglages',
    motsCles: 'sms courriel',
  },
  { chemin: '/reglages/apparence', libelle: 'Apparence', icone: 'reglages', motsCles: 'theme' },
  {
    chemin: '/reglages/agenda',
    libelle: 'Agenda du téléphone',
    icone: 'reglages',
    motsCles: 'calendrier abonnement',
  },
  {
    chemin: '/reglages/donnees',
    libelle: 'Export et sauvegarde',
    icone: 'reglages',
    motsCles: 'donnees exporter',
  },
  {
    chemin: '/composants',
    libelle: 'Composants de l’interface',
    icone: 'reglages',
    motsCles: 'design',
  },
]

/** Nombre de pages montrées dans « Aller à ». */
export const MAX_PAGES = 4

/**
 * Les pages dont le nom (ou un mot-clé) contient chaque mot tapé, sans accent ni majuscule :
 * « revue » trouve la Revue du vendredi, « frais » Commissions et frais. Une page dont le nom
 * commence par la saisie passe devant. Saisie vide : aucune page.
 */
export function pagesTrouvees(
  saisie: string,
  pages: readonly PageAllerA[] = PAGES_ALLER_A,
  max: number = MAX_PAGES,
): PageAllerA[] {
  const cherche = normaliserRecherche(saisie)
  if (cherche === '') return []
  const mots = cherche.split(' ')
  const trouvees = pages
    .map((page, rang) => {
      const nom = normaliserRecherche(page.libelle)
      const texte = `${nom} ${page.motsCles ?? ''}`
      if (!mots.every((mot) => texte.includes(mot))) return null
      return { page, rang, devant: nom.startsWith(cherche) ? 0 : 1 }
    })
    .filter((trouvee) => trouvee !== null)
  trouvees.sort((a, b) => a.devant - b.devant || a.rang - b.rang)
  return trouvees.slice(0, max).map((trouvee) => trouvee.page)
}

/**
 * Vrai si la saisie ressemble à un téléphone (« 06 12 », « +33 6 ») : on ne la cherche alors
 * pas dans les adresses des biens, où elle ne trouverait qu'un numéro de rue au hasard.
 */
export function estUnTelephone(saisie: string): boolean {
  const propre = saisie.trim()
  return /^[+(]*0|^\+/.test(propre) && /^[+\d\s.()/-]+$/.test(propre)
}

/** Seconde ligne d'un contact : premier téléphone, rôles et température, en minuscules. */
export function detailContact(
  contact: Pick<Contact, 'telephones' | 'roles' | 'temperature'>,
): string {
  const morceaux = [
    contact.telephones[0] === undefined ? null : formaterTelephone(contact.telephones[0]),
    contact.roles.length > 0
      ? contact.roles.map((role) => libelleRole(role).toLocaleLowerCase('fr')).join(', ')
      : null,
    libelleTemperature(contact.temperature)?.toLocaleLowerCase('fr') ?? null,
  ]
  return morceaux.filter((morceau) => morceau !== null && morceau !== '').join(' · ')
}

/** Seconde ligne d'un bien : son statut et son prix (« En mandat · 289 000 € »). */
export function detailBien(bien: Pick<Bien, 'statut' | 'prix'>): string {
  return [statutAffiche(bien.statut).libelle, bien.prix === null ? null : formaterPrix(bien.prix)]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/**
 * Le rang de la ligne choisie après une flèche : la suivante (`1`) ou la précédente (`-1`),
 * en repartant de l'autre bout. `-1` quand il n'y a aucune ligne.
 */
export function rangSuivant(rang: number, total: number, sens: 1 | -1): number {
  if (total <= 0) return -1
  if (rang < 0) return sens === 1 ? 0 : total - 1
  return (rang + sens + total) % total
}
