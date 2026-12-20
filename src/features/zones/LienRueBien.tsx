import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../../components/Icone'
import { lire, listerPage } from '../../lib/donnees'
import { exigerSupabase } from '../../lib/supabase'
import { cheminZone, type Zone } from './zones'

const CLASSES_LIEN =
  'font-medium text-accent-fort underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/**
 * Sur la fiche d'un bien, la rue où la base l'a rangé, en lien vers la fiche de la rue, puis les
 * zones dessinées qui contiennent le bien (« Zones : Thabor, Rennes centre »), calculées d'après
 * `zone_biens` (étape I.4). Rien tant que la rue se lit, ni si elle est illisible : c'est un
 * repère, pas une information de la fiche. Les zones sont omises si le bien n'est dans aucune.
 */
export default function LienRueBien({
  zoneId,
  bienId,
  prefixe,
}: {
  zoneId: string | null
  /** Le bien : sans lui, seule la rue est montrée. */
  bienId?: string
  /** Un texte devant le lien, affiché avec lui seulement (« Rangé dans la rue »). */
  prefixe?: string
}) {
  const [rue, setRue] = useState<Zone | null>(null)
  const [zones, setZones] = useState<{ bienId: string; liste: Zone[] } | null>(null)

  useEffect(() => {
    let actif = true
    if (zoneId === null) return
    void lire(exigerSupabase(), 'zones', zoneId).then((lue) => {
      if (!actif || !lue.ok || lue.donnees.archived_at !== null) return
      setRue(lue.donnees)
    })
    return () => {
      actif = false
    }
  }, [zoneId])

  useEffect(() => {
    let actif = true
    if (bienId === undefined) return
    const client = exigerSupabase()
    void (async () => {
      const lignes = await listerPage(client, 'zone_biens', {
        filtres: [{ colonne: 'bien_id', genre: 'egal', valeur: bienId }],
        tri: [{ colonne: 'zone_id' }],
        debut: 0,
        taille: 50,
      })
      if (!lignes.ok || lignes.donnees.lignes.length === 0) {
        if (actif) setZones({ bienId, liste: [] })
        return
      }
      const lues = await listerPage(client, 'zones', {
        filtres: [
          { colonne: 'id', genre: 'parmi', valeur: lignes.donnees.lignes.map((l) => l.zone_id) },
        ],
        tri: [{ colonne: 'nom' }, { colonne: 'id' }],
        debut: 0,
        taille: 50,
      })
      if (actif) setZones({ bienId, liste: lues.ok ? lues.donnees.lignes : [] })
    })()
    return () => {
      actif = false
    }
  }, [bienId])

  const rueLue = zoneId !== null && rue !== null && rue.id === zoneId ? rue : null
  const zonesLues = bienId !== undefined && zones?.bienId === bienId ? zones.liste : []
  if (rueLue === null && zonesLues.length === 0) return null

  const contenu = (
    <>
      {rueLue !== null && (
        <Link
          to={cheminZone(rueLue.id)}
          className="flex min-h-11 w-fit items-center gap-1.5 text-sm focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone nom="lieu" className="size-4 shrink-0" />
          <span className={CLASSES_LIEN}>
            <span className="sr-only">Rue : </span>
            {rueLue.nom}
          </span>
        </Link>
      )}
      {zonesLues.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-encre-douce">
          <span>{zonesLues.length > 1 ? 'Zones :' : 'Zone :'}</span>
          {zonesLues.map((zone, rang) => (
            <span key={zone.id}>
              {rang > 0 && ', '}
              <Link
                to={cheminZone(zone.id)}
                className={`${CLASSES_LIEN} inline-flex min-h-11 items-center`}
              >
                {zone.nom}
              </Link>
            </span>
          ))}
        </p>
      )}
    </>
  )
  if (prefixe === undefined || rueLue === null)
    return <div className="flex flex-col">{contenu}</div>
  return (
    <div className="flex flex-col">
      <p className="text-sm text-encre-douce">{prefixe}</p>
      {contenu}
    </div>
  )
}
