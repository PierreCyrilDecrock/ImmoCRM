/**
 * Fabrique des fichiers d'agenda au format standard iCalendar (.ics, RFC 5545), lus par
 * Calendrier (iPhone, Mac), Google Agenda et Outlook.
 *
 * Ce fichier sert à deux endroits, à l'identique :
 * - dans l'application : le bouton « Ajouter à mon agenda » d'un rendez-vous ;
 * - dans la fonction Supabase « agenda » (supabase/functions/agenda/ics.ts, copie exacte,
 *   vérifiée par un test) : le flux auquel le téléphone s'abonne.
 * Il n'importe donc rien : ni bibliothèque, ni autre fichier de l'application.
 *
 * Les heures de la base sont celles de Paris (heure affichée sur la montre). Le fichier les
 * écrit telles quelles, avec le fuseau « Europe/Paris » et ses règles de changement d'heure :
 * l'agenda place le rendez-vous à la bonne heure, l'hiver comme l'été.
 */

/** Durée donnée à un rendez-vous sans durée : la même que sur l'écran Aujourd'hui. */
export const DUREE_PAR_DEFAUT_AGENDA = 30

/** Fuseau des heures enregistrées dans la base. */
export const FUSEAU_AGENDA = 'Europe/Paris'

/** Libellés des catégories de tâche (les mêmes que dans l'application). */
export const LIBELLES_CATEGORIES_AGENDA: Record<string, string> = {
  relance: 'Relance',
  rendez_vous: 'Rendez-vous',
  visite: 'Visite',
  estimation: 'Estimation',
  administratif: 'Administratif',
  prospection: 'Prospection',
  autre: 'Autre',
}

/** Un rendez-vous tel qu'il part vers l'agenda : le strict nécessaire, rien de confidentiel. */
export type EvenementAgenda = {
  /** Identifiant de la tâche : l'agenda reconnaît ainsi un rendez-vous modifié. */
  id: string
  titre: string
  /** Catégorie de la tâche (`visite`, `rendez_vous`…). */
  categorie: string
  /** Jour, au format AAAA-MM-JJ. */
  date: string
  /** Heure de début à Paris, HH:MM (les secondes éventuelles sont ignorées). */
  heure: string
  /** Durée en minutes ; vide : durée par défaut. */
  duree: number | null
  /** Adresse du rendez-vous ; vide : aucune. */
  lieu: string
  /** Lien qui ouvre la fiche dans ImmoCRM ; vide : aucun. */
  lien: string | null
  /** Dernière modification dans ImmoCRM (date ISO) ; vide : inconnue. */
  modifieLe: string | null
}

export type OptionsCalendrier = {
  /** Nom de l'agenda, affiché par l'application d'agenda. */
  nom: string
  /** Moment de fabrication du fichier. */
  maintenant: Date
  /**
   * Flux d'abonnement (vrai) ou fichier à importer une fois (faux). Le flux conseille à
   * l'agenda de se relire toutes les heures.
   */
  flux: boolean
}

const RETOUR = '\r\n'

/** Longueur maximale d'une ligne, en octets, sans le retour à la ligne (RFC 5545, 3.1). */
const OCTETS_PAR_LIGNE = 75

/** Règles de l'heure de Paris : heure d'été du dernier dimanche de mars au dernier d'octobre. */
const FUSEAU_PARIS = [
  'BEGIN:VTIMEZONE',
  `TZID:${FUSEAU_AGENDA}`,
  `X-LIC-LOCATION:${FUSEAU_AGENDA}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
]

/** Protège un texte : barre oblique inverse, point-virgule, virgule et retours à la ligne. */
export function echapperTexteIcs(texte: string): string {
  return texte
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
}

/**
 * Plie une ligne trop longue : 75 octets au plus par ligne, la suite commençant par une
 * espace. Les caractères accentués (plusieurs octets) ne sont jamais coupés en deux.
 */
export function plierLigneIcs(ligne: string): string {
  const encodeur = new TextEncoder()
  const morceaux: string[] = []
  let courant = ''
  let octets = 0
  for (const caractere of ligne) {
    const taille = encodeur.encode(caractere).length
    // La première ligne a 75 octets ; les suivantes 74, après l'espace qui les ouvre.
    const limite = morceaux.length === 0 ? OCTETS_PAR_LIGNE : OCTETS_PAR_LIGNE - 1
    if (octets + taille > limite) {
      morceaux.push(courant)
      courant = ''
      octets = 0
    }
    courant += caractere
    octets += taille
  }
  morceaux.push(courant)
  return morceaux.join(`${RETOUR} `)
}

const deuxChiffres = (nombre: number) => String(nombre).padStart(2, '0')

/** Moment universel au format iCalendar : 20261210T143000Z. */
export function horodatageIcs(moment: Date): string {
  return (
    `${moment.getUTCFullYear()}${deuxChiffres(moment.getUTCMonth() + 1)}` +
    `${deuxChiffres(moment.getUTCDate())}T${deuxChiffres(moment.getUTCHours())}` +
    `${deuxChiffres(moment.getUTCMinutes())}${deuxChiffres(moment.getUTCSeconds())}Z`
  )
}

/**
 * Début et fin d'un rendez-vous, en heure de Paris au format iCalendar (20261210T143000),
 * ou `null` si la date ou l'heure est illisible. La fin est le début plus la durée, sur
 * l'horloge : un rendez-vous de 23 h 30 d'une heure finit le lendemain à 0 h 30.
 */
export function horairesIcs(
  date: string,
  heure: string,
  duree: number | null,
): { debut: string; fin: string } | null {
  const jour = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const horaire = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(heure)
  if (jour === null || horaire === null) return null
  const [annee, mois, quantieme] = [Number(jour[1]), Number(jour[2]), Number(jour[3])]
  const [heures, minutes] = [Number(horaire[1]), Number(horaire[2])]
  if (mois < 1 || mois > 12 || quantieme < 1 || quantieme > 31 || heures > 23 || minutes > 59) {
    return null
  }
  const minutesTotales =
    duree !== null && Number.isFinite(duree) && duree > 0
      ? Math.round(duree)
      : DUREE_PAR_DEFAUT_AGENDA
  // Calcul sur une horloge sans fuseau (UTC) : seules les valeurs affichées comptent.
  const debut = new Date(Date.UTC(annee, mois - 1, quantieme, heures, minutes))
  const fin = new Date(debut.getTime() + minutesTotales * 60_000)
  const local = (moment: Date) => horodatageIcs(moment).slice(0, -1)
  return { debut: local(debut), fin: local(fin) }
}

/** Numéro de version d'un rendez-vous : grandit à chaque modification dans ImmoCRM. */
function sequence(modifieLe: string | null): number {
  if (modifieLe === null) return 0
  const moment = Date.parse(modifieLe)
  if (Number.isNaN(moment)) return 0
  // Secondes depuis le 1er janvier 2026 : un entier qui tient sur 31 bits jusqu'en 2094.
  return Math.max(0, Math.floor((moment - Date.UTC(2026, 0, 1)) / 1000))
}

/** Le texte de la description : la catégorie, le lien vers la fiche et le sens unique. */
export function descriptionEvenement(evenement: Pick<EvenementAgenda, 'categorie' | 'lien'>) {
  const categorie = LIBELLES_CATEGORIES_AGENDA[evenement.categorie] ?? 'Rendez-vous'
  return [
    `${categorie} – ImmoCRM`,
    evenement.lien === null ? null : `Ouvrir la fiche : ${evenement.lien}`,
    'À modifier dans ImmoCRM : un changement fait dans l’agenda n’y remonte pas.',
  ]
    .filter((ligne): ligne is string => ligne !== null)
    .join('\n')
}

/** Les lignes d'un rendez-vous (VEVENT), ou aucune si sa date ou son heure est illisible. */
function lignesEvenement(evenement: EvenementAgenda, maintenant: Date): string[] {
  const horaires = horairesIcs(evenement.date, evenement.heure, evenement.duree)
  if (horaires === null) return []
  const titre = evenement.titre.trim() === '' ? 'Rendez-vous' : evenement.titre.trim()
  const lieu = evenement.lieu.trim()
  const modifie = evenement.modifieLe === null ? NaN : Date.parse(evenement.modifieLe)
  return [
    'BEGIN:VEVENT',
    `UID:${evenement.id}@immocrm`,
    `DTSTAMP:${horodatageIcs(maintenant)}`,
    ...(Number.isNaN(modifie) ? [] : [`LAST-MODIFIED:${horodatageIcs(new Date(modifie))}`]),
    `SEQUENCE:${sequence(evenement.modifieLe)}`,
    `DTSTART;TZID=${FUSEAU_AGENDA}:${horaires.debut}`,
    `DTEND;TZID=${FUSEAU_AGENDA}:${horaires.fin}`,
    `SUMMARY:${echapperTexteIcs(titre)}`,
    ...(lieu === '' ? [] : [`LOCATION:${echapperTexteIcs(lieu)}`]),
    `DESCRIPTION:${echapperTexteIcs(descriptionEvenement(evenement))}`,
    ...(evenement.lien === null ? [] : [`URL:${evenement.lien}`]),
    `CATEGORIES:${echapperTexteIcs(LIBELLES_CATEGORIES_AGENDA[evenement.categorie] ?? 'Rendez-vous')}`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'END:VEVENT',
  ]
}

/**
 * Le fichier d'agenda complet : en-tête, fuseau de Paris, puis chaque rendez-vous lisible.
 * Lignes terminées par CR LF et pliées à 75 octets, comme le veut la norme.
 */
export function calendrierIcs(evenements: readonly EvenementAgenda[], options: OptionsCalendrier) {
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ImmoCRM//Agenda//FR',
    'CALSCALE:GREGORIAN',
    `METHOD:PUBLISH`,
    `X-WR-CALNAME:${echapperTexteIcs(options.nom)}`,
    `X-WR-TIMEZONE:${FUSEAU_AGENDA}`,
    ...(options.flux ? ['REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'] : []),
    ...FUSEAU_PARIS,
    ...evenements.flatMap((evenement) => lignesEvenement(evenement, options.maintenant)),
    'END:VCALENDAR',
  ]
  return lignes.map(plierLigneIcs).join(RETOUR) + RETOUR
}
