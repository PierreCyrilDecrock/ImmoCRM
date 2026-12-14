import { useEffect, useState } from 'react'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { listerPhotosPrincipales } from '../biens/photos'
import { lireMandatsActifs, type MandatAffiche } from './mandats'
import { lireSuiviMandats, type SuiviLu } from './suivi-mandats'

export type EtatMandatsActifs =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; mandats: MandatAffiche[]; tronque: boolean }

export type MandatsActifs = {
  etat: EtatMandatsActifs
  /** Compte rendu, checklist et vente en cours de chaque mandat ; vide tant qu'ils manquent. */
  suivis: ReadonlyMap<string, SuiviLu>
  /** Les biens qui ont une photo ; `null` tant que ce n'est pas lu (ou si la lecture échoue). */
  biensAvecPhoto: ReadonlySet<string> | null
}

/**
 * Les mandats en cours de la vue Mandats, la fin la plus proche d'abord, puis leur suivi
 * (trois lectures pour toute la liste, `lireSuiviMandats`) et, pour la colonne « Mise en
 * vente » du tableau, les biens qui ont une photo (une lecture). La liste s'affiche sans
 * attendre le suivi ; sans lui, les colonnes qui en dépendent restent vides.
 */
export function useMandatsActifs(avecPhotos: boolean): MandatsActifs {
  const [etat, setEtat] = useState<EtatMandatsActifs>({ phase: 'chargement' })
  const [suivis, setSuivis] = useState<ReadonlyMap<string, SuiviLu>>(new Map())
  const [biensAvecPhoto, setBiensAvecPhoto] = useState<ReadonlySet<string> | null>(null)

  useEffect(() => {
    let actif = true
    void (async () => {
      const client = exigerSupabase()
      const resultat = await lireMandatsActifs(client)
      if (!actif) return
      if (!resultat.ok) {
        setEtat({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      setEtat({ phase: 'pret', ...resultat.donnees })
      const mandats = resultat.donnees.mandats
      const idsBiens = [...new Set(mandats.map((affiche) => affiche.mandat.bien_id))]
      const [suivi, photos] = await Promise.all([
        lireSuiviMandats(
          client,
          mandats.map((affiche) => affiche.id),
          dateDuJour(),
        ),
        avecPhotos ? listerPhotosPrincipales(client, idsBiens) : null,
      ])
      if (!actif) return
      if (suivi.ok) setSuivis(suivi.donnees)
      if (photos !== null && photos.ok) {
        setBiensAvecPhoto(new Set(photos.donnees.map((photo) => photo.bien_id)))
      }
    })()
    return () => {
      actif = false
    }
  }, [avecPhotos])

  return { etat, suivis, biensAvecPhoto }
}
