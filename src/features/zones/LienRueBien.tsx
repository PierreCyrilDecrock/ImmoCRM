import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { lire } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import type { Zone } from './zones'

/**
 * Sur la fiche d'un bien, la rue où la base l'a rangé (et le quartier ou le secteur de cette
 * rue), en lien vers la fiche de la rue. Rien tant qu'elle se lit, ni si elle est illisible :
 * c'est un repère, pas une information de la fiche.
 */
export default function LienRueBien({
  zoneId,
  prefixe,
}: {
  zoneId: string | null
  /** Un texte devant le lien, affiché avec lui seulement (« Rangé dans la rue »). */
  prefixe?: string
}) {
  const [noms, setNoms] = useState<{ rue: Zone; parent: string | null } | null>(null)

  useEffect(() => {
    let actif = true
    if (zoneId === null) return
    const client = exigerSupabase()
    void lire(client, 'zones', zoneId).then(async (rue) => {
      if (!actif || !rue.ok || rue.donnees.archived_at !== null) return
      const parentId = rue.donnees.parent_id
      const parent = parentId === null ? null : await lire(client, 'zones', parentId)
      if (!actif) return
      setNoms({ rue: rue.donnees, parent: parent?.ok === true ? parent.donnees.nom : null })
    })
    return () => {
      actif = false
    }
  }, [zoneId])

  if (zoneId === null || noms === null || noms.rue.id !== zoneId) return null
  const lien = (
    <Link
      to={`/zones/${noms.rue.id}`}
      className="flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium text-accent-fort underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
    >
      <Icone nom="lieu" className="size-4 shrink-0" />
      <span>
        <span className="sr-only">Zone de prospection : </span>
        {noms.rue.nom}
        {noms.parent !== null && (
          <span className="font-normal text-encre-douce">, {noms.parent}</span>
        )}
      </span>
    </Link>
  )
  if (prefixe === undefined) return lien
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-encre-douce">
      {prefixe}
      {lien}
    </p>
  )
}
