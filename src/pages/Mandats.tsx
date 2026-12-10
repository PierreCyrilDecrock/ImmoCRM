import { useEffect, useState } from 'react'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import SuiteListe from '../components/SuiteListe'
import { nomComplet } from '../features/contacts/contacts'
import {
  lireMandatsActifs,
  lirePageMandatsTermines,
  MAX_MANDATS_ACTIFS,
  TAILLE_PAGE_MANDATS,
  type MandatAffiche,
} from '../features/mandats/mandats'
import {
  diffusionBloquee,
  phraseFinMandat,
  phraseJoursRestants,
  titreMandat,
} from '../features/mandats/regles-mandat'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useListePaginee, type LecteurPage } from '../lib/liste-paginee'
import { formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Vue = 'actifs' | 'termines'

const RETOUR = { vers: '/plus', libelle: 'Plus' }

type EtatActifs =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; mandats: MandatAffiche[]; tronque: boolean }

const lireTermines: LecteurPage<MandatAffiche> = (_cle, debut, compter) =>
  lirePageMandatsTermines(exigerSupabase(), { debut, compter })

/** « Exclusif n° 12 · Camille Fictif · 285 000 € » */
function detailMandat({ mandat, contact }: MandatAffiche): string {
  return [
    titreMandat(mandat),
    contact === null ? null : nomComplet(contact),
    formaterPrix(mandat.prix_vente),
  ]
    .filter((morceau) => morceau !== null)
    .join(' · ')
}

/**
 * Page Mandats (étape 2.1) : les mandats en cours, la fin la plus proche d'abord, avec leur
 * date de fin et les jours restants ; les mandats terminés dans le second onglet. Le CRM suit
 * la vie du mandat sans le rédiger : un mandat se crée en passant un projet de vente à
 * « Mandat signé ».
 */
export default function Mandats() {
  const aujourdhui = dateDuJour()
  const [vue, setVue] = useState<Vue>('actifs')
  const [actifs, setActifs] = useState<EtatActifs>({ phase: 'chargement' })
  const termines = useListePaginee('termines', lireTermines, TAILLE_PAGE_MANDATS)

  useEffect(() => {
    let actif = true
    void lireMandatsActifs(exigerSupabase()).then((resultat) => {
      if (!actif) return
      setActifs(
        resultat.ok
          ? { phase: 'pret', ...resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [])

  function ligneActive(affiche: MandatAffiche) {
    const { mandat, bien } = affiche
    const echu = mandat.date_fin !== null && mandat.date_fin < aujourdhui
    const repere = diffusionBloquee(mandat, aujourdhui) ? (
      <Etiquette genre="alerte">Diffusion bloquée</Etiquette>
    ) : echu ? (
      <Etiquette genre="alerte">Échu</Etiquette>
    ) : undefined
    return (
      <LigneListe
        key={affiche.id}
        icone="document"
        titre={bien?.adresse ?? 'Bien introuvable'}
        titreSurDeuxLignes
        finTitre={repere}
        detail={detailMandat(affiche)}
        sousDetail={
          mandat.date_fin === null
            ? phraseJoursRestants(null, aujourdhui)
            : `Fin le ${formaterDate(mandat.date_fin)} · ${phraseJoursRestants(mandat.date_fin, aujourdhui)}`
        }
        vers={`/plus/mandats/${affiche.id}`}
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
              icone="document"
              titre={affiche.bien?.adresse ?? 'Bien introuvable'}
              titreSurDeuxLignes
              detail={detailMandat(affiche)}
              sousDetail={phraseFinMandat(affiche.mandat, aujourdhui)}
              vers={`/plus/mandats/${affiche.id}`}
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
    <Page titre="Mandats" retour={RETOUR}>
      <div className="md:max-w-sm">
        <Onglets
          libelle="Mandats"
          options={[
            { valeur: 'actifs', libelle: 'En cours' },
            { valeur: 'termines', libelle: 'Terminés' },
          ]}
          valeur={vue}
          onChange={setVue}
        />
      </div>
      {vue === 'actifs' ? contenuActifs() : contenuTermines()}
    </Page>
  )
}
