// Fonction Supabase « rappel-matin » (Edge Function, Deno) : envoie le courriel du matin
// (étape 4.6), le résumé de l'écran Aujourd'hui, sans ouvrir l'application.
//
// Qui l'appelle : la tâche planifiée de la base (pg_cron, toutes les 5 minutes), quand l'heure
// choisie est venue ou qu'un essai est demandé. Elle reçoit un seul jeton, tiré au hasard par
// la base, à usage unique et valable 10 minutes ; elle l'échange contre le résumé
// (`preparer_rappel_matin`, réservée au rôle service_role), envoie le courriel, puis note le
// résultat (`noter_rappel_matin`). Un jeton inconnu, expiré ou déjà servi ne donne rien.
// La fonction se déploie donc sans vérification de session (verify_jwt désactivé) : la base
// n'en a pas à lui présenter, et le jeton est la protection.
//
// Secrets : la clé qui lui permet d'appeler la base lui est fournie par Supabase. La clé du
// service d'envoi (RESEND_API_KEY) se range dans les secrets des fonctions Supabase, jamais
// dans le dépôt ; RAPPEL_EXPEDITEUR (facultatif) change l'adresse d'expédition. Guide :
// docs/rappel-matin.md.
//
// courriel.ts est la copie exacte de src/features/rappels/courriel-matin.ts (vérifiée par
// un test). Déploiement : par le connecteur Supabase (voir .claude/skills/supabase/SKILL.md).

import { courrielMatin, type ResumeMatin } from './courriel.ts'

type Resume = ResumeMatin & { destinataire: string }

const EXPEDITEUR_PAR_DEFAUT = 'ImmoCRM <onboarding@resend.dev>'

function reponse(message: string, statut: number): Response {
  return new Response(message, {
    status: statut,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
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

/** Appelle une fonction de la base avec la clé du serveur. */
async function rpc(nom: string, corps: Record<string, unknown>): Promise<unknown> {
  const url = Deno.env.get('SUPABASE_URL')
  const cle = cleServeur()
  if (!url || !cle) throw new Error('configuration')
  // Clé récente (sb_secret_…) : en-tête apikey seul. Ancienne clé (jeton JWT) : les deux.
  const entetes: Record<string, string> = { apikey: cle, 'Content-Type': 'application/json' }
  if (!cle.startsWith('sb_')) entetes.Authorization = `Bearer ${cle}`
  const resultat = await fetch(`${url}/rest/v1/rpc/${nom}`, {
    method: 'POST',
    headers: entetes,
    body: JSON.stringify(corps),
  })
  if (!resultat.ok) throw new Error(`base ${resultat.status}`)
  return await resultat.json()
}

/** Envoie le courriel par Resend. Renvoie l'explication d'un échec, ou '' s'il est parti. */
async function envoyer(resume: Resume): Promise<string> {
  const cle = Deno.env.get('RESEND_API_KEY')
  if (!cle) {
    return 'Clé du service d’envoi absente : ajoutez le secret RESEND_API_KEY dans Supabase (Edge Functions, Secrets). Voir le guide du rappel du matin.'
  }
  const courriel = courrielMatin(resume)
  try {
    const resultat = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('RAPPEL_EXPEDITEUR') || EXPEDITEUR_PAR_DEFAUT,
        to: [resume.destinataire],
        subject: courriel.objet,
        text: courriel.texte,
        html: courriel.html,
      }),
    })
    if (resultat.ok) return ''
    let detail = ''
    try {
      const corps = (await resultat.json()) as { message?: unknown }
      if (typeof corps.message === 'string') detail = ` Réponse du service : ${corps.message}`
    } catch {
      // Réponse illisible : le code suffit.
    }
    if (resultat.status === 401 || resultat.status === 403) {
      return `Le service d’envoi a refusé le courriel (code ${resultat.status}) : vérifiez la clé RESEND_API_KEY et l’adresse d’expédition.${detail}`.slice(
        0,
        500,
      )
    }
    return `Le service d’envoi a répondu par une erreur (code ${resultat.status}).${detail}`.slice(
      0,
      500,
    )
  } catch {
    return 'Le service d’envoi est injoignable pour le moment.'
  }
}

Deno.serve(async (requete: Request) => {
  if (requete.method !== 'POST') return reponse('Méthode non prise en charge.', 405)

  let jeton: string
  try {
    const corps = (await requete.json()) as { jeton?: unknown }
    jeton = typeof corps.jeton === 'string' ? corps.jeton : ''
  } catch {
    return reponse('Demande illisible.', 400)
  }
  if (!/^[0-9a-f]{64}$/.test(jeton)) return reponse('Jeton inconnu.', 404)

  let resume: Resume | null
  try {
    resume = (await rpc('preparer_rappel_matin', { p_jeton: jeton })) as Resume | null
  } catch {
    return reponse('Rappel indisponible pour le moment.', 503)
  }
  // Jeton inconnu, expiré ou déjà servi : rien, sans dire pourquoi.
  if (resume === null) return reponse('Jeton inconnu.', 404)

  const erreur = await envoyer(resume)
  try {
    await rpc('noter_rappel_matin', { p_jeton: jeton, p_erreur: erreur })
  } catch {
    // Le résultat n'a pas pu être noté : Réglages garde le message « n'a pas répondu ».
  }
  return erreur === '' ? reponse('Courriel envoyé.', 200) : reponse(erreur, 502)
})
