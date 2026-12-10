// Fonction Supabase « agenda » (Edge Function, Deno) : le flux d'agenda auquel le téléphone
// s'abonne (étape 2.9). Sens unique : du CRM vers l'agenda.
//
// Adresse : https://<projet>.supabase.co/functions/v1/agenda/<jeton>.ics
// Le jeton (64 caractères, tiré au hasard par la base, régénérable dans Réglages) est la
// seule protection : un agenda qui s'abonne ne sait envoyer aucun autre identifiant. La
// fonction se déploie donc sans vérification de session (verify_jwt désactivé).
//
// Elle ne contient aucun secret : la clé qui lui permet d'appeler la base (`flux_agenda`,
// réservée au rôle service_role) lui est fournie par Supabase dans ses variables
// d'environnement, jamais écrite dans le dépôt. Le flux ne contient que le strict
// nécessaire : ni motif, ni téléphone, ni courriel, ni note.
//
// ics.ts est la copie exacte de src/features/agenda/ics.ts (vérifiée par un test).
// Déploiement : par le connecteur Supabase (voir .claude/skills/supabase/SKILL.md).

import { calendrierIcs, type EvenementAgenda } from './ics.ts'

type RendezVousFlux = {
  id: string
  titre: string
  categorie: string
  echeance: string
  heure: string
  duree: number | null
  lieu: string
  fiche: string | null
  updated_at: string
}

type ReponseFlux = { adresse_site: string; rendez_vous: RendezVousFlux[] } | null

const ENTETES_COMMUNS = {
  'Cache-Control': 'private, max-age=300',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
}

function texte(message: string, statut: number): Response {
  return new Response(message, {
    status: statut,
    headers: { ...ENTETES_COMMUNS, 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

/** La clé que Supabase fournit à la fonction : la clé secrète récente, sinon l'ancienne. */
function cleServeur(): string | null {
  const recentes = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (recentes) {
    try {
      const cles = JSON.parse(recentes) as Record<string, string>
      if (typeof cles.default === 'string' && cles.default !== '') return cles.default
    } catch {
      // Valeur illisible : on essaie l'ancienne clé.
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? null
}

/** Le jeton lu dans l'adresse : …/agenda/<jeton>.ics, ou …/agenda?jeton=<jeton>. */
function jetonDe(adresse: URL): string {
  const dernier =
    adresse.pathname
      .split('/')
      .filter((morceau) => morceau !== '')
      .pop() ?? ''
  const depuisChemin = dernier.replace(/\.ics$/i, '')
  return /^[0-9a-f]{64}$/.test(depuisChemin)
    ? depuisChemin
    : (adresse.searchParams.get('jeton') ?? '').trim()
}

function lienFiche(site: string, fiche: string | null): string | null {
  if (site === '') return null
  return `${site}#/${fiche ?? 'taches'}`
}

Deno.serve(async (requete: Request) => {
  if (requete.method !== 'GET' && requete.method !== 'HEAD') {
    return texte('Méthode non prise en charge.', 405)
  }

  const jeton = jetonDe(new URL(requete.url))
  if (!/^[0-9a-f]{64}$/.test(jeton)) return texte('Lien d’agenda inconnu.', 404)

  const url = Deno.env.get('SUPABASE_URL')
  const cle = cleServeur()
  if (!url || !cle) return texte('Agenda indisponible pour le moment.', 503)

  // Clé récente (sb_secret_…) : en-tête apikey seul. Ancienne clé (jeton JWT) : les deux.
  const entetes: Record<string, string> = { apikey: cle, 'Content-Type': 'application/json' }
  if (!cle.startsWith('sb_')) entetes.Authorization = `Bearer ${cle}`

  let flux: ReponseFlux
  try {
    const reponse = await fetch(`${url}/rest/v1/rpc/flux_agenda`, {
      method: 'POST',
      headers: entetes,
      body: JSON.stringify({ p_jeton: jeton }),
    })
    if (!reponse.ok) return texte('Agenda indisponible pour le moment.', 503)
    flux = (await reponse.json()) as ReponseFlux
  } catch {
    return texte('Agenda indisponible pour le moment.', 503)
  }

  // Jeton inconnu, régénéré ou flux coupé : rien, sans dire pourquoi.
  if (flux === null) return texte('Lien d’agenda inconnu.', 404)

  const evenements: EvenementAgenda[] = flux.rendez_vous.map((rdv) => ({
    id: rdv.id,
    titre: rdv.titre,
    categorie: rdv.categorie,
    date: rdv.echeance,
    heure: rdv.heure,
    duree: rdv.duree,
    lieu: rdv.lieu,
    lien: lienFiche(flux.adresse_site, rdv.fiche),
    modifieLe: rdv.updated_at,
  }))

  const corps = calendrierIcs(evenements, { nom: 'ImmoCRM', maintenant: new Date(), flux: true })
  return new Response(requete.method === 'HEAD' ? null : corps, {
    status: 200,
    headers: {
      ...ENTETES_COMMUNS,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="immocrm.ics"',
    },
  })
})
