import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { listerPropositionsDuBien } from '../acquereurs/biens-proposes'
import { listerDemandesSurBien } from '../acquereurs/projets-acquereurs'
import { nomComplet } from '../contacts/contacts'
import type { CibleOffre } from './FenetreOffre'

/**
 * D'où vient une offre sur un bien : un acquéreur en cours qui a ce bien dans sa sélection
 * (sans l'avoir refusé) ou dont la demande portait sur lui. Lu par la rubrique « Offres sur le
 * bien » et par « Nouvelle offre » du menu « … » de la fiche (étape H.10).
 */
export function useCibleOffreBien(bienId: string, version: number | undefined): CibleOffre {
  const [projets, setProjets] = useState<{ valeur: string; libelle: string }[]>([])

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      listerPropositionsDuBien(client, bienId),
      listerDemandesSurBien(client, bienId),
    ]).then(([propositions, demandes]) => {
      if (!actif) return
      const options = new Map<string, string>()
      if (propositions.ok) {
        for (const { propose, projet, contact } of propositions.donnees) {
          if (projet === null || projet.etat !== 'actif' || projet.archived_at !== null) continue
          if (propose.reaction === 'refuse') continue
          options.set(projet.id, contact === null ? 'Acquéreur sans fiche' : nomComplet(contact))
        }
      }
      if (demandes.ok) {
        for (const { projet, contact } of demandes.donnees) {
          if (projet.etat !== 'actif' || projet.archived_at !== null) continue
          options.set(projet.id, contact === null ? 'Acquéreur sans fiche' : nomComplet(contact))
        }
      }
      setProjets([...options].map(([valeur, libelle]) => ({ valeur, libelle })))
    })
    return () => {
      actif = false
    }
  }, [bienId, version])

  return { genre: 'bien', bienId, projets }
}
