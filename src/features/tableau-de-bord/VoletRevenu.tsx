import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { formaterDateCourte } from '../../lib/dates'
import { accorder, formaterDecimal, formaterPrix } from '../../lib/nombres'
import { lienIndicateur } from './dossiers-indicateur'
import { pourcent } from './effort'
import { montantVente, titreDossier, type ClePeriode } from './pilotage'
import ProjectionTresorerie from './ProjectionTresorerie'
import type { Revenu } from './revenu'
import TuileIndicateur from './TuileIndicateur'

type Props = {
  revenu: Revenu
  periode: ClePeriode
  aujourdhui: string
}

/** « 3 sans montant » sous un total, quand des dossiers n'ont pas de montant saisi. */
function sansMontant(n: number): string {
  return n === 0 ? '' : ` · ${n} sans montant saisi`
}

/**
 * Le volet Revenu du tableau de bord (étape 3.3) : « combien vais-je encaisser ? ». Les
 * honoraires signés en attente d'acte (avec la date prévue de chaque acte), les actes signés
 * à encaisser, le chiffre d'affaires de l'année face à l'objectif, le portefeuille de mandats
 * pondéré par le taux mandats → ventes, et la projection de trésorerie à 3 et 6 mois. Ces
 * chiffres ne dépendent pas de la période choisie plus haut. Chaque chiffre mène à ses dossiers.
 */
export default function VoletRevenu({ revenu, periode, aujourdhui }: Props) {
  const { enAttente, aEncaisser, encaisse, portefeuille, projection } = revenu
  const { delais } = projection
  const lien = (cle: Parameters<typeof lienIndicateur>[0]) => lienIndicateur(cle, periode)

  const phraseTaux =
    portefeuille.taux.source === 'reel'
      ? `pondérés par votre taux réel mandats → ventes (${formaterDecimal(portefeuille.taux.valeur ?? 0)} %, mandats des 24 derniers mois)`
      : portefeuille.taux.source === 'objectif'
        ? `pondérés par le taux mandats → ventes de vos objectifs (${formaterDecimal(portefeuille.taux.valeur ?? 0)} %) : trop peu de mandats tranchés pour votre taux réel`
        : null

  return (
    <section aria-labelledby="revenu-titre" className="flex flex-col gap-4">
      <div>
        <h2 id="revenu-titre" className="text-xl font-semibold tracking-tight text-encre">
          Revenu
        </h2>
        <p className="text-sm text-encre-douce">Combien vais-je encaisser ?</p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        <TuileIndicateur
          vers={lien('attente-acte')}
          libelle="Honoraires en attente d’acte"
          valeur={formaterPrix(enAttente.total)}
          detail={`${accorder(enAttente.dossiers.length, 'vente en cours', 'ventes en cours')}${
            enAttente.compromis > 0
              ? ` · dont ${formaterPrix(enAttente.compromis)} compromis signé`
              : ''
          }${sansMontant(enAttente.sansMontant)}`}
        >
          {enAttente.dossiers.length > 0 && (
            <span className="mt-1 flex flex-col gap-1 border-t border-bord pt-2">
              {enAttente.dossiers.slice(0, 3).map((vente) => (
                <span key={vente.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-encre">{titreDossier(vente)}</span>
                  <span className="shrink-0 text-encre-douce">
                    {vente.prevuLe === null
                      ? 'acte à dater'
                      : `acte le ${formaterDateCourte(vente.prevuLe, aujourdhui)}`}
                  </span>
                </span>
              ))}
              {enAttente.dossiers.length > 3 && (
                <span className="text-xs text-encre-douce">
                  et {accorder(enAttente.dossiers.length - 3, 'autre vente', 'autres ventes')}
                </span>
              )}
            </span>
          )}
        </TuileIndicateur>

        <TuileIndicateur
          vers={lien('encaisse')}
          libelle={`Encaissé en ${encaisse.annee}`}
          valeur={formaterPrix(encaisse.total)}
          detail={
            encaisse.objectif === null
              ? `${accorder(encaisse.dossiers.length, 'vente encaissée', 'ventes encaissées')} · aucun objectif pour ${encaisse.annee}`
              : `${pourcent(encaisse.part ?? 0)} de l’objectif de ${formaterPrix(encaisse.objectif)}${
                  encaisse.total < encaisse.objectif
                    ? ` · encore ${formaterPrix(encaisse.objectif - encaisse.total)}`
                    : ' · objectif atteint'
                }`
          }
        >
          {encaisse.part !== null && (
            <span
              role="meter"
              aria-label="Chiffre d’affaires encaissé face à l’objectif"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(encaisse.part * 100)}
              aria-valuetext={pourcent(encaisse.part)}
              className="mt-1 block h-2 overflow-hidden rounded-full bg-creux ring-1 ring-bord ring-inset"
            >
              <span
                className={`block h-full rounded-full ${encaisse.part >= 1 ? 'bg-succes' : 'bg-accent'}`}
                style={{ width: `${Math.round(encaisse.part * 100)}%` }}
              />
            </span>
          )}
        </TuileIndicateur>

        <TuileIndicateur
          vers={lien('portefeuille')}
          libelle="Potentiel du portefeuille"
          valeur={formaterPrix(portefeuille.pondere ?? portefeuille.brut)}
          detail={
            <>
              {accorder(portefeuille.dossiers.length, 'mandat actif', 'mandats actifs')} sans vente
              : {formaterPrix(portefeuille.brut)}
              {phraseTaux === null ? ', sans pondération' : `, ${phraseTaux}`}
              {portefeuille.partMoyenne !== null &&
                portefeuille.partMoyenne < 1 &&
                `. Ramené à votre part moyenne (${pourcent(portefeuille.partMoyenne)} des honoraires)`}
              {sansMontant(portefeuille.sansMontant)}
            </>
          }
          avertissement={
            phraseTaux === null && portefeuille.dossiers.length > 0
              ? 'Ni assez de mandats tranchés ni objectif : le montant n’est pas pondéré.'
              : null
          }
        />

        {aEncaisser.dossiers.length > 0 && (
          <TuileIndicateur
            vers={lien('a-encaisser')}
            libelle="Actes signés, à encaisser"
            valeur={formaterPrix(aEncaisser.total)}
            detail={`${accorder(aEncaisser.dossiers.length, 'vente')}${sansMontant(aEncaisser.sansMontant)}`}
          />
        )}
      </ul>

      <Carte titre="Trésorerie à venir">
        <div className="flex flex-col gap-4">
          <ul className="grid grid-cols-2 gap-3">
            {projection.horizons.map((horizon) => (
              <li key={horizon.mois} className="flex">
                <Link
                  to={lien(horizon.mois === 3 ? 'projection-3' : 'projection-6')}
                  className="flex w-full flex-col gap-1 rounded-xl bg-creux/60 p-3 ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span className="text-sm font-medium text-encre-douce">
                    D’ici {horizon.mois} mois
                  </span>
                  <span className="text-2xl font-semibold tracking-tight text-encre tabular-nums">
                    {formaterPrix(horizon.signe + horizon.potentiel)}
                  </span>
                  <span className="text-xs text-encre-douce">
                    {formaterPrix(horizon.signe)} signés
                    {horizon.potentiel > 0 && ` · ${formaterPrix(horizon.potentiel)} potentiels`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ProjectionTresorerie mois={projection.mois} />
          <p className="text-xs text-encre-douce">
            Signé : les ventes en cours, à la date d’acte prévue, et les actes signés pas encore
            encaissés. Potentiel : les mandats du portefeuille, pondérés, à la date estimée de leur
            acte. Délais retenus : {delais.mandatOffre} jours du mandat à l’offre
            {delais.mandatOffreMesure
              ? ' (votre moyenne)'
              : ` (repère par défaut, faute de ventes)`}
            , {delais.offreActe} jours de l’offre à l’acte
            {delais.offreActeMesure ? ' (votre moyenne)' : ' (repère par défaut)'}.
          </p>
        </div>
      </Carte>

      <p className="text-xs text-encre-douce">
        Les montants sont votre part des honoraires quand elle est saisie sur la vente, sinon les
        honoraires de la vente.{' '}
        {enAttente.dossiers.some((v) => montantVente(v) === null) && (
          <Link to={lien('attente-acte')} className={CLASSES_LIEN}>
            Compléter les montants manquants
          </Link>
        )}
      </p>
    </section>
  )
}
