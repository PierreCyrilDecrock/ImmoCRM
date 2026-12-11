import { useEffect, useState } from 'react'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import Message from '../../components/Message'
import Onglets from '../../components/Onglets'
import SuiteListe from '../../components/SuiteListe'
import { dateDuJour } from '../../lib/dates'
import { useListePaginee, type LecteurPage } from '../../lib/liste-paginee'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import {
  lireMandatsActifs,
  lirePageMandatsTermines,
  MAX_MANDATS_ACTIFS,
  TAILLE_PAGE_MANDATS,
  type MandatAffiche,
} from './mandats'
import {
  libelleTypeMandat,
  pastilleJoursRestants,
  phraseFinMandat,
  titreFicheMandat,
} from './regles-mandat'
import GestesMandat from './GestesMandat'
import PastilleRepere from './PastilleRepere'
import { lireSuiviMandats, type SuiviLu } from './suivi-mandats'
import { gestesMandat } from './suivi-vendeur'

type Vue = 'actifs' | 'termines'

type EtatActifs =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; mandats: MandatAffiche[]; tronque: boolean }

const lireTermines: LecteurPage<MandatAffiche> = (_cle, debut, compter) =>
  lirePageMandatsTermines(exigerSupabase(), { debut, compter })

/** « Exclusif · Camille Fictif · 285 000 € » : le type, le vendeur et le prix. */
function detailMandat({ mandat, contact }: MandatAffiche): string {
  return [
    libelleTypeMandat(mandat.type) || 'Mandat',
    contact === null ? null : nomComplet(contact),
    formaterPrix(mandat.prix_vente),
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/**
 * La vue « Mandats » de la page Biens (revue de design n° 3, proposition 8) : les mandats en
 * cours, la fin la plus proche d'abord ; les terminés dans le second onglet. Chaque ligne :
 * l'adresse et, à sa droite, les jours restants en pastille ; dessous, le type, le vendeur et
 * le prix ; en troisième ligne, seulement ce qui demande un geste (règle 11). Le CRM suit la
 * vie du mandat sans le rédiger : un mandat se crée en passant un projet de vente à
 * « Mandat signé ».
 */
export default function ListeMandats() {
  const aujourdhui = dateDuJour()
  const [vue, setVue] = useState<Vue>('actifs')
  const [actifs, setActifs] = useState<EtatActifs>({ phase: 'chargement' })
  const [suivis, setSuivis] = useState<Map<string, SuiviLu>>(new Map())
  const termines = useListePaginee('termines', lireTermines, TAILLE_PAGE_MANDATS)

  useEffect(() => {
    let actif = true
    void (async () => {
      const client = exigerSupabase()
      const resultat = await lireMandatsActifs(client)
      if (!actif) return
      if (!resultat.ok) {
        setActifs({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      setActifs({ phase: 'pret', ...resultat.donnees })
      // Le suivi vient ensuite : la liste s'affiche sans l'attendre. Sans lui, la troisième
      // ligne reste vide.
      const suivi = await lireSuiviMandats(
        client,
        resultat.donnees.mandats.map((affiche) => affiche.id),
        dateDuJour(),
      )
      if (actif && suivi.ok) setSuivis(suivi.donnees)
    })()
    return () => {
      actif = false
    }
  }, [])

  function ligneActive(affiche: MandatAffiche) {
    const { mandat, bien } = affiche
    const suivi = suivis.get(affiche.id)
    const gestes = suivi === undefined ? [] : gestesMandat({ mandat, ...suivi }, aujourdhui)
    return (
      <LigneListe
        key={affiche.id}
        titre={titreFicheMandat(bien)}
        titreSurDeuxLignes
        // À droite du titre : le détail garde toute la largeur dessous (le prix se lit).
        finTitre={<PastilleRepere repere={pastilleJoursRestants(mandat, aujourdhui)} />}
        detail={detailMandat(affiche)}
        detailSurDeuxLignes
        sousDetail={gestes.length === 0 ? undefined : <GestesMandat gestes={gestes} />}
        vers={`/plus/mandats/${affiche.id}`}
        titreFiche={titreFicheMandat(bien)}
      />
    )
  }

  function contenuActifs() {
    if (actifs.phase === 'chargement') return <EtatChargement libelle="Lecture des mandats…" />
    if (actifs.phase === 'erreur') {
      return <Message genre="erreur">Les mandats n'ont pas pu être lus. {actifs.message}</Message>
    }
    if (actifs.mandats.length === 0) {
      return (
        <EtatVide icone="document" titre="Aucun mandat en cours">
          Un mandat se note en passant un projet de vente à « Mandat signé », dans Pipelines.
        </EtatVide>
      )
    }
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-encre-douce">
          {actifs.mandats.length === 1
            ? '1 mandat en cours'
            : `${actifs.mandats.length} mandats en cours`}
          , la fin la plus proche d’abord
        </p>
        <Liste>{actifs.mandats.map(ligneActive)}</Liste>
        {actifs.tronque && (
          <p className="text-sm text-encre-douce">
            Seuls les {MAX_MANDATS_ACTIFS} premiers mandats sont affichés.
          </p>
        )}
      </div>
    )
  }

  function contenuTermines() {
    if (termines.chargement) return <EtatChargement libelle="Lecture des mandats…" />
    if (termines.erreur !== null) {
      return <Message genre="erreur">Les mandats n'ont pas pu être lus. {termines.erreur}</Message>
    }
    if (termines.lignes.length === 0) {
      return (
        <EtatVide icone="document" titre="Aucun mandat terminé">
          Les mandats vendus, expirés ou résiliés s’afficheront ici.
        </EtatVide>
      )
    }
    return (
      <div className="flex flex-col gap-2">
        <Liste>
          {termines.lignes.map((affiche) => (
            <LigneListe
              key={affiche.id}
              titre={titreFicheMandat(affiche.bien)}
              titreSurDeuxLignes
              detail={detailMandat(affiche)}
              sousDetail={phraseFinMandat(affiche.mandat, aujourdhui)}
              vers={`/plus/mandats/${affiche.id}`}
              titreFiche={titreFicheMandat(affiche.bien)}
            />
          ))}
        </Liste>
        <SuiteListe
          resteALire={termines.resteALire}
          suiteEnCours={termines.suiteEnCours}
          erreurSuite={termines.erreurSuite}
          chargerSuite={termines.chargerSuite}
        />
      </div>
    )
  }

  return (
    <>
      <Onglets
        libelle="Mandats en cours ou terminés"
        forme="pastilles"
        options={[
          { valeur: 'actifs', libelle: 'En cours' },
          { valeur: 'termines', libelle: 'Terminés' },
        ]}
        valeur={vue}
        onChange={setVue}
      />
      {vue === 'actifs' ? contenuActifs() : contenuTermines()}
    </>
  )
}
