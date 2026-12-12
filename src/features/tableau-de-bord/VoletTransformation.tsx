import { Link } from 'react-router-dom'
import ChoixSegmente from '../../components/ChoixSegmente'
import Message from '../../components/Message'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { accorder, formaterDecimal } from '../../lib/nombres'
import { lienIndicateur } from './dossiers-indicateur'
import EntonnoirTransformation from './EntonnoirTransformation'
import { DOSSIERS_MINIMUM, PERIODES, type ClePeriode, type Periode } from './pilotage'
import TuileIndicateur from './TuileIndicateur'
import {
  formaterDelai,
  OFFRES_MINIMUM,
  texteTaux,
  VENTES_MINIMUM,
  type Transformation,
} from './transformation'

type Props = {
  transformation: Transformation
  periode: Periode
  onPeriode: (cle: ClePeriode) => void
}

/**
 * Le volet Transformation du tableau de bord (étape 3.3) : « est-ce que je transforme bien ? ».
 * Sur la période choisie : le parcours d'un dossier étape par étape (où se perdent-ils ?), les
 * motifs de perte les plus fréquents, la part de mandats exclusifs, les visites par offre et le
 * délai moyen de vente. Chaque chiffre mène à la liste de ses dossiers.
 */
export default function VoletTransformation({ transformation, periode, onPeriode }: Props) {
  const { etapes, faible, motifs, exclusifs, visites, delai } = transformation
  const aucunTaux = etapes.every((etape) => etape.taux.genre === 'insuffisant')
  const cle = periode.cle

  return (
    <section aria-labelledby="transformation-titre" className="flex flex-col gap-4">
      <div>
        <h2 id="transformation-titre" className="text-xl font-semibold tracking-tight text-encre">
          Transformation
        </h2>
        <p className="text-sm text-encre-douce">Est-ce que je transforme bien ?</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <ChoixSegmente
          libelle="Période"
          options={PERIODES.map((p) => ({ valeur: p.cle, libelle: p.court, annonce: p.long }))}
          valeur={cle}
          onChange={onPeriode}
        />
        <p className="text-xs text-encre-douce">
          Les dossiers entrés dans chaque étape sur {periode.libelle}, et ce qu’ils sont devenus.
        </p>
      </div>

      {aucunTaux && (
        <Message genre="info">
          Encore trop peu de dossiers tranchés sur {periode.libelle} pour qu’un taux ait un sens :
          les nombres s’affichent sans pourcentage. Un taux apparaît dès cinq dossiers gagnés ou
          perdus à une étape.
          {cle !== '12m' && ' Essayez la période de 12 mois.'}
        </Message>
      )}

      <EntonnoirTransformation etapes={etapes} faible={faible} periode={cle} />

      {motifs.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-bord">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-base font-semibold text-encre">Motifs de perte</h3>
            <Link to={lienIndicateur('motifs', cle)} className={`text-sm ${CLASSES_LIEN}`}>
              Voir les dossiers
            </Link>
          </div>
          <ol className="flex flex-col gap-1">
            {motifs.slice(0, 3).map(({ motif, nombre }) => (
              <li key={motif} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-encre">{motif}</span>
                <span className="shrink-0 text-encre-douce tabular-nums">
                  {accorder(nombre, 'dossier')}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <ul className="grid gap-3 sm:grid-cols-3">
        <TuileIndicateur
          vers={lienIndicateur('exclusifs', cle)}
          libelle="Mandats exclusifs"
          valeur={texteTaux(exclusifs.taux)}
          detail={
            exclusifs.mandats.length === 0
              ? 'Aucun mandat signé sur la période'
              : `${exclusifs.exclusifs} sur ${accorder(exclusifs.mandats.length, 'mandat signé', 'mandats signés')}`
          }
          avertissement={
            exclusifs.taux.genre === 'insuffisant' && exclusifs.mandats.length > 0
              ? `Trop peu de mandats pour un pourcentage : il en faut au moins ${DOSSIERS_MINIMUM}.`
              : null
          }
        />
        <TuileIndicateur
          vers={lienIndicateur('visites', cle)}
          libelle="Visites par offre"
          valeur={
            visites.ratio === null
              ? visites.offres === 0
                ? '—'
                : `${visites.visites} pour ${visites.offres}`
              : formaterDecimal(visites.ratio)
          }
          detail={`${accorder(visites.visites, 'visite')}, ${accorder(visites.offres, 'offre')}`}
          avertissement={
            visites.ratio === null
              ? `Il faut au moins ${OFFRES_MINIMUM} offres pour une moyenne.`
              : null
          }
        />
        <TuileIndicateur
          vers={lienIndicateur('delai', cle)}
          libelle="Délai moyen de vente"
          valeur={delai.moyenne === null ? '—' : formaterDelai(delai.moyenne)}
          detail={`Du mandat à l’offre acceptée · ${accorder(delai.ventes.length, 'vente')}`}
          avertissement={
            delai.moyenne === null
              ? `Il faut au moins ${VENTES_MINIMUM} ventes pour une moyenne.`
              : null
          }
        />
      </ul>
    </section>
  )
}
