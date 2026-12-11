import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import { ajouterJours } from '../../lib/dates'
import GestesMandat from './GestesMandat'
import PastilleRepere from './PastilleRepere'
import { ligneNumeroEtFin, natureMandat, pastilleJoursRestants } from './regles-mandat'
import { gestesMandat, quandCompteRendu, type SuiviMandat } from './suivi-vendeur'

type Props = { aujourdhui: string }

const MANDAT: SuiviMandat['mandat'] = {
  hors_etablissement: false,
  demande_expresse: false,
  date_signature: '2026-10-27',
  etat: 'actif',
  archived_at: null,
}

/**
 * Le mandat vu depuis le bien et la vue « Mandats » de la page Biens, sur la page
 * « Composants de l'interface » (étape G.2) : les pastilles des jours restants, trois lignes
 * de la liste (compte rendu dû et mise en vente, sous compromis, rien à faire) et le haut de
 * la carte du profil d'un bien. Données fictives, sans lecture.
 */
export default function ExemplesListeMandats({ aujourdhui }: Props) {
  const fin = (jours: number) => ({ date_fin: ajouterJours(aujourdhui, jours) })
  const lignes: {
    adresse: string
    detail: string
    jours: number
    suivi: Omit<SuiviMandat, 'mandat'>
  }[] = [
    {
      adresse: '12 rue de l’Exemple',
      detail: 'Exclusif · Camille Fictif · 315 000 €',
      jours: 47,
      suivi: {
        compteRendu: { genre: 'du' },
        miseEnVente: { faites: 0, total: 6 },
        etapeVente: null,
      },
    },
    {
      adresse: '3 impasse de la Démonstration',
      detail: 'Simple · Dominique Factice · 214 000 €',
      jours: 12,
      suivi: {
        compteRendu: { genre: 'en_retard', jours: 3 },
        miseEnVente: { faites: 4, total: 6 },
        etapeVente: 'compromis',
      },
    },
    {
      adresse: '8 allée du Modèle',
      detail: 'Semi-exclusif · Lou Essai · 239 000 €',
      jours: -3,
      suivi: {
        compteRendu: { genre: 'a_venir', jours: 6 },
        miseEnVente: { faites: 6, total: 6 },
        etapeVente: null,
      },
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap gap-2">
        {[47, 30, 1, 0, -3].map((jours) => (
          <PastilleRepere key={jours} repere={pastilleJoursRestants(fin(jours), aujourdhui)} />
        ))}
        <PastilleRepere repere={pastilleJoursRestants({ date_fin: null }, aujourdhui)} />
      </p>
      <Liste>
        {lignes.map((ligne) => {
          const gestes = gestesMandat({ mandat: MANDAT, ...ligne.suivi }, aujourdhui)
          return (
            <LigneListe
              key={ligne.adresse}
              titre={ligne.adresse}
              titreSurDeuxLignes
              finTitre={
                <PastilleRepere repere={pastilleJoursRestants(fin(ligne.jours), aujourdhui)} />
              }
              detail={ligne.detail}
              detailSurDeuxLignes
              sousDetail={gestes.length === 0 ? undefined : <GestesMandat gestes={gestes} />}
              vers="/plus/composants"
            />
          )
        })}
      </Liste>
      <div className="flex flex-col gap-1 rounded-2xl bg-surface p-4 ring-1 ring-bord">
        <p className="text-lg font-semibold tracking-tight text-encre">
          {natureMandat('exclusif')}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
          <span>{ligneNumeroEtFin({ numero: 'FICTIF-011', ...fin(47) }, aujourdhui)}</span>
          <PastilleRepere repere={pastilleJoursRestants(fin(47), aujourdhui)} />
        </p>
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
          <span className="font-semibold text-encre">Compte rendu au vendeur</span>
          <span className="font-semibold text-alerte">{quandCompteRendu({ genre: 'du' })}</span>
        </p>
      </div>
    </div>
  )
}
