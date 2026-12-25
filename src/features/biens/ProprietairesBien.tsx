import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import BoutonAppel from '../aujourdhui/BoutonAppel'
import { deNom, nomComplet, type Contact } from '../contacts/contacts'
import SelecteurContact from '../contacts/SelecteurContact'
import {
  ajouterProprietaire,
  formaterQuotePart,
  erreurQuotePart,
  lireQuotePart,
  modifierQuotePart,
  remarqueQuotesParts,
  retirerProprietaire,
  type Proprietaire,
} from './proprietaires'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import Icone from '../../components/Icone'
import InitialesRole from '../contacts/InitialesRole'
import { initialesDe } from '../saisie/recents'
import { accordAppelCourt } from './fiche-bien'

/** Les propriétaires lus par la fiche : en cours de lecture, en échec, ou la liste. */
export type EtatProprietaires =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; proprietaires: Proprietaire[] }

type Props = {
  bienId: string
  /** Lus par la fiche, qui s'en sert aussi pour « Appeler le propriétaire » et Consigner. */
  etat: EtatProprietaires
  /** Appelé après un ajout, un retrait ou une quote-part : la fiche relit les propriétaires. */
  onChangement: () => void
  /** Fiche archivée : la liste seule, sans ajout. */
  lectureSeule?: boolean
}

/** Ce que la fenêtre est en train de faire : choisir un contact, puis préciser sa quote-part. */
type Saisie =
  { etape: 'choix' } | { etape: 'part'; contact: Contact; lienId: string | null; quotePart: string }

/**
 * Carte « Propriétaires » de la fiche d'un bien : la liste (les initiales, chaque nom ouvre
 * la fiche du contact, l'accord pour être appelé en quelques mots, « Appeler » d'un toucher,
 * accord respecté ; étape H.10, maquette b03), l'ajout par la
 * recherche, la quote-part facultative et le retrait.
 */
export default function ProprietairesBien({
  bienId,
  etat,
  onChangement,
  lectureSeule = false,
}: Props) {
  const { notifier } = useNotifications()
  const [saisie, setSaisie] = useState<Saisie | null>(null)
  const [erreurPart, setErreurPart] = useState<string | undefined>(undefined)
  const [envoi, setEnvoi] = useState(false)

  const proprietaires = etat.phase === 'pret' ? etat.proprietaires : []

  function fermer() {
    setSaisie(null)
    setErreurPart(undefined)
  }

  function choisir(contact: Contact) {
    const existant = proprietaires.find((p) => p.contact.id === contact.id)
    // Déjà propriétaire : on propose de corriger sa quote-part plutôt que de l'ajouter deux fois.
    setSaisie({
      etape: 'part',
      contact,
      lienId: existant?.lien.id ?? null,
      quotePart: existant?.lien.quote_part?.toString().replace('.', ',') ?? '',
    })
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    if (saisie === null || saisie.etape !== 'part') return
    const part = lireQuotePart(saisie.quotePart)
    if (part === 'invalide') {
      setErreurPart(erreurQuotePart(saisie.quotePart) ?? undefined)
      return
    }
    setErreurPart(undefined)
    setEnvoi(true)
    const client = exigerSupabase()
    const resultat =
      saisie.lienId === null
        ? await ajouterProprietaire(client, {
            bienId,
            contactId: saisie.contact.id,
            quotePart: part,
          })
        : await modifierQuotePart(client, saisie.lienId, part)
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', saisie.lienId === null ? 'Propriétaire ajouté' : 'Quote-part enregistrée')
    fermer()
    onChangement()
  }

  async function retirer(lienId: string) {
    setEnvoi(true)
    const resultat = await retirerProprietaire(exigerSupabase(), lienId)
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `L'action a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Propriétaire retiré')
    fermer()
    onChangement()
  }

  // La quote-part n'a de sens qu'à plusieurs propriétaires : seul, il possède tout.
  const plusieurs = proprietaires.length > 1
  const remarque = plusieurs
    ? remarqueQuotesParts(proprietaires.map((p) => p.lien.quote_part))
    : null

  return (
    <Carte titre="Propriétaires">
      {etat.phase === 'chargement' && <p className="text-sm text-encre-douce">Chargement…</p>}
      {etat.phase === 'erreur' && (
        <Message genre="erreur">Les propriétaires n'ont pas pu être lus. {etat.message}</Message>
      )}
      {etat.phase === 'pret' && proprietaires.length === 0 && (
        <p className="text-sm text-encre-douce">Aucun propriétaire lié pour l'instant.</p>
      )}
      {proprietaires.length > 0 && (
        <ul className="divide-y divide-bord">
          {proprietaires.map(({ lien, contact }) => {
            const accord = accordAppelCourt(contact)
            return (
              <li
                key={lien.id}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-2"
              >
                <InitialesRole initiales={initialesDe(nomComplet(contact))} teinte="vendeur" />
                <span className="min-w-[8rem] flex-1">
                  <Link to={`/contacts/${contact.id}`} className={`${CLASSES_LIEN} break-words`}>
                    {nomComplet(contact)}
                  </Link>
                  {contact.archived_at !== null && (
                    <span className="text-sm text-encre-douce"> (fiche archivée)</span>
                  )}
                  {/* L'accord pour être appelé, en quelques mots (maquette b03). */}
                  <span
                    className={`flex items-center gap-1 text-sm ${
                      accord.permis ? 'text-succes' : 'text-encre-douce'
                    }`}
                  >
                    {accord.permis && <Icone nom="succes" className="size-4 shrink-0" />}
                    {accord.texte}
                  </span>
                </span>
                {!plusieurs ? null : lectureSeule ? (
                  lien.quote_part !== null && (
                    <span className="text-sm text-encre-douce">
                      {formaterQuotePart(lien.quote_part)}
                    </span>
                  )
                ) : (
                  // En gris : un réglage, pas un lien (revue de design n° 3, proposition 5).
                  <Bouton
                    variante="sobre"
                    aria-label={`Quote-part ${deNom(nomComplet(contact))}`}
                    onClick={() => choisir(contact)}
                  >
                    {lien.quote_part === null ? 'Quote-part' : formaterQuotePart(lien.quote_part)}
                  </Bouton>
                )}
                <BoutonAppel contact={contact} />
              </li>
            )
          })}
        </ul>
      )}
      {remarque !== null && <p className="mt-2 text-sm text-alerte">{remarque}</p>}
      {etat.phase === 'pret' && !lectureSeule && (
        <div className="mt-3">
          <Bouton
            variante="secondaire"
            icone="ajouter"
            onClick={() => setSaisie({ etape: 'choix' })}
          >
            Ajouter un propriétaire
          </Bouton>
        </div>
      )}

      {saisie?.etape === 'choix' && (
        <FenetreModale ouverte titre="Qui est propriétaire ?" onFermer={fermer}>
          <div className="flex flex-col gap-3">
            <p className="text-base text-encre">
              Cherchez le contact dans votre fichier. S'il n'y est pas encore, créez d'abord sa
              fiche depuis « Contacts ».
            </p>
            <SelecteurContact libelle="Chercher le propriétaire" autoFocus onChoisir={choisir} />
          </div>
        </FenetreModale>
      )}

      {saisie?.etape === 'part' && (
        <FenetreModale
          ouverte
          titre={nomComplet(saisie.contact)}
          onFermer={fermer}
          pied={
            <>
              <Bouton type="submit" form="quote-part" pleineLargeur disabled={envoi}>
                {envoi ? 'Enregistrement…' : saisie.lienId === null ? 'Ajouter' : 'Enregistrer'}
              </Bouton>
              {saisie.lienId !== null && (
                <Bouton
                  variante="secondaire"
                  pleineLargeur
                  disabled={envoi}
                  onClick={() => void retirer(saisie.lienId ?? '')}
                >
                  Retirer ce propriétaire
                </Bouton>
              )}
              <Bouton variante="secondaire" pleineLargeur onClick={fermer}>
                Annuler
              </Bouton>
            </>
          }
        >
          <form
            id="quote-part"
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(evenement) => void enregistrer(evenement)}
          >
            <ChampSaisie
              libelle="Quote-part (%)"
              inputMode="decimal"
              autoComplete="off"
              maxLength={8}
              placeholder="50"
              aide="Facultative : laissez vide si vous ne la connaissez pas."
              value={saisie.quotePart}
              onChange={(evenement) => setSaisie({ ...saisie, quotePart: evenement.target.value })}
              erreur={erreurPart}
            />
            {saisie.lienId !== null && (
              <p className="text-sm text-encre-douce">
                Retirer ce propriétaire ne supprime ni sa fiche ni le bien : seul le lien entre les
                deux disparaît.
              </p>
            )}
          </form>
        </FenetreModale>
      )}
    </Carte>
  )
}
