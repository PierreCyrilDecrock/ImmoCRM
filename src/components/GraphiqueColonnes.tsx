import { useState, type ReactNode } from 'react'

export type Colonne = {
  cle: string
  /** Sous la colonne : « 23 », « juin ». */
  nom: string
  /** `null` : pas de relevé, un trou. Zéro garde sa place, marqué d'un trait gris. */
  valeur: number | null
  /** L'objectif de cette colonne-là, en tirets. */
  objectif?: number | null
  /** Une seconde colonne, en contour, devant la première (ce qui était prévu). */
  prevu?: number | null
  /** Un trait pointillé à gauche de la colonne (le contour d'une zone a changé). */
  repere?: boolean
  /** Ce qui s'affiche au-dessus quand la colonne est choisie. */
  phrase: ReactNode
}

type Props = {
  colonnes: readonly Colonne[]
  /** Le haut de l'axe, et son texte s'il s'écrit autrement (« 10 k€ »). */
  haut: number
  texteHaut?: string
  /** À droite de la phrase : ce que veulent dire les traits et les couleurs. */
  legende?: ReactNode
}

/**
 * Un graphique en colonnes (étapes H.15 et J.10) : la dernière, en cours, en couleur pleine,
 * les précédentes adoucies. Toucher ou survoler une colonne affiche sa phrase au-dessus. Le
 * dessin est caché aux lecteurs d'écran : un `TableauChiffres` dit toujours la même chose.
 */
export default function GraphiqueColonnes({ colonnes, haut, texteHaut, legende }: Props) {
  const derniere = colonnes.length - 1
  const [choisie, setChoisie] = useState(derniere)
  const choisir = (rang: number) => ({
    onPointerEnter: () => setChoisie(rang),
    onClick: () => setChoisie(rang),
  })
  const part = (valeur: number) => `${Math.max(2, (valeur / haut) * 100)}%`
  const double = colonnes.some(({ prevu }) => prevu !== undefined)
  const largeurAxe = texteHaut === undefined ? 'w-6' : 'w-10'

  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      <div className="flex min-h-5 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-encre-douce">
        <p className="min-w-0">{(colonnes[choisie] ?? colonnes[derniere])?.phrase}</p>
        {legende}
      </div>
      <div className="flex gap-2">
        {/* Graduations : le haut de l'axe et zéro. */}
        <div
          className={`flex h-28 shrink-0 flex-col justify-between text-right text-mini text-encre-douce tabular-nums ${largeurAxe}`}
        >
          <span className="-translate-y-1/2">{texteHaut ?? haut}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative h-28 min-w-0 flex-1">
          <div className="absolute inset-x-0 top-0 border-t border-bord" />
          <div className="absolute inset-x-0 bottom-0 border-t border-bord-fort/60" />
          <div className="absolute inset-0 flex items-end">
            {colonnes.map(({ cle, valeur, objectif, prevu, repere }, rang) => (
              <div
                key={cle}
                {...choisir(rang)}
                className="relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center gap-0.5 px-px"
              >
                {repere === true && (
                  <div className="absolute inset-y-0 left-0 border-l-2 border-dotted border-encre-douce" />
                )}
                {double && prevu != null && (
                  <div
                    className="w-full max-w-5 rounded-t ring-[1.5px] ring-encre-douce ring-inset"
                    style={{ height: part(prevu) }}
                  />
                )}
                {valeur === 0 ? (
                  <div className="h-0.5 w-full max-w-6 rounded-full bg-encre-douce/40" />
                ) : (
                  valeur !== null && (
                    <div
                      className={`colonne-pousse w-full rounded-t ${double ? 'max-w-5' : 'max-w-6'} ${double || rang === derniere ? 'bg-accent' : 'bg-accent/45'}`}
                      style={{ height: part(valeur) }}
                    />
                  )
                )}
                {objectif != null && objectif > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-encre"
                    style={{ bottom: `${(objectif / haut) * 100}%` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <div className={`shrink-0 ${largeurAxe}`} />
        <div className="flex min-w-0 flex-1">
          {colonnes.map(({ cle, nom }, rang) => (
            <span
              key={cle}
              {...choisir(rang)}
              className={`min-w-0 flex-1 text-center text-micro tabular-nums ${rang === choisie ? 'font-semibold text-encre' : 'text-encre-douce'}`}
            >
              {nom}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
