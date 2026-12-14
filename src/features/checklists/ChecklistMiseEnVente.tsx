import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import LienBouton from '../../components/LienBouton'
import { useNotifications } from '../../components/notifications-contexte'
import { formaterDateCourte } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import type { Bien } from '../biens/biens'
import type { Mandat } from '../mandats/regles-mandat'
import { LIEN_MENTION_AGENT, lireReglages } from '../reglages/reglages'
import { lireChecklistMandat, modifierLigneChecklist } from './checklists'
import FenetreLigneChecklist from './FenetreLigneChecklist'
import LigneChecklistMandat from './LigneChecklistMandat'
import {
  avancementChecklist,
  blocageLigne,
  delaiLigne,
  mentionManquante,
  ordonnerLignes,
  phraseAvancement,
  phraseLigne,
  rangSuivant,
  type LigneChecklist,
} from './regles-checklist'

type Props = {
  mandat: Mandat
  bien: Bien | null
  aujourdhui: string
  /** Relue à chaque changement de la fiche (mandat modifié, demande expresse notée…). */
  version: number
  /** « Modifier le mandat » : pour compléter les honoraires. */
  onModifierMandat: () => void
  /**
   * Après une ligne cochée, décochée, ajoutée ou modifiée : la fiche relit ce qui en dépend
   * (l'avancement de l'onglet « Mise en vente 3/6 »). Absent, la checklist se relit seule.
   */
  onChangement?: () => void
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; lignes: LigneChecklist[]; mention: string }

type Blocage = { ligne: LigneChecklist; message: string }

const TITRE = 'Checklist de mise en vente'

/**
 * Checklist de mise en vente d'un mandat (étape 2.5), créée par la base à la signature
 * d'après le modèle de Réglages : diagnostics commandés puis reçus, photos, annonce rédigée,
 * panneau posé, diffusion lancée. Les lignes à faire sont rangées par échéance, avec leur délai
 * relatif ; chacune a la case ronde des tâches (revue de design n° 3, proposition 13). Cocher
 * une ligne la note faite aujourd'hui ; une ligne datée a sa tâche, close avec elle. Deux contrôles, vérifiés aussi par la base : l'annonce ne se coche qu'avec ses
 * mentions obligatoires (la liste de ce qui manque s'affiche), la diffusion pas pendant le
 * délai de rétractation d'un mandat signé hors établissement.
 */
export default function ChecklistMiseEnVente({
  mandat,
  bien,
  aujourdhui,
  version,
  onModifierMandat,
  onChangement,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [relecture, setRelecture] = useState(0)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [fenetre, setFenetre] = useState<{ ligne: LigneChecklist | null } | null>(null)
  const [blocage, setBlocage] = useState<Blocage | null>(null)
  const modifiable = mandat.etat === 'actif' && mandat.archived_at === null
  const relire = () => {
    setRelecture((n) => n + 1)
    onChangement?.()
  }

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireChecklistMandat(client, mandat.id), lireReglages(client)]).then(
      ([lignes, reglages]) => {
        if (!actif) return
        if (!lignes.ok) setEtat({ phase: 'erreur', message: lignes.erreur.message })
        else if (!reglages.ok) setEtat({ phase: 'erreur', message: reglages.erreur.message })
        else
          setEtat({
            phase: 'pret',
            lignes: lignes.donnees,
            mention: reglages.donnees.mention_agent_commercial,
          })
      },
    )
    return () => {
      actif = false
    }
  }, [mandat.id, version, relecture])

  if (etat.phase === 'chargement') {
    return (
      <Carte titre={TITRE}>
        <EtatChargement />
      </Carte>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Carte titre={TITRE}>
        <p className="text-sm text-danger">La checklist n’a pas pu être lue. {etat.message}</p>
      </Carte>
    )
  }

  const { lignes, mention } = etat
  const avancement = avancementChecklist(lignes)
  const contexte = { mandat, bien, mention, mandatComplet: mandat, aujourdhui }

  async function basculer(ligne: LigneChecklist, faite: boolean) {
    const raison = faite ? blocageLigne(ligne, contexte) : null
    if (raison !== null) {
      setBlocage({ ligne, message: raison })
      return
    }
    setEnCours(ligne.id)
    const resultat = await modifierLigneChecklist(exigerSupabase(), ligne.id, {
      faite_le: faite ? aujourdhui : null,
    })
    setEnCours(null)
    if (!resultat.ok) {
      notifier('erreur', `La ligne n’a pas été enregistrée. ${resultat.erreur.message}`)
      return
    }
    relire()
  }

  return (
    <Carte
      titre={TITRE}
      action={
        <span className="text-sm text-encre-douce">
          {lignes.length > 0 && (
            <span className="tabular-nums">{phraseAvancement(avancement)} · </span>
          )}
          rangée par échéance
        </span>
      }
    >
      {lignes.length === 0 ? (
        <p className="text-sm text-encre-douce">Aucune ligne dans la checklist.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-bord">
          {ordonnerLignes(lignes).map((ligne) => {
            const raison = modifiable ? blocageLigne(ligne, contexte) : null
            return (
              <LigneChecklistMandat
                key={ligne.id}
                ligne={ligne}
                delai={delaiLigne(ligne, aujourdhui)}
                phraseFaite={ligne.faite_le === null ? null : phraseLigne(ligne, aujourdhui)}
                faiteLe={
                  ligne.faite_le === null
                    ? null
                    : `Fait le ${formaterDateCourte(ligne.faite_le, aujourdhui)}`
                }
                raison={raison}
                ajouterMention={
                  raison !== null && ligne.controle === 'annonce' && mentionManquante(mention)
                }
                modifiable={modifiable}
                occupee={enCours === ligne.id}
                onBasculer={() => void basculer(ligne, ligne.faite_le === null)}
                onOuvrir={() => setFenetre({ ligne })}
              />
            )
          })}
        </ul>
      )}
      {modifiable && (
        <div className="mt-3">
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setFenetre({ ligne: null })}>
            Ajouter une ligne
          </Bouton>
        </div>
      )}

      {fenetre !== null && (
        <FenetreLigneChecklist
          mandatId={mandat.id}
          ligne={fenetre.ligne}
          rang={rangSuivant(lignes)}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            relire()
          }}
        />
      )}
      <FenetreModale
        ouverte={blocage !== null}
        titre={
          blocage?.ligne.controle === 'annonce' ? 'Annonce pas encore prête' : 'Diffusion bloquée'
        }
        onFermer={() => setBlocage(null)}
        pied={
          <Bouton variante="secondaire" pleineLargeur onClick={() => setBlocage(null)}>
            Fermer
          </Bouton>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-base text-encre">{blocage?.message}</p>
          {blocage?.ligne.controle === 'annonce' && (
            <>
              <p className="text-sm text-encre-douce">
                Le CRM ne rédige pas l’annonce : il vérifie que les mentions obligatoires sont sur
                la fiche avant que vous la disiez prête.
              </p>
              <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
                {bien !== null && (
                  <LienBouton icone="biens" vers={`/biens/${bien.id}/modifier`}>
                    Compléter le bien
                  </LienBouton>
                )}
                <Bouton
                  variante="secondaire"
                  icone="modifier"
                  onClick={() => {
                    setBlocage(null)
                    onModifierMandat()
                  }}
                >
                  Modifier le mandat
                </Bouton>
                <LienBouton
                  icone="reglages"
                  vers={mentionManquante(mention) ? LIEN_MENTION_AGENT : '/reglages'}
                >
                  {mentionManquante(mention) ? 'Ajouter la mention' : 'Réglages'}
                </LienBouton>
              </div>
            </>
          )}
        </div>
      </FenetreModale>
    </Carte>
  )
}
