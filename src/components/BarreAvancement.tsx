type Props = {
  /** Ce que mesure la barre, lu par les lecteurs d'écran. */
  libelle: string
  faites: number
  total: number
}

/** Barre d'avancement d'une liste : « 3 sur 6 », pleine et verte quand tout est fait. */
export default function BarreAvancement({ libelle, faites, total }: Props) {
  const pourcentage = total === 0 ? 0 : Math.round((faites / total) * 100)
  return (
    <div
      role="progressbar"
      aria-label={libelle}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={faites}
      aria-valuetext={`${faites} sur ${total}`}
      className="h-2 overflow-hidden rounded-full bg-creux ring-1 ring-bord ring-inset"
    >
      <div
        className={`barre-pousse h-full rounded-full ${faites === total && total > 0 ? 'bg-succes' : 'bg-accent'}`}
        style={{ width: `${pourcentage}%` }}
      />
    </div>
  )
}
