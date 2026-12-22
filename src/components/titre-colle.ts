/**
 * Quand le titre d'une fiche sort de l'écran en défilant, une fine barre le redit en haut de la
 * page, en fondu. Posée par-dessus la zone qui défile : elle ne décale rien.
 */
import { useEffect, type RefObject } from 'react'

export function useTitreColle(titre: RefObject<HTMLElement | null>, actif: boolean): void {
  useEffect(() => {
    const element = titre.current
    const page = element?.closest('main')
    const cadre = page?.parentElement
    if (!actif || !element || !page || !cadre) return
    const barre = document.createElement('div')
    barre.setAttribute('aria-hidden', 'true')
    barre.className =
      'pointer-events-none absolute inset-x-0 z-20 truncate border-b border-bord bg-surface px-4 py-2.5 font-titre font-bold text-encre opacity-0 motion-safe:transition-opacity motion-safe:duration-[160ms] md:px-6'
    cadre.append(barre)
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree === undefined) return
        // Un titre retiré de la page (le chargement fini) n'a pas défilé.
        const passe =
          element.isConnected &&
          !entree.isIntersecting &&
          entree.boundingClientRect.top < (entree.rootBounds?.top ?? 0) + 1
        if (passe) {
          barre.textContent = element.textContent
          barre.style.top = `${page.offsetTop}px`
        }
        barre.style.opacity = passe ? '1' : '0'
      },
      { root: page },
    )
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      barre.remove()
    }
  }, [titre, actif])
}
