import { useEffect, useState } from 'react'
import EtatEnregistrement from '../../components/EtatEnregistrement'
import { LIBELLES_ENREGISTREMENT, useEtatEnregistrement } from '../../lib/etat-enregistrement'
import { libelleVersion, VERSION } from '../../lib/version'
import type { TailleColonne } from '../../lib/navigation-colonne'
import { exigerSupabase } from '../../lib/supabase'
import { useSession } from '../connexion/session-contexte'
import { initialesDe } from '../saisie/recents'
import { lireReglages } from './reglages'
import { nomDuCompte } from './nom-du-compte'

/** La couleur du point de chaque état des enregistrements. */
const PASTILLES_ETAT = {
  enregistre: 'bg-succes',
  en_cours: 'bg-accent',
  hors_ligne: 'bg-alerte',
} as const

/**
 * Bas de la colonne de navigation, sur ordinateur (maquette Nav) : les initiales et le nom de
 * l'utilisateur (« Votre nom » des Réglages, sinon le début du courriel), puis l'état des
 * enregistrements et la version. Colonne ouverte : tout est écrit. Réduite : les initiales et
 * le prénom. Minimale : les initiales seules ; l'état et la version sont dans la bulle, et un
 * point de couleur sur les initiales dit l'état des enregistrements.
 */
export default function CompteColonne({ taille }: { taille: TailleColonne }) {
  const etat = useEtatEnregistrement()
  const { session } = useSession()
  const [nomAffiche, setNomAffiche] = useState('')
  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setNomAffiche(resultat.donnees.nom_affiche)
    })
    return () => {
      actif = false
    }
  }, [])
  const nom = nomDuCompte(nomAffiche, session?.user.email)

  if (taille !== 'ouvert') {
    const bulle = `${nom} · ${LIBELLES_ENREGISTREMENT[etat]} · ${libelleVersion(VERSION)}`
    return (
      <div
        title={bulle}
        className={`flex items-center gap-2 ${taille === 'minimum' ? 'justify-center' : ''}`}
      >
        <span
          aria-hidden="true"
          className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-inverse-creux text-micro font-bold text-sur-inverse"
        >
          {initialesDe(nom)}
          <span
            className={`absolute -right-px -bottom-px size-2.5 rounded-full ring-2 ring-inverse ${PASTILLES_ETAT[etat]}`}
          />
        </span>
        {taille === 'reduit' && (
          <span className="min-w-0 truncate text-xs font-semibold text-sur-inverse">
            {nom.split(/\s+/)[0]}
          </span>
        )}
        <span className="sr-only">{bulle}</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-inverse-creux/60 p-2.5">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-inverse-creux text-xs font-bold text-sur-inverse"
      >
        {initialesDe(nom)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-sur-inverse">{nom}</p>
        <EtatEnregistrement />
      </div>
    </div>
  )
}
