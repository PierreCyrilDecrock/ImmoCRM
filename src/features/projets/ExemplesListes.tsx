import { useState } from 'react'
import CartePipeline from '../../components/CartePipeline'
import Liste from '../../components/Liste'
import Onglets from '../../components/Onglets'
import TableauPipeline from '../../components/TableauPipeline'
import { ajouterJours } from '../../lib/dates'
import { useTailleEcran } from '../../lib/ecran'
import { bienEssai } from '../biens/bien-essai'
import { STATUTS_BIEN } from '../biens/biens'
import LigneBien from '../biens/LigneBien'
import PastilleStatut from '../biens/PastilleStatut'
import { contactEssai } from '../contacts/contact-essai'
import LigneContact from '../contacts/LigneContact'
import PuceTemperature from '../contacts/PuceTemperature'
import {
  actionPipeline,
  ligneAnciennete,
  montantVendeur,
  titresCarteVendeur,
  totalColonne,
  valeurVendeur,
} from './carte-pipeline'

type EtapeExemple = 'premier_contact' | 'decouverte' | 'estimation' | 'suivi' | 'mandat_signe'
type CarteExemple = {
  id: string
  etape: EtapeExemple
  adresse: string
  /** Écart de la relance avec aujourd'hui, en jours (négatif : en retard). */
  relance: number
  /** Jours passés à l'étape. */
  depuis: number
  montants: {
    prix_espere: number | null
    estimation_basse: number | null
    estimation_haute: number | null
  }
}

const ETAPES_EXEMPLE: readonly { etape: EtapeExemple; libelle: string; critere: string }[] = [
  { etape: 'premier_contact', libelle: 'Premier contact', critere: 'Source identifiée' },
  { etape: 'decouverte', libelle: 'Découverte', critere: 'Projet, délai, motif' },
  { etape: 'estimation', libelle: 'Estimation', critere: 'Avis de valeur remis' },
  { etape: 'suivi', libelle: 'Suivi', critere: 'Relances, objections' },
  { etape: 'mandat_signe', libelle: 'Mandat signé', critere: 'Simple ou exclusif' },
]

/**
 * Vitrine des listes et des pipelines (étapes E.5, F.3 et F.6), avec des données inventées :
 * des lignes de contact (initiales, prénom et nom, température à droite, dernier échange ou
 * retard en rouge dessous), des lignes de bien (prix, type court et surface, statut), les
 * statuts des biens, les deux formes d'onglets des pipelines, et un tableau dont deux cartes
 * du même vendeur se distinguent par leur adresse (au téléphone, les étapes vides sur une
 * ligne). Les cartes disent leur valeur (prix espéré, estimation, « Prix à connaître »), leur
 * relance en mots derrière une horloge (en retard, aujourd'hui, dans deux jours) et une
 * ancienneté qui traîne, en orange ; sur ordinateur, chaque colonne a son total.
 */
export default function ExemplesListes({ aujourdhui }: { aujourdhui: string }) {
  const [pipeline, setPipeline] = useState('vendeurs')
  const [vue, setVue] = useState('actif')
  const avant = (jours: number) => ajouterJours(aujourdhui, -jours)

  const contacts = [
    contactEssai({
      id: 'exemple-l1',
      prenom: 'Manon',
      nom: 'Essai',
      roles: ['vendeur'],
      collecte_date: avant(40),
      dernier_contact_le: avant(7),
      prochaine_action_le: avant(3),
      temperature: 'chaud',
    }),
    contactEssai({
      id: 'exemple-l2',
      prenom: 'Camille',
      nom: 'Fictif',
      roles: ['acquereur'],
      collecte_date: avant(30),
      dernier_contact_le: avant(1),
      prochaine_action_le: ajouterJours(aujourdhui, 3),
      temperature: 'tiede',
    }),
    contactEssai({
      id: 'exemple-l3',
      type: 'societe',
      raison_sociale: 'Étude Spécimen',
      roles: ['notaire'],
      collecte_date: avant(90),
      dernier_contact_le: avant(95),
    }),
    contactEssai({
      id: 'exemple-l4',
      prenom: 'Paul',
      nom: 'Inventé',
      collecte_date: avant(5),
      dernier_contact_le: avant(5),
      temperature: 'froid',
    }),
  ]

  const ordinateur = useTailleEcran() === 'ordinateur'
  const biens = [
    bienEssai({
      id: 'exemple-b1',
      adresse: '12 rue de l’Exemple, résidence des Tilleuls imaginaires',
      code_postal: '00000',
      ville: 'Villefictive',
      prix: 285000,
      pieces: 3,
      surface: 64,
      statut: 'en_mandat',
    }),
    bienEssai({
      id: 'exemple-b2',
      adresse: '3 impasse Inventée',
      code_postal: '00000',
      ville: 'Fictiveville',
      type: 'maison',
      surface: 118,
      statut: 'en_estimation',
    }),
    bienEssai({
      id: 'exemple-b3',
      adresse: 'Chemin du Spécimen',
      code_postal: '00000',
      ville: 'Essai-sur-Mer',
      type: 'terrain',
      categorie: null,
      prix: 95000,
      surface_terrain: 1200,
      statut: 'sous_offre',
    }),
  ]

  const vendeur = contactEssai({ prochaine_action_le: avant(1) })
  const sansMontant = { prix_espere: null, estimation_basse: null, estimation_haute: null }
  const cartes: CarteExemple[] = [
    {
      id: 'exemple-p1',
      etape: 'estimation',
      adresse: '12 rue Imaginaire',
      relance: -1,
      depuis: 12,
      montants: { ...sansMontant, prix_espere: 300_000 },
    },
    {
      id: 'exemple-p3',
      etape: 'estimation',
      adresse: '8 allée du Modèle',
      relance: 0,
      depuis: 40,
      montants: sansMontant,
    },
    {
      id: 'exemple-p2',
      etape: 'suivi',
      adresse: '3 impasse Inventée',
      relance: 2,
      depuis: 5,
      montants: { prix_espere: 480_000, estimation_basse: 410_000, estimation_haute: 440_000 },
    },
  ]
  const colonnes = ETAPES_EXEMPLE.map((etape) => {
    const projets = cartes.filter((carte) => carte.etape === etape.etape)
    const total = totalColonne(projets.map((carte) => montantVendeur(carte.montants)))
    return { ...etape, total, projets }
  })

  function carte(exemple: CarteExemple, options: { estompee: boolean }) {
    const { titre, sousTitre } = titresCarteVendeur(
      vendeur,
      bienEssai({ adresse: exemple.adresse, ville: 'Fictiveville' }),
    )
    const action = actionPipeline(
      {
        prochaine: null,
        contact: { prochaine_action_le: ajouterJours(aujourdhui, exemple.relance) },
        projet: { etat: 'actif' },
      },
      aujourdhui,
    )
    return (
      <CartePipeline
        vers="/composants"
        titre={titre}
        sousTitre={sousTitre}
        // La température du vendeur, en jauge (étape G.6).
        temperature={<PuceTemperature temperature="chaud" texte="Chaud" />}
        valeur={valeurVendeur(exemple.montants)}
        details={[]}
        etape={ligneAnciennete(avant(exemple.depuis), aujourdhui)}
        action={action}
        estompee={options.estompee}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-encre-douce">Liste des contacts</h3>
        <Liste>
          {contacts.map((contact) => (
            <LigneContact
              key={contact.id}
              contact={contact}
              aujourdhui={aujourdhui}
              // Paul Inventé n'a rien au journal : « Jamais contacté ».
              dernierEchange={contact.id === 'exemple-l4' ? null : contact.dernier_contact_le}
            />
          ))}
        </Liste>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-encre-douce">Liste des biens</h3>
        <Liste>
          {biens.map((bien) => (
            <LigneBien
              key={bien.id}
              bien={bien}
              vignette={undefined}
              ordinateur={ordinateur}
              vers="/composants"
            />
          ))}
        </Liste>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-encre-douce">Statut d'un bien</h3>
        <div className="flex flex-wrap gap-2">
          {STATUTS_BIEN.map((statut) => (
            <PastilleStatut key={statut.valeur} statut={statut.valeur} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-encre-douce">Pipeline</h3>
        <Onglets
          forme="soulignee"
          libelle="Pipeline (exemple)"
          options={[
            { valeur: 'vendeurs', libelle: 'Vendeurs' },
            { valeur: 'acquereurs', libelle: 'Acquéreurs' },
          ]}
          valeur={pipeline}
          onChange={setPipeline}
        />
        <Onglets
          forme="pastilles"
          libelle="Projets (exemple)"
          options={[
            { valeur: 'actif', libelle: 'En cours', compteur: 2 },
            { valeur: 'a_recontacter', libelle: 'À recontacter', compteur: 1 },
            { valeur: 'perdu', libelle: 'Perdus', compteur: 0 },
            { valeur: 'gagne', libelle: 'Gagnés', compteur: 4 },
          ]}
          valeur={vue}
          onChange={setVue}
        />
        <TableauPipeline
          colonnes={colonnes}
          cle={(exemple) => exemple.id}
          etapeDe={(exemple) => exemple.etape}
          estEtape={(valeur): valeur is EtapeExemple =>
            ETAPES_EXEMPLE.some((etape) => etape.etape === valeur)
          }
          nomGlisse={(exemple) => exemple.adresse}
          carte={carte}
          onDeposer={() => undefined}
          enCours={null}
        />
      </section>
    </div>
  )
}
