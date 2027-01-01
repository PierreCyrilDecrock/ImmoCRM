import { Link } from 'react-router-dom'
import EtatChargement from '../../components/EtatChargement'
import GraphiqueColonnes from '../../components/GraphiqueColonnes'
import TableauChiffres from '../../components/TableauChiffres'
import VientBientot from '../../components/VientBientot'
import { accorder, formaterPrix, montantCourt } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import HistoriqueIllisible from '../historique/HistoriqueIllisible'
import CarteOnglet from './CarteOnglet'
import { lienIndicateur } from './dossiers-indicateur'
import { hautDeLAxe } from './effort'
import type { Lecture } from './lecture-gardee'
import { moisCourt, moisLong } from './mois'
import type { ClePeriode } from './pilotage'
import type { MoisPrevu, PrevisionsPassees } from './previsions'

type Props = {
  lecture: Lecture<PrevisionsPassees>
  reessayer: () => void
  periode: ClePeriode
}

const prevuEnMots = (prevision: MoisPrevu['unMoisAvant']) =>
  prevision === null ? 'Pas de relevé' : formaterPrix(prevision.total)

/** Le contenu de la carte une fois les relevés lus. */
function Comparaison({
  previsions,
  periode,
}: {
  previsions: PrevisionsPassees
  periode: ClePeriode
}) {
  const { mois, premierMois, comparables, prevu, encaisse } = previsions
  if (mois.length === 0) {
    return (
      <VientBientot
        titre={
          premierMois === null
            ? 'Premier relevé cette semaine'
            : `Premier mois comparable : ${moisLong(premierMois)}`
        }
      >
        La prévision de ce graphique est gardée chaque semaine. La comparaison avec ce que vous
        aurez encaissé commence un mois plus tard.
      </VientBientot>
    )
  }
  const haut = hautDeLAxe(
    Math.max(0, ...mois.flatMap((m) => [m.encaisse, m.unMoisAvant?.total ?? 0])),
  )
  const sansMontant = mois.reduce((total, m) => total + m.sansMontant, 0)
  const ecart = encaisse - prevu
  return (
    <div className="flex flex-col gap-3">
      <GraphiqueColonnes
        haut={haut}
        texteHaut={montantCourt(haut)}
        colonnes={mois.map((m) => ({
          cle: m.mois,
          nom: moisCourt(m.mois),
          valeur: m.encaisse,
          prevu: m.unMoisAvant?.total ?? null,
          phrase: (
            <>
              {moisLong(m.mois)}
              {m.enCours && ', en cours'} :{' '}
              {m.unMoisAvant === null ? 'pas de prévision gardée' : 'prévu '}
              {m.unMoisAvant !== null && (
                <span className="font-semibold text-encre">
                  {formaterPrix(m.unMoisAvant.total)}
                </span>
              )}
              , encaissé{' '}
              <span className="font-semibold text-encre">{formaterPrix(m.encaisse)}</span>
            </>
          ),
        }))}
        legende={
          <p className="flex shrink-0 items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm ring-[1.5px] ring-encre-douce ring-inset" />
              Prévu
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-accent" /> Encaissé
            </span>
          </p>
        }
      />
      <p className="text-sm text-encre-douce">
        {comparables === 0
          ? 'Le bilan s’affichera à la fin du premier mois comparable.'
          : `Sur ${accorder(comparables, 'mois fini', 'mois finis')} : ${formaterPrix(prevu)} prévus un mois avant, ${formaterPrix(encaisse)} encaissés${
              ecart === 0
                ? '.'
                : `, soit ${formaterPrix(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'}.`
            }`}
        {sansMontant > 0 &&
          ` ${accorder(sansMontant, 'vente encaissée', 'ventes encaissées')} sans montant saisi.`}
      </p>
      <TableauChiffres
        titre="Voir les chiffres par mois"
        entetes={['Mois', '3 mois avant', '1 mois avant', 'dont signé', 'Encaissé']}
        lignes={mois.map((m) => ({
          cle: m.mois,
          cellules: [
            `${moisLong(m.mois)}${m.enCours ? ' (en cours)' : ''}`,
            prevuEnMots(m.troisMoisAvant),
            prevuEnMots(m.unMoisAvant),
            m.unMoisAvant === null ? '' : formaterPrix(m.unMoisAvant.signe),
            m.ventes.length === 0 ? (
              formaterPrix(0)
            ) : (
              <Link
                key="lien"
                to={`${lienIndicateur('encaisse-mois', periode)}&mois=${m.mois}`}
                className={CLASSES_LIEN}
              >
                {formaterPrix(m.encaisse)}
                <span className="sr-only"> : voir ces ventes</span>
              </Link>
            ),
          ],
        }))}
      />
    </div>
  )
}

/**
 * « Prévu un mois avant, et encaissé » (étape J.10, ligne 39) : ce que l'onglet Revenu annonçait
 * pour chaque mois, face à ce qui est vraiment arrivé.
 */
export default function PrevisionsRevenu({ lecture, reessayer, periode }: Props) {
  return (
    <CarteOnglet
      id="revenu-previsions"
      bloc={{
        titre: 'Prévu un mois avant, et encaissé',
        contenu:
          lecture.phase === 'chargement' ? (
            <EtatChargement />
          ) : lecture.phase === 'erreur' ? (
            <HistoriqueIllisible reessayer={reessayer} />
          ) : (
            <Comparaison previsions={lecture.donnees} periode={periode} />
          ),
      }}
    />
  )
}
