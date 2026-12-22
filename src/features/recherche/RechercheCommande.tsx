import FondGlissant from '../../components/FondGlissant'
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Icone, { type NomIcone } from '../../components/Icone'
import { etatAvecTitre } from '../../lib/navigation'
import { formaterNombre } from '../../lib/nombres'
import { adresseBien } from '../biens/biens'
import { FILTRES_BIENS_VIDES, memoriserFiltresBiens } from '../biens/filtres'
import { useRechercheBiens } from '../biens/recherche-biens'
import { nomComplet } from '../contacts/contacts'
import { memoriserSansFiltre } from '../contacts/filtres'
import { useRechercheContacts } from '../contacts/recherche-contacts'
import { ouvrirMenuCreation } from '../saisie/ouverture'
import {
  adresseFiche,
  iconeFiche,
  initialesDe,
  libelleGenreFiche,
  useFichesRecentes,
} from '../saisie/recents'
import { detailBien, detailContact, estUnTelephone, pagesTrouvees, rangSuivant } from './palette'

/** Repère de la fenêtre : `FournisseurRecherche` y trouve le champ pour y mettre le curseur. */
export const ATTRIBUT_RECHERCHE = 'data-recherche-commande'

/** Nombre de lignes de chaque groupe. */
const RECENTES = 6
const CONTACTS = 5
const BIENS = 4

/** Ce que montre une ligne, et où elle mène. */
type Ligne = {
  cle: string
  titre: string
  detail?: string
  /** Pastille ronde aux initiales (un contact), carrée avec un dessin (un bien), ou un dessin. */
  repere:
    { genre: 'initiales'; texte: string } | { genre: 'bien' } | { genre: 'icone'; nom: NomIcone }
  ouvrir: () => void
}

type Groupe = { titre: string; lignes: Ligne[]; note?: ReactNode }

type Props = {
  onFermer: () => void
}

/**
 * La recherche ⌘K (étape H.3, maquette q04) : une fenêtre au centre de l'écran sur ordinateur
 * et tablette, tout l'écran au téléphone (ouverte par la loupe). On tape un nom, un téléphone
 * (tous formats), un morceau d'adresse ou le nom d'une page ; les résultats se rangent en
 * Contacts (téléphone, rôle, température), Biens (adresse, statut, prix) et « Aller à ». Champ
 * vide : les fiches consultées récemment. ↑ ↓ choisissent, Entrée ouvre, Échap ferme.
 * Contacts et biens sont cherchés par la base, bornés à quelques fiches ; « Voir les … »
 * ouvre la liste complète avec la même recherche.
 */
export default function RechercheCommande({ onFermer }: Props) {
  const naviguer = useNavigate()
  const dialogue = useRef<HTMLDialogElement>(null)
  const idTitre = useId()
  const idListe = useId()
  // Un groupe par ouverture : le fond ne part pas de la place d'une recherche précédente.
  const [groupeFond] = useState(() => `recherche-${Date.now()}`)
  const [saisie, setSaisie] = useState('')
  const [choix, setChoix] = useState<{ pour: string; rang: number }>({ pour: '', rang: 0 })

  // Ouverte dans le geste même (la loupe, ⌘K) : le champ reçoit le curseur aussitôt, et
  // l'iPhone sort son clavier.
  useLayoutEffect(() => {
    const element = dialogue.current
    if (element !== null && !element.open) element.showModal()
    element?.querySelector<HTMLInputElement>('input')?.focus()
  }, [])

  const contacts = useRechercheContacts(saisie, { taille: CONTACTS })
  const biens = useRechercheBiens(saisie, { taille: BIENS, actif: !estUnTelephone(saisie) })
  const recentes = useFichesRecentes().slice(0, RECENTES)
  const pages = pagesTrouvees(saisie)

  function aller(vers: string, titre?: string) {
    onFermer()
    void naviguer(vers, { state: etatAvecTitre(undefined, titre) })
  }

  const groupes: Groupe[] = []
  if (saisie.trim() === '') {
    if (recentes.length > 0) {
      groupes.push({
        titre: 'Consultés récemment',
        lignes: recentes.map((fiche) => ({
          cle: `recente-${fiche.genre}-${fiche.id}`,
          titre: fiche.titre,
          detail: [libelleGenreFiche(fiche.genre), fiche.detail]
            .filter((morceau) => morceau !== '')
            .join(' · '),
          repere:
            fiche.genre === 'contact'
              ? { genre: 'initiales', texte: initialesDe(fiche.titre) }
              : fiche.genre === 'bien'
                ? { genre: 'bien' }
                : { genre: 'icone', nom: iconeFiche(fiche.genre) },
          ouvrir: () => aller(adresseFiche(fiche), fiche.titre),
        })),
      })
    }
  } else {
    if (contacts.phase === 'pret' && contacts.contacts.length > 0) {
      const lignes: Ligne[] = contacts.contacts.map((contact) => ({
        cle: `contact-${contact.id}`,
        titre: nomComplet(contact),
        detail: detailContact(contact) || undefined,
        repere: { genre: 'initiales', texte: initialesDe(nomComplet(contact)) },
        ouvrir: () => aller(`/contacts/${contact.id}`, nomComplet(contact)),
      }))
      if (contacts.total > contacts.contacts.length) {
        lignes.push({
          cle: 'contacts-tous',
          titre: `Voir les ${formaterNombre(contacts.total)} contacts`,
          repere: { genre: 'icone', nom: 'contacts' },
          ouvrir: () => {
            // La liste des contacts reprend cette recherche, sans les filtres d'avant.
            memoriserSansFiltre({ recherche: saisie.trim() })
            aller('/contacts')
          },
        })
      }
      groupes.push({ titre: 'Contacts', lignes })
    }
    if (biens.phase === 'pret' && biens.biens.length > 0) {
      const lignes: Ligne[] = biens.biens.map((bien) => ({
        cle: `bien-${bien.id}`,
        titre: adresseBien(bien),
        detail: detailBien(bien) || undefined,
        repere: { genre: 'bien' },
        ouvrir: () => aller(`/biens/${bien.id}`, adresseBien(bien)),
      }))
      if (biens.total > biens.biens.length) {
        lignes.push({
          cle: 'biens-tous',
          titre: `Voir les ${formaterNombre(biens.total)} biens`,
          repere: { genre: 'icone', nom: 'biens' },
          ouvrir: () => {
            memoriserFiltresBiens({ ...FILTRES_BIENS_VIDES, recherche: saisie.trim() })
            aller('/biens')
          },
        })
      }
      groupes.push({ titre: 'Biens', lignes })
    }
    if (pages.length > 0) {
      groupes.push({
        titre: 'Aller à',
        lignes: pages.map((page) => ({
          cle: `page-${page.chemin}`,
          titre: page.libelle,
          repere: { genre: 'icone', nom: page.icone },
          ouvrir: () => aller(page.chemin),
        })),
      })
    }
  }

  const lignes = groupes.flatMap((groupe) => groupe.lignes)
  const rang = choix.pour === saisie ? Math.min(choix.rang, lignes.length - 1) : 0
  const choisie = lignes[rang]
  const enCours = contacts.phase === 'chargement' || biens.phase === 'chargement'
  const erreurs = [
    contacts.phase === 'erreur' ? `Contacts : ${contacts.message}` : null,
    biens.phase === 'erreur' ? `Biens : ${biens.message}` : null,
  ].filter((message) => message !== null)
  const rien = saisie.trim() !== '' && !enCours && lignes.length === 0 && erreurs.length === 0

  function surTouche(evenement: KeyboardEvent<HTMLInputElement>) {
    if (evenement.key === 'ArrowDown' || evenement.key === 'ArrowUp') {
      evenement.preventDefault()
      const sens = evenement.key === 'ArrowDown' ? 1 : -1
      setChoix({ pour: saisie, rang: rangSuivant(rang, lignes.length, sens) })
      return
    }
    if (evenement.key === 'Enter') {
      evenement.preventDefault()
      choisie?.ouvrir()
    }
  }

  // La ligne choisie aux flèches reste visible quand la liste défile.
  useLayoutEffect(() => {
    if (choisie === undefined) return
    dialogue.current
      ?.querySelector(`[data-ligne="${CSS.escape(choisie.cle)}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [choisie])

  let rangLigne = -1
  return (
    <dialog
      ref={dialogue}
      aria-labelledby={idTitre}
      {...{ [ATTRIBUT_RECHERCHE]: '' }}
      onCancel={(evenement) => {
        evenement.preventDefault()
        onFermer()
      }}
      onClick={(evenement) => {
        if (evenement.target === evenement.currentTarget) onFermer()
      }}
      className="fenetre-recherche m-0 h-dvh max-h-none w-full max-w-none bg-surface text-encre backdrop:bg-black/45 backdrop:backdrop-blur-[2px] md:mx-auto md:mt-[12dvh] md:h-fit md:max-h-[76dvh] md:w-[38.75rem] md:max-w-[calc(100vw-4rem)] md:rounded-2xl md:shadow-2xl md:ring-1 md:ring-bord"
    >
      <div className="flex h-dvh flex-col md:h-auto md:max-h-[76dvh]">
        <h2 id={idTitre} className="sr-only">
          Rechercher
        </h2>
        <div className="flex items-center gap-3 border-b border-bord py-2 pr-2 pl-4 md:py-3 md:pr-3 md:pl-5">
          <Icone nom="recherche" className="size-5 shrink-0 text-encre-douce" />
          <input
            type="search"
            role="combobox"
            aria-label="Rechercher un contact, un bien ou une page"
            aria-expanded={lignes.length > 0}
            aria-controls={idListe}
            aria-autocomplete="list"
            aria-activedescendant={choisie === undefined ? undefined : `${idListe}-${rang}`}
            placeholder="Nom, téléphone, adresse ou page"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            value={saisie}
            onChange={(evenement) => setSaisie(evenement.target.value)}
            onKeyDown={surTouche}
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-encre outline-none placeholder:text-encre-douce md:text-[1.0625rem] [&::-webkit-search-cancel-button]:hidden"
          />
          {saisie !== '' && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                setSaisie('')
                dialogue.current?.querySelector<HTMLInputElement>('input')?.focus()
              }}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              <Icone nom="fermer" className="size-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer la recherche"
            className="flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-medium text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            <span className="md:hidden">Fermer</span>
            <kbd className="hidden rounded-md px-1.5 py-0.5 font-sans text-xs ring-1 ring-bord-fort md:inline">
              Échap
            </kbd>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-2.5 md:pb-3.5">
          <ul id={idListe} role="listbox" aria-label="Résultats" className="flex flex-col gap-0.5">
            {groupes.map((groupe) => (
              <li key={groupe.titre} role="presentation">
                <p
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-mini font-bold tracking-wider text-encre-douce uppercase"
                >
                  {groupe.titre}
                </p>
                <ul role="group" aria-label={groupe.titre} className="flex flex-col gap-0.5">
                  {groupe.lignes.map((ligne) => {
                    rangLigne += 1
                    const rangCourant = rangLigne
                    const active = rangCourant === rang
                    return (
                      <li
                        key={ligne.cle}
                        id={`${idListe}-${rangCourant}`}
                        role="option"
                        aria-selected={active}
                        data-ligne={ligne.cle}
                        onClick={ligne.ouvrir}
                        onMouseMove={() => {
                          if (!active) setChoix({ pour: saisie, rang: rangCourant })
                        }}
                        className={`relative isolate flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${active ? '' : 'hover:bg-creux'}`}
                      >
                        {active && (
                          <FondGlissant
                            groupe={groupeFond}
                            duree={120}
                            className="inset-0 -z-10 rounded-lg bg-accent-doux"
                          />
                        )}
                        <Repere repere={ligne.repere} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-semibold text-encre">{ligne.titre}</span>
                          {ligne.detail !== undefined && (
                            <span className="truncate text-sm text-encre-douce">
                              {ligne.detail}
                            </span>
                          )}
                        </span>
                        {active && (
                          <span
                            aria-hidden="true"
                            className="hidden text-sm text-encre-douce lg:inline"
                          >
                            Entrée
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
          <div aria-live="polite" className="px-3">
            {enCours && <p className="py-2 text-sm text-encre-douce">Recherche…</p>}
            {erreurs.map((message) => (
              <p key={message} role="alert" className="py-2 text-sm font-medium text-danger">
                La recherche a échoué. {message}
              </p>
            ))}
            {rien && (
              <p className="py-3 text-sm text-encre-douce">
                Aucun contact, bien ni page ne correspond à « {saisie.trim()} ».
              </p>
            )}
            {saisie.trim() === '' && recentes.length === 0 && (
              <p className="py-3 text-sm text-encre-douce">
                Tapez un nom, un téléphone, un morceau d’adresse ou le nom d’une page.
              </p>
            )}
          </div>
        </div>

        {/* Le rappel des touches, sur ordinateur seulement (pas de clavier au téléphone). */}
        <div className="hidden items-center gap-4 border-t border-bord px-5 py-3 text-sm text-encre-douce lg:flex">
          <span>↑ ↓ choisir</span>
          <span>Entrée ouvrir</span>
          <button
            type="button"
            onClick={() => {
              onFermer()
              ouvrirMenuCreation()
            }}
            className="rounded-md px-1 hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            N créer
          </button>
        </div>
      </div>
    </dialog>
  )
}

/** Le repère d'une ligne : initiales d'un contact, carré d'un bien, dessin d'une page. */
function Repere({ repere }: { repere: Ligne['repere'] }) {
  if (repere.genre === 'initiales') {
    return (
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-creux text-sm font-semibold text-encre"
      >
        {repere.texte}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center text-encre-douce ${repere.genre === 'bien' ? 'rounded-lg bg-creux' : ''}`}
    >
      <Icone nom={repere.genre === 'bien' ? 'biens' : repere.nom} className="size-5" />
    </span>
  )
}
