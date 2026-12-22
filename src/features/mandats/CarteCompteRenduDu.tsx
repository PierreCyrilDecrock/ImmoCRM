import Icone from '../../components/Icone'
import LienBouton from '../../components/LienBouton'
import ReportsRapides from '../taches/ReportsRapides'
import { titreCompteRenduDu, type EtatCompteRendu } from './suivi-vendeur'

type Props = {
  /** Dû aujourd'hui ou en retard (`compteRenduAFaire`). */
  etat: EtatCompteRendu
  /** Ce que le texte reprendra (`resumePeriode`) ; `null` tant qu'il n'est pas lu. */
  resume: string | null
  /** La page du compte rendu. */
  vers: string
  aujourdhui: string
  /** Reporte aussitôt à cette date. */
  onReporter: (date: string) => void
  /** « Autre date… » : ouvre la fenêtre de report. */
  onAutreDate: () => void
  occupee?: boolean
}

/**
 * La carte ambre « Compte rendu au vendeur à envoyer aujourd'hui » (ou « en retard de 3 j »,
 * en rouge), sous l'en-tête de la fiche du mandat (revue de design n° 3, proposition 2 ;
 * règle 15 : une échéance due se voit là où on la traite). Elle dit ce que le texte reprendra
 * et porte les deux gestes : « Préparer le compte rendu » (le bleu de l'écran) et « Reporter ».
 */
export default function CarteCompteRenduDu({
  etat,
  resume,
  vers,
  aujourdhui,
  onReporter,
  onAutreDate,
  occupee = false,
}: Props) {
  const enRetard = etat.genre === 'en_retard'
  return (
    <section
      aria-labelledby="titre-compte-rendu-du"
      className="flex flex-col gap-3 rounded-xl bg-alerte-doux p-4 ring-1 ring-alerte/20"
    >
      <div className="flex gap-3">
        <Icone nom="sms" className="mt-0.5 size-5 shrink-0 text-alerte" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="titre-compte-rendu-du" className="text-base font-semibold text-encre">
            Compte rendu au vendeur{' '}
            <span className={enRetard ? 'text-danger' : 'text-alerte'}>
              {titreCompteRenduDu(etat)}
            </span>
          </h2>
          {resume !== null && <p className="text-sm text-encre-douce">{resume}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <LienBouton icone="sms" variante="principal" vers={vers}>
          Préparer le compte rendu
        </LienBouton>
        <ReportsRapides
          avecLibelle="toujours"
          aujourdhui={aujourdhui}
          titre="Compte rendu au vendeur"
          desactive={occupee}
          onReporter={onReporter}
          onAutreDate={onAutreDate}
        />
      </div>
    </section>
  )
}
