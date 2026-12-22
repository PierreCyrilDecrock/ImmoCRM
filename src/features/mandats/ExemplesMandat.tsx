import { useNotifications } from '../../components/notifications-contexte'
import Etiquette from '../../components/Etiquette'
import { ajouterJours } from '../../lib/dates'
import { formaterPrix } from '../../lib/nombres'
import LigneChecklistMandat from '../checklists/LigneChecklistMandat'
import { delaiLigne, phraseLigne } from '../checklists/regles-checklist'
import CarteCompteRenduDu from './CarteCompteRenduDu'
import { mandatEssai } from './mandat-essai'
import { sousTitreMandat, surtitreMandat, titreFicheMandat } from './regles-mandat'
import { resumePeriode } from './suivi-vendeur'

type Props = { aujourdhui: string }

/**
 * La fiche Mandat de la page « Composants de l'interface » (étape G.1) : l'en-tête titré par
 * l'adresse, la carte « Compte rendu dû » (aujourd'hui, puis en retard) et des lignes de la
 * checklist de mise en vente (case ronde, délai relatif, une ligne faite, une ligne bloquée
 * avec « L'ajouter »). Données fictives.
 */
export default function ExemplesMandat({ aujourdhui }: Props) {
  const { notifier } = useNotifications()
  const mandat = mandatEssai({
    numero: 'FICTIF-011',
    prix_vente: 315000,
    date_fin: ajouterJours(aujourdhui, 47),
  })
  const bien = { adresse: '12 rue de l’Exemple', code_postal: '00000', ville: 'Villefictive' }
  const resume = resumePeriode({
    depuis: ajouterJours(aujourdhui, -15),
    visites: 1,
    visitesPrevues: 0,
    demandes: 2,
  })
  const ligne = (libelle: string, jours: number | null, faite = false, detail = '') => ({
    libelle,
    detail,
    note: '',
    echeance_le: jours === null ? null : ajouterJours(aujourdhui, jours),
    faite_le: faite ? ajouterJours(aujourdhui, -1) : null,
  })
  const lignes = [
    ligne('Diagnostics commandés', -2),
    ligne('Photos', 3),
    ligne('Annonce rédigée', 10, false, 'Prix, honoraires, DPE et GES, statut d’agent commercial'),
    ligne('Panneau posé', null),
    ligne('Visite virtuelle', 5, true),
  ]
  const geste = (quoi: string) => () => notifier('succes', `${quoi} (exemple).`)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
          <Etiquette genre="succes">Actif</Etiquette>
          <span>{surtitreMandat(mandat, aujourdhui)}</span>
        </p>
        <p className="line-clamp-2 text-titre-fiche leading-tight font-bold tracking-tight text-encre">
          {titreFicheMandat(bien)}
        </p>
        <p className="text-sm text-encre-douce">
          {sousTitreMandat(mandat, 'Camille Fictif', formaterPrix)}
        </p>
      </div>
      <CarteCompteRenduDu
        etat={{ genre: 'du' }}
        resume={resume}
        vers="/composants"
        aujourdhui={aujourdhui}
        onReporter={geste('Reporter')}
        onAutreDate={geste('Autre date')}
      />
      <CarteCompteRenduDu
        etat={{ genre: 'en_retard', jours: 3 }}
        resume={resume}
        vers="/composants"
        aujourdhui={aujourdhui}
        onReporter={geste('Reporter')}
        onAutreDate={geste('Autre date')}
      />
      <ul className="-mx-2 divide-y divide-bord">
        {lignes.map((exemple) => (
          <LigneChecklistMandat
            key={exemple.libelle}
            ligne={exemple}
            delai={delaiLigne(exemple, aujourdhui)}
            phraseFaite={exemple.faite_le === null ? null : phraseLigne(exemple, aujourdhui)}
            raison={
              exemple.libelle === 'Annonce rédigée'
                ? 'L’annonce n’est pas prête : il manque la mention de votre statut d’agent commercial (Réglages).'
                : null
            }
            ajouterMention={exemple.libelle === 'Annonce rédigée'}
            modifiable
            occupee={false}
            onBasculer={geste(`Cocher « ${exemple.libelle} »`)}
            onOuvrir={geste(`Ouvrir « ${exemple.libelle} »`)}
          />
        ))}
      </ul>
    </div>
  )
}
