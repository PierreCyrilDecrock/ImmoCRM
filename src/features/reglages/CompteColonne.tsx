import { useEffect, useState } from 'react'
import EtatEnregistrement from '../../components/EtatEnregistrement'
import { exigerSupabase } from '../../lib/supabase'
import { useSession } from '../connexion/session-contexte'
import { initialesDe } from '../saisie/recents'
import { lireReglages } from './reglages'
import { nomDuCompte } from './nom-du-compte'

/**
 * Bas de la colonne de navigation, sur ordinateur (maquette Nav) : les initiales et le nom de
 * l'utilisateur (« Votre nom » des Réglages, sinon le début du courriel), puis l'état des
 * enregistrements et la version.
 */
export default function CompteColonne() {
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
