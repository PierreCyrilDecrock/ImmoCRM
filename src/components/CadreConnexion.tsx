import type { ReactNode } from 'react'
import { libelleVersion, VERSION } from '../lib/version'

type Props = {
  /** Titre de la carte (« Connexion ») ; aucun pour l'écran d'attente de la session. */
  titre?: string
  children: ReactNode
}

/**
 * Cadre commun aux écrans affichés hors session (maquette x01, étape H.2) : sur le fond
 * sombre de la colonne de navigation, une carte blanche centrée de 380 px au plus, qui porte
 * le logo et le nom de l'application, le titre et le contenu ; la version dessous. Au
 * téléphone, la carte prend toute la largeur, avec une marge.
 */
export default function CadreConnexion({ titre, children }: Props) {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto bg-inverse">
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-[23.75rem]">
          <div className="flex flex-col gap-5 rounded-2xl bg-surface p-6 shadow-xl sm:p-8">
            <p className="flex items-center gap-2.5">
              <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-9" />
              <span className="font-titre text-lg font-extrabold tracking-tight text-encre">
                ImmoCRM
              </span>
            </p>
            {titre !== undefined && (
              <h1 className="font-titre text-2xl font-bold tracking-tight text-encre">{titre}</h1>
            )}
            <div>{children}</div>
          </div>
          <p className="mt-4 text-center text-xs text-sur-inverse-doux">
            {libelleVersion(VERSION)}
          </p>
        </div>
      </div>
    </main>
  )
}
