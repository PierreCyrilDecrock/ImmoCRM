import { useEffect, useState } from 'react'
import { useEnLigne } from '../lib/etat-reseau'
import Icone from './Icone'

/** Le temps pendant lequel le bandeau dit que le réseau est revenu, sortie comprise. */
const RETOUR_MS = 1220

/**
 * Bandeau « Connexion perdue », affiché en haut de l'écran tant que le réseau manque.
 * L'application ne fonctionne pas hors réseau : le bandeau prévient, sans rien bloquer.
 * Il descend en arrivant ; au retour du réseau, il passe au vert une seconde puis remonte.
 */
export default function BandeauHorsLigne() {
  const enLigne = useEnLigne()
  const [avant, setAvant] = useState(enLigne)
  const [retrouve, setRetrouve] = useState(false)
  if (avant !== enLigne) {
    setAvant(enLigne)
    setRetrouve(enLigne)
  }

  useEffect(() => {
    if (!retrouve) return
    const minuterie = window.setTimeout(() => setRetrouve(false), RETOUR_MS)
    return () => window.clearTimeout(minuterie)
  }, [retrouve])

  return (
    <div role="status" className="overflow-hidden">
      {(!enLigne || retrouve) && (
        <p
          className={`bandeau-reseau flex items-center justify-center gap-2 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-center text-sm font-semibold ${
            enLigne
              ? 'bandeau-reseau-part bg-succes-doux text-succes'
              : 'bg-alerte-doux text-alerte'
          }`}
        >
          <Icone nom={enLigne ? 'succes' : 'horsLigne'} className="size-5" />
          {enLigne
            ? 'Réseau retrouvé.'
            : 'Connexion perdue. Vos modifications ne seront pas enregistrées.'}
        </p>
      )}
    </div>
  )
}
