import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Message from '../../components/Message'
import Tuile from '../../components/Tuile'
import { accorder } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { lienIndicateur } from './dossiers-indicateur'
import EntonnoirTransformation from './EntonnoirTransformation'
import GabaritOnglet from './GabaritOnglet'
import type { Periode } from './pilotage'
import { chiffresTransformation, type Transformation } from './transformation'

type Props = {
  transformation: Transformation
  periode: Periode
  /** La durée des étapes et les projets perdus, lus dans l'historique (étape J.10). */
  suite: ReactNode
}

/**
 * L'onglet Transformation du tableau de bord (étape H.15, maquette t01b) : « Est-ce que je
 * transforme bien ? ». Sur la période choisie : quatre tuiles (mandats exclusifs, visites par
 * offre, délai moyen de vente, dossiers perdus), le parcours d'un dossier étape par étape, et
 * les motifs de perte. Chaque chiffre mène à la liste de ses dossiers.
 */
export default function OngletTransformation({ transformation, periode, suite }: Props) {
  const { etapes, faible, motifs, visites, delai } = transformation
  const chiffres = chiffresTransformation(transformation)
  const aucunTaux = etapes.every((etape) => etape.taux.genre === 'insuffisant')
  const cle = periode.cle

  return (
    <GabaritOnglet
      id="transformation"
      question="Est-ce que je transforme bien ?"
      aide={`Les dossiers entrés dans chaque étape sur ${periode.libelle}, et ce qu’ils sont devenus.`}
      avertissement={
        aucunTaux ? (
          <Message genre="info">
            Encore trop peu de dossiers tranchés sur {periode.libelle} pour qu’un taux ait un sens :
            les nombres s’affichent sans pourcentage. Un taux apparaît dès cinq dossiers gagnés ou
            perdus à une étape.
            {cle !== 'annee' && ' Essayez la période Année.'}
          </Message>
        ) : undefined
      }
      tuiles={
        <>
          <Tuile
            valeur={chiffres.exclusifs}
            libelle="Mandats exclusifs"
            detail={
              transformation.exclusifs.mandats.length === 0
                ? 'Aucun mandat signé'
                : `sur ${accorder(transformation.exclusifs.mandats.length, 'mandat signé', 'mandats signés')}`
            }
            vers={lienIndicateur('exclusifs', cle)}
          />
          <Tuile
            valeur={chiffres.visites}
            libelle="Visites par offre"
            detail={
              visites.ratio === null
                ? `${accorder(visites.visites, 'visite')}, ${accorder(visites.offres, 'offre')}`
                : `${accorder(visites.offres, 'offre')}`
            }
            vers={lienIndicateur('visites', cle)}
          />
          <Tuile
            valeur={chiffres.delai}
            libelle="Délai moyen de vente"
            detail={`${accorder(delai.ventes.length, 'vente')}, du mandat à l’offre`}
            vers={lienIndicateur('delai', cle)}
          />
          <Tuile
            valeur={chiffres.perdus}
            libelle="Dossiers perdus"
            etat={chiffres.perdus > 0 ? 'surveiller' : 'neutre'}
            detail={faible === null ? undefined : `surtout « ${faible.libelle} »`}
            vers={lienIndicateur('motifs', cle)}
          />
        </>
      }
      graphique={{
        titre: 'Du projet à la vente',
        meta: periode.libelle,
        contenu: <EntonnoirTransformation etapes={etapes} faible={faible} periode={cle} />,
      }}
      liste={{
        titre: 'Motifs de perte',
        meta:
          motifs.length === 0 ? undefined : (
            <Link to={lienIndicateur('motifs', cle)} className={CLASSES_LIEN}>
              Voir les dossiers
            </Link>
          ),
        contenu:
          motifs.length === 0 ? (
            <p className="text-sm text-encre-douce">Aucun dossier perdu sur {periode.libelle}.</p>
          ) : (
            <ol className="flex flex-col divide-y divide-bord">
              {motifs.slice(0, 6).map(({ motif, nombre }) => (
                <li
                  key={motif}
                  className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="min-w-0 text-encre">{motif}</span>
                  <span className="shrink-0 font-semibold text-encre tabular-nums">{nombre}</span>
                </li>
              ))}
            </ol>
          ),
      }}
      suite={suite}
    />
  )
}
