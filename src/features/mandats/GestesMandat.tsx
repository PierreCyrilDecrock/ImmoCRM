import type { RepereMandat } from './regles-mandat'

const TEXTE_DU_TON: Record<RepereMandat['ton'], string> = {
  neutre: 'text-encre-douce',
  alerte: 'font-semibold text-alerte',
  danger: 'font-semibold text-danger',
}

/**
 * La troisième ligne : ce qui demande un geste, chaque repère dans sa couleur. Le point qui
 * les sépare reste collé au repère qui le précède : une ligne ne commence jamais par « · », et
 * un repère ne se coupe pas.
 */
export default function GestesMandat({ gestes }: { gestes: readonly RepereMandat[] }) {
  return (
    <span className="block">
      {gestes.map((geste, rang) => (
        <span key={geste.texte}>
          <span className={`whitespace-nowrap ${TEXTE_DU_TON[geste.ton]}`}>
            <span aria-hidden="true">{geste.texte}</span>
            <span className="sr-only">{geste.annonce}</span>
          </span>
          {rang < gestes.length - 1 && (
            <span aria-hidden="true" className="text-encre-douce">
              {'\u00a0· '}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}
