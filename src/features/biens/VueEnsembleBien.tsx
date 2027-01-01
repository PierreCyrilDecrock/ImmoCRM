import { useEffect, useState } from 'react'
import { exigerSupabase } from '../../lib/supabase'
import { lireDerniersEchanges } from '../activites/activites'
import { nomComplet } from '../contacts/contacts'
import { useHistorique } from '../historique/use-historique'
import CarteMiseEnVente from '../mandats/CarteMiseEnVente'
import type { Mandat } from '../mandats/regles-mandat'
import SectionProjetsVendeurs from '../projets/SectionProjetsVendeurs'
import AcquereursCorrespondants from '../rapprochement/AcquereursCorrespondants'
import ProchaineTacheFiche from '../taches/ProchaineTacheFiche'
import type { Bien, PrixBien } from './biens'
import {
  CORRESPONDANTS_DANS_LA_VUE,
  phraseDernierEchange,
  PRIX_DANS_LA_VUE,
  type OngletBien,
} from './fiche-bien'
import { prixEffaces } from './historique-prix'
import HistoriquePrix from './HistoriquePrix'
import ProprietairesBien, { type EtatProprietaires } from './ProprietairesBien'
import VieDuBien from './VieDuBien'

type Props = {
  bien: Bien
  /** L'historique des prix, le plus récent d'abord ; `null` s'il n'a pas pu être lu. */
  prix: readonly PrixBien[] | null
  proprietaires: EtatProprietaires
  /** Le mandat en cours : la carte « Mise en vente » ; `null` sans mandat en cours. */
  mandatActif: Mandat | null
  aujourdhui: string
  lectureSeule: boolean
  /** Au téléphone, la prochaine tâche passe en tête ; dès la tablette, la carte bleue. */
  telephone: boolean
  /** Change après chaque geste : prochaine tâche, acquéreurs et échanges se relisent. */
  version: number
  onChangement: () => void
  onProprietaires: () => void
  /** « Voir les 5 › », « Toute l'activité › » : l'onglet voulu. */
  onOnglet: (onglet: OngletBien) => void
}

const CLASSES_LIEN_LIGNE =
  'inline-flex min-h-11 items-center font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/** Le dernier échange au journal du bien (les notes ne comptent pas), lu une fois par geste. */
function useDernierEchange(bienId: string, version: number, aujourdhui: string): string | null {
  const [phrase, setPhrase] = useState<string | null>(null)
  useEffect(() => {
    let actif = true
    void lireDerniersEchanges(exigerSupabase(), { bienId }, 5).then((resultat) => {
      if (!actif) return
      const echange = resultat.ok
        ? resultat.donnees.find(({ activite }) => activite.type !== 'note')
        : undefined
      setPhrase(
        echange === undefined
          ? null
          : phraseDernierEchange(
              {
                type: echange.activite.type,
                date: echange.activite.date_activite,
                avec: echange.contact === null ? null : nomComplet(echange.contact),
              },
              aujourdhui,
            ),
      )
    })
    return () => {
      actif = false
    }
  }, [bienId, version, aujourdhui])
  return phrase
}

/**
 * L'onglet « Vue d'ensemble » de la fiche d'un bien (maquette b03, étape H.10), ce qu'on relit
 * avant d'appeler le vendeur ou de proposer le bien : à gauche les propriétaires (accord pour
 * être appelé, Appeler ; quote-part seulement à plusieurs), la prochaine tâche avec ses
 * reports et « C'est fait », la mise en vente (bien en mandat) et les projets de vente ; à
 * droite les deux meilleurs acquéreurs correspondants (« Voir les 5 › ») et l'historique des
 * prix ; enfin le dernier échange.
 */
export default function VueEnsembleBien({
  bien,
  prix,
  proprietaires,
  mandatActif,
  aujourdhui,
  lectureSeule,
  telephone,
  version,
  onChangement,
  onProprietaires,
  onOnglet,
}: Props) {
  // Lu à l'ouverture de cet onglet seulement ; les cartes n'attendent pas.
  const historique = useHistorique(
    { objet: 'biens', ids: [bien.id], champs: ['statut', 'prix'] },
    version,
  )
  const dernierEchange = useDernierEchange(bien.id, version, aujourdhui)

  const prochaineTache = (
    <ProchaineTacheFiche
      fiche={{ bien }}
      version={version}
      onChangement={onChangement}
      libelle="Prochaine tâche"
      vide="Aucune tâche prévue pour ce bien"
      etendue={!telephone}
      lectureSeule={lectureSeule}
    />
  )

  return (
    <>
      {telephone && prochaineTache}
      <VieDuBien key={bien.id} historique={historique} aujourdhui={aujourdhui} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <ProprietairesBien
            bienId={bien.id}
            etat={proprietaires}
            onChangement={onProprietaires}
            lectureSeule={lectureSeule}
          />
          {!telephone && prochaineTache}
          {mandatActif !== null && (
            <CarteMiseEnVente mandat={mandatActif} aujourdhui={aujourdhui} version={version} />
          )}
          <SectionProjetsVendeurs bien={bien} lectureSeule={lectureSeule} avecEtapes />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <AcquereursCorrespondants
            bien={bien}
            version={version}
            onChangement={onChangement}
            lectureSeule={lectureSeule}
            apercu={{
              limite: CORRESPONDANTS_DANS_LA_VUE,
              onVoirTout: () => onOnglet('acquereurs'),
            }}
          />
          <HistoriquePrix
            prix={prix}
            limite={PRIX_DANS_LA_VUE}
            effaces={historique.phase === 'pret' ? prixEffaces(historique.lignes) : []}
          />
        </div>
      </div>
      {dernierEchange !== null && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-encre-douce">
          {dernierEchange}
          <button type="button" onClick={() => onOnglet('activite')} className={CLASSES_LIEN_LIGNE}>
            Toute l’activité ›
          </button>
        </p>
      )}
    </>
  )
}
