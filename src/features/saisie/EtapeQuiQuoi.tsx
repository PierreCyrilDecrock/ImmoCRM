import { useState } from 'react'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { exigerSupabase } from '../../lib/supabase'
import { DUREES_ACTIVITE } from '../activites/activites'
import { droitAppel } from '../contacts/consentement'
import { lireContact, nomComplet, type Contact } from '../contacts/contacts'
import SelecteurContact from '../contacts/SelecteurContact'
import {
  LIEN_RIEN,
  TYPES_ECHANGE,
  type BrouillonEchange,
  type ErreursEchange,
  type OptionLien,
} from './echange'
import GroupePastilles from './GroupePastilles'
import { useFichesRecentes } from './recents'

type Props = {
  brouillon: BrouillonEchange
  /** Les personnes de la fiche ou de la tâche, proposées d'un toucher. */
  proposes: readonly Contact[]
  /** « Sans contact » : une note sur un bien seul. */
  sansContactPermis: boolean
  options: readonly OptionLien[]
  lien: OptionLien
  aujourdhui: string
  erreurs: ErreursEchange
  onChange: (suivant: Partial<BrouillonEchange>) => void
  onChoisir: (contact: Contact | null, sansContact?: boolean) => void
  onEchec: (message: string | null) => void
}

/** Nombre de contacts consultés récemment proposés quand aucune fiche n'est ouverte. */
const RECENTS_PROPOSES = 3

/**
 * Étape 1 · Qui et quoi (maquette s01) : avec qui (la personne de la fiche, une autre de la
 * fiche, « Autre contact… », « Sans contact » sur un bien), lié à quoi (un projet en cours,
 * le bien seul, rien d'autre), le type d'échange, puis la date, l'heure et la durée.
 */
export default function EtapeQuiQuoi({
  brouillon,
  proposes,
  sansContactPermis,
  options,
  lien,
  aujourdhui,
  erreurs,
  onChange,
  onChoisir,
  onEchec,
}: Props) {
  const [recherche, setRecherche] = useState(false)
  const [ouverture, setOuverture] = useState<string | null>(null)
  // Sans fiche ouverte : les contacts consultés à l'instant sont proposés d'emblée.
  const recents = useFichesRecentes()
    .filter((fiche) => fiche.genre === 'contact')
    .filter((fiche) => !proposes.some((personne) => personne.id === fiche.id))
    .slice(0, proposes.length === 0 ? RECENTS_PROPOSES : 0)
  const contact = brouillon.contact
  // Une personne cherchée hors des propositions reste affichée tant qu'elle est choisie.
  const autre =
    contact !== null && !proposes.some((personne) => personne.id === contact.id) ? contact : null

  /** Un contact récent : sa fiche est relue (température, prochaine action à jour). */
  async function prendreRecent(id: string) {
    setOuverture(id)
    const lu = await lireContact(exigerSupabase(), id)
    setOuverture(null)
    if (!lu.ok) {
      onEchec(`La fiche n'a pas pu être ouverte. ${lu.erreur.message}`)
      return
    }
    onEchec(null)
    onChoisir(lu.donnees)
  }

  const droit = contact === null ? null : droitAppel(contact)
  const premier = { 'data-autofocus': true }

  return (
    <>
      <div className="flex flex-col gap-2">
        <GroupePastilles
          legende="Avec qui ?"
          complement={
            (recherche ||
              (contact === null &&
                proposes.length === 0 &&
                recents.length === 0 &&
                !brouillon.sansContact)) && (
              <SelecteurContact
                libelle="Chercher le contact"
                autoFocus
                onChoisir={(trouve) => {
                  setRecherche(false)
                  onChoisir(trouve)
                }}
              />
            )
          }
        >
          {proposes.map((personne, rang) => (
            <span key={personne.id} className="contents" {...(rang === 0 ? premier : {})}>
              <Pastille choisie={contact?.id === personne.id} onClick={() => onChoisir(personne)}>
                {nomComplet(personne)}
              </Pastille>
            </span>
          ))}
          {autre !== null && (
            <Pastille choisie onClick={() => onChoisir(autre)}>
              {nomComplet(autre)}
            </Pastille>
          )}
          {recents.map((fiche) => (
            <Pastille key={fiche.id} choisie={false} onClick={() => void prendreRecent(fiche.id)}>
              {ouverture === fiche.id ? 'Ouverture…' : fiche.titre}
            </Pastille>
          ))}
          <Pastille deplie={recherche} onClick={() => setRecherche(!recherche)}>
            <Icone nom="recherche" className="size-4" />
            Autre contact…
          </Pastille>
          {sansContactPermis && (
            <Pastille choisie={brouillon.sansContact} onClick={() => onChoisir(null, true)}>
              Sans contact
            </Pastille>
          )}
        </GroupePastilles>
        {erreurs.contact !== undefined && <Message genre="erreur">{erreurs.contact}</Message>}
      </div>

      {options.length > 1 && (
        <GroupePastilles legende="Lié à">
          {options.map((option) => (
            <Pastille
              key={option.cle}
              choisie={lien.cle === option.cle}
              onClick={() => onChange({ lien: option.cle })}
            >
              {option.libelle}
            </Pastille>
          ))}
        </GroupePastilles>
      )}
      {options.length === 1 && lien.cle === LIEN_RIEN && contact !== null && (
        <p className="-mt-2 text-sm text-encre-douce">
          Aucun projet en cours : l’échange sera noté sur la fiche de {nomComplet(contact)}.
        </p>
      )}

      <GroupePastilles legende="Type d’échange">
        {TYPES_ECHANGE.map((option) => (
          <Pastille
            key={option.valeur}
            choisie={brouillon.type === option.valeur}
            onClick={() => onChange({ type: option.valeur })}
          >
            <Icone nom={option.icone} className="size-4" />
            {option.libelle}
          </Pastille>
        ))}
      </GroupePastilles>
      {brouillon.type === 'appel' && droit !== null && !droit.autorise && (
        <p className="-mt-2 flex items-start gap-2 text-sm text-encre-douce">
          <Icone nom="alerte" className="mt-0.5 size-4 shrink-0" />
          {droit.raison === 'inconnu'
            ? 'Aucun accord enregistré pour être appelé : l’appel se note, mais le bouton Appeler reste bloqué sur sa fiche.'
            : 'Cette personne ne veut pas être appelée : notez l’échange s’il a eu lieu à sa demande ou pour un dossier en cours.'}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <ChampSaisie
            libelle="Date"
            type="date"
            max={aujourdhui}
            required
            value={brouillon.date}
            onChange={(evenement) => onChange({ date: evenement.target.value })}
            erreur={erreurs.date}
          />
        </div>
        <ChampSaisie
          libelle="Heure"
          type="time"
          required
          value={brouillon.heure}
          onChange={(evenement) => onChange({ heure: evenement.target.value })}
          erreur={erreurs.heure}
        />
        <ChampChoix
          libelle="Durée"
          options={DUREES_ACTIVITE}
          optionVide="—"
          value={brouillon.duree}
          onChange={(evenement) => onChange({ duree: evenement.target.value })}
          erreur={erreurs.duree}
        />
      </div>
    </>
  )
}
