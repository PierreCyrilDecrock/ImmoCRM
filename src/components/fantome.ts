import { animer, fini } from '../lib/mouvement'

/**
 * La sortie d'un élément que React retire : sa copie, posée exactement à sa place, sans geste
 * possible et cachée aux lecteurs d'écran, s'efface puis disparaît. La page, dessous, répond
 * déjà. À appeler tant que l'élément est encore dans la page (nettoyage d'un effet de mise en
 * page).
 */
export function copieDe(element: HTMLElement): HTMLElement {
  const rect = element.getBoundingClientRect()
  const copie = element.cloneNode(true) as HTMLElement
  copie.removeAttribute('id')
  copie.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
  copie.setAttribute('aria-hidden', 'true')
  copie.setAttribute('inert', '')
  Object.assign(copie.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    pointerEvents: 'none',
    zIndex: '60',
    animation: 'none',
  } satisfies Partial<CSSStyleDeclaration>)
  return copie
}

export async function effacer(
  copies: readonly HTMLElement[],
  images: Keyframe[],
  options: KeyframeAnimationOptions,
): Promise<void> {
  const animations = copies.map((copie) => animer(copie, images, { fill: 'forwards', ...options }))
  await Promise.all(animations.map(fini))
  copies.forEach((copie) => copie.remove())
}
