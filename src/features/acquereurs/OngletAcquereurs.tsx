import { useCallback, useEffect, useState } from 'react'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Etiquette from '../../components/Etiquette'
import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import Bouton from '../../components/Bouton'
import Message from '../../components/Message'
import SuiteListe from '../../components/SuiteListe'
import {
  filtrerProjets,
  nombreFiltres,
  type FiltresProjets,
  type VuePipeline,
} from '../projets/onglet-projets'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { usePhrasesPertes } from '../historique/use-phrases-pertes'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import { useChangementEtapeAcquereur } from './changement-etape-acquereur'
import {
  genreEtatAcquereur,
  libelleEtapeAcquereur,
  libelleEtatAcquereur,
  resumeEtatAcquereur,
  resumeRecherche,
  type EtatProjetAcquereur,
} from './pipeline-acquereur'
import {
  JOURS_OFFRES_VISIBLES,
  lirePageProjetsAcquereursParEtat,
  lirePipelineAcquereur,
  MAX_PROJETS_ACQUEREURS_PIPELINE,
  TAILLE_PAGE_PROJETS_ACQUEREURS,
  type ProjetAcquereurAffiche,
} from './projets-acquereurs'
import TableauPipelineAcquereur from './TableauPipelineAcquereur'

type Props = {
  aujourdhui: string
  /** Colonnes ou Liste (tablette et ordinateur). */
  vue: VuePipeline
  filtres: FiltresProjets
  /** « Retirer les filtres », quand aucun projet ne passe. */
  onRetirerFiltres: () => void
  /** Change après un changement d'étape : la page relit ses compteurs. */
  onChangement: () => void
}

type Tableau =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; projets: ProjetAcquereurAffiche[]; tronque: boolean }

const lirePage: LecteurPage<ProjetAcquereurAffiche> = (cle, debut, compter) => {
  const [etat] = JSON.parse(cle) as [Exclude<EtatProjetAcquereur, 'actif'>, number]
  return lirePageProjetsAcquereursParEtat(exigerSupabase(), { etat, debut, compter })
}

export function ListeHorsPipeline({
  etat,
  version,
}: {
  etat: Exclude<EtatProjetAcquereur, 'actif'>
  version: number
}) {
  const liste = useListePaginee(
    JSON.stringify([etat, version]),
    lirePage,
    TAILLE_PAGE_PROJETS_ACQUEREURS,
  )
  // « Perdu le 8 juin, à l'étape Suivi » : lu après la liste, qui ne l'attend pas.
  const pertes = usePhrasesPertes(
    'projets_acquereurs',
    etat === 'perdu' ? liste.lignes.map(({ id }) => id) : [],
    version,
  )
  if (liste.chargement) return <EtatChargement />
  if (liste.erreur !== null) {
    return <Message genre="erreur">La liste n'a pas pu être lue. {liste.erreur}</Message>
  }
  if (liste.lignes.length === 0) {
    return (
      <EtatVide icone="pipelines" titre={`Aucun projet « ${libelleEtatAcquereur(etat)} »`}>
        {etat === 'a_recontacter'
          ? 'Les recherches reportées à plus tard s’afficheront ici, avec leur date de relance.'
          : etat === 'perdu'
            ? 'Les recherches perdues s’afficheront ici, avec leur motif.'
            : 'Les offres acceptées s’afficheront ici.'}
      </EtatVide>
    )
  }
  return (
    <>
      <Liste>
        {liste.lignes.map(({ id, projet, contact }) => (
          <LigneListe
            key={id}
            titre={contact === null ? 'Contact introuvable' : nomComplet(contact)}
            detail={[resumeRecherche(projet), resumeEtatAcquereur(projet)]
              .filter(Boolean)
              .join(' · ')}
            sousDetail={
              // Un contenu, pas un texte : la phrase passe à la ligne au lieu d'être coupée.
              pertes.phrases.has(id) ? <>{pertes.phrases.get(id)}</> : undefined
            }
            fin={
              etat === 'gagne' ? undefined : (
                <Etiquette genre={genreEtatAcquereur(projet.etat)}>
                  {libelleEtapeAcquereur(projet.etape)}
                </Etiquette>
              )
            }
            vers={`/projets/acquereurs/${id}`}
          />
        ))}
      </Liste>
      {pertes.erreur && (
        <p role="status" className="text-sm text-encre-douce">
          La date et l’étape des pertes n’ont pas pu être lues. Rechargez la page pour réessayer.
        </p>
      )}
      <SuiteListe
        resteALire={liste.resteALire}
        suiteEnCours={liste.suiteEnCours}
        erreurSuite={liste.erreurSuite}
        chargerSuite={liste.chargerSuite}
      />
    </>
  )
}

/**
 * Onglet Acquéreurs de la page Projets, sur le modèle de l'onglet Vendeurs : les
 * recherches en cours par étape (demande, qualification, sélection, visites), en colonnes ou
 * en liste, filtrées comme les vendeurs. Les projets à recontacter, perdus et gagnés (offre
 * acceptée) sont dans les onglets de la page (`ListeHorsPipeline`).
 */
export default function OngletAcquereurs({
  aujourdhui,
  vue,
  filtres,
  onRetirerFiltres,
  onChangement,
}: Props) {
  const [tableau, setTableau] = useState<Tableau>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const relire = useCallback(() => {
    setVersion((v) => v + 1)
    onChangement()
  }, [onChangement])
  const changement = useChangementEtapeAcquereur(relire)

  useEffect(() => {
    let actif = true
    void lirePipelineAcquereur(exigerSupabase(), aujourdhui).then((resultat) => {
      if (!actif) return
      setTableau(
        resultat.ok
          ? { phase: 'pret', ...resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [aujourdhui, version])

  // Les filtres portent sur les projets déjà lus : aucune lecture de plus.
  const affiches = tableau.phase === 'pret' ? filtrerProjets(tableau.projets, filtres) : []

  return (
    <>
      {tableau.phase === 'chargement' ? (
        <EtatChargement />
      ) : tableau.phase === 'erreur' ? (
        <Message genre="erreur">Le pipeline n'a pas pu être lu. {tableau.message}</Message>
      ) : tableau.projets.length === 0 ? (
        <EtatVide icone="pipelines" titre="Aucune recherche en cours">
          Un projet acquéreur est une recherche. Il naît d'une demande (appel ou portail), saisie
          ici en un écran, ou depuis la fiche d'un contact, rubrique « Projets d'achat ».
        </EtatVide>
      ) : affiches.length === 0 && nombreFiltres(filtres) > 0 ? (
        <EtatVide icone="pipelines" titre="Aucun projet ne correspond aux filtres">
          <Bouton variante="secondaire" icone="fermer" onClick={onRetirerFiltres}>
            Retirer les filtres
          </Bouton>
        </EtatVide>
      ) : (
        <>
          {tableau.tronque && (
            <Message genre="info">
              Seuls les {MAX_PROJETS_ACQUEREURS_PIPELINE} projets les plus anciens dans leur étape
              sont affichés.
            </Message>
          )}
          <TableauPipelineAcquereur
            projets={affiches}
            aujourdhui={aujourdhui}
            onDeposer={changement.demander}
            enCours={changement.enCours}
            vue={vue}
          />
          <p className="text-sm text-encre-douce">
            La colonne « Visites » montre aussi les offres acceptées des {JOURS_OFFRES_VISIBLES}{' '}
            derniers jours ; toutes sont dans « Gagnés ».
          </p>
        </>
      )}
      {changement.fenetre}
    </>
  )
}
