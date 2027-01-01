import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useBarreBasOccupee } from '../../components/barre-bas'
import { useNotifications } from '../../components/notifications-contexte'
import { useRecherchePage } from '../../components/recherche-page'
import Icone from '../../components/Icone'
import { dateDuJour } from '../../lib/dates'
import DemandeEntrante from '../acquereurs/DemandeEntrante'
import FenetreDepense from '../finances/FenetreDepense'
import NouveauBien from '../biens/NouveauBien'
import NouveauProjetVendeur from '../projets/NouveauProjetVendeur'
import FormulaireTache from '../taches/FormulaireTache'
import ContactExpress from './ContactExpress'
import FenetreEchange from './FenetreEchange'
import { actionDuPlus, useCreationPage, type CreationPage } from './creation-page'
import MenuCreation from './MenuCreation'
import { creationsSuspendues, MESSAGE_LECTURE_SEULE } from '../../components/lecture-seule'
import { ecouterOuvertureMenu } from './ouverture'
import { estUnChamp, raccourciDe } from './raccourcis'

type Props = {
  /** Fait relire la page affichée, après une création qui n'ouvre pas de fiche. */
  rafraichir: () => void
}

/** Ce qui est ouvert : le menu Créer, ou la fenêtre d'une création. */
type Ouvert = { quoi: 'menu' } | { quoi: CreationPage }

/**
 * Saisie rapide, présente sur toutes les pages : le bouton « + » flottant (en bas à droite,
 * sous le pouce, sur téléphone et tablette), le menu Créer, les fenêtres de création et les
 * raccourcis clavier (N, E, C, D, T, B, F, V, A ; ⌘K, Ctrl K et « / » ouvrent la recherche).
 * Le « + » crée ce que montre la page (un contact sur Contacts, un bien sur Biens, une tâche
 * sur Tâches, un projet de l'onglet affiché sur Projets : `useCreationDeLaPage`), et ouvre le
 * menu ailleurs. Sur ordinateur, « + Créer » de la colonne remplace le « + » et ouvre toujours
 * le menu (`ouvrirMenuCreation`) ; « Consigner », à côté, ouvre la fenêtre « Consigner un
 * échange » en trois étapes (`ouvrirCreation`). Chaque fenêtre de création propose « Créer
 * autre chose », qui ramène au menu. Changer de page referme le menu et les fenêtres.
 */
export default function SaisieRapide({ rafraichir }: Props) {
  const { pathname } = useLocation()
  // Sur téléphone, une fiche peut poser sa barre d'actions en bas : le « + » s'efface.
  const barreBas = useBarreBasOccupee()
  // La recherche ⌘K, ouverte au clavier.
  const { ouvrir } = useRecherchePage()
  const ouvrirRecherche = useRef(ouvrir)
  useEffect(() => {
    ouvrirRecherche.current = ouvrir
  }, [ouvrir])
  const { notifier } = useNotifications()
  const prevenir = useRef(notifier)
  useEffect(() => {
    prevenir.current = notifier
  }, [notifier])
  const plus = actionDuPlus(useCreationPage())
  const [ouvert, setOuvertBrut] = useState<Ouvert | null>(null)
  // Ce qui avait le clavier avant l'ouverture (« Créer », « + ») : il le retrouve à la fermeture.
  const retourFocus = useRef<HTMLElement | null>(null)
  const setOuvert = (quoi: Ouvert | null) => {
    if (quoi !== null && creationsSuspendues()) {
      prevenir.current('erreur', MESSAGE_LECTURE_SEULE)
      return
    }
    if (quoi !== null && retourFocus.current === null && document.activeElement !== document.body) {
      retourFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    if (quoi === null) retourFocus.current = null
    setOuvertBrut(quoi)
  }
  // Changer de page referme le menu et les fenêtres (un nouveau bien ouvre sa fiche).
  const [page, setPage] = useState(pathname)
  if (page !== pathname) {
    setPage(pathname)
    setOuvertBrut(null)
  }
  // Sur une autre page, l'élément d'avant n'a plus à reprendre le clavier.
  useEffect(() => {
    retourFocus.current = null
  }, [pathname])

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.repeat || evenement.defaultPrevented) return
      // Une autre fenêtre est ouverte : les touches lui appartiennent.
      if (document.querySelector('dialog[open]:not([data-menu-creation])') !== null) return
      const raccourci = raccourciDe({
        key: evenement.key,
        ctrlKey: evenement.ctrlKey,
        metaKey: evenement.metaKey,
        altKey: evenement.altKey,
        dansUnChamp: estUnChamp(document.activeElement),
      })
      if (raccourci === null) return
      evenement.preventDefault()
      if (raccourci.genre === 'recherche') {
        setOuvert(null)
        // Le menu se ferme d'abord : la recherche prend sa place.
        window.requestAnimationFrame(() => ouvrirRecherche.current())
      } else if (raccourci.genre === 'menu') {
        setOuvert({ quoi: 'menu' })
      } else {
        setOuvert({ quoi: raccourci.creation })
      }
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [])

  // « Consigner » et « + Créer », en haut de la colonne de navigation (ordinateur).
  useEffect(
    () =>
      ecouterOuvertureMenu((demande) =>
        setOuvert(demande === null ? { quoi: 'menu' } : { quoi: demande }),
      ),
    [],
  )

  const fermer = () => {
    const retour = retourFocus.current
    setOuvert(null)
    window.requestAnimationFrame(() => {
      if (retour?.isConnected === true) retour.focus({ preventScroll: true })
    })
  }

  // « Créer autre chose » : la fenêtre de création laisse place au menu complet.
  const autreChose = () => setOuvertBrut({ quoi: 'menu' })
  const quoi = ouvert?.quoi ?? null

  return (
    <>
      <button
        type="button"
        onClick={() =>
          setOuvert(plus.genre === 'menu' ? { quoi: 'menu' } : { quoi: plus.creation })
        }
        aria-label={plus.libelle}
        aria-haspopup="dialog"
        aria-keyshortcuts={plus.genre === 'menu' ? 'N' : undefined}
        title={plus.bulle}
        className={`absolute right-[max(1rem,env(safe-area-inset-right))] bottom-4 z-10 flex size-14 items-center justify-center rounded-2xl bg-accent text-sur-plein shadow-lg shadow-accent/30 ring-4 ring-fond hover:bg-accent-fort focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte md:right-8 md:bottom-8 lg:hidden [body:has([data-masque-plus])_&]:hidden ${barreBas ? 'max-md:hidden' : ''}`}
      >
        {/* Le « + » tourne en « × » tant que le menu est ouvert. */}
        <Icone
          nom="ajouter"
          className={`size-7 motion-safe:transition-transform motion-safe:duration-300 ${quoi === 'menu' ? 'rotate-[135deg]' : ''}`}
        />
      </button>

      {quoi === 'menu' && (
        <MenuCreation onFermer={fermer} onChoisir={(creation) => setOuvert({ quoi: creation })} />
      )}
      {quoi === 'contact' && <ContactExpress onFermer={fermer} onAutreChose={autreChose} />}
      {quoi === 'activite' && (
        <FenetreEchange onFermer={fermer} onEnregistre={rafraichir} onAutreChose={autreChose} />
      )}
      {quoi === 'tache' && (
        <FormulaireTache
          aujourdhui={dateDuJour()}
          onFermer={fermer}
          onChangement={rafraichir}
          onAutreChose={autreChose}
        />
      )}
      {quoi === 'bien' && <NouveauBien onFermer={fermer} onAutreChose={autreChose} />}
      {quoi === 'demande' && <DemandeEntrante onFermer={fermer} onAutreChose={autreChose} />}
      {quoi === 'depense' && (
        <FenetreDepense onFermer={fermer} onFait={rafraichir} onAutreChose={autreChose} />
      )}
      {quoi === 'projetVendeur' && (
        <NouveauProjetVendeur onFermer={fermer} onAutreChose={autreChose} />
      )}
    </>
  )
}
