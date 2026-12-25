import { useEffect, useState } from 'react'
import ElementsRetires from '../../components/ElementsRetires'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { lireToutesZones, restaurerZone, zonesRestaurables, type Zone } from './zones'

/** En pied de la liste des zones : les zones et les rues archivées, à restaurer. */
export default function ZonesArchivees({ onRestauree }: { onRestauree: () => void }) {
  const { notifier } = useNotifications()
  const [zones, setZones] = useState<Zone[]>([])
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    void lireToutesZones(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setZones(zonesRestaurables(resultat.donnees))
    })
    return () => {
      actif = false
    }
  }, [tour])

  async function restaurer(id: string) {
    const resultat = await restaurerZone(exigerSupabase(), id)
    if (!resultat.ok) {
      return resultat.erreur.genre === 'doublon'
        ? 'Une rue du même nom existe déjà : celle-ci ne peut pas être restaurée.'
        : resultat.erreur.message
    }
    notifier('succes', resultat.donnees.type === 'rue' ? 'Rue restaurée' : 'Zone restaurée')
    setTour((t) => t + 1)
    onRestauree()
    return null
  }

  const aujourdhui = dateDuJour()
  return (
    <ElementsRetires
      titre="Zones et rues archivées"
      elements={zones.map((zone) => {
        const jour = dateDuJour(new Date(zone.archived_at ?? aujourdhui))
        return {
          id: zone.id,
          nom: zone.nom,
          detail: `${zone.type === 'rue' ? 'Rue' : 'Zone'} · archivée le ${formaterDate(jour)}`,
        }
      })}
      onRestaurer={restaurer}
    />
  )
}
