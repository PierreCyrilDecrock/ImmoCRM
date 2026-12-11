import { useEffect, useState } from 'react'
import BarreAvancement from '../../components/BarreAvancement'
import { exigerSupabase } from '../../lib/supabase'
import { lireChecklistMandat } from './checklists'
import {
  avancementChecklist,
  etatLigne,
  ordonnerLignes,
  phraseAvancement,
  phraseLigne,
  type LigneChecklist,
} from './regles-checklist'

type Props = {
  mandatId: string
  aujourdhui: string
  /** Change quand le mandat change : la checklist est relue. */
  cle: string
  /** Sans la ligne « Prochaine étape » (carte du mandat dans le profil d'un bien). */
  sansProchaine?: boolean
}

/**
 * L'avancement de la checklist de mise en vente d'un mandat, sur les fiches du bien et du
 * projet de vente : « Mise en vente : 3 sur 6 », la barre, et la prochaine ligne à faire. La
 * checklist elle-même se coche sur la fiche du mandat.
 */
export default function AvancementMiseEnVente({
  mandatId,
  aujourdhui,
  cle,
  sansProchaine = false,
}: Props) {
  const [lignes, setLignes] = useState<LigneChecklist[] | null | 'erreur'>(null)

  useEffect(() => {
    let actif = true
    void lireChecklistMandat(exigerSupabase(), mandatId).then((resultat) => {
      if (actif) setLignes(resultat.ok ? resultat.donnees : 'erreur')
    })
    return () => {
      actif = false
    }
  }, [mandatId, cle])

  if (lignes === null) return null
  if (lignes === 'erreur') {
    return (
      <p className="text-sm text-danger">L’avancement de la mise en vente n’a pas pu être lu.</p>
    )
  }
  const avancement = avancementChecklist(lignes)
  if (avancement.total === 0) return null
  // La prochaine : la ligne à faire dont l'échéance est la plus proche (même ordre que la fiche).
  const prochaine = ordonnerLignes(lignes).find((ligne) => ligne.faite_le === null)
  const date = prochaine === undefined ? null : phraseLigne(prochaine, aujourdhui)

  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-encre">Mise en vente</span>
        <span className="text-encre-douce tabular-nums">{phraseAvancement(avancement)}</span>
      </p>
      <BarreAvancement
        libelle="Avancement de la mise en vente"
        faites={avancement.faites}
        total={avancement.total}
      />
      {!sansProchaine && prochaine !== undefined && (
        <p
          className={`text-sm ${etatLigne(prochaine, aujourdhui) === 'en_retard' ? 'text-alerte' : 'text-encre-douce'}`}
        >
          Prochaine étape : {prochaine.libelle}
          {date === null ? '' : ` · ${date}`}
        </p>
      )}
    </div>
  )
}
