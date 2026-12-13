/**
 * Le courriel du rappel du matin (étape 4.6) : le résumé de l'écran Aujourd'hui, envoyé
 * chaque matin à l'heure choisie sans ouvrir l'application.
 *
 * Il ne contient volontairement aucun détail confidentiel : ni nom, ni titre de tâche, ni
 * adresse, ni coordonnée. Seulement des heures, des catégories et des nombres, et un lien
 * vers l'application. Une messagerie lue par d'autres, ou piratée, n'apprend donc rien des
 * clients.
 *
 * Ce fichier sert à deux endroits, à l'identique :
 * - dans l'application : l'aperçu du courriel, dans Réglages ;
 * - dans la fonction Supabase « rappel-matin » (supabase/functions/rappel-matin/courriel.ts,
 *   copie exacte, vérifiée par un test) : l'envoi lui-même.
 * Il n'importe donc rien : ni bibliothèque, ni autre fichier de l'application.
 */

/** Un rendez-vous du jour, tel que la base le donne : ni titre, ni lieu, ni personne. */
export type RendezVousMatin = {
  /** « HH:MM », heure de Paris. */
  heure: string
  categorie: string
  duree: number | null
}

/** Le résumé du matin, tel que le renvoie la fonction de la base `preparer_rappel_matin`. */
export type ResumeMatin = {
  /** Jour du résumé, « AAAA-MM-JJ ». */
  jour: string
  /** Un essai demandé depuis Réglages (l'objet le dit). */
  essai: boolean
  /** Adresse publique du site ; vide : pas de lien. */
  adresse_site: string
  rendez_vous: RendezVousMatin[]
  relances: number
  taches: number
  alertes_urgentes: number
}

export type CourrielMatin = { objet: string; texte: string; html: string }

/** Libellés des catégories de tâche (les mêmes que dans l'application). */
export const LIBELLES_CATEGORIES_MATIN: Record<string, string> = {
  relance: 'Relance',
  rendez_vous: 'Rendez-vous',
  visite: 'Visite',
  estimation: 'Estimation',
  administratif: 'Administratif',
  prospection: 'Prospection',
  autre: 'Autre',
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]

/** « samedi 13 décembre » ; la date telle quelle si elle est illisible. */
export function jourLisible(jour: string): string {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jour)
  if (morceaux === null) return jour
  const [annee, mois, quantieme] = [Number(morceaux[1]), Number(morceaux[2]), Number(morceaux[3])]
  const date = new Date(Date.UTC(annee, mois - 1, quantieme))
  const nomJour = JOURS[date.getUTCDay()] ?? ''
  const nomMois = MOIS[mois - 1] ?? ''
  return `${nomJour} ${quantieme === 1 ? '1er' : quantieme} ${nomMois}`
}

/** « 9 h 30 », « 14 h » ; l'heure telle quelle si elle est illisible. */
export function heureLisible(heure: string): string {
  const morceaux = /^(\d{1,2}):(\d{2})/.exec(heure)
  if (morceaux === null) return heure
  const minutes = morceaux[2] === '00' ? '' : ` ${morceaux[2]}`
  return `${Number(morceaux[1])} h${minutes}`
}

/** « 1 relance », « 3 relances ». */
export function compter(nombre: number, singulier: string, pluriel: string): string {
  return `${nombre} ${nombre === 1 ? singulier : pluriel}`
}

/** Le lien qui ouvre l'écran Aujourd'hui ; vide si l'adresse du site est inconnue. */
export function lienApplication(adresseSite: string): string {
  const adresse = adresseSite.trim()
  if (!/^https?:\/\/\S+$/.test(adresse)) return ''
  return `${adresse.replace(/\/+$/, '')}/#/`
}

/** Un rendez-vous : « 9 h 30 · Visite (45 min) ». */
export function ligneRendezVous(rdv: RendezVousMatin): string {
  const categorie = LIBELLES_CATEGORIES_MATIN[rdv.categorie] ?? 'Rendez-vous'
  const duree = rdv.duree !== null && rdv.duree > 0 ? ` (${rdv.duree} min)` : ''
  return `${heureLisible(rdv.heure)} · ${categorie}${duree}`
}

/** L'objet : le jour et ce qui compte le plus, en une ligne. */
export function objetCourriel(resume: ResumeMatin): string {
  const morceaux: string[] = []
  if (resume.rendez_vous.length > 0) {
    morceaux.push(compter(resume.rendez_vous.length, 'rendez-vous', 'rendez-vous'))
  }
  if (resume.relances > 0) morceaux.push(compter(resume.relances, 'relance', 'relances'))
  if (resume.alertes_urgentes > 0) {
    morceaux.push(compter(resume.alertes_urgentes, 'alerte urgente', 'alertes urgentes'))
  }
  const contenu = morceaux.length > 0 ? morceaux.join(', ') : 'rien d’urgent'
  return `${resume.essai ? '[Essai] ' : ''}Votre journée du ${jourLisible(resume.jour)} : ${contenu}`
}

function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Les lignes du résumé, communes au texte brut et à la version mise en forme. */
export function lignesResume(resume: ResumeMatin): { titre: string; detail: string[] }[] {
  const rdv = resume.rendez_vous
  return [
    {
      titre: `Rendez-vous : ${rdv.length === 0 ? 'aucun aujourd’hui' : rdv.length}`,
      detail: rdv.map(ligneRendezVous),
    },
    { titre: `Relances à faire : ${resume.relances}`, detail: [] },
    { titre: `Autres tâches : ${resume.taches}`, detail: [] },
    {
      titre: `Alertes urgentes : ${resume.alertes_urgentes}`,
      detail:
        resume.alertes_urgentes > 0 ? ['Une échéance est dépassée : à regarder en premier.'] : [],
    },
  ]
}

const DISCRETION =
  'Ce courriel ne contient volontairement aucun nom ni aucune coordonnée : tout est dans l’application.'
const DESABONNEMENT = 'Pour le couper ou changer l’heure : Réglages, « Rappel du matin ».'

/** Le courriel complet : objet, texte brut et version mise en forme. */
export function courrielMatin(resume: ResumeMatin): CourrielMatin {
  const lien = lienApplication(resume.adresse_site)
  const lignes = lignesResume(resume)
  const entete = resume.essai
    ? 'Ceci est un essai du rappel du matin. Voici votre journée :'
    : 'Bonjour, voici votre journée :'

  const texte = [
    entete,
    '',
    ...lignes.flatMap((ligne) => [`• ${ligne.titre}`, ...ligne.detail.map((d) => `    ${d}`)]),
    '',
    ...(lien === '' ? [] : [`Ouvrir ImmoCRM : ${lien}`, '']),
    DISCRETION,
    DESABONNEMENT,
  ].join('\n')

  const blocs = lignes
    .map((ligne) => {
      const detail =
        ligne.detail.length === 0
          ? ''
          : `<ul style="margin:4px 0 0 0;padding-left:20px;color:#4b5563">${ligne.detail
              .map((d) => `<li>${echapperHtml(d)}</li>`)
              .join('')}</ul>`
      return `<li style="margin:0 0 10px 0"><strong>${echapperHtml(ligne.titre)}</strong>${detail}</li>`
    })
    .join('')
  const bouton =
    lien === ''
      ? ''
      : `<p style="margin:20px 0"><a href="${echapperHtml(lien)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Ouvrir ImmoCRM</a></p>`
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.5;color:#111827;background:#ffffff"><p style="margin:0 0 16px 0">${echapperHtml(entete)}</p><ul style="margin:0;padding-left:20px">${blocs}</ul>${bouton}<p style="margin:16px 0 0 0;font-size:13px;color:#6b7280">${echapperHtml(DISCRETION)}<br>${echapperHtml(DESABONNEMENT)}</p></body></html>`

  return { objet: objetCourriel(resume), texte, html }
}
