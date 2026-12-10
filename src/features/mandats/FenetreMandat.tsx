import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import type { ProjetVendeur } from '../projets/pipeline-vendeur'
import ChampsMandat from './ChampsMandat'
import { modifierMandat, signerMandat } from './mandats'
import {
  brouillonMandatDepuis,
  brouillonNouveauMandat,
  preparerMandat,
  type BrouillonMandat,
  type ErreursMandat,
  type Mandat,
} from './regles-mandat'

type Props = {
  /**
   * `saisir` : le mandat d'un projet déjà gagné qui n'en a pas (projet passé à « Mandat signé »
   * avant l'étape 2.1) ; `modifier` : corriger un mandat enregistré, sauf son prix, qui ne
   * change que par un avenant.
   */
  quoi:
    | { genre: 'saisir'; projet: ProjetVendeur; prixBien: number | null }
    | { genre: 'modifier'; mandat: Mandat }
  onFermer: () => void
  onFait: () => void
}

/** Saisir ou modifier un mandat, dans une fenêtre. */
export default function FenetreMandat({ quoi, onFermer, onFait }: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const [brouillon, setBrouillon] = useState<BrouillonMandat>(() =>
    quoi.genre === 'modifier'
      ? brouillonMandatDepuis(quoi.mandat)
      : brouillonNouveauMandat(aujourdhui, {
          type: quoi.projet.mandat_type,
          signeLe: quoi.projet.mandat_le,
          prix: quoi.prixBien ?? quoi.projet.prix_espere ?? quoi.projet.estimation_haute ?? null,
        }),
  )
  const [erreurs, setErreurs] = useState<ErreursMandat>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    const preparation = preparerMandat(brouillon, aujourdhui)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) return
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    const resultat =
      quoi.genre === 'modifier'
        ? await modifierMandat(client, quoi.mandat, preparation.valeurs, aujourdhui)
        : await signerMandat(client, quoi.projet.id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      quoi.genre === 'modifier'
        ? 'Mandat modifié'
        : 'Mandat enregistré : le bien passe « En mandat »',
    )
    onFait()
  }

  return (
    <FenetreModale
      ouverte
      titre={quoi.genre === 'modifier' ? 'Modifier le mandat' : 'Saisir le mandat'}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="fenetre-mandat" pleineLargeur disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="fenetre-mandat"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {echec !== null && <Message genre="erreur">{echec}</Message>}
        <ChampsMandat
          brouillon={brouillon}
          erreurs={erreurs}
          onChange={setBrouillon}
          aujourdhui={aujourdhui}
          prixFige={quoi.genre === 'modifier'}
        />
      </form>
    </FenetreModale>
  )
}
