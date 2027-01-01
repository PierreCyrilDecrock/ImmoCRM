import { nomComplet } from '../contacts/contacts'
import { repereContact } from '../contacts/ligne-contact'
import PuceTemperature from '../contacts/PuceTemperature'
import { formaterJourCourt } from '../../lib/dates'
import {
  actionPipeline,
  ligneAnciennete,
  titresCarteVendeur,
  valeurVendeur,
} from './carte-pipeline'
import { sansAction } from './onglet-projets'
import { libelleTypeMandat, type ProjetVendeur } from './pipeline-vendeur'
import type { ProjetVendeurAffiche } from './projets-vendeurs'
import type { ProjetEnLigne } from './TableauEtape'

function ligneEtape(projet: ProjetVendeur, aujourdhui: string, joursEnCours: number | null) {
  if (projet.etat === 'gagne' && projet.mandat_le !== null) {
    return {
      texte: `Mandat ${libelleTypeMandat(projet.mandat_type).toLowerCase()} · ${formaterJourCourt(projet.mandat_le, aujourdhui)}`,
      alerte: false,
    }
  }
  return ligneAnciennete(projet.etape_le, aujourdhui, joursEnCours)
}

/**
 * Ce que montrent la carte d'un projet vendeur et sa ligne dans la vue Liste : le bien
 * (adresse courte) en titre, le vendeur dessous, ce que vaut le projet (estimation ou prix
 * espéré), l'ancienneté dans l'étape, la suite, et « ! » sans aucune action prévue.
 */
export function projetVendeurEnLigne(
  affiche: ProjetVendeurAffiche,
  aujourdhui: string,
): ProjetEnLigne {
  const { projet, contact, bien } = affiche
  const { titre, sousTitre } = titresCarteVendeur(contact, bien)
  const repere = contact === null ? null : repereContact(contact)
  return {
    vers: `/projets/vendeurs/${projet.id}`,
    titre,
    sousTitre,
    temperature:
      repere === null ? undefined : (
        <PuceTemperature temperature={repere.temperature} texte={repere.texte} />
      ),
    valeur: valeurVendeur(projet),
    details: [],
    etape: ligneEtape(projet, aujourdhui, affiche.joursEnCours),
    action: actionPipeline(affiche, aujourdhui),
    sansAction: sansAction(affiche),
    // La colonne de l'étape : la fiche passe au projet voisin de cette colonne.
    etat: { parcours: projet.etape },
    // Le titre de la fiche : le bien, sinon le vendeur (`enTeteProjetVendeur`).
    titreFiche: bien?.adresse ?? (contact === null ? undefined : nomComplet(contact)),
  }
}
