import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Tuile from '../../components/Tuile'
import { formaterDateCourte } from '../../lib/dates'
import { accorder, formaterPrix } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { lienIndicateur } from './dossiers-indicateur'
import { pourcent } from './effort'
import GabaritOnglet from './GabaritOnglet'
import { lienDossier, montantVente, titreDossier, type ClePeriode } from './pilotage'
import ProjectionTresorerie from './ProjectionTresorerie'
import type { Revenu } from './revenu'

type Props = {
  revenu: Revenu
  periode: ClePeriode
  aujourdhui: string
  /** Les prévisions passées face à l'encaissé (étape J.10). */
  suite: ReactNode
}

/** Ventes montrées dans la liste « Prochains actes ». */
const ACTES_MONTRES = 6

/**
 * L'onglet Revenu du tableau de bord (étape H.15) : « Combien vais-je encaisser ? ». Quatre
 * tuiles (honoraires en attente d'acte, encaissé face à l'objectif, portefeuille pondéré,
 * trésorerie à 3 mois), les encaissements attendus mois par mois et les prochains actes. Ces
 * chiffres ne dépendent pas de la période. Mêmes calculs qu'avant (`calculerRevenu`).
 */
export default function OngletRevenu({ revenu, periode, aujourdhui, suite }: Props) {
  const { enAttente, aEncaisser, encaisse, portefeuille, projection } = revenu
  const { delais } = projection
  const trois = projection.horizons.find((h) => h.mois === 3)
  const six = projection.horizons.find((h) => h.mois === 6)

  return (
    <GabaritOnglet
      id="revenu"
      question="Combien vais-je encaisser ?"
      aide="Ces chiffres ne dépendent pas de la période. Chaque chiffre ouvre la liste de ses dossiers."
      tuiles={
        <>
          <Tuile
            valeur={formaterPrix(enAttente.total)}
            libelle="En attente d’acte"
            detail={accorder(enAttente.dossiers.length, 'vente en cours', 'ventes en cours')}
            vers={lienIndicateur('attente-acte', periode)}
          />
          <Tuile
            valeur={formaterPrix(encaisse.total)}
            libelle={`Encaissé en ${encaisse.annee}`}
            etat={encaisse.part !== null && encaisse.part >= 1 ? 'fait' : 'neutre'}
            detail={
              encaisse.objectif === null
                ? 'aucun objectif fixé'
                : `${pourcent(encaisse.part ?? 0)} de ${formaterPrix(encaisse.objectif)}`
            }
            vers={lienIndicateur('encaisse', periode)}
          />
          <Tuile
            valeur={formaterPrix(portefeuille.pondere ?? portefeuille.brut)}
            libelle="Portefeuille pondéré"
            detail={`${accorder(portefeuille.dossiers.length, 'mandat actif', 'mandats actifs')}${
              portefeuille.pondere === null ? ', sans pondération' : ''
            }`}
            vers={lienIndicateur('portefeuille', periode)}
          />
          {trois !== undefined && (
            <Tuile
              valeur={formaterPrix(trois.signe + trois.potentiel)}
              libelle="Trésorerie à 3 mois"
              detail={`dont ${formaterPrix(trois.signe)} signés`}
              vers={lienIndicateur('projection-3', periode)}
            />
          )}
        </>
      }
      graphique={{
        titre: 'Encaissements attendus',
        meta:
          six === undefined ? undefined : (
            <Link to={lienIndicateur('projection-6', periode)} className={CLASSES_LIEN}>
              D’ici 6 mois : {formaterPrix(six.signe + six.potentiel)}
            </Link>
          ),
        contenu: (
          <>
            <ProjectionTresorerie mois={projection.mois} />
            {projection.mois.every((mois) => mois.signe + mois.potentiel === 0) && (
              <p className="text-sm text-encre-douce">
                Rien d’attendu pour l’instant : vos mandats et vos ventes en cours s’ajouteront au
                mois prévu de leur acte.
              </p>
            )}
          </>
        ),
      }}
      liste={{
        titre: 'Prochains actes',
        meta:
          aEncaisser.dossiers.length === 0 ? undefined : (
            <Link to={lienIndicateur('a-encaisser', periode)} className={CLASSES_LIEN}>
              {accorder(aEncaisser.dossiers.length, 'acte signé', 'actes signés')} à encaisser
            </Link>
          ),
        contenu:
          enAttente.dossiers.length === 0 ? (
            <p className="text-sm text-encre-douce">Aucun acte à venir.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <ul className="flex flex-col divide-y divide-bord">
                {enAttente.dossiers.slice(0, ACTES_MONTRES).map((vente) => {
                  const vers = lienDossier(vente)
                  const montant = montantVente(vente)
                  return (
                    <li key={vente.id} className="flex min-h-11 flex-col justify-center py-2">
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        {vers === null ? (
                          <span className="min-w-0 truncate text-encre">{titreDossier(vente)}</span>
                        ) : (
                          <Link to={vers} className={`min-w-0 truncate ${CLASSES_LIEN}`}>
                            {titreDossier(vente)}
                          </Link>
                        )}
                        <span className="shrink-0 text-encre tabular-nums">
                          {montant === null ? '—' : formaterPrix(montant)}
                        </span>
                      </span>
                      <span className="text-xs text-encre-douce">
                        {vente.prevuLe === null
                          ? 'acte à dater'
                          : `acte le ${formaterDateCourte(vente.prevuLe, aujourdhui)}`}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {enAttente.dossiers.length > ACTES_MONTRES && (
                <Link
                  to={lienIndicateur('attente-acte', periode)}
                  className={`text-sm ${CLASSES_LIEN}`}
                >
                  Voir les {enAttente.dossiers.length} ventes en cours
                </Link>
              )}
            </div>
          ),
      }}
      suite={suite}
      pied={`Les montants sont votre part des honoraires quand elle est saisie sur la vente, sinon les honoraires de la vente. Signé : les ventes en cours, à la date d’acte prévue, et les actes signés pas encore encaissés. Potentiel : les mandats du portefeuille, pondérés, à la date estimée de leur acte. Délais retenus : ${delais.mandatOffre} jours du mandat à l’offre${
        delais.mandatOffreMesure ? ' (votre moyenne)' : ' (repère par défaut)'
      }, ${delais.offreActe} jours de l’offre à l’acte${delais.offreActeMesure ? ' (votre moyenne)' : ' (repère par défaut)'}.`}
    />
  )
}
