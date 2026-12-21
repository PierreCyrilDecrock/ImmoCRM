import type { ReactNode } from 'react'
import Icone, { type NomIcone } from '../../components/Icone'

type Props = {
  icone: NomIcone
  onClick: () => void
  children: ReactNode
  /** L'outil est en cours d'usage (« Tracer » pendant un tracé) : fond d'accent. */
  actif?: boolean
  disabled?: boolean
  haspopup?: boolean
}

/**
 * Un outil flottant sur la carte (maquette « Carte du secteur en deux onglets ») : un bouton
 * compact, à regrouper dans un cadre `CadreOutilsCarte`.
 */
export default function BoutonOutilCarte({
  icone,
  onClick,
  children,
  actif = false,
  disabled = false,
  haspopup = false,
}: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={actif ? true : undefined}
      aria-haspopup={haspopup ? 'dialog' : undefined}
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-accent-texte pointer-coarse:min-h-11 ${
        actif
          ? 'bg-accent text-sur-plein disabled:opacity-100'
          : 'text-encre hover:bg-creux disabled:opacity-60'
      }`}
    >
      <Icone nom={icone} className={`size-4 ${actif ? '' : 'text-accent-texte'}`} />
      {children}
    </button>
  )
}
