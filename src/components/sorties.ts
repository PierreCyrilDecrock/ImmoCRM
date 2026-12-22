/**
 * La sortie des fenêtres et des messages passagers. `surSortie` se pose en `ref` sur un élément
 * de l'intérieur : React l'appelle avant de retirer le bloc, qui est alors copié puis effacé.
 */
import { useCallback } from 'react'
import { COURBES, mouvementReduit } from '../lib/mouvement'
import { copieDe, effacer } from './fantome'
import { succesRecent } from './notifications-contexte'
import { TRACE_COCHE } from './trace-coche'

/** Le temps de voir la coche verte avant que la fenêtre enregistrée s'efface. */
const COCHE_MS = 800

/** Le bouton qui envoyait montre qu'il a enregistré : fond vert et coche qui se dessine. */
export function montrerEnregistre(bouton: HTMLElement): void {
  bouton.style.background = 'var(--succes)'
  bouton.style.color = 'var(--sur-plein)'
  bouton.style.opacity = '1'
  bouton.innerHTML = TRACE_COCHE
  bouton.querySelector('path')?.animate(
    [
      { strokeDasharray: '1', strokeDashoffset: 1 },
      { strokeDasharray: '1', strokeDashoffset: 0 },
    ],
    { duration: 280, easing: COURBES.sortie, fill: 'both' },
  )
}

function quitter(fenetre: HTMLDialogElement, feuilleSous: number | null): void {
  if (mouvementReduit() || !fenetre.open) return
  if (fenetre.getBoundingClientRect().width === 0) return
  const copie = copieDe(fenetre)
  const fond = document.createElement('div')
  fond.setAttribute('aria-hidden', 'true')
  Object.assign(fond.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '59',
    background: 'rgb(0 0 0 / 0.45)',
    pointerEvents: 'none',
  })
  const bouton = copie.querySelector<HTMLElement>('[data-envoi]')
  const enregistre = bouton !== null && succesRecent()
  const feuille = feuilleSous !== null && window.innerWidth < feuilleSous
  queueMicrotask(() => {
    // Toujours ouverte : ce n'était pas une fermeture.
    if (fenetre.isConnected && fenetre.open) return
    document.body.append(fond, copie)
    const delai = enregistre ? COCHE_MS : 0
    if (enregistre && bouton !== null) montrerEnregistre(bouton)
    void effacer([fond], [{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: delai })
    void effacer(
      [copie],
      feuille
        ? [{ translate: '0 0' }, { translate: '0 100%' }]
        : [
            { opacity: 1, translate: '0 0', scale: 1 },
            { opacity: 0, translate: '0 6px', scale: 0.98 },
          ],
      { duration: feuille ? 200 : 150, delay: delai, easing: COURBES.entree },
    )
  })
}

/** `feuilleSous` : largeur en dessous de laquelle la fenêtre est une feuille qui redescend. */
export function useSortieFenetre(feuilleSous: number | null) {
  return useCallback(
    (interieur: HTMLElement | null) => {
      if (interieur === null) return
      const fenetre = interieur.closest('dialog')
      return () => {
        if (fenetre !== null) quitter(fenetre, feuilleSous)
      }
    },
    [feuilleSous],
  )
}

export function surSortieMessage(message: HTMLElement | null) {
  if (message === null) return
  return () => {
    if (mouvementReduit()) return
    const copie = copieDe(message)
    queueMicrotask(() => {
      if (message.isConnected) return
      document.body.append(copie)
      void effacer(
        [copie],
        [
          { opacity: 1, translate: '0 0' },
          { opacity: 0, translate: '0 12px' },
        ],
        { duration: 180, easing: COURBES.entree },
      )
    })
  }
}
