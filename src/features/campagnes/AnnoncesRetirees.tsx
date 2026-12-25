import { useEffect, useState } from 'react'
import ElementsRetires from '../../components/ElementsRetires'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour, formaterDate } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { lireAnnoncesRetirees, restaurerAnnonce, type AnnoncePige } from './campagnes'
import { titreLigneAnnonce } from './liste-pige'

/** En pied de la pige : les annonces retirées, à restaurer. */
export default function AnnoncesRetirees({ onRestauree }: { onRestauree: () => void }) {
  const { notifier } = useNotifications()
  const [annonces, setAnnonces] = useState<AnnoncePige[]>([])
  const [tour, setTour] = useState(0)

  useEffect(() => {
    let actif = true
    void lireAnnoncesRetirees(exigerSupabase()).then((resultat) => {
      if (actif && resultat.ok) setAnnonces(resultat.donnees)
    })
    return () => {
      actif = false
    }
  }, [tour])

  async function restaurer(id: string) {
    const resultat = await restaurerAnnonce(exigerSupabase(), id)
    if (!resultat.ok) return resultat.erreur.message
    notifier('succes', 'Annonce restaurée')
    setTour((t) => t + 1)
    onRestauree()
    return null
  }

  return (
    <ElementsRetires
      titre="Annonces retirées"
      elements={annonces.map((annonce) => ({
        id: annonce.id,
        nom: titreLigneAnnonce(annonce, null),
        detail: `Retirée le ${formaterDate(
          dateDuJour(new Date(annonce.archived_at ?? annonce.created_at)),
        )}`,
      }))}
      onRestaurer={restaurer}
    />
  )
}
