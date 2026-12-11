import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import Icone from '../../components/Icone'
import { exigerSupabase } from '../../lib/supabase'
import AvancementMiseEnVente from '../checklists/AvancementMiseEnVente'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { tacheCompteRendu } from './comptes-rendus'
import PastilleRepere from './PastilleRepere'
import { ligneNumeroEtFin, natureMandat, pastilleJoursRestants, type Mandat } from './regles-mandat'
import {
  compteRenduAFaire,
  etatCompteRendu,
  quandCompteRendu,
  tonCompteRendu,
  type EtatCompteRendu,
} from './suivi-vendeur'

type Props = {
  /** Le mandat en cours du bien. */
  mandat: Mandat
  aujourdhui: string
  /** Change après chaque geste sur la fiche : le compte rendu est relu. */
  version: number
}

const TEXTE_DU_TON = {
  neutre: 'text-encre',
  alerte: 'font-semibold text-alerte',
  danger: 'font-semibold text-danger',
} as const

/**
 * Le mandat en cours, dans le profil de la fiche d'un bien (revue de design n° 3,
 * proposition 5) : sa nature en titre (« Mandat exclusif »), « N° … · fin le 27 janv. » et les jours restants en pastille,
 * l'avancement de la mise en vente, l'état du compte rendu au vendeur, et le lien vers la
 * fiche du mandat. Sans mandat en cours, la fiche ne la montre pas ; l'onglet « Acquéreurs »
 * garde la carte complète et l'historique des mandats.
 */
export default function CarteMandatProfil({ mandat, aujourdhui, version }: Props) {
  // `null` : pas encore lu, ou illisible ; la ligne du compte rendu attend.
  const [compteRendu, setCompteRendu] = useState<EtatCompteRendu | null>(null)

  useEffect(() => {
    let actif = true
    void tacheCompteRendu(exigerSupabase(), mandat.id).then((resultat) => {
      if (!actif) return
      setCompteRendu(
        resultat.ok ? etatCompteRendu(resultat.donnees?.echeance ?? null, aujourdhui) : null,
      )
    })
    return () => {
      actif = false
    }
  }, [mandat.id, aujourdhui, version])

  const quand = compteRendu === null ? '' : quandCompteRendu(compteRendu)

  return (
    <Carte titre={natureMandat(mandat.type)}>
      <div className="flex flex-col gap-3">
        <div className="-mt-2">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
            <span>{ligneNumeroEtFin(mandat, aujourdhui)}</span>
            <PastilleRepere repere={pastilleJoursRestants(mandat, aujourdhui)} />
          </p>
        </div>
        <AvancementMiseEnVente
          mandatId={mandat.id}
          aujourdhui={aujourdhui}
          cle={mandat.updated_at}
          sansProchaine
        />
        {compteRendu !== null && quand !== '' && (
          <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
            <span className="font-semibold text-encre">Compte rendu au vendeur</span>
            <span className={TEXTE_DU_TON[tonCompteRendu(compteRendu)]}>
              {quand}
              {compteRenduAFaire(compteRendu) && (
                <>
                  {' · '}
                  <Link to={`/plus/mandats/${mandat.id}/compte-rendu`} className={CLASSES_LIEN}>
                    Préparer
                  </Link>
                </>
              )}
            </span>
          </p>
        )}
        <Link
          to={`/plus/mandats/${mandat.id}`}
          className="inline-flex min-h-11 items-center gap-1 self-start rounded-lg text-base font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Ouvrir le mandat
          <Icone nom="chevron" className="size-4" />
        </Link>
      </div>
    </Carte>
  )
}
