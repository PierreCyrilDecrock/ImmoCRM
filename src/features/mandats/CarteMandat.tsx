import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import Information from '../../components/Information'
import LienBouton from '../../components/LienBouton'
import { formaterDate } from '../../lib/dates'
import { listeEnFrancais } from '../../lib/etapes'
import AvancementMiseEnVente from '../checklists/AvancementMiseEnVente'
import { formaterPrix } from '../../lib/nombres'
import type { ProjetVendeur } from '../projets/pipeline-vendeur'
import FenetreMandat from './FenetreMandat'
import type { EtatMandatsLies } from './mandats-lies'
import {
  manquesPourVisites,
  phraseFinMandat,
  phraseJoursRestants,
  resumeHonoraires,
  titreMandat,
} from './regles-mandat'

type Props = {
  etat: EtatMandatsLies
  aujourdhui: string
  /**
   * Le projet de vente de la fiche : gagné sans mandat (passé à « Mandat signé » avant que
   * le CRM suive les mandats), il propose « Saisir le mandat ».
   */
  projet?: { projet: ProjetVendeur; prixBien: number | null }
  onChangement: () => void
  lectureSeule?: boolean
}

/**
 * Le mandat d'un bien ou d'un projet de vente, sur sa fiche : le mandat en cours (type,
 * numéro, prix, fin et jours restants, avancement de la mise en vente, ce qui manque pour les
 * visites) avec le lien vers sa fiche, puis les mandats terminés. Sans mandat, une phrase grise.
 */
export default function CarteMandat({
  etat,
  aujourdhui,
  projet,
  onChangement,
  lectureSeule = false,
}: Props) {
  const [saisie, setSaisie] = useState(false)
  if (etat.phase === 'chargement') return null
  if (etat.phase === 'erreur') {
    return (
      <Carte titre="Mandat">
        <p className="text-sm text-danger">Le mandat n’a pas pu être lu. {etat.message}</p>
      </Carte>
    )
  }
  const { actif, termines } = etat
  const aSaisir =
    actif === null && projet !== undefined && projet.projet.etat === 'gagne' && !lectureSeule

  return (
    <Carte titre="Mandat">
      {actif === null ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-encre-douce">
            {aSaisir
              ? 'Le projet est gagné, mais son mandat n’est pas encore noté dans le CRM.'
              : 'Aucun mandat en cours. Il se crée en passant le projet de vente à « Mandat signé ».'}
          </p>
          {aSaisir && (
            <div>
              <Bouton variante="secondaire" onClick={() => setSaisie(true)}>
                Saisir le mandat
              </Bouton>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="divide-y divide-bord">
            <Information nom="Mandat">{titreMandat(actif)}</Information>
            <Information nom="Prix">{formaterPrix(actif.prix_vente)}</Information>
            <Information nom="Fin">
              {actif.date_fin === null ? (
                <span className="text-encre-douce">Non renseignée</span>
              ) : (
                <>
                  {formaterDate(actif.date_fin)}
                  <span
                    className={`block text-sm ${
                      actif.date_fin < aujourdhui ? 'text-alerte' : 'text-encre-douce'
                    }`}
                  >
                    {phraseJoursRestants(actif.date_fin, aujourdhui)}
                  </span>
                </>
              )}
            </Information>
            {resumeHonoraires(actif, formaterPrix) !== null && (
              <Information nom="Honoraires">{resumeHonoraires(actif, formaterPrix)}</Information>
            )}
          </dl>
          <AvancementMiseEnVente
            mandatId={actif.id}
            aujourdhui={aujourdhui}
            cle={actif.updated_at}
          />
          {manquesPourVisites(actif).length > 0 && (
            <p className="text-sm text-alerte">
              Visites impossibles : il manque {listeEnFrancais(manquesPourVisites(actif))}.
            </p>
          )}
          <div>
            <LienBouton icone="document" vers={`/plus/mandats/${actif.id}`}>
              Voir le mandat
            </LienBouton>
          </div>
        </div>
      )}
      {termines.length > 0 && (
        <div className="mt-4 flex flex-col gap-1 border-t border-bord pt-3">
          <h3 className="text-sm font-medium text-encre-douce">Mandats précédents</h3>
          <ul className="flex flex-col">
            {termines.map((mandat) => (
              <li key={mandat.id}>
                <Link
                  to={`/plus/mandats/${mandat.id}`}
                  className="flex min-h-11 flex-col justify-center text-base text-encre hover:underline"
                >
                  <span>{titreMandat(mandat)}</span>
                  <span className="text-sm text-encre-douce">
                    {phraseFinMandat(mandat, aujourdhui)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {saisie && projet !== undefined && (
        <FenetreMandat
          quoi={{ genre: 'saisir', projet: projet.projet, prixBien: projet.prixBien }}
          onFermer={() => setSaisie(false)}
          onFait={() => {
            setSaisie(false)
            onChangement()
          }}
        />
      )}
    </Carte>
  )
}
