import { useEffect, useState } from 'react'
import ElementsRetires from '../../components/ElementsRetires'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import {
  libelleTypeCampagne,
  lireCampagnesRetirees,
  restaurerCampagne,
  type Campagne,
} from './campagnes'

/** En pied de la liste des campagnes : les campagnes retirées, à restaurer. */
export default function CampagnesRetirees({ onRestauree }: { onRestauree: () => void }) {
  const { notifier } = useNotifications()
  const [campagnes, setCampagnes] = useState<Campagne[]>([])
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    void lireCampagnesRetirees(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setCampagnes(resultat.donnees)
    })
    return () => {
      actif = false
    }
  }, [tour])

  async function restaurer(id: string) {
    const resultat = await restaurerCampagne(exigerSupabase(), id)
    if (!resultat.ok) return resultat.erreur.message
    notifier('succes', 'Campagne restaurée')
    setTour((t) => t + 1)
    onRestauree()
    return null
  }

  return (
    <ElementsRetires
      titre="Campagnes retirées"
      elements={campagnes.map((campagne) => ({
        id: campagne.id,
        nom: campagne.nom,
        detail: `${libelleTypeCampagne(campagne.type)} · retirée le ${formaterDate(
          dateDuJour(new Date(campagne.archived_at ?? campagne.created_at)),
        )}`,
      }))}
      onRestaurer={restaurer}
    />
  )
}
