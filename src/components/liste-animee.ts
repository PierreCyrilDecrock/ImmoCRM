/**
 * Le mouvement des listes et des tableaux, au premier affichage puis à chaque filtre, tri ou
 * onglet : les lignes à l'écran arrivent en cascade, ou glissent à leur nouvelle place pendant
 * que les autres s'effacent ou apparaissent. Au retour sur une liste inchangée, rien ne bouge.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { animer, CASCADE, delaiCascade, DUREES, mouvementReduit } from '../lib/mouvement'
import { effacer } from './fantome'
import { mouvementDeListe } from './mouvement-liste'

/** Ce que chaque liste montrait la dernière fois, et à quelle visite de sa page. */
const vues = new Map<string, { cles: string[]; visite: number }>()

let pageCourante = ''
let visite = 0

/**
 * Compte les arrivées sur une page (un onglet n'en est pas une). `MiseEnPage` l'appelle aussi,
 * pour les pages sans liste.
 */
export function noterVisite(): number {
  const page = window.location.hash.split('?')[0] ?? ''
  if (page !== pageCourante) {
    pageCourante = page
    visite += 1
  }
  return visite
}

type Place = { element: HTMLElement; haut: number; gauche: number; largeur: number }

function lignesDe(conteneur: Element): HTMLElement[] {
  const toutes = Array.from(conteneur.querySelectorAll<HTMLElement>('li, tbody > tr'))
  // Les puces et autres listes à l'intérieur d'une ligne ne comptent pas.
  return toutes.filter((ligne) => {
    const englobante = ligne.parentElement?.closest('li, tr')
    return !englobante || !conteneur.contains(englobante)
  })
}

function identite(ligne: HTMLElement): string {
  return (
    ligne.dataset.ligne ??
    ligne.querySelector('a[href]')?.getAttribute('href') ??
    ligne.textContent ??
    ''
  )
}

function aLEcran(rect: DOMRect): boolean {
  return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight
}

/** La copie d'une ligne partie, posée là où elle était, le temps de s'effacer. */
function copieDeLigne({ element, haut, gauche, largeur }: Place, origine: DOMRect): HTMLElement {
  const cadre = document.createElement(element.tagName === 'TR' ? 'table' : 'ul')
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

function arriver(ligne: HTMLElement, rang: number): void {
  animer(
    ligne,
    [
      { opacity: 0, translate: '0 10px' },
      { opacity: 1, translate: '0 0' },
    ],
    {
      duration: CASCADE.duree,
      delay: delaiCascade(Math.min(rang, CASCADE.maximum - 1)),
      fill: 'backwards',
    },
  )
}

/** `nom` distingue les listes d'une page ; un conteneur déjà animé en entier passe devant. */
export function useListeAnimee(conteneur: RefObject<HTMLElement | null>, nom: string): void {
  const avant = useRef<{ cles: string[]; places: Map<string, Place> } | null>(null)
  const dernier = useRef(0)

  useLayoutEffect(() => {
    const element = conteneur.current
    if (element === null || element.parentElement?.closest('[data-liste-animee]')) return
    const origine = element.getBoundingClientRect()
    const lignes = lignesDe(element)
    const places = new Map<string, Place>()
    for (const ligne of lignes) {
      const rect = ligne.getBoundingClientRect()
      places.set(identite(ligne), {
        element: ligne,
        haut: rect.top - origine.top,
        gauche: rect.left - origine.left,
        largeur: rect.width,
      })
    }
    const cles = [...places.keys()]
    const precedent = avant.current
    avant.current = { cles, places }
    // Le rang parmi les listes de même sorte : deux listes d'une page ont chacune leur mémoire.
    const semblables = document.querySelectorAll(`main ${element.tagName}`)
    const rangListe = Array.from(semblables).indexOf(element)
    const visiteActuelle = noterVisite()
    const memoire = `${pageCourante}|${nom}|${rangListe}`
    const souvenir = vues.get(memoire)
    // Une liste remontée pendant la même visite (autre onglet) arrive de nouveau ; au retour sur
    // la page, elle ne bouge pas si elle n'a pas changé.
    const connues =
      precedent?.cles ??
      (souvenir !== undefined && souvenir.visite !== visiteActuelle ? souvenir.cles : null)
    if (cles.length > 0) vues.set(memoire, { cles, visite: visiteActuelle })
    let mouvement = mouvementDeListe(connues, cles)
    if (mouvement.genre === 'rien') return
    // Liste revenue après un détour, sans les places d'avant : elle arrive en cascade.
    if (precedent === null) mouvement = { genre: 'cascade' }
    const maintenant = Date.now()
    const rapproche = maintenant - dernier.current < 250
    dernier.current = maintenant
    if (rapproche || mouvementReduit() || origine.width === 0) return

    if (mouvement.genre === 'cascade') {
      lignes.filter((ligne) => aLEcran(ligne.getBoundingClientRect())).forEach(arriver)
      return
    }
    const parties = mouvement.parties
      .map((cle) => precedent?.places.get(cle))
      .filter((place) => place !== undefined)
    // Une ligne cochée ou reportée s'est déjà repliée : les suivantes sont à leur place.
    if (parties.some((place) => place.element.dataset.partie !== undefined)) return
    for (const cle of mouvement.restees) {
      const ancienne = precedent?.places.get(cle)
      const nouvelle = places.get(cle)
      if (ancienne === undefined || nouvelle === undefined) continue
      if (!aLEcran(nouvelle.element.getBoundingClientRect())) continue
      const ecart = ancienne.haut - nouvelle.haut
      if (Math.abs(ecart) > window.innerHeight) arriver(nouvelle.element, 0)
      else if (Math.abs(ecart) > 1) {
        animer(nouvelle.element, [{ translate: `0 ${ecart}px` }, { translate: '0 0' }])
      }
    }
    mouvement.arrivees
      .map((cle) => places.get(cle)?.element)
      .filter((ligne) => ligne !== undefined && aLEcran(ligne.getBoundingClientRect()))
      .forEach((ligne, rang) => arriver(ligne as HTMLElement, rang))
    for (const partie of parties) {
      if (origine.top + partie.haut > window.innerHeight || origine.top + partie.haut < 0) continue
      const copie = copieDeLigne(partie, origine)
      document.body.append(copie)
      void effacer([copie], [{ opacity: 1 }, { opacity: 0 }], { duration: DUREES.rapide })
    }
  })
}
