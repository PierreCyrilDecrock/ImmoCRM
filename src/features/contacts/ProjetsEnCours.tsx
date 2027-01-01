import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import Etiquette from '../../components/Etiquette'
import { annonceFrise } from '../../components/frise-etapes'
import Message from '../../components/Message'
import { dateDuJour } from '../../lib/dates'
import { etatsEtapes, type EtatEtape } from '../../lib/etapes'
import { exigerSupabase } from '../../lib/supabase'
import {
  aideEtapeSuivanteAcquereur,
  ETAPES_ACQUEREUR,
  libelleEtapeAcquereur,
  resumeOrigine,
  resumeRecherche,
} from '../acquereurs/pipeline-acquereur'
import { listerProjetsAcquereursDuContact } from '../acquereurs/projets-acquereurs'
import { adresseBien } from '../biens/biens'
import {
  aideEtapeSuivante,
  ancienneteFrise,
  ETAPES_VENDEUR,
  libelleEtape,
} from '../projets/pipeline-vendeur'
import { listerProjetsVendeursLies } from '../projets/projets-vendeurs'
import type { Contact } from './contacts'
import { ligneProjetEnCours } from './fiche-contact'

type Props = {
  contact: Contact
  /** Change après un geste sur la fiche : les projets se relisent. */
  version: number
  /** « Tout voir » : l'onglet Projets. */
  onToutVoir: () => void
}

/** Un projet en cours, prêt à afficher. */
type ProjetResume = {
  id: string
  genre: 'vente' | 'achat'
  vers: string
  titre: string
  etapes: { valeur: string; libelle: string; etat: EtatEtape }[]
  ligne: string
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; projets: ProjetResume[] }

const CLASSES_SEGMENT: Record<EtatEtape, string> = {
  passee: 'bg-succes',
  en_cours: 'bg-encre',
  a_venir: 'bg-creux ring-1 ring-bord ring-inset',
}

/**
 * « Projets en cours » de la Vue d'ensemble (maquette c02, étape H.8) : chaque projet de
 * vente ou d'achat en cours, sa frise en segments (passées en vert, l'étape en cours en
 * encre) et une ligne qui dit l'étape, son ancienneté et ce qu'il faut pour passer à la
 * suivante. Toucher un projet ouvre sa fiche ; « Tout voir » ouvre l'onglet Projets (projets
 * gagnés, perdus, à recontacter, et la création d'un projet).
 */
export default function ProjetsEnCours({ contact, version, onToutVoir }: Props) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    const aujourdhui = dateDuJour()
    void Promise.all([
      listerProjetsVendeursLies(client, { contactId: contact.id }),
      listerProjetsAcquereursDuContact(client, contact.id),
    ]).then(([ventes, achats]) => {
      if (!actif) return
      if (!ventes.ok || !achats.ok) {
        const erreur = !ventes.ok ? ventes.erreur : !achats.ok ? achats.erreur : null
        setEtat({ phase: 'erreur', message: erreur?.message ?? '' })
        return
      }
      const projets: ProjetResume[] = [
        ...ventes.donnees
          .filter(({ projet }) => projet.archived_at === null && projet.etat === 'actif')
          .map(({ id, projet, contact: vendeur, bien, joursEnCours }): ProjetResume => {
            const aide = aideEtapeSuivante(projet, vendeur?.source ?? contact.source)
            return {
              id,
              genre: 'vente',
              vers: `/projets/vendeurs/${id}`,
              titre: bien === null ? 'Bien à préciser' : adresseBien(bien),
              etapes: etatsEtapes(ETAPES_VENDEUR, projet.etape, false),
              ligne: ligneProjetEnCours({
                etape: libelleEtape(projet.etape),
                anciennete: ancienneteFrise(projet.etape_le, aujourdhui, joursEnCours).court,
                passage:
                  aide === null
                    ? null
                    : { suivante: libelleEtape(aide.suivante), criteres: aide.criteres },
              }),
            }
          }),
        ...achats.donnees
          .filter(({ projet }) => projet.archived_at === null && projet.etat === 'actif')
          .map(({ id, projet, nbProposes, joursEnCours }): ProjetResume => {
            const aide = aideEtapeSuivanteAcquereur(projet, nbProposes)
            const recherche = resumeRecherche(projet)
            return {
              id,
              genre: 'achat',
              vers: `/projets/acquereurs/${id}`,
              titre:
                recherche === ''
                  ? `Demande ${resumeOrigine(projet).toLocaleLowerCase('fr')}`
                  : recherche,
              etapes: etatsEtapes(ETAPES_ACQUEREUR, projet.etape, false),
              ligne: ligneProjetEnCours({
                etape: libelleEtapeAcquereur(projet.etape),
                anciennete: ancienneteFrise(projet.etape_le, aujourdhui, joursEnCours).court,
                passage:
                  aide === null
                    ? null
                    : { suivante: libelleEtapeAcquereur(aide.suivante), criteres: aide.criteres },
              }),
            }
          }),
      ]
      setEtat({ phase: 'pret', projets })
    })
    return () => {
      actif = false
    }
  }, [contact.id, contact.source, version])

  return (
    <Carte
      titre="Projets en cours"
      action={
        <button
          type="button"
          onClick={onToutVoir}
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          Tout voir
        </button>
      }
    >
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Chargement…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Les projets n'ont pas pu être lus. {etat.message}</Message>
      )}
      {etat.phase === 'pret' && etat.projets.length === 0 && (
        <p className="text-sm text-encre-douce">
          Aucun projet en cours. Un projet de vente ou une demande d'achat s'ouvre depuis l'onglet
          Projets.
        </p>
      )}
      {etat.phase === 'pret' && etat.projets.length > 0 && (
        <ul className="flex flex-col divide-y divide-bord">
          {etat.projets.map((projet) => (
            <li key={projet.id} className="py-3 first:pt-0 last:pb-0">
              <Link
                to={projet.vers}
                className="-m-2 flex flex-col gap-2 rounded-xl p-2 hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Etiquette genre={projet.genre === 'vente' ? 'vendeur' : 'acquereur'}>
                    {projet.genre === 'vente' ? 'Vente' : 'Achat'}
                  </Etiquette>
                  <span className="min-w-0 truncate text-base font-semibold text-encre">
                    {projet.titre}
                  </span>
                </span>
                <span className="flex gap-0.5" aria-hidden="true">
                  {projet.etapes.map((etape) => (
                    <span
                      key={etape.valeur}
                      title={etape.libelle}
                      className={`h-1.5 flex-1 rounded-full ${CLASSES_SEGMENT[etape.etat]}`}
                    />
                  ))}
                </span>
                <span className="sr-only">{annonceFrise(projet.etapes)}</span>
                <span className="text-sm text-encre-douce">{projet.ligne}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  )
}
