import Bouton from '../../components/Bouton'
import CaseTache from './CaseTache'
import { libelleJour } from './echeances'
import { marquesTache } from './ligne-tache'
import MarqueTache from './MarqueTache'
import ReportsRapides from './ReportsRapides'
import { horaireTache, type Tache } from './taches'

type Props = {
  tache: Tache
  aujourdhui: string
  /** « Prochaine action » (contact, projet), « Prochaine tâche » (bien). */
  libelle: string
  /** Sous le titre : avec qui (« Avec Camille Fictif »), s'il y a lieu. */
  detail?: string
  /** Dans une colonne étroite (profil d'une fiche sur ordinateur) : « C'est fait » sous le texte. */
  compacte?: boolean
  /**
   * Vue d'ensemble de la fiche Contact (maquette c02, étape H.8), dès la tablette : la carte
   * sur fond bleu clair, le motif de la tâche sous le titre, et les gestes en toutes lettres
   * à droite (Demain, Dans 3 j, Lundi, Autre date, puis « C'est fait » en bleu). Au téléphone,
   * la carte reste la forme habituelle (case ronde, Reporter replié).
   */
  etendue?: boolean
  /** La tâche est en train d'être enregistrée : les gestes attendent. */
  occupee: boolean
  /** La case ronde et « C'est fait » : la boucle de relance si un contact est lié, sinon close. */
  onFait: () => void
  /** Un report en un geste (demain, dans 3 jours, lundi). */
  onReporter: (echeance: string) => void
  /** Le calendrier, pour une autre date. */
  onAutreDate: () => void
}

/**
 * La prochaine tâche d'une fiche (étape E.3) : la case ronde vide à gauche, comme toute tâche
 * à faire (la boucle de relance si un contact est lié, sinon la tâche est close), le libellé,
 * le titre, le jour (en rouge si elle est en retard) et l'horaire ; à droite, un seul bouton
 * Reporter qui ouvre les reports en un geste. « C'est fait » s'ajoute sur ordinateur
 * seulement. Commun aux quatre fiches ; la fiche donne la tâche et les gestes.
 */
export default function CarteProchaineTache({
  tache,
  aujourdhui,
  libelle,
  detail,
  compacte = false,
  etendue = false,
  occupee,
  onFait,
  onReporter,
  onAutreDate,
}: Props) {
  const enRetard = tache.echeance < aujourdhui
  const horaire = horaireTache(tache)
  // L'éclair et la boucle, avec leur mot (règle 17), à la suite du jour.
  const marques = marquesTache(tache, aujourdhui)
  if (etendue) {
    // La carte suit la place qu'on lui donne, pas la largeur de l'écran : dans une colonne
    // étroite (tiers de la Vue d'ensemble d'un projet), les gestes passent sous le titre.
    return (
      <div className="@container min-w-0">
        <section
          aria-label={libelle}
          className="flex flex-col gap-3 rounded-2xl bg-accent-doux p-4 ring-1 ring-accent-texte md:p-5 @2xl:flex-row @2xl:items-center @2xl:gap-4"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-xs font-semibold tracking-wide text-accent-fort uppercase">
              {libelle}
            </p>
            <p className="text-base font-bold break-words text-encre">
              {tache.titre}
              <span className="font-normal text-encre-douce"> · </span>
              <span className={enRetard ? 'text-danger' : ''}>
                {libelleJour(tache.echeance, aujourdhui)}
                {enRetard && ' · en retard'}
              </span>
              {horaire !== '' && <span>, {horaire}</span>}
            </p>
            {tache.motif !== '' && (
              <p className="text-sm break-words text-encre-douce">Motif : {tache.motif}</p>
            )}
            {detail !== undefined && detail !== '' && (
              <p className="text-sm break-words text-encre-douce">{detail}</p>
            )}
            {marques.length > 0 && (
              <p className="text-sm text-encre-douce">
                {marques.map((marque, rang) => (
                  <span key={marque.genre}>
                    {rang > 0 && <span aria-hidden="true"> · </span>}
                    <MarqueTache marque={marque} />
                  </span>
                ))}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <ReportsRapides
              aujourdhui={aujourdhui}
              titre={tache.titre}
              libellesCourts
              desactive={occupee}
              onReporter={onReporter}
              onAutreDate={onAutreDate}
            />
            <Bouton icone="succes" disabled={occupee} onClick={onFait}>
              C’est fait
            </Bouton>
          </div>
        </section>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface p-2 pr-3 ring-1 ring-bord">
      <div className="flex items-center gap-1">
        <CaseTache titre={tache.titre} occupee={occupee} onCocher={onFait} />
        <div className="min-w-0 flex-1 py-1">
          <p className="text-sm text-encre-douce">{libelle}</p>
          <p className="text-base font-semibold break-words text-encre">{tache.titre}</p>
          <p className="text-sm">
            <span className={enRetard ? 'font-semibold text-danger' : 'text-encre-douce'}>
              {libelleJour(tache.echeance, aujourdhui)}
              {enRetard && ' · en retard'}
            </span>
            {horaire !== '' && <span className="font-semibold text-encre"> · {horaire}</span>}
            {marques.map((marque) => (
              <span key={marque.genre} className="text-encre-douce">
                <span aria-hidden="true"> · </span>
                <MarqueTache marque={marque} />
              </span>
            ))}
          </p>
          {detail !== undefined && detail !== '' && (
            <p className="text-sm break-words text-encre-douce">{detail}</p>
          )}
        </div>
        {!compacte && (
          // « C'est fait » en toutes lettres, là où la place ne manque pas (ordinateur).
          <div className="hidden lg:block">
            <Bouton variante="secondaire" icone="succes" disabled={occupee} onClick={onFait}>
              C’est fait
            </Bouton>
          </div>
        )}
        <ReportsRapides
          replie
          aujourdhui={aujourdhui}
          titre={tache.titre}
          avecLibelle={!compacte}
          desactive={occupee}
          onReporter={onReporter}
          onAutreDate={onAutreDate}
        />
      </div>
      {compacte && (
        <div className="hidden pl-12 lg:block">
          <Bouton
            variante="secondaire"
            icone="succes"
            pleineLargeur
            disabled={occupee}
            onClick={onFait}
          >
            C’est fait
          </Bouton>
        </div>
      )}
    </div>
  )
}
