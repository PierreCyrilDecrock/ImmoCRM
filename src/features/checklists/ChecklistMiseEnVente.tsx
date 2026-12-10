import { useEffect, useState } from 'react'
import BarreAvancement from '../../components/BarreAvancement'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import FenetreModale from '../../components/FenetreModale'
import Icone from '../../components/Icone'
import LienBouton from '../../components/LienBouton'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import type { Bien } from '../biens/biens'
import type { Mandat } from '../mandats/regles-mandat'
import { lireReglages } from '../reglages/reglages'
import { lireChecklistMandat, modifierLigneChecklist } from './checklists'
import FenetreLigneChecklist from './FenetreLigneChecklist'
import {
  avancementChecklist,
  blocageLigne,
  etatLigne,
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
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; lignes: LigneChecklist[]; mention: string }

type Blocage = { ligne: LigneChecklist; message: string }

/**
 * Checklist de mise en vente d'un mandat (étape 2.5), créée par la base à la signature
 * d'après le modèle de Réglages : diagnostics commandés puis reçus, photos, annonce rédigée,
 * panneau posé, diffusion lancée. Cocher une ligne la note faite aujourd'hui ; une ligne datée
 * a sa tâche. Deux contrôles, vérifiés aussi par la base : l'annonce ne se coche qu'avec ses
 * mentions obligatoires (la liste de ce qui manque s'affiche), la diffusion pas pendant le
 * délai de rétractation d'un mandat signé hors établissement.
 */
export default function ChecklistMiseEnVente({
  mandat,
  bien,
  aujourdhui,
  version,
  onModifierMandat,
}: Props) {
  const { notifier } = useNotifications()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [relecture, setRelecture] = useState(0)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [fenetre, setFenetre] = useState<{ ligne: LigneChecklist | null } | null>(null)
  const [blocage, setBlocage] = useState<Blocage | null>(null)
  const modifiable = mandat.etat === 'actif' && mandat.archived_at === null
  const relire = () => setRelecture((n) => n + 1)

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
      <Carte titre="Mise en vente">
        <EtatChargement />
      </Carte>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Carte titre="Mise en vente">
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
    <Carte titre={`Mise en vente (${phraseAvancement(avancement)})`}>
      <div className="mb-3">
        <BarreAvancement
          libelle="Avancement de la mise en vente"
          faites={avancement.faites}
          total={avancement.total}
        />
      </div>
      {lignes.length === 0 ? (
        <p className="text-sm text-encre-douce">Aucune ligne dans la checklist.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-bord">
          {lignes.map((ligne) => {
            const etatDeLigne = etatLigne(ligne, aujourdhui)
            const date = phraseLigne(ligne, aujourdhui)
            const raison = modifiable ? blocageLigne(ligne, contexte) : null
            return (
              <li key={ligne.id} className="flex items-start gap-1 px-2">
                <label className="flex size-11 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    className="size-5 accent-accent"
                    checked={ligne.faite_le !== null}
                    disabled={!modifiable || enCours === ligne.id}
                    onChange={(evenement) => void basculer(ligne, evenement.target.checked)}
                  />
                  <span className="sr-only">{ligne.libelle} fait</span>
                </label>
                <button
                  type="button"
                  disabled={!modifiable}
                  onClick={() => setFenetre({ ligne })}
                  className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-1 py-1.5 text-left enabled:hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span
                    className={`block text-base break-words ${ligne.faite_le === null ? 'text-encre' : 'text-encre-douce'}`}
                  >
                    {ligne.libelle}
                  </span>
                  {date !== null && (
                    <span
                      className={`block text-sm ${etatDeLigne === 'en_retard' ? 'text-alerte' : 'text-encre-douce'}`}
                    >
                      {date}
                    </span>
                  )}
                  {ligne.detail !== '' && ligne.faite_le === null && (
                    <span className="block text-sm text-encre-douce">{ligne.detail}</span>
                  )}
                  {raison !== null && (
                    <span className="mt-0.5 flex items-start gap-1 text-sm text-alerte">
                      <Icone nom="alerte" className="mt-0.5 size-4 shrink-0" />
                      <span>{raison}</span>
                    </span>
                  )}
                  {ligne.note !== '' && (
                    <span className="block text-sm break-words text-encre-douce">{ligne.note}</span>
                  )}
                </button>
              </li>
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
                <LienBouton icone="reglages" vers="/plus/reglages">
                  Réglages
                </LienBouton>
              </div>
            </>
          )}
        </div>
      </FenetreModale>
    </Carte>
  )
}
