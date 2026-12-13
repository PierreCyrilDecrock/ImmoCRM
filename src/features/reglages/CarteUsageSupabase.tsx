import { useEffect, useState } from 'react'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import Message from '../../components/Message'
import { accorder, formaterPoids } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import {
  LIMITE_BASE,
  LIMITE_FICHIERS,
  lireUsageSupabase,
  mesurer,
  SEUIL_AVERTISSEMENT,
  type MesureUsage,
  type UsageSupabase,
} from './usage-supabase'

const POURCENTAGE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

const COULEUR_JAUGE: Record<MesureUsage['niveau'], string> = {
  normal: 'bg-accent',
  alerte: 'bg-alerte',
  danger: 'bg-danger',
}

function Jauge({ libelle, mesure }: { libelle: string; mesure: MesureUsage }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-base text-encre">
        <span className="font-semibold">{libelle} : </span>
        {formaterPoids(mesure.octets)} sur {formaterPoids(mesure.limite)}, soit{' '}
        {POURCENTAGE.format(mesure.pourcentage)} %
      </p>
      <div
        role="progressbar"
        aria-label={libelle}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(mesure.pourcentage)}
        className="h-3 overflow-hidden rounded-full bg-creux ring-1 ring-bord ring-inset"
      >
        <div
          className={`h-full rounded-full ${COULEUR_JAUGE[mesure.niveau]}`}
          // Un trait reste visible dès les premiers octets.
          style={{ width: `${mesure.octets > 0 ? Math.max(mesure.pourcentage, 1) : 0}%` }}
        />
      </div>
    </div>
  )
}

/**
 * Réglages → Usage de Supabase (étape 4.6) : la taille de la base et la place des fichiers,
 * face aux limites de l'offre gratuite, avec un avertissement à 80 %.
 */
export default function CarteUsageSupabase() {
  const [etat, setEtat] = useState<
    | { phase: 'chargement' }
    | { phase: 'erreur'; message: string }
    | { phase: 'pret'; usage: UsageSupabase }
  >({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    void lireUsageSupabase(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setEtat(
        resultat.ok
          ? { phase: 'pret', usage: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [])

  if (etat.phase !== 'pret') {
    return (
      <Carte titre="Usage de Supabase">
        {etat.phase === 'chargement' ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">L’usage n’a pas pu être lu. {etat.message}</Message>
        )}
      </Carte>
    )
  }

  const base = mesurer(etat.usage.baseOctets, LIMITE_BASE)
  const fichiers = mesurer(etat.usage.fichiersOctets, LIMITE_FICHIERS)
  return (
    <Carte titre="Usage de Supabase">
      <div className="flex flex-col gap-4">
        <Jauge libelle="Base de données" mesure={base} />
        <Jauge libelle="Fichiers (photos, justificatifs)" mesure={fichiers} />
        <p className="text-sm text-encre-douce">
          {accorder(etat.usage.fichiers, 'fichier enregistré', 'fichiers enregistrés')}. Limites de
          l’offre gratuite : 500 Mo de base, 1 Go de fichiers. La bande passante (5 Go par mois) se
          lit dans le tableau de bord de Supabase, rubrique « Usage ».
        </p>
        {base.avertir && (
          <Message genre={base.niveau === 'danger' ? 'erreur' : 'info'}>
            La base dépasse {SEUIL_AVERTISSEMENT} % de sa limite. Au-delà de 500 Mo, elle passe en
            lecture seule : faites le tri des fiches inactives, ou passez à l’offre payante de
            Supabase.
          </Message>
        )}
        {fichiers.avertir && (
          <Message genre={fichiers.niveau === 'danger' ? 'erreur' : 'info'}>
            Les fichiers dépassent {SEUIL_AVERTISSEMENT} % de l’espace gratuit : supprimez les
            photos des biens vendus ou retirés, ou passez à l’offre payante de Supabase.
          </Message>
        )}
      </div>
    </Carte>
  )
}
