import { Link } from 'react-router-dom'
import Tuile from '../../components/Tuile'
import { accorder, montantCourt } from '../../lib/nombres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { memoriserSansFiltre } from '../contacts/filtres'
import { lienIndicateur } from './dossiers-indicateur'
import GabaritOnglet from './GabaritOnglet'
import type { Periode } from './pilotage'
import {
  bilanSources,
  chiffresSources,
  delaisDemandes,
  formaterDelaiReponse,
  JOURS_SPHERE,
  meilleursPrescripteurs,
  PRESCRIPTEURS_MONTRES,
  rendementSource,
  type DonneesSources,
  type LigneSource,
} from './sources'

type Props = {
  donnees: DonneesSources
  periode: Periode
  aujourdhui: string
}

/** Le nom d'une source, qui ouvre la liste des contacts de cette origine. */
function NomSource({ ligne }: { ligne: LigneSource }) {
  if (ligne.source === 'non_renseignee') {
    return <span className="font-medium text-encre">{ligne.libelle}</span>
  }
  const source = ligne.source
  return (
    <Link
      to="/contacts"
      onClick={() => memoriserSansFiltre({ source })}
      className={`font-medium ${CLASSES_LIEN}`}
    >
      {ligne.libelle}
      <span className="sr-only"> : voir les contacts de cette origine</span>
    </Link>
  )
}

/**
 * L'onglet Sources du tableau de bord (étape H.15) : « Où investir mon temps de
 * prospection ? ». Quatre tuiles (demandes entrantes, prescripteurs, remerciements à faire,
 * proches sans nouvelles), les contacts, mandats et ventes par origine sur la période, et les
 * meilleurs prescripteurs. Mêmes lectures qu'avant (`lireSources`).
 */
export default function OngletSources({ donnees, periode, aujourdhui }: Props) {
  const cle = periode.cle
  const chiffres = chiffresSources(donnees, periode, aujourdhui)
  const bilan = bilanSources(donnees.lignes)
  const delais = delaisDemandes(donnees.demandes)
  const prescripteurs = meilleursPrescripteurs(donnees.recommandations, periode).slice(
    0,
    PRESCRIPTEURS_MONTRES,
  )

  return (
    <GabaritOnglet
      id="sources"
      question="Où investir mon temps de prospection ?"
      aide={`Sur ${periode.libelle}, selon l’origine notée sur chaque fiche. Chaque chiffre ouvre la liste de ses dossiers.`}
      avertissement={
        bilan.totaux.contacts + bilan.totaux.mandats + bilan.totaux.ventes > 0 ? undefined : (
          <p className="text-sm text-encre-douce">
            Rien à compter sur {periode.libelle} : chaque nouvelle fiche dont l’origine est notée
            s’ajoutera ici, puis ses mandats et ses ventes.
          </p>
        )
      }
      tuiles={
        <>
          <Tuile
            valeur={chiffres.demandes}
            libelle="Demandes entrantes"
            etat={delais.sansReponse.length > 0 ? 'surveiller' : 'neutre'}
            detail={
              delais.sansReponse.length > 0
                ? `${delais.sansReponse.length} sans réponse`
                : delais.moyenne === null
                  ? undefined
                  : `réponse en ${formaterDelaiReponse(delais.moyenne)} en moyenne`
            }
            vers={lienIndicateur('sources-demandes', cle)}
          />
          <Tuile
            valeur={chiffres.prescripteurs}
            libelle="Prescripteurs"
            detail="qui vous ont recommandé"
            vers={lienIndicateur('sources-prescripteurs', cle)}
          />
          <Tuile
            valeur={chiffres.remerciements}
            libelle="Remerciements à faire"
            etat={chiffres.remerciements > 0 ? 'surveiller' : 'neutre'}
            vers={lienIndicateur('sources-remerciements', cle)}
          />
          <Tuile
            valeur={chiffres.sphere}
            libelle="Proches sans nouvelles"
            etat={chiffres.sphere > 0 ? 'surveiller' : 'neutre'}
            detail={`depuis ${JOURS_SPHERE} jours`}
            vers={lienIndicateur('sources-sphere', cle)}
          />
        </>
      }
      graphique={{
        titre: 'Contacts, mandats et ventes par origine',
        meta: `En tout : ${accorder(bilan.totaux.contacts, 'contact')}, ${accorder(bilan.totaux.mandats, 'mandat')}, ${accorder(bilan.totaux.ventes, 'vente')}`,
        contenu: (
          <ul className="flex flex-col divide-y divide-bord">
            {bilan.lignes.map((ligne) => {
              const rendement = rendementSource(ligne)
              const largeur =
                bilan.maxContacts === 0 ? 0 : Math.round((ligne.contacts / bilan.maxContacts) * 100)
              return (
                <li
                  key={ligne.source}
                  className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <NomSource ligne={ligne} />
                    <span className="text-sm text-encre-douce tabular-nums">
                      {accorder(ligne.contacts, 'contact')} · {accorder(ligne.mandats, 'mandat')} ·{' '}
                      {accorder(ligne.ventes, 'vente')}
                      {ligne.honoraires > 0 && ` · ${montantCourt(ligne.honoraires)}`}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-creux" aria-hidden="true">
                    <div
                      className={`barre-pousse h-full rounded-full ${ligne.mandats > 0 ? 'bg-accent' : 'bg-encre-douce/40'}`}
                      style={{ width: `${largeur}%` }}
                    />
                  </div>
                  {rendement !== null && (
                    <span className="text-xs text-encre-douce">{rendement}</span>
                  )}
                </li>
              )
            })}
          </ul>
        ),
      }}
      liste={{
        titre: 'Meilleurs prescripteurs',
        contenu:
          prescripteurs.length === 0 ? (
            <p className="text-sm text-encre-douce">
              Aucune recommandation sur {periode.libelle}. Renseignez « Recommandé par » sur la
              fiche d’un contact pour suivre vos prescripteurs.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-bord">
              {prescripteurs.map((p) => (
                <li key={p.id} className="flex min-h-11 flex-col justify-center py-2 text-sm">
                  <Link to={`/contacts/${p.id}`} className={CLASSES_LIEN}>
                    {p.nom || 'Contact sans nom'}
                  </Link>
                  <span className="text-xs text-encre-douce tabular-nums">
                    {accorder(p.recommandations, 'recommandation')}
                    {p.mandats > 0 && ` · ${accorder(p.mandats, 'mandat')}`}
                    {p.ventes > 0 && ` · ${accorder(p.ventes, 'vente')}`}
                  </span>
                </li>
              ))}
            </ol>
          ),
      }}
      pied={
        bilan.meilleure === null
          ? undefined
          : `C’est la source « ${bilan.meilleure.libelle} » qui rapporte le plus : ${accorder(bilan.meilleure.mandats, 'mandat')} et ${accorder(bilan.meilleure.ventes, 'vente')} pour ${accorder(bilan.meilleure.contacts, 'contact')}. La réponse à une demande est le premier échange noté au journal avec la personne.`
      }
    />
  )
}
