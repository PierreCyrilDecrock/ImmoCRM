/**
 * Au filtre ou au tri, les lignes qui restent glissent à leur nouvelle place, celles qui partent
 * s'effacent et les nouvelles apparaissent en fondu. Rien au premier affichage, à la page
 * suivante (aucune ligne commune), à la frappe rapide, ni au-delà de 30 lignes.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { animer, DUREES, mouvementReduit } from '../lib/mouvement'
import { effacer } from './fantome'
import { changementDeListe, type ChangementListe } from './changement-liste'

type Place = { element: Element; haut: number; gauche: number; largeur: number }

function lignesDe(conteneur: Element): Element[] {
  return Array.from(conteneur.querySelectorAll(':scope > li, :scope tbody > tr'))
}

function identite(ligne: Element): string {
  return ligne.querySelector('a[href]')?.getAttribute('href') ?? ligne.textContent ?? ''
}

/** La copie d'une ligne partie, posée là où elle était, le temps de s'effacer. */
function copieDeLigne({ element, haut, gauche, largeur }: Place, origine: DOMRect): HTMLElement {
  const enTableau = element.tagName === 'TR'
  const cadre = document.createElement(enTableau ? 'table' : 'ul')
  cadre.append(element.cloneNode(true))
  cadre.setAttribute('aria-hidden', 'true')
  cadre.inert = true
  Object.assign(cadre.style, {
    position: 'fixed',
    top: `${origine.top + haut}px`,
    left: `${origine.left + gauche}px`,
    width: `${largeur}px`,
    margin: '0',
    zIndex: '5',
    pointerEvents: 'none',
  })
  return cadre
}

export function useReorganisation(conteneur: RefObject<Element | null>): void {
  const avant = useRef(new Map<string, Place>())
  const dernier = useRef(0)

  useLayoutEffect(() => {
    const element = conteneur.current
    if (element === null) return
    const lignes = lignesDe(element)
    const origine = element.getBoundingClientRect()
    const apres = new Map<string, Place>()
    if (lignes.length <= 30) {
      for (const ligne of lignes) {
        const rect = ligne.getBoundingClientRect()
        apres.set(identite(ligne), {
          element: ligne,
          haut: rect.top - origine.top,
          gauche: rect.left - origine.left,
          largeur: rect.width,
        })
      }
    }
    const anciennes = avant.current
    avant.current = apres
    const changement: ChangementListe | null = changementDeListe(
      [...anciennes.keys()],
      [...apres.keys()],
    )
    if (changement === null) return
    const maintenant = Date.now()
    const rapproche = maintenant - dernier.current < 500
    dernier.current = maintenant
    if (rapproche || mouvementReduit() || origine.width === 0) return

    for (const cle of changement.restees) {
      const ancienne = anciennes.get(cle)
      const nouvelle = apres.get(cle)
      if (ancienne === undefined || nouvelle === undefined) continue
      const ecart = ancienne.haut - nouvelle.haut
      if (Math.abs(ecart) > 1) {
        animer(nouvelle.element, [{ translate: `0 ${ecart}px` }, { translate: '0 0' }])
      }
    }
    for (const cle of changement.arrivees) {
      animer(apres.get(cle)?.element, [{ opacity: 0 }, { opacity: 1 }])
    }
    for (const cle of changement.parties) {
      const partie = anciennes.get(cle)
      if (partie === undefined) continue
      const copie = copieDeLigne(partie, origine)
      document.body.append(copie)
      void effacer([copie], [{ opacity: 1 }, { opacity: 0 }], { duration: DUREES.rapide })
    }
  })
}
