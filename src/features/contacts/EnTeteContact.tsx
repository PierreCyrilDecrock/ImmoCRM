import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import EnTetePage from '../../components/EnTetePage'
import Etiquette from '../../components/Etiquette'
import LienBouton from '../../components/LienBouton'
import type { NomIcone } from '../../components/Icone'
import type { ParcoursFiche } from '../../lib/fiche'
import { initialesDe } from '../saisie/recents'
import type { DroitAppel } from './consentement'
import { libelleRole, nomAvecCivilite, nomComplet, type Contact } from './contacts'
import InitialesRole from './InitialesRole'
import { teinteRole } from './ligne-contact'
import { useMenuContact } from './menu-contact'
import { mentionOpposition } from './consentement'
import { estPortable, lienAppel, lienSms } from './telephone'
import TemperatureContact from './TemperatureContact'

type Props = {
  contact: Contact
  /** « ‹ Contacts » : la liste telle qu'on l'a laissée (onglet, page). */
  retourListe: string
  /** « 12 sur 48 ‹ › » (ordinateur, fiche ouverte depuis la liste). */
  parcours: ParcoursFiche | null
  /** « Dernier échange il y a 8 jours », ou rien tant que ce n'est pas lu. */
  dernierEchange?: string
  droit: DroitAppel
  /** Le numéro pour lequel un motif vient d'être noté : l'appel est rétabli pour cette visite. */
  appelLibere: string | null
  /**
   * Les gestes SMS, Courriel, Appeler et Consigner dans l'en-tête (tablette et ordinateur) ;
   * au téléphone, ils sont dans la barre du bas.
   */
  avecActions: boolean
  /** Fiche archivée ou fusionnée : rien ne se consigne ni ne se change. */
  lectureSeule: boolean
  /** La fiche enregistrée (température, archivage, restauration). */
  onChange: (contact: Contact) => void
  /** Appeler sans accord : la page ouvre l'avertissement et demande le motif. */
  onAppelBloque: () => void
  /** « Consigner un échange » : la fenêtre en trois étapes (étape H.4). */
  onConsigner: () => void
  /** Sous l'en-tête : les onglets de la fiche. */
  children: ReactNode
}

/** Un geste de l'en-tête : un lien qui ouvre une autre application, grisé sans adresse. */
function Geste({
  libelle,
  icone,
  href,
  annonce,
}: {
  libelle: string
  icone: NomIcone
  href: string | undefined
  annonce?: string
}) {
  if (href === undefined) {
    return (
      <Bouton variante="secondaire" icone={icone} disabled aria-label={annonce}>
        {libelle}
      </Bouton>
    )
  }
  return (
    <LienBouton icone={icone} href={href}>
      {libelle}
    </LienBouton>
  )
}

/**
 * L'en-tête de la fiche Contact, sur toute la largeur (maquette c02, étape H.8) : le fil
 * d'Ariane et « 12 sur 48 ‹ › », les initiales, le nom, les rôles en pastilles, la
 * température (une puce : un toucher ouvre Froid, Tiède, Chaud, enregistré aussitôt avec
 * « Annuler ») et le dernier échange ; à droite SMS, Courriel, Appeler, « Consigner un
 * échange » (le seul bouton bleu) et le menu « … » (Modifier, Fusionner, Exporter la fiche,
 * Archiver ou Restaurer, Supprimer définitivement). Appeler respecte l'accord pour être
 * appelé : sans lui, il ouvre l'avertissement et demande le motif, enregistré avant que le
 * numéro soit proposé.
 */
export default function EnTeteContact({
  contact,
  retourListe,
  parcours,
  dernierEchange,
  droit,
  appelLibere,
  avecActions,
  lectureSeule,
  onChange,
  onAppelBloque,
  onConsigner,
  children,
}: Props) {
  const menu = useMenuContact({ contact, onChange })
  const nom = nomComplet(contact)
  const telephone = contact.telephones[0]
  const portable = contact.telephones.find(estPortable) ?? telephone
  const courriel = contact.courriels[0]
  const appelPermis = droit.autorise || appelLibere !== null

  let appeler: ReactNode
  if (telephone === undefined) {
    appeler = (
      <Geste
        libelle="Appeler"
        icone="telephone"
        href={undefined}
        annonce="Appeler : aucun numéro"
      />
    )
  } else if (appelPermis) {
    appeler = (
      <Geste
        libelle="Appeler"
        icone="telephone"
        href={lienAppel(appelLibere !== null && appelLibere !== '' ? appelLibere : telephone)}
      />
    )
  } else {
    appeler = (
      <Bouton
        variante="secondaire"
        icone="telephone"
        aria-haspopup="dialog"
        title="Pas d'accord pour être appelé : le motif de l'appel sera demandé"
        onClick={onAppelBloque}
      >
        Appeler
      </Bouton>
    )
  }

  return (
    <>
      <EnTetePage
        fil={[{ libelle: 'Contacts', vers: retourListe }, { libelle: nom }]}
        {...(parcours === null
          ? {}
          : {
              parcours: {
                position: parcours.position,
                quoi: 'la liste des contacts',
                enCours: parcours.enCours,
                ...(parcours.onPrecedent === undefined
                  ? {}
                  : { onPrecedent: parcours.onPrecedent }),
                ...(parcours.onSuivant === undefined ? {} : { onSuivant: parcours.onSuivant }),
              },
            })}
        illustration={
          <InitialesRole
            initiales={initialesDe(nom)}
            teinte={teinteRole(contact)}
            taille="grande"
          />
        }
        titre={nomAvecCivilite(contact)}
        sousTitre={
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {contact.roles.length === 0 ? (
                <Etiquette>Prospect</Etiquette>
              ) : (
                contact.roles.map((role) => (
                  <Etiquette
                    key={role}
                    genre={
                      role === 'vendeur' ? 'vendeur' : role === 'acquereur' ? 'acquereur' : 'neutre'
                    }
                  >
                    {libelleRole(role)}
                  </Etiquette>
                ))
              )}
              <TemperatureContact
                contact={contact}
                desactive={lectureSeule}
                onChange={onChange}
                forme="puce"
              />
              {contact.archived_at !== null && <Etiquette genre="alerte">Archivé</Etiquette>}
              {mentionOpposition(contact) !== undefined && (
                <Etiquette genre="alerte">{mentionOpposition(contact)}</Etiquette>
              )}
            </div>
            {dernierEchange !== undefined && <p>{dernierEchange}</p>}
          </div>
        }
        {...(avecActions
          ? {
              autresActions: (
                <>
                  <Geste
                    libelle="SMS"
                    icone="sms"
                    href={portable === undefined ? undefined : lienSms(portable)}
                    annonce="SMS : aucun numéro"
                  />
                  <Geste
                    libelle="Courriel"
                    icone="courriel"
                    href={courriel === undefined ? undefined : `mailto:${courriel}`}
                    annonce="Courriel : aucune adresse"
                  />
                  {appeler}
                </>
              ),
              ...(lectureSeule
                ? {}
                : {
                    action: (
                      <Bouton icone="journal" onClick={onConsigner}>
                        Consigner un échange
                      </Bouton>
                    ),
                  }),
            }
          : {})}
        menu={{ libelle: 'Autres actions sur la fiche', elements: menu.elements }}
      >
        {children}
      </EnTetePage>
      {menu.fenetres}
    </>
  )
}
