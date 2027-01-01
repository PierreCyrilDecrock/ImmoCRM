import type { PeriodeFrise } from '../../components/FriseVie'
import { ETAPES_ACQUEREUR } from '../acquereurs/pipeline-acquereur'
import { ETAPES_VENDEUR } from '../projets/pipeline-vendeur'
import type { PeriodeVie } from './vie'

/** Un projet perdu ou mis de côté : rayé, pour se lire sans la couleur. */
const HACHURE =
  'bg-encre-douce/50 bg-[repeating-linear-gradient(135deg,transparent_0_3px,var(--surface)_3px_5px)]'

/** Les statuts d'un bien, aux couleurs qu'ils ont déjà sur la carte du secteur. */
const STATUTS: Record<string, string> = {
  repere: 'bg-carte-contacte',
  en_estimation: 'bg-carte-estimation',
  en_veille: 'bg-carte-veille',
  en_mandat: 'bg-carte-mandat',
  sous_offre: 'bg-alerte',
  vendu: 'bg-carte-vendu',
  retire: 'bg-carte-retire',
}

/** Les étapes d'un projet, de plus en plus soutenues à mesure qu'il avance. */
const TEINTES = ['bg-accent/30', 'bg-accent/50', 'bg-accent/75', 'bg-accent', 'bg-accent']

function couleur({ genre, valeur }: PeriodeVie): string {
  if (genre === 'pause') return HACHURE
  if (genre === 'statut') return STATUTS[valeur] ?? 'bg-carte-retire'
  const rang = Math.max(
    ETAPES_VENDEUR.findIndex((etape) => etape.valeur === valeur),
    ETAPES_ACQUEREUR.findIndex((etape) => etape.valeur === valeur),
  )
  return TEINTES[rang] ?? 'bg-accent'
}

/** Les périodes d'une vie, prêtes pour `FriseVie`. */
export const periodesFrise = (periodes: readonly PeriodeVie[]): PeriodeFrise[] =>
  periodes.map((periode) => ({ ...periode, couleur: couleur(periode) }))
