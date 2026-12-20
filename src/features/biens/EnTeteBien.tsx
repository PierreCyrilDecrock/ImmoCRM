import type { ReactNode } from 'react'
import Bouton from '../../components/Bouton'
import EnTetePage from '../../components/EnTetePage'
import Etiquette from '../../components/Etiquette'
import LienBouton from '../../components/LienBouton'
import type { ElementMenu } from '../../components/MenuActions'
import { useNotifications } from '../../components/notifications-contexte'
import type { ParcoursFiche } from '../../lib/fiche'
import { copierTexte } from '../../lib/presse-papiers'
import type { Mandat } from '../mandats/regles-mandat'
import LienRueBien from '../zones/LienRueBien'
import { statutAffiche, type Bien } from './biens'
import { resumeEnTete, statutEnTete } from './fiche-bien'
import PhotoPrincipale from './PhotoPrincipale'

type Props = {
  bien: Bien
  /** L'adresse complète (copiée, et envoyée à l'application de cartes). */
  adresse: string
  /** « ‹ Biens » : la liste telle qu'on l'a laissée (onglet, filtres). */
  retourListe: string
  /** « 3 sur 20 ‹ › » (ordinateur, fiche ouverte depuis la liste). */
  parcours: ParcoursFiche | null
  /** Le mandat en cours : « En mandat exclusif » et « Ouvrir le mandat ». */
  mandatActif: Mandat | null
  /** L'adresse de l'itinéraire dans l'application de cartes de l'appareil. */
  itineraire: string
  /** Change après un changement de photos : la photo principale se relit. */
  versionPhotos: number
  /**
   * Copier l'adresse, Itinéraire, Ouvrir le mandat et « Consigner un échange » dans l'en-tête
   * (tablette et ordinateur) ; au téléphone, la barre du bas porte Itinéraire, Appeler et
   * Consigner.
   */
  avecActions: boolean
  /** Fiche archivée : rien ne se consigne. */
  lectureSeule: boolean
  /** « Consigner un échange » : la fenêtre en trois étapes (étape H.4). */
  onConsigner: () => void
  /** Le menu « … » : Modifier, Archiver, Nouveau projet de vente, Nouvelle offre. */
  menu: readonly ElementMenu[]
  /** Sous l'en-tête : les onglets de la fiche. */
  children: ReactNode
}

/**
 * L'en-tête de la fiche Bien, sur toute la largeur (maquette b03, étape H.10) : le fil
 * d'Ariane et « 3 sur 20 ‹ › », la photo principale (un toucher ouvre la galerie), l'adresse
 * et la commune en titre, le statut (« En mandat exclusif ») et « T4 · 86 m² · 289 000 € »,
 * la rue de prospection ; à droite Copier l'adresse, Itinéraire, Ouvrir le mandat (s'il y en
 * a un), « Consigner un échange » (le seul bouton bleu) et le menu « … ».
 */
export default function EnTeteBien({
  bien,
  adresse,
  retourListe,
  parcours,
  mandatActif,
  itineraire,
  versionPhotos,
  avecActions,
  lectureSeule,
  onConsigner,
  menu,
  children,
}: Props) {
  const { notifier } = useNotifications()
  const titre = bien.ville.trim() === '' ? bien.adresse : `${bien.adresse}, ${bien.ville}`
  const resume = resumeEnTete(bien)
  const statut = statutEnTete(bien.statut, mandatActif?.type ?? null)

  async function copier() {
    if (await copierTexte(adresse)) {
      notifier('succes', 'Adresse copiée')
      return
    }
    notifier(
      'erreur',
      'Le navigateur a refusé la copie. Sélectionnez l’adresse en la touchant longuement (ou à la souris), puis copiez-la.',
    )
  }

  return (
    <EnTetePage
      fil={[{ libelle: 'Biens', vers: retourListe }, { libelle: bien.adresse }]}
      {...(parcours === null
        ? {}
        : {
            parcours: {
              position: parcours.position,
              quoi: 'la liste des biens',
              enCours: parcours.enCours,
              ...(parcours.onPrecedent === undefined ? {} : { onPrecedent: parcours.onPrecedent }),
              ...(parcours.onSuivant === undefined ? {} : { onSuivant: parcours.onSuivant }),
            },
          })}
      illustration={
        <PhotoPrincipale
          bienId={bien.id}
          version={versionPhotos}
          taille="compacte"
          description={`Photo du bien, ${bien.adresse}`}
        />
      }
      titre={titre}
      sousTitre={
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Etiquette genre={statutAffiche(bien.statut).genre}>{statut}</Etiquette>
            {resume !== '' && (
              <span className="text-base font-semibold text-encre tabular-nums">{resume}</span>
            )}
            {bien.prix === null && <span>Prix non renseigné</span>}
            {bien.archived_at !== null && <Etiquette genre="alerte">Archivé</Etiquette>}
          </div>
          {(bien.complement !== '' || bien.code_postal !== '') && (
            <p>{[bien.complement, bien.code_postal].filter((m) => m !== '').join(' · ')}</p>
          )}
          {/* La rue de prospection où le bien est rangé (étape 3.5). */}
          <LienRueBien zoneId={bien.zone_id} bienId={bien.id} />
        </div>
      }
      {...(avecActions
        ? {
            autresActions: (
              <>
                <Bouton variante="secondaire" icone="copier" onClick={() => void copier()}>
                  Copier l’adresse
                </Bouton>
                <LienBouton icone="itineraire" href={itineraire} nouvelOnglet>
                  Itinéraire
                </LienBouton>
                {mandatActif !== null && (
                  <LienBouton icone="document" vers={`/mandats/${mandatActif.id}`}>
                    Ouvrir le mandat
                  </LienBouton>
                )}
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
      menu={{ libelle: 'Autres actions sur la fiche', elements: menu }}
    >
      {children}
    </EnTetePage>
  )
}
