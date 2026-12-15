import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import LienBouton from '../../components/LienBouton'
import { lienItineraire, type Cartes } from '../aujourdhui/journee'
import { adresseBien, type Bien } from '../biens/biens'
import { resumeEnTete } from '../biens/fiche-bien'
import { nomComplet, TEMPERATURES, type Contact } from '../contacts/contacts'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { formaterTelephone } from '../contacts/telephone'
import { initialesDe } from '../saisie/recents'

/** « 06 39 98 21 09 · chaud » : le premier numéro et la température, ce qui est connu. */
function ligneContact(contact: Contact): string {
  const temperature = TEMPERATURES.find((t) => t.valeur === contact.temperature)?.libelle
  return [
    contact.telephones[0] === undefined ? '' : formaterTelephone(contact.telephones[0]),
    temperature?.toLowerCase() ?? '',
  ]
    .filter((morceau) => morceau !== '')
    .join(' · ')
}

/** Une personne du projet : ses initiales, son nom (lien), son numéro et sa température, « Fiche ». */
function LignePersonne({ contact, role }: { contact: Contact; role?: string }) {
  const nom = nomComplet(contact)
  const detail = ligneContact(contact)
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-doux text-base font-semibold text-accent-fort"
      >
        {initialesDe(nom)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        {role !== undefined && <span className="text-sm text-encre-douce">{role}</span>}
        <Link to={`/contacts/${contact.id}`} className={`${CLASSES_LIEN} break-words`}>
          {nom}
        </Link>
        {detail !== '' && <span className="text-sm text-encre-douce tabular-nums">{detail}</span>}
      </div>
      <LienBouton
        icone="contacts"
        variante="secondaire"
        vers={`/contacts/${contact.id}`}
        aria-label={`Ouvrir la fiche de ${nom}`}
      >
        Fiche
      </LienBouton>
    </div>
  )
}

/**
 * La carte « Contact » de la Vue d'ensemble d'un projet (maquettes p02 et p03, étape H.12) :
 * le vendeur ou l'acquéreur, puis le co-acquéreur ; `children` : ce qui suit (ajouter ou
 * retirer le co-acquéreur, l'origine de la demande).
 */
export function CarteContactsProjet({
  titre = 'Contact',
  contact,
  coAcquereur,
  children,
}: {
  titre?: string
  contact: Contact | null
  coAcquereur?: Contact | null
  children?: ReactNode
}) {
  return (
    <Carte titre={titre}>
      <div className="flex flex-col gap-3">
        {contact === null ? (
          <p className="text-sm text-encre-douce">Contact introuvable</p>
        ) : (
          <LignePersonne contact={contact} />
        )}
        {coAcquereur !== undefined && coAcquereur !== null && (
          <LignePersonne contact={coAcquereur} role="Co-acquéreur" />
        )}
        {children}
      </div>
    </Carte>
  )
}

/**
 * La carte « Bien » de la Vue d'ensemble d'un projet (maquette p02) : l'adresse (lien vers la
 * fiche du bien), « Maison · 120 m² · 389 000 € » et Itinéraire.
 */
export function CarteBienProjet({
  titre = 'Bien',
  bien,
  cartes,
}: {
  titre?: string
  bien: Bien
  cartes: Cartes
}) {
  const adresse = adresseBien(bien)
  const resume = resumeEnTete(bien)
  return (
    <Carte titre={titre}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 basis-40 flex-col">
          <Link to={`/biens/${bien.id}`} className={`${CLASSES_LIEN} break-words`}>
            {adresse}
          </Link>
          {resume !== '' && <span className="text-sm text-encre-douce tabular-nums">{resume}</span>}
        </div>
        <LienBouton
          icone="itineraire"
          variante="secondaire"
          nouvelOnglet
          href={lienItineraire(adresse, cartes)}
          aria-label={`Itinéraire jusqu’à ${adresse}`}
        >
          Itinéraire
        </LienBouton>
      </div>
    </Carte>
  )
}
