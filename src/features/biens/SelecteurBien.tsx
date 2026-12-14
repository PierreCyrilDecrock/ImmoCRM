import { useState } from 'react'
import ChampRecherche from '../../components/ChampRecherche'
import LigneListe from '../../components/LigneListe'
import Liste from '../../components/Liste'
import Message from '../../components/Message'
import { communeBien, resumeBien, type Bien } from './biens'
import { useRechercheBiens } from './recherche-biens'

type Props = {
  /** Nom du champ, pour les lecteurs d'écran. */
  libelle: string
  onChoisir: (bien: Bien) => void
  autoFocus?: boolean
}

const TAILLE = 6

/** Choix d'un bien par un morceau de son adresse : on tape, on touche le bon bien. */
export default function SelecteurBien({ libelle, onChoisir, autoFocus }: Props) {
  const [saisie, setSaisie] = useState('')
  const recherche = useRechercheBiens(saisie, { taille: TAILLE })
  const enCours = recherche.phase === 'chargement'
  const affichee = recherche.phase === 'erreur' || recherche.phase === 'pret' ? recherche : null

  return (
    <div className="flex flex-col gap-2">
      <ChampRecherche
        libelle={libelle}
        placeholder="Rue, ville, code postal…"
        valeur={saisie}
        onChange={setSaisie}
        autoFocus={autoFocus}
      />
      {enCours && <p className="text-sm text-encre-douce">Recherche…</p>}
      {affichee?.phase === 'erreur' && (
        <Message genre="erreur">La recherche a échoué. {affichee.message}</Message>
      )}
      {affichee?.phase === 'pret' && affichee.biens.length === 0 && (
        <p className="text-sm text-encre-douce">Aucun bien trouvé.</p>
      )}
      {affichee?.phase === 'pret' && affichee.biens.length > 0 && (
        <>
          <Liste>
            {affichee.biens.map((bien) => (
              <LigneListe
                key={bien.id}
                titre={bien.adresse}
                detail={[communeBien(bien), resumeBien(bien)].filter(Boolean).join(' · ')}
                onAction={() => onChoisir(bien)}
              />
            ))}
          </Liste>
          {affichee.total > affichee.biens.length && (
            <p className="text-sm text-encre-douce">
              {affichee.total - affichee.biens.length} autres résultats : précisez la recherche pour
              les voir.
            </p>
          )}
        </>
      )}
    </div>
  )
}
