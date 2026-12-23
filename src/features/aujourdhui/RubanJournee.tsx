import FondGlissant from '../../components/FondGlissant'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { formaterHeure } from '../../lib/dates'
import BoutonAgenda from '../agenda/BoutonAgenda'
import { libelleRole, nomComplet } from '../contacts/contacts'
import CaseTache from '../taches/CaseTache'
import { horaireTache, libelleCategorie, type TacheAffichee } from '../taches/taches'
import BoutonAppel from './BoutonAppel'
import {
  adresseRendezVous,
  enUneLigne,
  lienItineraire,
  retardRelance,
  type Cartes,
} from './journee'
import type { Relance } from './lecture-journee'
import {
  aPreparer,
  etatRendezVous,
  ficheDuRendezVous,
  tempsRestant,
  type ChoixMaintenant,
} from './maintenant'
import { construireRuban, placeSurLeRuban } from './ruban'

type Props = {
  agenda: readonly TacheAffichee[]
  /** Ce qui vient maintenant : le rendez-vous montré d'office, ou la première relance. */
  choix: ChoixMaintenant<Relance> | null
  /** L'heure qu'il est, en minutes depuis minuit (Paris). */
  minutes: number
  aujourdhui: string
  /** Les tâches et relances lues, où chercher « À préparer ». */
  aFaire: readonly TacheAffichee[]
  cartes: Cartes
  /** La tâche en cours d'enregistrement, s'il y en a une. */
  occupee: string | null
  onCocher: (affichee: TacheAffichee) => void
  onOuvrir: (affichee: TacheAffichee) => void
  erreur?: string | null
  attenue?: boolean
}

/** Hauteur d'une ligne de la frise (bloc et espace), et place des heures au-dessus. */
const HAUTEUR_RANG = 68
const HAUTEUR_HEURES = 24

const COULEURS_BLOC = {
  passe: 'border-bord bg-creux text-encre-douce',
  en_cours: 'border-inverse bg-inverse text-sur-inverse',
  a_venir: 'border-accent bg-accent-doux text-accent-texte',
}

/**
 * « Ma journée » : les rendez-vous du jour sur une frise horizontale (au téléphone, une
 * rangée de cases), et dessous le détail de celui qu'on a touché. D'office, le rendez-vous en
 * cours, sinon le prochain ; après le dernier, la première relance. Rien au survol.
 */
export default function RubanJournee({
  agenda,
  choix,
  minutes,
  aujourdhui,
  aFaire,
  cartes,
  occupee,
  onCocher,
  onOuvrir,
  erreur = null,
  attenue = false,
}: Props) {
  const [touche, setTouche] = useState<string | null>(null)
  const ruban = construireRuban(agenda)
  const parId = new Map(agenda.map((affichee) => [affichee.id, affichee]))
  // Un rendez-vous coché quitte l'agenda : on revient alors au choix d'office.
  const choisi =
    (touche === null ? undefined : parId.get(touche)) ??
    (choix?.genre === 'rendez_vous' ? choix.affichee : undefined)
  const place = placeSurLeRuban(minutes, ruban)

  return (
    <section
      aria-labelledby="ma-journee"
      className={`min-w-0 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-5 ${attenue ? 'opacity-60' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="ma-journee" className="font-titre text-lg font-bold text-encre">
          Ma journée
        </h2>
        <Link
          to="/taches?mode=semaine"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent-texte underline-offset-2 hover:underline"
        >
          Semaine<span aria-hidden="true">›</span>
          <span className="sr-only"> (Tâches et agenda)</span>
        </Link>
      </div>

      {erreur !== null ? (
        <Message genre="erreur">L’agenda n’a pas pu être lu. {erreur}</Message>
      ) : ruban.blocs.length === 0 ? (
        <p className="rounded-xl bg-creux px-3 py-3 text-sm text-encre">
          <span className="font-semibold">Aucun rendez-vous aujourd’hui.</span> Du temps libre pour
          prospecter ou rappeler vos contacts.
        </p>
      ) : (
        <div
          className="relative mt-1 grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-1.5 p-1 md:block md:h-(--hauteur) md:p-0"
          style={
            { '--hauteur': `${HAUTEUR_HEURES + ruban.rangs * HAUTEUR_RANG}px` } as CSSProperties
          }
        >
          {ruban.heures.map((heure) => (
            <span
              key={heure}
              aria-hidden="true"
              className="absolute inset-y-0 left-(--gauche) hidden border-l border-bord pl-1 text-xs text-encre-douce tabular-nums md:block"
              style={{ '--gauche': `${placeSurLeRuban(heure * 60, ruban)}%` } as CSSProperties}
            >
              {heure} h
            </span>
          ))}
          {ruban.blocs.map((bloc) => {
            const affichee = parId.get(bloc.id)
            if (affichee === undefined) return null
            const { tache } = affichee
            const etat = etatRendezVous(tache, minutes)
            const actif = affichee.id === choisi?.id
            return (
              <button
                key={bloc.id}
                type="button"
                aria-pressed={actif}
                aria-controls="detail-journee"
                aria-label={`${formaterHeure(tache.heure)}, ${tache.titre}, ${etat === 'passe' ? 'terminé' : tempsRestant(tache, minutes)}`}
                onClick={() => setTouche(affichee.id)}
                className={`relative h-15 min-w-0 cursor-pointer rounded-xl border px-0.5 text-center text-xs md:px-1.5 md:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte md:absolute md:top-(--haut) md:left-(--gauche) md:w-(--largeur) md:min-w-0 md:text-left ${COULEURS_BLOC[etat]}`}
                style={
                  {
                    '--gauche': `${placeSurLeRuban(bloc.debut, ruban)}%`,
                    '--largeur': `calc(${placeSurLeRuban(bloc.fin, ruban) - placeSurLeRuban(bloc.debut, ruban)}% - 4px)`,
                    '--haut': `${HAUTEUR_HEURES + bloc.rang * HAUTEUR_RANG}px`,
                  } as CSSProperties
                }
              >
                {actif && (
                  <FondGlissant
                    groupe="ruban-journee"
                    duree={220}
                    className="-inset-px rounded-xl ring-2 ring-accent ring-offset-2 ring-offset-surface"
                  />
                )}
                <span className="block truncate font-bold tabular-nums">
                  {formaterHeure(tache.heure)}
                </span>
                <span className="block truncate">
                  {tache.categorie === 'rendez_vous' ? 'RDV' : libelleCategorie(tache.categorie)}
                </span>
              </button>
            )
          })}
          {place >= 0 && place <= 100 && (
            <>
              {/* Le trait « maintenant », au-dessus et au-dessous des blocs : il ne barre aucun texte. */}
              {['top-3 h-2.5', 'bottom-0 h-2'].map((classes) => (
                <span
                  key={classes}
                  aria-hidden="true"
                  className={`absolute left-(--gauche) hidden w-0.5 rounded-full bg-danger md:block ${classes}`}
                  style={{ '--gauche': `${place}%` } as CSSProperties}
                />
              ))}
              {/* Le point qui respire trois fois à l'ouverture de la page. */}
              <span
                aria-hidden="true"
                className="absolute top-2 left-(--gauche) -ml-[3px] hidden size-2 md:block"
                style={{ '--gauche': `${place}%` } as CSSProperties}
              >
                <span className="absolute inset-0 rounded-full bg-danger" />
                <span className="point-respire absolute inset-0 rounded-full border-2 border-danger opacity-0" />
              </span>
            </>
          )}
        </div>
      )}

      <div id="detail-journee" aria-live="polite">
        {choisi !== undefined ? (
          <Detail
            key={choisi.id}
            affichee={choisi}
            minutes={minutes}
            preparees={aPreparer(choisi, aFaire)}
            cartes={cartes}
            occupee={occupee}
            onCocher={onCocher}
            onOuvrir={onOuvrir}
          />
        ) : choix?.genre === 'relance' ? (
          <DetailRelance
            relance={choix.relance}
            aujourdhui={aujourdhui}
            occupee={occupee}
            onCocher={onCocher}
          />
        ) : null}
      </div>
    </section>
  )
}

function Cadre({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-bord pt-4 xl:flex-row xl:items-center xl:justify-between">
      {children}
    </div>
  )
}

function Detail({
  affichee,
  minutes,
  preparees,
  cartes,
  occupee,
  onCocher,
  onOuvrir,
}: {
  affichee: TacheAffichee
  minutes: number
  preparees: readonly TacheAffichee[]
  cartes: Cartes
  occupee: string | null
  onCocher: (affichee: TacheAffichee) => void
  onOuvrir: (affichee: TacheAffichee) => void
}) {
  const { tache, contact, bien } = affichee
  const adresse = adresseRendezVous(tache, bien, contact)
  const fiche = ficheDuRendezVous(affichee)
  const roles = contact === null ? '' : contact.roles.map(libelleRole).join(', ')
  const qui = contact === null ? null : [nomComplet(contact), roles].filter(Boolean).join(' · ')
  const etat =
    etatRendezVous(tache, minutes) === 'passe' ? 'Terminé, à clore' : tempsRestant(tache, minutes)

  return (
    <Cadre>
      <div className="fondu-entree min-w-0 flex-1">
        <p className="text-sm font-bold text-accent-texte uppercase tabular-nums">
          {etat} · {horaireTache(tache)}
        </p>
        <h3 className="font-titre text-xl font-bold break-words text-encre">
          {fiche !== null ? (
            <Link to={fiche} className="underline-offset-4 hover:underline">
              {tache.titre} <span aria-hidden="true">›</span>
            </Link>
          ) : (
            tache.titre
          )}
        </h3>
        <p className="text-sm break-words text-encre-douce">
          {[qui, adresse].filter(Boolean).join(' · ')}
        </p>
        {preparees.length > 0 && (
          <ul className="mt-1 flex flex-wrap items-center gap-x-4" aria-label="À préparer">
            <li className="text-sm font-semibold text-encre-douce">À préparer</li>
            {preparees.map((preparer) => (
              <li key={preparer.id} className="flex min-w-0 items-center">
                <CaseTache
                  titre={preparer.tache.titre}
                  occupee={occupee === preparer.id}
                  onCocher={() => onCocher(preparer)}
                />
                <button
                  type="button"
                  onClick={() => onOuvrir(preparer)}
                  className="min-h-11 min-w-0 rounded-lg px-1 text-left text-sm break-words text-encre hover:bg-creux"
                >
                  {preparer.tache.titre}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {contact !== null && <BoutonAppel contact={contact} principal />}
        {adresse !== null && (
          <LienBouton
            icone="itineraire"
            href={lienItineraire(adresse, cartes)}
            nouvelOnglet
            aria-label={`Itinéraire jusqu'à ${adresse}`}
          >
            Itinéraire
          </LienBouton>
        )}
        {fiche !== null ? (
          <LienBouton icone={bien !== null ? 'biens' : 'contacts'} vers={fiche}>
            Fiche
          </LienBouton>
        ) : (
          <Bouton variante="secondaire" icone="modifier" onClick={() => onOuvrir(affichee)}>
            <span className="text-sm">Ouvrir</span>
          </Bouton>
        )}
        {/* Un « label » : toucher le mot « Fait » coche, comme le rond. */}
        <label className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-encre">
          <CaseTache
            titre={tache.titre}
            occupee={occupee === affichee.id}
            onCocher={() => onCocher(affichee)}
          />
          <span aria-hidden="true">Fait</span>
        </label>
        <BoutonAgenda affichee={affichee} variante="discret" />
      </div>
    </Cadre>
  )
}

/** Après le dernier rendez-vous : la première relance, à la même place. */
function DetailRelance({
  relance,
  aujourdhui,
  occupee,
  onCocher,
}: {
  relance: Relance
  aujourdhui: string
  occupee: string | null
  onCocher: (affichee: TacheAffichee) => void
}) {
  const { tache, contact } = relance
  const retard = retardRelance(tache.echeance, aujourdhui)
  const motif = enUneLigne(tache.motif)
  return (
    <Cadre>
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-bold uppercase ${retard.enRetard ? 'text-danger' : 'text-accent-texte'}`}
        >
          Prochaine relance · {retard.texte}
        </p>
        <h3 className="font-titre text-xl font-bold break-words text-encre">
          {contact === null ? (
            tache.titre
          ) : (
            <Link to={`/contacts/${contact.id}`} className="underline-offset-4 hover:underline">
              {nomComplet(contact)} <span aria-hidden="true">›</span>
            </Link>
          )}
        </h3>
        <p className="text-sm break-words text-encre-douce">
          {[contact === null ? null : tache.titre, motif].filter(Boolean).join(' — ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {contact !== null && (
          <BoutonAppel contact={contact} onAppel={() => onCocher(relance)} principal />
        )}
        <Bouton
          variante="secondaire"
          icone="journal"
          disabled={occupee === relance.id}
          onClick={() => onCocher(relance)}
        >
          <span className="text-sm">{contact === null ? 'Fait' : 'Consigner'}</span>
        </Bouton>
      </div>
    </Cadre>
  )
}
