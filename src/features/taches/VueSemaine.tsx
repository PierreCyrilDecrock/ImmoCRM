import { useEffect, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import EtatChargement from '../../components/EtatChargement'
import Icone from '../../components/Icone'
import Message from '../../components/Message'
import { ajouterJours, formaterHeure, formaterJourLong } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import { useGestesTache } from './gestes-tache'
import ListeTaches from './ListeTaches'
import { enTeteJour, grilleSemaine, libelleSemaine, lundiDe, type JourSemaine } from './semaine'
import { listerTachesSemaine, type TacheAffichee } from './taches'

type Props = {
  aujourdhui: string
  /** Le lundi de la semaine affichée. */
  lundi: string
  onChangerSemaine: (lundi: string) => void
  /** Change quand la page demande une relecture (tâche ajoutée ailleurs sur la page). */
  version: number
  /** Appelé après chaque geste : les compteurs de la page se relisent. */
  onChangement: () => void
}

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; lundi: string; taches: TacheAffichee[] }

/** Une tâche dans une case de la grille : un bouton qui ouvre la tâche. */
function CaseGrille({
  affichee,
  rendezVous,
  onOuvrir,
}: {
  affichee: TacheAffichee
  rendezVous: boolean
  onOuvrir: () => void
}) {
  const { tache } = affichee
  const faite = tache.etat !== 'a_faire'
  return (
    <li>
      <button
        type="button"
        onClick={onOuvrir}
        className={`flex w-full min-w-0 flex-col rounded-lg px-2 py-1.5 text-left text-sm max-lg:px-1 max-lg:text-xs focus-visible:outline-2 focus-visible:outline-accent-texte ${
          rendezVous
            ? 'bg-accent-doux text-encre hover:ring-1 hover:ring-accent-texte'
            : 'hover:bg-creux'
        }`}
      >
        {rendezVous && (
          <span className="font-semibold text-accent-fort tabular-nums">
            {formaterHeure(tache.heure)}
          </span>
        )}
        <span
          className={`line-clamp-3 break-words hyphens-auto ${faite ? 'text-encre-douce line-through' : 'font-medium text-encre'}`}
        >
          {faite && <span className="sr-only">Faite : </span>}
          {tache.titre}
        </span>
      </button>
    </li>
  )
}

/** Une colonne de la grille : l'en-tête du jour, ses rendez-vous, puis ses tâches. */
function ColonneJour({
  jour,
  aujourdhui,
  onOuvrir,
}: {
  jour: JourSemaine<TacheAffichee>
  aujourdhui: string
  onOuvrir: (affichee: TacheAffichee) => void
}) {
  const { jour: nom, numero } = enTeteJour(jour.date)
  const estAujourdhui = jour.date === aujourdhui
  const vide = jour.rendezVous.length + jour.taches.length === 0
  return (
    <section
      aria-label={formaterJourLong(jour.date)}
      className={`flex min-w-0 flex-col gap-2 rounded-2xl p-2 ring-1 max-lg:p-1 ${estAujourdhui ? 'bg-surface ring-accent-texte' : 'bg-surface ring-bord'}`}
    >
      <h3
        aria-current={estAujourdhui ? 'date' : undefined}
        className="flex items-baseline gap-1.5 px-1 pt-1"
      >
        <span className="text-sm font-medium text-encre-douce">{nom}</span>
        <span
          className={`font-titre text-lg font-bold tabular-nums ${estAujourdhui ? 'text-accent-texte' : 'text-encre'}`}
        >
          {numero}
        </span>
      </h3>
      {vide ? (
        <p className="px-1 pb-1 text-sm text-encre-douce">—</p>
      ) : (
        <>
          {jour.rendezVous.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {jour.rendezVous.map((affichee) => (
                <CaseGrille
                  key={affichee.id}
                  affichee={affichee}
                  rendezVous
                  onOuvrir={() => onOuvrir(affichee)}
                />
              ))}
            </ul>
          )}
          {jour.taches.length > 0 && (
            <ul
              className={`flex flex-col ${jour.rendezVous.length > 0 ? 'border-t border-bord pt-1.5' : ''}`}
            >
              {jour.taches.map((affichee) => (
                <CaseGrille
                  key={affichee.id}
                  affichee={affichee}
                  rendezVous={false}
                  onOuvrir={() => onOuvrir(affichee)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

/**
 * La vue « Semaine » de Tâches et agenda (étape H.6, maquette q03) : les rendez-vous et les
 * tâches datées, du lundi au dimanche, sur la page même (aucun défilement intérieur). Sur
 * tablette et ordinateur, une grille de sept colonnes, les rendez-vous en tête de chaque jour
 * par heure ; toucher une case ouvre la tâche. Au téléphone, une liste par jour, avec les
 * gestes habituels (cocher, reporter). Les tâches faites restent visibles, barrées ; les
 * annulées n'y sont pas.
 */
export default function VueSemaine({
  aujourdhui,
  lundi,
  onChangerSemaine,
  version,
  onChangement,
}: Props) {
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [relecture, setRelecture] = useState(0)

  useEffect(() => {
    let actif = true
    void listerTachesSemaine(exigerSupabase(), lundi).then((resultat) => {
      if (!actif) return
      setLecture(
        resultat.ok
          ? { phase: 'pret', lundi, taches: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [lundi, version, relecture])

  const relire = () => {
    setRelecture((v) => v + 1)
    onChangement()
  }
  const gestes = useGestesTache({ aujourdhui, onChangement: relire })
  const enCours = lundiDe(aujourdhui)
  // Pendant la lecture d'une autre semaine, l'ancienne grille reste, estompée.
  const grille = lecture.phase === 'pret' ? grilleSemaine(lecture.taches, lecture.lundi) : null
  const ancienne = lecture.phase === 'pret' && lecture.lundi !== lundi

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-titre text-lg font-bold text-encre tabular-nums">
          {libelleSemaine(lundi)}
        </h2>
        {lundi !== enCours && (
          <Bouton variante="sobre" onClick={() => onChangerSemaine(enCours)}>
            Cette semaine
          </Bouton>
        )}
        <Bouton
          variante="secondaire"
          onClick={() => onChangerSemaine(ajouterJours(lundi, -7))}
          aria-label="Semaine précédente"
        >
          <Icone nom="retour" className="size-4" />
          <span className="max-sm:hidden">Précédente</span>
        </Bouton>
        <Bouton
          variante="secondaire"
          onClick={() => onChangerSemaine(ajouterJours(lundi, 7))}
          aria-label="Semaine suivante"
        >
          <span className="max-sm:hidden">Suivante</span>
          <Icone nom="chevron" className="size-4" />
        </Bouton>
      </div>

      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">La semaine n'a pas pu être lue. {lecture.message}</Message>
      ) : grille === null ? (
        <EtatChargement libelle="Lecture de la semaine…" />
      ) : (
        <div className={ancienne ? 'opacity-60' : undefined} aria-busy={ancienne}>
          {/* Tablette et ordinateur : la grille de sept colonnes. */}
          <div className="grid grid-cols-7 gap-2 max-md:hidden lg:gap-3">
            {grille.map((jour) => (
              <ColonneJour
                key={jour.date}
                jour={jour}
                aujourdhui={aujourdhui}
                onOuvrir={gestes.ouvrir}
              />
            ))}
          </div>

          {/* Téléphone : une liste par jour. */}
          <div className="flex flex-col gap-5 md:hidden">
            {grille.map((jour) => {
              const lignes = [...jour.rendezVous, ...jour.taches]
              const estAujourdhui = jour.date === aujourdhui
              return (
                <section key={jour.date} aria-labelledby={`jour-${jour.date}`}>
                  <h3
                    id={`jour-${jour.date}`}
                    aria-current={estAujourdhui ? 'date' : undefined}
                    className={`mb-2 text-base font-semibold ${estAujourdhui ? 'text-accent-texte' : 'text-encre'}`}
                  >
                    {formaterJourLong(jour.date)}
                    {estAujourdhui && (
                      <span className="font-normal text-encre-douce"> · aujourd’hui</span>
                    )}
                  </h3>
                  {lignes.length === 0 ? (
                    <p className="text-sm text-encre-douce">Rien de prévu.</p>
                  ) : (
                    <Carte>
                      <div className="-mx-4 -my-2">
                        <ListeTaches
                          taches={lignes}
                          aujourdhui={aujourdhui}
                          jour={jour.date}
                          onChangement={relire}
                        />
                      </div>
                    </Carte>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}

      {gestes.fenetres}
    </div>
  )
}
