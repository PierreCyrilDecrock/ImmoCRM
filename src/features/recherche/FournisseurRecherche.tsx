import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { RecherchePageContexte } from '../../components/recherche-page'
import { formeRecherche } from './forme-recherche'
import RechercheCommande, { ATTRIBUT_RECHERCHE } from './RechercheCommande'

/**
 * Tient la recherche ⌘K pour la coquille (étape H.3) : si elle est ouverte, et si la page
 * affichée montre la loupe (`formeRecherche`). La loupe des pages, « Rechercher » de la
 * colonne, la barre de l'accueil et les touches ⌘K, Ctrl K et « / » l'ouvrent ; changer de
 * page la referme.
 */
export default function FournisseurRecherche({ children }: { children: ReactNode }) {
  const { pathname, key } = useLocation()
  const loupe = formeRecherche(pathname) === 'loupe'
  const [ouverte, setOuverte] = useState(false)
  const retour = useRef<HTMLElement | null>(null)

  // Une nouvelle page : la recherche se referme.
  const [page, setPage] = useState(key)
  if (page !== key) {
    setPage(key)
    setOuverte(false)
  }

  const ouvrir = useCallback((element?: HTMLElement | null) => {
    retour.current =
      element ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    // La fenêtre est affichée tout de suite, puis le curseur posé, dans le même geste : l'iPhone
    // ne sort son clavier que pour un champ qui reçoit le curseur pendant le toucher.
    flushSync(() => setOuverte(true))
    document.querySelector<HTMLInputElement>(`[${ATTRIBUT_RECHERCHE}] input`)?.focus()
  }, [])

  const fermer = useCallback(() => {
    setOuverte(false)
    const element = retour.current
    retour.current = null
    window.requestAnimationFrame(() => {
      if (element?.isConnected === true) element.focus({ preventScroll: true })
    })
  }, [])

  const valeur = useMemo(
    () => ({ loupe, ouverte, ouvrir, fermer }),
    [loupe, ouverte, ouvrir, fermer],
  )
  return (
    <RecherchePageContexte.Provider value={valeur}>
      {children}
      {ouverte && <RechercheCommande onFermer={fermer} />}
    </RecherchePageContexte.Provider>
  )
}
