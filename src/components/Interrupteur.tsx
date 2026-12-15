type Props = {
  /** Le nom lu par les lecteurs d'écran et montré en bulle (« Activer Relance suivante »). */
  libelle: string
  actif: boolean
  onChange: (actif: boolean) => void
  disabled?: boolean
}

/**
 * Un interrupteur : un réglage qui vaut tout de suite oui ou non (une automatisation active).
 * Cible de 44 px ; le rail fait 48 × 28 px. Éteint, un rail gris foncé (`encre-douce`, au moins
 * 3:1 sur la surface dans les deux thèmes) et le rond à gauche ; allumé, le rail bleu
 * (`accent`) et le rond à droite. C'est un bouton `role="switch"` : Espace et Entrée le
 * basculent, `aria-checked` dit son état. Pas de libellé visible : la ligne qui le porte
 * nomme déjà le réglage.
 */
export default function Interrupteur({ libelle, actif, onChange, disabled = false }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      aria-label={libelle}
      title={libelle}
      disabled={disabled}
      onClick={() => onChange(!actif)}
      className="group flex h-11 w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative flex h-7 w-12 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none ${actif ? 'bg-accent group-hover:bg-accent-fort' : 'bg-encre-douce'}`}
      >
        <span
          className={`absolute top-0.5 size-6 rounded-full shadow-sm transition-transform motion-reduce:transition-none ${actif ? 'translate-x-[1.375rem] bg-sur-plein' : 'translate-x-0.5 bg-surface'}`}
        />
      </span>
    </button>
  )
}
