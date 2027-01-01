import { repereContact } from '../contacts/ligne-contact'
import PuceTemperature from '../contacts/PuceTemperature'
import { formaterJourCourt } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { nomComplet } from '../contacts/contacts'
import { actionPipeline, ligneAnciennete, valeurAcquereur } from '../projets/carte-pipeline'
import { sansAction } from '../projets/onglet-projets'
import type { ProjetEnLigne } from '../projets/TableauEtape'
import { lignesCarteAcquereur, resumeOrigine } from './pipeline-acquereur'
import type { ProjetAcquereurAffiche } from './projets-acquereurs'

/**
 * Ce que montrent la carte d'un projet acquéreur et sa ligne dans la vue Liste : l'acquéreur
 * en titre, son budget dessous (« Budget 200 – 300 k€ »), puis ce qu'il cherche (ou l'origine
 * de la demande tant que la recherche n'est pas précisée), la sélection, l'ancienneté dans
 * l'étape, la prochaine action, et « ! » sans aucune action prévue.
 */
export function projetAcquereurEnLigne(
  affiche: ProjetAcquereurAffiche,
  aujourdhui: string,
): ProjetEnLigne {
  const { projet, contact, coAcquereur, bienOrigine, nbProposes } = affiche
  const { titre, criteres } = lignesCarteAcquereur(
    {
      acquereur: contact === null ? null : nomComplet(contact),
      coAcquereur: coAcquereur === null ? null : nomComplet(coAcquereur),
    },
    projet,
  )
  const origine = resumeOrigine(projet)
  const details = [
    // Tant que la recherche n'est pas précisée : d'où vient la demande.
    criteres !== ''
      ? criteres
      : [origine, bienOrigine?.adresse ?? ''].filter((morceau) => morceau !== '').join(' · '),
    nbProposes === 0 ? '' : accorder(nbProposes, 'bien proposé', 'biens proposés'),
  ]
  const etape =
    projet.etat === 'gagne' && projet.offre_le !== null
      ? {
          texte: `Offre acceptée · ${formaterJourCourt(projet.offre_le, aujourdhui)}`,
          alerte: false,
        }
      : ligneAnciennete(projet.etape_le, aujourdhui, affiche.joursEnCours)
  const repere = contact === null ? null : repereContact(contact)
  return {
    vers: `/projets/acquereurs/${projet.id}`,
    titre,
    sousTitre: '',
    titreFiche: contact === null ? undefined : nomComplet(contact),
    temperature:
      repere === null ? undefined : (
        <PuceTemperature temperature={repere.temperature} texte={repere.texte} />
      ),
    valeur: valeurAcquereur(projet),
    details,
    etape,
    action: actionPipeline(affiche, aujourdhui),
    sansAction: sansAction(affiche),
    // La colonne de l'étape : la fiche passe au projet voisin de cette colonne.
    etat: { parcours: projet.etape },
  }
}
