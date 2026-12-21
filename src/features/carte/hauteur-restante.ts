import { useLayoutEffect, useState } from 'react'

/** Place gardée sous la carte : la barre de navigation sur téléphone, une marge ailleurs. */
const MARGE_BAS_TELEPHONE = 88
const MARGE_BAS = 24
/** Sur ordinateur, la marge du bas de la page (40 px). */
const MARGE_BAS_ORDINATEUR = 40
const HAUTEUR_MIN = 320

/**
 * La carte occupe la hauteur qui reste à l'écran sous l'en-tête, les bandeaux et les filtres,
 * recalculée quand la fenêtre change ou que les filtres s'ouvrent.
 */
export function useHauteurRestante(
  cadre: React.RefObject<HTMLDivElement | null>,
  ecran: 'telephone' | 'tablette' | 'ordinateur',
  declencheurs: readonly unknown[],
): number {
  const [hauteur, setHauteur] = useState(480)
  useLayoutEffect(() => {
    const element = cadre.current
    if (element === null) return
    const mesurer = () => {
      // Position dans la page, défilement compris : la carte se mesure depuis le haut.
      const zone = element.closest('main')
      const haut = element.getBoundingClientRect().top + (zone?.scrollTop ?? 0)
      const marge =
        ecran === 'telephone'
          ? MARGE_BAS_TELEPHONE
          : ecran === 'ordinateur'
            ? MARGE_BAS_ORDINATEUR
            : MARGE_BAS
      const reste = window.innerHeight - haut - marge
      setHauteur(Math.max(HAUTEUR_MIN, Math.round(reste)))
    }
    mesurer()
    window.addEventListener('resize', mesurer)
    return () => window.removeEventListener('resize', mesurer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadre, ecran, ...declencheurs])
  return hauteur
}
