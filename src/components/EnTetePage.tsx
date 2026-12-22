import { useTitreColle } from './titre-colle'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { retourDuFil, type MaillonFil } from './en-tete-page'
import Icone from './Icone'
import MenuActions, { type ElementMenu } from './MenuActions'
import NavigationFiche from './NavigationFiche'

type Props = {
  /** Le titre de la page (`h1`), en Manrope. */
  titre: string
  /**
   * Fil d'Ariane, de la rubrique à la page ouverte (« Projets › Vendeurs › Léa Fausse ») ; le
   * dernier maillon, sans `vers`, est la page ouverte. Au téléphone, il se réduit à un lien de
   * retour vers la dernière page parente (« ‹ Vendeurs »).
   */
  fil?: readonly MaillonFil[]
  /** Petite ligne grise au-dessus du titre (« Projet de vente · Léa Fausse »). */
  surtitre?: ReactNode
  /** Nombre gris à droite du titre (« Contacts 248 »). */
  compteur?: number | string
  /** Ligne sous le titre (adresse, rôle, état). */
  sousTitre?: ReactNode
  /** L'action principale de la page (règle 4) : un seul bouton bleu, à droite du titre. */
  action?: ReactNode
  /** Actions secondaires (boutons blancs), posées avant l'action principale. */
  autresActions?: ReactNode
  /** Les actions rares, dans le menu « … » à droite. */
  menu?: { libelle: string; elements: readonly ElementMenu[] }
  /**
   * « 3 sur 20 ‹ › » : la fiche voisine dans la liste d'où l'on vient (tablette et
   * ordinateur ; touches K et J, gérées par la page).
   */
  parcours?: {
    position: string
    quoi: string
    onPrecedent?: () => void
    onSuivant?: () => void
    enCours?: boolean
  }
  /**
   * À gauche du titre, aligné en haut : ce qui illustre la page (les initiales d'un contact,
   * étape H.8).
   */
  illustration?: ReactNode
  /** Sous l'en-tête : les onglets de la page (`OngletsPage`). */
  children?: ReactNode
}

/**
 * L'en-tête d'une page de la nouvelle interface (maquettes c01, p02, étape H.1) : fil
 * d'Ariane et « 3 sur 20 » sur la première ligne, puis le titre avec son compteur, son
 * sous-titre et, à droite, les actions (au plus une principale) et le menu « … » ; enfin les
 * onglets. Au téléphone, le titre passe sur sa ligne, les actions dessous ; le fil devient un
 * lien de retour. Sans logique métier : la page donne tout.
 */
export default function EnTetePage({
  titre,
  fil,
  surtitre,
  compteur,
  sousTitre,
  action,
  autresActions,
  menu,
  parcours,
  illustration,
  children,
}: Props) {
  const titreColle = useRef<HTMLHeadingElement>(null)
  useTitreColle(titreColle, fil !== undefined)
  const retour = fil === undefined ? null : retourDuFil(fil)
  const aActions = action !== undefined || autresActions !== undefined || menu !== undefined
  return (
    <header className="flex min-w-0 flex-col gap-4">
      {(fil !== undefined || parcours !== undefined) && (
        <div className="flex min-h-11 items-center gap-3">
          {fil !== undefined && (
            <>
              {retour !== null && (
                <Link
                  to={retour.vers}
                  className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte md:hidden"
                >
                  <Icone nom="retour" className="size-5" />
                  {retour.libelle}
                </Link>
              )}
              <nav aria-label="Fil d’Ariane" className="min-w-0 max-md:hidden">
                <ol className="flex flex-wrap items-center gap-x-1.5 text-sm text-encre-douce">
                  {fil.map((maillon, rang) => (
                    <li key={`${maillon.libelle}-${rang}`} className="flex items-center gap-1.5">
                      {rang > 0 && <span aria-hidden="true">›</span>}
                      {maillon.vers !== undefined ? (
                        <Link
                          to={maillon.vers}
                          className="relative font-medium text-accent-texte before:absolute before:-inset-y-3 before:inset-x-0 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
                        >
                          {maillon.libelle}
                        </Link>
                      ) : (
                        <span aria-current={rang === fil.length - 1 ? 'page' : undefined}>
                          {maillon.libelle}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            </>
          )}
          {parcours !== undefined && (
            <div className="ml-auto max-md:hidden">
              <NavigationFiche {...parcours} />
            </div>
          )}
          {/* Au téléphone, le menu « … » monte sur la ligne du retour (fiche Contact, H.8). */}
          {menu !== undefined && fil !== undefined && (
            <div className="ml-auto md:hidden">
              <MenuActions libelle={menu.libelle} elements={menu.elements} />
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-72 items-start gap-3 md:gap-4">
          {illustration}
          <div className="flex min-w-0 flex-col gap-1">
            {surtitre !== undefined && <p className="text-sm text-encre-douce">{surtitre}</p>}
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1
                ref={titreColle}
                className="min-w-0 font-titre text-2xl leading-tight font-extrabold tracking-tight break-words text-encre md:text-titre"
              >
                {titre}
              </h1>
              {compteur !== undefined && (
                <span className="text-base text-encre-douce tabular-nums">{compteur}</span>
              )}
            </div>
            {sousTitre !== undefined && <div className="text-sm text-encre-douce">{sousTitre}</div>}
          </div>
        </div>
        {aActions && (
          <div
            className={`flex flex-wrap items-center gap-2 ${
              action === undefined && autresActions === undefined && fil !== undefined
                ? 'max-md:hidden'
                : ''
            }`}
          >
            {autresActions}
            {action}
            {menu !== undefined && (
              <div className={fil !== undefined ? 'max-md:hidden' : ''}>
                <MenuActions libelle={menu.libelle} elements={menu.elements} />
              </div>
            )}
          </div>
        )}
      </div>
      {children}
    </header>
  )
}
