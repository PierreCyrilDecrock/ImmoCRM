import { Link } from 'react-router-dom'
import LienBouton from '../../components/LienBouton'
import { etatAvecTitre } from '../../lib/navigation'
import { droitAppel } from '../contacts/consentement'
import type { Contact } from '../contacts/contacts'
import { lienAppel } from '../contacts/telephone'
import { phraseSuiviAnnonce, type AnnoncePige } from './campagnes'
import { detailLigneAnnonce, titreLigneAnnonce } from './liste-pige'

type Props = {
  annonce: AnnoncePige
  vendeur: Contact | null
  nomZone: string | null
  aujourdhui: string
  /** Écrire le suivi d'appels (onglets À rappeler, En cours, Closes). */
  avecSuivi: boolean
}

/**
 * Une annonce de la pige (étape H.14, maquette r07) : « T3 · 41 rue de Paris · 235 000 € »,
 * le site, le jour où elle a été notée et le refus de démarchage s'il est connu ; à droite,
 * « Ouvrir l'annonce » (le lien du site) et « Appeler », seulement quand l'appel est permis
 * d'emblée (fiche du vendeur avec accord et téléphone). Sinon, le titre mène à la fiche, où
 * l'appel se note avec son motif.
 */
export default function LigneAnnonce({ annonce, vendeur, nomZone, aujourdhui, avecSuivi }: Props) {
  const titre = titreLigneAnnonce(annonce, nomZone)
  const numero = vendeur?.telephones[0]
  const appelPermis = vendeur !== null && numero !== undefined && droitAppel(vendeur).autorise
  const rappelEnRetard =
    annonce.rappel_le !== null && annonce.rappel_le < aujourdhui && annonce.reponse !== ''
  return (
    <li className="relative flex flex-col gap-3 px-4 py-3 hover:bg-creux md:flex-row md:items-center md:gap-4 md:px-5">
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to={`/pige/${annonce.id}`}
          state={etatAvecTitre(null, titre)}
          className="font-semibold break-words text-encre after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          {titre}
        </Link>
        <span className="text-sm text-encre-douce">
          {detailLigneAnnonce(annonce, vendeur, aujourdhui)}
        </span>
        {avecSuivi && (
          <span className={`text-sm ${rappelEnRetard ? 'text-danger' : 'text-encre-douce'}`}>
            {phraseSuiviAnnonce(annonce, aujourdhui)}
          </span>
        )}
      </div>
      {(annonce.lien !== '' || appelPermis) && (
        // Au-dessus du lien qui couvre la ligne : ces deux gestes restent les leurs.
        <div className="relative z-10 flex shrink-0 flex-wrap gap-2">
          {annonce.lien !== '' && (
            <LienBouton icone="annonce" variante="secondaire" href={annonce.lien} nouvelOnglet>
              Ouvrir l’annonce
            </LienBouton>
          )}
          {appelPermis && numero !== undefined && (
            <LienBouton icone="telephone" variante="secondaire" href={lienAppel(numero)}>
              Appeler
            </LienBouton>
          )}
        </div>
      )}
    </li>
  )
}
