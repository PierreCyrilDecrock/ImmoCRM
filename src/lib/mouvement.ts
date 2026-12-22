/**
 * Les animations de l'interface (voir docs/design.md, « Animations »). Durées et courbes sont
 * les mêmes qu'en CSS (`src/index.css`, un test le vérifie) ; tout passe par `animer`, qui ne
 * fait rien si l'appareil demande moins de mouvement ou si le navigateur ne sait pas animer :
 * l'écran change alors sans animation. Une animation ne retarde jamais une action ni une saisie.
 */
export const DUREES = { rapide: 120, normal: 220, ample: 360 } as const

export const COURBES = {
  /** Ce qui arrive ou se pose. */
  sortie: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  /** Ce qui s'en va. */
  entree: 'cubic-bezier(0.4, 0, 1, 1)',
  /** Un léger rebond (coche, pastille, carte posée). */
  ressort: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
} as const

export function mouvementReduit(): boolean {
  return (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Anime un élément (Web Animations). `null` si rien n'est animé. */
export function animer(
  element: Element | null | undefined,
  images: Keyframe[],
  options: KeyframeAnimationOptions = {},
): Animation | null {
  if (!element || typeof element.animate !== 'function' || mouvementReduit()) return null
  return element.animate(images, { duration: DUREES.normal, easing: COURBES.sortie, ...options })
}

/** La fin d'une animation, qu'elle aille au bout ou soit annulée ; immédiate sans animation. */
export async function fini(animation: Animation | null): Promise<void> {
  try {
    await animation?.finished
  } catch {
    // Annulée : rien à faire de plus.
  }
}

/** Une ligne de liste arrive 30 ms après la précédente ; au-delà de huit, ensemble. */
export const CASCADE = { ecart: 30, maximum: 8, duree: 240 } as const

export function delaiCascade(rang: number): number {
  return Math.min(Math.max(rang, 0), CASCADE.maximum - 1) * CASCADE.ecart
}

export type Rectangle = { left: number; top: number; width: number; height: number }

/**
 * La transformation qui ramène un élément arrivé (`apres`) à sa place de départ (`avant`),
 * avec une origine en haut à gauche. `echelle: 'hauteur'` garde les proportions (un texte).
 */
export function deDepart(
  avant: Rectangle,
  apres: Rectangle,
  echelle: 'libre' | 'hauteur' = 'libre',
): string {
  const sy = apres.height > 0 ? avant.height / apres.height : 1
  const sx = echelle === 'hauteur' ? sy : apres.width > 0 ? avant.width / apres.width : 1
  return `translate(${avant.left - apres.left}px, ${avant.top - apres.top}px) scale(${sx}, ${sy})`
}
