/**
 * Les anciennes adresses de l'application et leur nouvelle place (étape H.2, plan des
 * adresses de `docs/nouvelle-interface.md`). La page « Plus » et le préfixe `/plus`
 * disparaissent ; les fiches de projet et de vente quittent `/pipelines`. Les anciennes
 * adresses restent dans les favoris, l'historique et les liens déjà copiés : chacune mène à
 * sa nouvelle page, avec ses paramètres (`?vue=`, `?onglet=`, `?periode=`, `?annee=`,
 * `?champ=`).
 */

/** Anciennes adresses exactes qui changent de nom ou de page. */
const EXACTES: Readonly<Record<string, string>> = {
  '/plus': '/',
  // La liste des mandats est la vue Mandats de Biens (le fil d'Ariane « Mandats » y mène).
  '/plus/mandats': '/biens?vue=mandats',
  '/mandats': '/biens?vue=mandats',
  '/plus/prospection': '/carte',
  '/plus/activite': '/formation',
  '/pipelines': '/projets',
  '/pipelines/vendeurs': '/projets',
  '/pipelines/acquereurs': '/projets?onglet=acquereurs',
  '/pipelines/transactions': '/ventes',
}

/**
 * Préfixes remplacés, du plus long au plus court : le premier qui convient l'emporte. Un
 * préfixe ne vaut que pour un chemin entier ou suivi d'un « / » (`/plus/revue` ne touche
 * pas `/plus/revues`).
 */
const PREFIXES: readonly (readonly [string, string])[] = [
  ['/plus/prospection/zones', '/zones'],
  ['/plus/prospection/campagnes', '/campagnes'],
  ['/plus/prospection/pige', '/pige'],
  ['/plus/prospection/carte', '/carte'],
  ['/plus/tableau-de-bord', '/tableau-de-bord'],
  ['/plus/revue', '/revue'],
  ['/plus/objectifs', '/objectifs'],
  ['/plus/journal', '/journal'],
  ['/plus/fiches-inactives', '/fiches-inactives'],
  ['/plus/finances', '/finances'],
  ['/plus/mandats', '/mandats'],
  ['/plus/reglages', '/reglages'],
  ['/plus/apparence', '/reglages/apparence'],
  ['/plus/composants', '/composants'],
  ['/pipelines/vendeurs', '/projets/vendeurs'],
  ['/pipelines/acquereurs', '/projets/acquereurs'],
  ['/pipelines/transactions', '/ventes'],
]

/** Le chemin sans « / » final (sauf la racine). */
function cheminPropre(chemin: string): string {
  return chemin.replace(/\/+$/, '') || '/'
}

/** Le nouveau chemin d'une ancienne adresse (avec les paramètres qu'il impose) ; `null` si elle n'a pas changé. */
function nouveauChemin(chemin: string): string | null {
  const propre = cheminPropre(chemin)
  const exacte = EXACTES[propre]
  if (exacte !== undefined) return exacte
  for (const [ancien, nouveau] of PREFIXES) {
    if (propre === ancien) return nouveau
    if (propre.startsWith(`${ancien}/`)) return nouveau + propre.slice(ancien.length)
  }
  return null
}

/** Réunit deux chaînes de paramètres ; ceux de `imposes` gagnent. Rend « ?a=1&b=2 » ou « ». */
function fusionnerParametres(anciens: string, imposes: string): string {
  const resultat = new URLSearchParams(anciens)
  new URLSearchParams(imposes).forEach((valeur, cle) => resultat.set(cle, valeur))
  const texte = resultat.toString()
  return texte === '' ? '' : `?${texte}`
}

/**
 * La nouvelle adresse (chemin et paramètres) d'une ancienne adresse, ou `null` si l'adresse
 * n'a pas changé. Une ancienne adresse inconnue (`/plus/nimporte-quoi`) n'a pas de nouvelle
 * place : elle rend `null`, et la route de secours mène à Aujourd'hui. Les paramètres de
 * l'ancienne adresse sont gardés ; ceux que la nouvelle impose (`vue=mandats`) gagnent.
 *
 * `recherche` est la partie `?…` de l'adresse (avec ou sans « ? »).
 */
export function adresseRedirigee(chemin: string, recherche = ''): string | null {
  const nouveau = nouveauChemin(chemin)
  if (nouveau === null) return null
  const [base, imposes = ''] = nouveau.split('?')
  return `${base}${fusionnerParametres(recherche, imposes)}`
}
