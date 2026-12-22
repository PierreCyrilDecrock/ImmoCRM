import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BarreAvancement from '../../components/BarreAvancement'
import Carte from '../../components/Carte'
import Icone from '../../components/Icone'
import { exigerSupabase } from '../../lib/supabase'
import { lireChecklistMandat } from '../checklists/checklists'
import {
  avancementChecklist,
  delaiLigneCourt,
  etatLigne,
  phraseAvancement,
  type LigneChecklist,
} from '../checklists/regles-checklist'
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
  /** Change après chaque geste sur la fiche : la checklist et le compte rendu sont relus. */
  version: number
}

const TEXTE_DU_TON = {
  neutre: 'text-encre',
  alerte: 'font-semibold text-alerte',
  danger: 'font-semibold text-danger',
} as const

/**
 * La carte « Mise en vente » de la vue d'ensemble d'un bien en mandat (maquette b03, étape
 * H.10 ; elle reprend la carte du mandat du profil, revue n° 3, proposition 5) : « 3 sur 6 »
 * et sa barre, chaque ligne de la checklist cochée ou non (« ○ Photos · dans 1 j »), puis le
 * mandat lui-même (« Mandat exclusif · N° … · fin le 27 janv. », les jours restants), le
 * compte rendu au vendeur et « Ouvrir le mandat ». La checklist se coche sur la fiche du
 * mandat. Sans mandat en cours, la fiche ne la montre pas.
 */
export default function CarteMiseEnVente({ mandat, aujourdhui, version }: Props) {
  // `null` : pas encore lu ; `'erreur'` : illisible.
  const [lignes, setLignes] = useState<LigneChecklist[] | null | 'erreur'>(null)
  // `null` : pas encore lu, ou illisible ; la ligne du compte rendu attend.
  const [compteRendu, setCompteRendu] = useState<EtatCompteRendu | null>(null)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireChecklistMandat(client, mandat.id),
      tacheCompteRendu(client, mandat.id),
    ]).then(([checklist, tache]) => {
      if (!actif) return
      setLignes(checklist.ok ? checklist.donnees : 'erreur')
      setCompteRendu(tache.ok ? etatCompteRendu(tache.donnees?.echeance ?? null, aujourdhui) : null)
    })
    return () => {
      actif = false
    }
  }, [mandat.id, mandat.updated_at, aujourdhui, version])

  const actives = Array.isArray(lignes) ? lignes.filter((ligne) => ligne.archived_at === null) : []
  const avancement = avancementChecklist(actives)
  const quand = compteRendu === null ? '' : quandCompteRendu(compteRendu)

  return (
    <Carte
      titre="Mise en vente"
      action={
        avancement.total > 0 && (
          <span className="text-sm font-semibold text-encre-douce tabular-nums">
            {phraseAvancement(avancement)}
          </span>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {lignes === 'erreur' && (
          <p className="text-sm text-danger">La checklist de mise en vente n’a pas pu être lue.</p>
        )}
        {Array.isArray(lignes) && avancement.total === 0 && (
          <p className="text-sm text-encre-douce">Aucune ligne de mise en vente sur ce mandat.</p>
        )}
        {avancement.total > 0 && (
          <>
            <BarreAvancement
              libelle="Avancement de la mise en vente"
              faites={avancement.faites}
              total={avancement.total}
            />
            <ul
              className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm"
              aria-label="Checklist de mise en vente"
            >
              {actives.map((ligne) => {
                const faite = ligne.faite_le !== null
                const delai = delaiLigneCourt(ligne, aujourdhui)
                const retard = etatLigne(ligne, aujourdhui) === 'en_retard'
                return (
                  <li
                    key={ligne.id}
                    className={`flex items-center gap-1.5 ${faite ? 'text-encre-douce' : 'text-encre'}`}
                  >
                    {faite ? (
                      <Icone nom="succes" className="size-4 shrink-0 text-succes" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="size-3.5 shrink-0 rounded-full ring-2 ring-bord-fort ring-inset"
                      />
                    )}
                    <span>
                      {ligne.libelle}
                      {delai !== null && (
                        <span className={retard ? 'font-semibold text-alerte' : 'text-encre-douce'}>
                          {' · '}
                          {delai}
                        </span>
                      )}
                      <span className="sr-only">{faite ? ', faite' : ', à faire'}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <div className="flex flex-col gap-1 border-t border-bord pt-3 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-encre">{natureMandat(mandat.type)}</span>
            <span className="text-encre-douce">{ligneNumeroEtFin(mandat, aujourdhui)}</span>
            <PastilleRepere repere={pastilleJoursRestants(mandat, aujourdhui)} />
          </p>
          {compteRendu !== null && quand !== '' && (
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-encre">Compte rendu au vendeur</span>
              <span className={TEXTE_DU_TON[tonCompteRendu(compteRendu)]}>
                {quand}
                {compteRenduAFaire(compteRendu) && (
                  <>
                    {' · '}
                    <Link to={`/mandats/${mandat.id}/compte-rendu`} className={CLASSES_LIEN}>
                      Préparer
                    </Link>
                  </>
                )}
              </span>
            </p>
          )}
          <Link
            to={`/mandats/${mandat.id}`}
            className="-mb-3 inline-flex min-h-11 items-center gap-1 self-start rounded-lg font-semibold text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
          >
            Ouvrir le mandat
            <Icone nom="chevron" className="size-4" />
          </Link>
        </div>
      </div>
    </Carte>
  )
}
