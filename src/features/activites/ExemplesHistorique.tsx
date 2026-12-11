import { useState } from 'react'
import ChoixSegmente from '../../components/ChoixSegmente'
import { ajouterJours } from '../../lib/dates'
import { contactEssai } from '../contacts/contact-essai'
import { dernierEchangeCourt } from '../contacts/fiche-contact'
import IdentiteContact from '../contacts/IdentiteContact'
import { activiteEssai } from './activite-essai'
import type { TypeActivite } from './activites'
import FiltreTypes from './FiltreTypes'
import { bienEssai } from '../biens/bien-essai'
import { liensDeLaFiche } from '../liens/fiche-origine'
import { compterTypes, filtreTypes, liensHistorique } from './historique'
import HistoriqueParJour from './HistoriqueParJour'
import { PERIODES, PERIODE_PAR_DEFAUT, type Periode } from './periodes'

/** Cinq échanges inventés : trois appels, une note, une visite. */
const COMPTES = compterTypes(['appel', 'appel', 'note', 'visite', 'appel'], true)

/**
 * Vitrine de l'étape F.5 (revue de design n° 2, propositions 13 et 14) : l'en-tête d'une fiche
 * Contact avec son dernier échange court, le filtre de l'historique en pastilles et la période
 * du journal en commande segmentée. Données inventées.
 */
export default function ExemplesHistorique({ aujourdhui }: { aujourdhui: string }) {
  const [type, setType] = useState<TypeActivite | ''>('')
  const [periode, setPeriode] = useState<Periode>(PERIODE_PAR_DEFAUT)
  const pastilles = filtreTypes(COMPTES, type) ?? []
  const contact = contactEssai({
    prenom: 'Dominique',
    nom: 'Essai-Longnom',
    civilite: 'mme',
    roles: ['vendeur', 'acquereur'],
  })
  const dernier = activiteEssai({
    type: 'appel',
    resultat: 'joint',
    date_activite: ajouterJours(aujourdhui, -7),
  })
  // Un vendeur qui n'a qu'un bien : trois échanges sur ce bien, un sur un autre.
  const maison = bienEssai({ id: 'exemple-b1', adresse: '80 avenue du Test' })
  const autre = bienEssai({ id: 'exemple-b2', adresse: '3 rue Imaginaire' })
  const echanges = [
    { id: 'h1', type: 'appel' as const, resultat: 'joint', jours: 0, bien: maison },
    { id: 'h2', type: 'visite' as const, resultat: null, jours: -2, bien: autre },
    { id: 'h3', type: 'note' as const, resultat: null, jours: -2, bien: maison },
    { id: 'h4', type: 'appel' as const, resultat: 'pas_de_reponse', jours: -9, bien: maison },
  ].map((echange) => ({
    id: echange.id,
    contact,
    bien: echange.bien,
    activite: activiteEssai({
      id: echange.id,
      type: echange.type,
      resultat: echange.resultat,
      date_activite: ajouterJours(aujourdhui, echange.jours),
      contact_id: contact.id,
      bien_id: echange.bien.id,
    }),
  }))
  const fiche = liensDeLaFiche({ contact }, { biens: [maison] })
  const liens = liensHistorique(
    echanges.map(({ activite }) => ({ contactId: activite.contact_id, bienId: activite.bien_id })),
    fiche,
  )
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-encre-douce">
        En-tête de la fiche Contact au téléphone : les initiales à la hauteur du nom, le dernier
        échange en une ligne courte.
      </p>
      <div className="max-w-sm">
        <IdentiteContact
          contact={contact}
          taille="compacte"
          dernierEchange={dernierEchangeCourt(dernier, aujourdhui)}
        />
      </div>
      <p className="text-sm text-encre-douce">
        Historique d'une fiche : « Tout », puis seulement les types présents, avec leur nombre ;
        masqué sous quatre échanges.
      </p>
      <FiltreTypes pastilles={pastilles} valeur={type} onChange={setType} />
      <p className="text-sm text-encre-douce">
        Historique d'un vendeur qui n'a qu'un bien (étape G.6) : l'adresse est dite une fois, sous
        le titre ; seul l'échange sur un autre bien la montre.
      </p>
      <div className="flex max-w-xl flex-col gap-4">
        {liens.phrase !== null && <p className="text-sm text-encre-douce">{liens.phrase}</p>}
        <HistoriqueParJour
          activites={echanges}
          aujourdhui={aujourdhui}
          masquer="contact"
          taire={liens.taire}
          onChangement={() => undefined}
        />
      </div>
      <p className="text-sm text-encre-douce">Page Journal : la période.</p>
      <div className="max-w-sm">
        <ChoixSegmente
          libelle="Période"
          options={PERIODES}
          valeur={periode}
          onChange={setPeriode}
        />
      </div>
    </div>
  )
}
