import type { SupabaseClient } from '@supabase/supabase-js'

/** Réponse simulée de Supabase, ou `'panne'` pour simuler une requête qui échoue net. */
export type ReponseSimulee =
  | {
      data: unknown
      error: { code?: string; message?: string } | null
      status?: number
      /** Nombre total de lignes, quand la requête le demande. */
      count?: number | null
    }
  | 'panne'

/**
 * Faux client Supabase pour les tests : il note chaque appel (`['from', 'reglages']`,
 * `['eq', 'id', '…']`…) et répond toujours la même chose, sans rien envoyer sur le réseau.
 */
export function fauxClient(reponse: ReponseSimulee) {
  const appels: unknown[][] = []
  const chaine: object = new Proxy(
    {},
    {
      get(_cible, nom) {
        if (nom === 'then') {
          return (suite: (valeur: unknown) => unknown, echec?: (raison: unknown) => unknown) =>
            reponse === 'panne'
              ? Promise.reject(new TypeError('Failed to fetch')).then(suite, echec)
              : Promise.resolve(reponse).then(suite, echec)
        }
        // `client.storage` est un objet, pas une fonction : la chaîne continue.
        if (nom === 'storage') return chaine
        return (...arguments_: unknown[]) => {
          appels.push([String(nom), ...arguments_])
          return chaine
        }
      },
    },
  )
  return { client: chaine as SupabaseClient, appels }
}

/** Faux client dont les réponses se suivent : la première demande reçoit la première, etc. */
export function fauxClientSuite(reponses: readonly ReponseSimulee[]) {
  const appels: unknown[][] = []
  let rang = 0
  const chaine: object = new Proxy(
    {},
    {
      get(_cible, nom) {
        if (nom === 'then') {
          return (suite: (valeur: unknown) => unknown, echec?: (raison: unknown) => unknown) => {
            const reponse = reponses[Math.min(rang++, reponses.length - 1)]
            return reponse === 'panne' || reponse === undefined
              ? Promise.reject(new TypeError('Failed to fetch')).then(suite, echec)
              : Promise.resolve(reponse).then(suite, echec)
          }
        }
        return (...arguments_: unknown[]) => {
          appels.push([String(nom), ...arguments_])
          return chaine
        }
      },
    },
  )
  return { client: chaine as SupabaseClient, appels }
}

/**
 * Faux client qui répond selon la table (`from`) ou la fonction (`rpc`) demandée. Plusieurs
 * réponses pour une même cible se suivent, la dernière se répète. `demandes` garde, demande
 * par demande, la cible et les appels enchaînés.
 */
export function fauxClientTables(
  reponses: Record<string, ReponseSimulee | readonly ReponseSimulee[]>,
) {
  const demandes: { cible: string; appels: unknown[][] }[] = []
  const rangs = new Map<string, number>()

  function repondre(cible: string): Promise<unknown> {
    const prevues = [reponses[cible] ?? []].flat() as ReponseSimulee[]
    const rang = rangs.get(cible) ?? 0
    rangs.set(cible, rang + 1)
    const reponse = prevues[Math.min(rang, prevues.length - 1)]
    if (reponse === undefined) return Promise.reject(new Error(`Demande imprévue : ${cible}`))
    return reponse === 'panne'
      ? Promise.reject(new TypeError('Failed to fetch'))
      : Promise.resolve(reponse)
  }

  function demander(cible: string, premier: unknown[]): object {
    const demande = { cible, appels: [premier] }
    demandes.push(demande)
    const chaine: object = new Proxy(
      {},
      {
        get(_cible, nom) {
          if (nom === 'then') {
            return (suite: (valeur: unknown) => unknown, echec?: (raison: unknown) => unknown) =>
              repondre(cible).then(suite, echec)
          }
          return (...arguments_: unknown[]) => {
            demande.appels.push([String(nom), ...arguments_])
            return chaine
          }
        },
      },
    )
    return chaine
  }

  const client = {
    from: (table: string) => demander(table, ['from', table]),
    rpc: (fonction: string, parametres: unknown) =>
      demander(fonction, ['rpc', fonction, parametres]),
  }
  return { client: client as unknown as SupabaseClient, demandes }
}
