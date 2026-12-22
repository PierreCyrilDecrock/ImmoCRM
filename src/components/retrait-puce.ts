import { animer, mouvementReduit } from '../lib/mouvement'
import { copieDe, effacer } from './fantome'

/**
 * À appeler juste avant de retirer une puce : elle rétrécit sur place pendant que les autres se
 * rapprochent. Le retrait, lui, n'attend pas.
 */
export function animerRetrait(puce: HTMLElement): void {
  const liste = puce.closest('ul')
  if (liste === null || mouvementReduit()) return
  const voisines = Array.from(liste.children)
    .filter((li) => !li.contains(puce))
    .map((li) => ({ li, avant: li.getBoundingClientRect() }))
  const copie = copieDe(puce)
  document.body.append(copie)
  void effacer(
    [copie],
    [
      { opacity: 1, scale: 1 },
      { opacity: 0, scale: 0.6 },
    ],
    { duration: 140 },
  )
  window.requestAnimationFrame(() => {
    for (const { li, avant } of voisines) {
      const apres = li.getBoundingClientRect()
      const dx = avant.left - apres.left
      const dy = avant.top - apres.top
      if (li.isConnected && (dx !== 0 || dy !== 0)) {
        animer(li, [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 180 })
      }
    }
  })
}
