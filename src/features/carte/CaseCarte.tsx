type Props = {
  libelle: string
  coche: boolean
  onChange: (valeur: boolean) => void
  /** Le nombre à droite du libellé, quand il y en a un. */
  nombre?: number
}

/**
 * Une case à cocher des panneaux de la carte (« Zones », « Biens », « Mes zones »…), plus petite
 * que le titre de sa rubrique. Au doigt, la ligne garde 44 px de haut.
 */
export default function CaseCarte({ libelle, coche, onChange, nombre }: Props) {
  return (
    <label className="-mx-2 flex min-h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] text-encre hover:bg-creux pointer-coarse:min-h-11">
      <input
        type="checkbox"
        className="size-3.5 accent-accent-texte"
        checked={coche}
        onChange={(evenement) => onChange(evenement.target.checked)}
      />
      <span className="flex-1">{libelle}</span>
      {nombre !== undefined && (
        <span className="text-xs text-encre-douce tabular-nums">
          {nombre.toLocaleString('fr-FR')}
        </span>
      )}
    </label>
  )
}
