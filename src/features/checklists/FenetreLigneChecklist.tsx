import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { ajouterLigneChecklist, modifierLigneChecklist, retirerLigneChecklist } from './checklists'
import {
  brouillonLigne,
  LONGUEURS_MAX_CHECKLIST,
  preparerLigne,
  type BrouillonLigne,
  type ErreursLigne,
  type LigneChecklist,
} from './regles-checklist'

type Props = {
  mandatId: string
  /** La ligne à modifier ; `null` : nouvelle ligne, placée au rang `rang`. */
  ligne: LigneChecklist | null
  rang: number
  onFermer: () => void
  onFait: () => void
}

/**
 * Une ligne de la checklist de mise en vente : son nom, une date d'échéance facultative (la
 * ligne devient alors une tâche), le jour où c'est fait, une note. Une ligne de contrôle
 * (annonce, diffusion) se modifie mais ne se retire pas ; la base refuse de la cocher si le
 * contrôle n'est pas satisfait, avec la raison.
 */
export default function FenetreLigneChecklist({ mandatId, ligne, rang, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [saisie, setSaisie] = useState<BrouillonLigne>(() => brouillonLigne(ligne, aujourdhui))
  const [erreurs, setErreurs] = useState<ErreursLigne>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const nouvelle = ligne === null

  const changer = <C extends keyof BrouillonLigne>(cle: C, valeur: BrouillonLigne[C]) =>
    setSaisie((avant) => ({ ...avant, [cle]: valeur }))

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const prepare = preparerLigne(saisie, aujourdhui)
    if (!prepare.ok) {
      setErreurs(prepare.erreurs)
      return
    }
    setErreurs({})
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat = nouvelle
      ? await ajouterLigneChecklist(client, mandatId, rang, prepare.valeurs)
      : await modifierLigneChecklist(client, ligne.id, prepare.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', nouvelle ? 'Ligne ajoutée à la checklist' : 'Ligne enregistrée')
    onFait()
  }

  async function retirer() {
    if (ligne === null) return
    setEnvoi(true)
    setEchec(null)
    const resultat = await retirerLigneChecklist(exigerSupabase(), ligne.id)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`Le retrait a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Ligne retirée de la checklist')
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={nouvelle ? 'Nouvelle ligne' : 'Mise en vente'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="ligne-checklist" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="ligne-checklist"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        {ligne !== null && ligne.detail !== '' && (
          <p className="text-sm text-encre-douce">{ligne.detail}</p>
        )}
        <ChampSaisie
          libelle="Ligne"
          value={saisie.libelle}
          maxLength={LONGUEURS_MAX_CHECKLIST.libelle}
          onChange={(evenement) => changer('libelle', evenement.target.value)}
          erreur={erreurs.libelle}
          autoFocus={nouvelle}
        />
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={saisie.avecEcheance}
            onChange={(evenement) => changer('avecEcheance', evenement.target.checked)}
          />
          Date d’échéance (crée une tâche)
        </label>
        {saisie.avecEcheance && (
          <ChampSaisie
            libelle="À faire avant le"
            type="date"
            value={saisie.echeanceLe}
            onChange={(evenement) => changer('echeanceLe', evenement.target.value)}
            erreur={erreurs.echeanceLe}
          />
        )}
        <label className="flex min-h-11 items-center gap-3 text-base text-encre">
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={saisie.faite}
            onChange={(evenement) => changer('faite', evenement.target.checked)}
          />
          Fait
        </label>
        {saisie.faite && (
          <ChampSaisie
            libelle="Fait le"
            type="date"
            max={aujourdhui}
            value={saisie.faiteLe}
            onChange={(evenement) => changer('faiteLe', evenement.target.value)}
            erreur={erreurs.faiteLe}
          />
        )}
        <ChampTexteLong
          libelle="Note"
          rows={2}
          value={saisie.note}
          maxLength={LONGUEURS_MAX_CHECKLIST.note}
          onChange={(evenement) => changer('note', evenement.target.value)}
          erreur={erreurs.note}
        />
        {ligne !== null && ligne.controle === null && (
          <div>
            <Bouton
              variante="sobre"
              icone="supprimer"
              disabled={envoi}
              onClick={() => void retirer()}
            >
              Retirer de la checklist
            </Bouton>
          </div>
        )}
      </form>
    </FenetreModale>
  )
}
