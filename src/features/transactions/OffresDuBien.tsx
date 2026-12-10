import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { listerPropositionsDuBien } from '../acquereurs/biens-proposes'
import { listerDemandesSurBien } from '../acquereurs/projets-acquereurs'
import type { Bien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import SectionOffres from './SectionOffres'

type Props = { bien: Bien; lectureSeule?: boolean; version?: number; onChangement: () => void }

/**
 * Rubrique « Offres » d'une fiche Bien. Une nouvelle offre vient d'un acquéreur en cours qui
 * a ce bien dans sa sélection (sans l'avoir refusé) ou dont la demande portait sur lui.
 */
export default function OffresDuBien({ bien, lectureSeule = false, version, onChangement }: Props) {
  const [projets, setProjets] = useState<{ valeur: string; libelle: string }[]>([])

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      listerPropositionsDuBien(client, bien.id),
      listerDemandesSurBien(client, bien.id),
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
  }, [bien.id, version])

  return (
    <SectionOffres
      cible={{ genre: 'bien', bienId: bien.id, projets }}
      lectureSeule={lectureSeule}
      version={version}
      onChangement={onChangement}
    />
  )
}
