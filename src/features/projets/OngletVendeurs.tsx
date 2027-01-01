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
} from './onglet-projets'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { usePhrasesPertes } from '../historique/use-phrases-pertes'
import { exigerSupabase } from '../../lib/supabase'
import { adresseBien } from '../biens/biens'
import { nomComplet } from '../contacts/contacts'
import { useChangementEtape } from './changement-etape'
import {
  genreEtatProjet,
  JOURS_GAGNES_VISIBLES,
  libelleEtape,
  libelleEtatProjet,
  resumeEtat,
  type EtatProjet,
} from './pipeline-vendeur'
import {
  lirePageProjetsParEtat,
  lirePipelineVendeur,
  MAX_PROJETS_PIPELINE,
  TAILLE_PAGE_PROJETS,
  type ProjetVendeurAffiche,
} from './projets-vendeurs'
import TableauPipelineVendeur from './TableauPipeline'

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
  | { phase: 'pret'; projets: ProjetVendeurAffiche[]; tronque: boolean }

/** Lit une page de la liste « À recontacter », « Perdus » ou « Gagnés ». */
const lirePage: LecteurPage<ProjetVendeurAffiche> = (cle, debut, compter) => {
  const [etat] = JSON.parse(cle) as [Exclude<EtatProjet, 'actif'>, number]
  return lirePageProjetsParEtat(exigerSupabase(), { etat, debut, compter })
}

/** Les projets sortis du pipeline : à recontacter (par date), perdus, gagnés. */
export function ListeHorsPipeline({
  etat,
  version,
}: {
  etat: Exclude<EtatProjet, 'actif'>
  version: number
}) {
  const liste = useListePaginee(JSON.stringify([etat, version]), lirePage, TAILLE_PAGE_PROJETS)
  // « Perdu le 8 juin, à l'étape Suivi » : lu après la liste, qui ne l'attend pas.
  const pertes = usePhrasesPertes(
    'projets_vendeurs',
    etat === 'perdu' ? liste.lignes.map(({ id }) => id) : [],
    version,
  )
  if (liste.chargement) return <EtatChargement />
  if (liste.erreur !== null) {
    return <Message genre="erreur">La liste n'a pas pu être lue. {liste.erreur}</Message>
  }
  if (liste.lignes.length === 0) {
    return (
      <EtatVide icone="pipelines" titre={`Aucun projet « ${libelleEtatProjet(etat)} »`}>
        {etat === 'a_recontacter'
          ? 'Les projets reportés à plus tard s’afficheront ici, avec leur date de relance.'
          : etat === 'perdu'
            ? 'Les projets perdus s’afficheront ici, avec leur motif.'
            : 'Les mandats signés s’afficheront ici.'}
      </EtatVide>
    )
  }
  return (
    <>
      <Liste>
        {liste.lignes.map(({ id, projet, contact, bien }) => (
          <LigneListe
            key={id}
            titre={contact === null ? 'Contact introuvable' : nomComplet(contact)}
            detail={[bien === null ? null : adresseBien(bien), resumeEtat(projet)]
              .filter(Boolean)
              .join(' · ')}
            sousDetail={
              // Un contenu, pas un texte : la phrase passe à la ligne au lieu d'être coupée.
              pertes.phrases.has(id) ? <>{pertes.phrases.get(id)}</> : undefined
            }
            fin={
              etat === 'gagne' ? undefined : (
                <Etiquette genre={genreEtatProjet(projet.etat)}>
                  {libelleEtape(projet.etape)}
                </Etiquette>
              )
            }
            vers={`/projets/vendeurs/${id}`}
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
 * Onglet Vendeurs de la page Projets (étape H.12) : les projets en cours en colonnes par étape
 * (glisser-déposer) ou en liste sur tablette et ordinateur, en liste groupée sur téléphone,
 * filtrés sur la température, la source ou l’absence d’action. Les projets sortis du pipeline
 * sont dans les onglets À recontacter, Perdus et Gagnés (`ListeHorsPipeline`).
 */
export default function OngletVendeurs({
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
  const changement = useChangementEtape(relire)

  useEffect(() => {
    let actif = true
    void lirePipelineVendeur(exigerSupabase(), aujourdhui).then((resultat) => {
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
        <EtatVide icone="pipelines" titre="Aucun projet vendeur en cours">
          Un projet vendeur est l'intention de vendre un bien. Il se crée ici ou depuis la fiche
          d'un contact, rubrique « Projets de vente ».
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
              Seuls les {MAX_PROJETS_PIPELINE} projets les plus anciens dans leur étape sont
              affichés.
            </Message>
          )}
          <TableauPipelineVendeur
            projets={affiches}
            aujourdhui={aujourdhui}
            onDeposer={changement.demander}
            enCours={changement.enCours}
            vue={vue}
          />
          <p className="text-sm text-encre-douce">
            La colonne « Mandat signé » montre les mandats des {JOURS_GAGNES_VISIBLES} derniers
            jours ; tous sont dans « Gagnés ».
          </p>
        </>
      )}
      {changement.fenetre}
    </>
  )
}
