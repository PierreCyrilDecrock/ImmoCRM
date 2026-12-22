import Icone from './Icone'

type Props = {
  /** Le nom de chaque étape, dans l'ordre. */
  etapes: readonly string[]
  /** L'étape affichée, comptée à partir de 1. */
  etape: number
}

/**
 * Où l'on en est d'une fenêtre en plusieurs étapes : « ✓ Qui et quoi — 2 Ce qui s'est dit —
 * 3 Et ensuite » (maquettes s01 à s05). L'étape en cours est en bleu, celles déjà passées
 * portent une coche verte. Au téléphone, seul le nom de l'étape en cours reste écrit.
 */
export default function EtapesFenetre({ etapes, etape }: Props) {
  return (
    <ol className="flex items-center gap-2" aria-label={`Étape ${etape} sur ${etapes.length}`}>
      {etapes.map((libelle, rang) => {
        const numero = rang + 1
        const active = numero === etape
        const faite = numero < etape
        return (
          <li
            key={libelle}
            aria-current={active ? 'step' : undefined}
            className="flex min-w-0 items-center gap-2"
          >
            {rang > 0 && (
              <span aria-hidden="true" className="h-0.5 w-6 shrink-0 bg-bord">
                <span
                  className={`block h-full origin-left bg-accent motion-safe:transition-transform motion-safe:duration-[260ms] ${numero <= etape ? '' : 'scale-x-0'}`}
                />
              </span>
            )}
            <span
              aria-hidden="true"
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active ? 'bg-accent text-sur-plein' : faite ? 'bg-succes-doux text-succes' : 'bg-creux text-encre-douce'}`}
            >
              {faite ? <Icone nom="succes" className="size-3.5" /> : numero}
            </span>
            <span
              className={`truncate text-sm ${active ? 'font-semibold text-encre' : 'text-encre-douce max-sm:sr-only'}`}
            >
              {faite ? <span className="sr-only">Faite : </span> : null}
              {libelle}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
