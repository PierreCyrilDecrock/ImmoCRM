import { useLayoutEffect, type RefObject } from 'react'
import { animer, CASCADE, delaiCascade } from '../lib/mouvement'

/** Les listes déjà vues depuis le chargement de l'application. */
const vues = new Set<string>()

/**
 * Au premier affichage d'une liste, ses huit premières lignes arrivent l'une après l'autre.
 * Au retour sur une liste déjà vue, ou à la page suivante, rien ne bouge.
 */
export function useCascade(ref: RefObject<Element | null>, liste: string, lignes: number): void {
  const vide = lignes === 0
  useLayoutEffect(() => {
    if (vide) return
    const cle = `${window.location.hash.split('?')[0]}|${liste}`
    if (vues.has(cle)) return
    vues.add(cle)
    const elements = ref.current?.querySelectorAll(':scope > li, :scope tbody > tr') ?? []
    Array.from(elements)
      .slice(0, CASCADE.maximum)
      .forEach((element, rang) => {
        animer(
          element,
          [
            { opacity: 0, translate: '0 10px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: CASCADE.duree, delay: delaiCascade(rang), fill: 'backwards' },
        )
      })
  }, [ref, liste, vide])
}
