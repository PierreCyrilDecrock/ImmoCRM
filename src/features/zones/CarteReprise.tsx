import { useEffect, useMemo, useState } from 'react'
import Bouton from '../../components/Bouton'
import Carte from '../../components/Carte'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import type { Json } from '../../lib/types-base'
import type { PointCarte } from '../carte/carte'
import { contenuDuContour } from './contour'
import {
  attendSonSecteur,
  dessinerVignette,
  phraseATracer,
  phraseAvant,
  phraseRefus,
  type ElementReprise,
  type PlanDeReprise,
} from './reprise'
import {
  convertirEnZone,
  creerZoneDepuisRue,
  ecarterZone,
  enfantsZone,
  lireApercuContour,
  type Zone,
} from './zones'

type Props = {
  element: ElementReprise
  plan: PlanDeReprise
  points: readonly PointCarte[]
  /** Toutes les zones : pour savoir ce que « Ne pas reprendre » détache. */
  zones: readonly Zone[]
  /** La zone est reportée à plus tard (pour cette visite seulement : rien n'est enregistré). */
  reportee: boolean
  onReporter: (cle: string, reportee: boolean) => void
  /** Ouvre l'outil de tracé de la carte sur cette zone. */
  onRetoucher: (element: ElementReprise) => void
  /** La conversion a réussi : la page relit les zones. */
  onConvertie: () => void
  /** « Ne pas reprendre » d'une rue : rien à archiver, le choix est gardé sur l'appareil. */
  onEcarterRue: (zoneId: string) => void
  /** Le secteur ou le quartier a été archivé : la page relit les zones. */
  onEcartee: () => void
}

const LIBELLE_GENRE = {
  secteur: 'Secteur',
  quartier: 'Quartier',
  rue: 'Rue : la zone sera créée pour ses campagnes',
} as const

/**
 * Une zone à convertir (étape I.3) : sa proposition dessinée, ce qu'elle contient, et trois
 * gestes : « Valider » (la convertit telle quelle), « Retoucher » (ouvre le tracé de la carte
 * sur la proposition) et « Plus tard » (ne change rien). Une zone « à tracer » n'a pas de
 * proposition : « Tracer » ouvre le tracé vide, nom prérempli.
 */
export default function CarteReprise({
  element,
  plan,
  points,
  zones,
  reportee,
  onReporter,
  onRetoucher,
  onConvertie,
  onEcarterRue,
  onEcartee,
}: Props) {
  const { notifier } = useNotifications()
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)
  const secteurAvant = attendSonSecteur(element, plan)
  const aTracer = element.proposition === null

  const dedans = useMemo(
    () => (element.proposition === null ? null : contenuDuContour(element.proposition, points)),
    [element.proposition, points],
  )
  const dessin = useMemo(
    () => dessinerVignette(element.proposition, points, new Set(element.biensIds)),
    [element.proposition, element.biensIds, points],
  )

  // Les contacts viennent de la base : un appel par proposition affichée.
  const cleContour = element.proposition === null ? null : JSON.stringify(element.proposition)
  const [contactsLus, setContactsLus] = useState<{ cle: string; n: number | null } | null>(null)
  useEffect(() => {
    if (cleContour === null) return
    let actif = true
    void lireApercuContour(exigerSupabase(), JSON.parse(cleContour) as Json).then((resultat) => {
      if (actif)
        setContactsLus({ cle: cleContour, n: resultat.ok ? resultat.donnees.contacts : null })
    })
    return () => {
      actif = false
    }
  }, [cleContour])
  const contacts =
    contactsLus !== null && contactsLus.cle === cleContour ? contactsLus.n : undefined

  async function valider() {
    if (element.proposition === null || enCours) return
    setEnCours(true)
    setErreur(null)
    const client = exigerSupabase()
    const contour = element.proposition as unknown as Json
    const resultat =
      element.genre === 'rue'
        ? await creerZoneDepuisRue(
            client,
            { id: element.zoneId, nom: element.nom, commune: element.commune },
            contour,
            element.campagnes.map((c) => c.id),
          )
        : await convertirEnZone(client, { id: element.zoneId, type: element.genre }, { contour })
    setEnCours(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier(
      'succes',
      `Zone « ${resultat.donnees.nom} » ${element.genre === 'rue' ? 'créée' : 'convertie'}.`,
    )
    onConvertie()
  }

  const enfants = useMemo(() => enfantsZone(element.zoneId, zones).length, [element.zoneId, zones])

  async function ecarter() {
    if (enCours) return
    if (element.genre === 'rue') {
      setConfirmation(false)
      onEcarterRue(element.zoneId)
      notifier('succes', `Rue « ${element.nom} » écartée : aucune zone ne sera créée.`)
      return
    }
    setEnCours(true)
    setErreur(null)
    const resultat = await ecarterZone(
      exigerSupabase(),
      { id: element.zoneId, type: element.genre },
      zones,
    )
    setEnCours(false)
    setConfirmation(false)
    if (!resultat.ok) {
      setErreur(resultat.erreur.message)
      return
    }
    notifier(
      'succes',
      `« ${element.nom} » écartée de la reprise. Elle est dans « Zones écartées ».`,
    )
    onEcartee()
  }

  const decompte =
    dedans === null
      ? null
      : [
          accorder(dedans.biens, 'bien'),
          accorder(dedans.ruesIds.length, 'rue'),
          contacts === undefined
            ? 'contacts …'
            : contacts === null
              ? 'contacts –'
              : accorder(contacts, 'contact'),
        ].join(' · ')
  const enPlus = dedans === null ? 0 : dedans.biens - element.biensPlaces

  return (
    <Carte>
      <article
        className="flex flex-col gap-3 md:flex-row md:items-start md:gap-5"
        aria-label={`${LIBELLE_GENRE[element.genre].split(' :')[0]} ${element.nom}`}
      >
        <svg
          viewBox="0 0 240 150"
          role="img"
          aria-label={
            aTracer
              ? `Biens placés de ${element.nom}, sans proposition de contour`
              : `Proposition de contour pour ${element.nom}`
          }
          className="h-auto w-full shrink-0 rounded-xl bg-creux ring-1 ring-bord md:w-60"
        >
          {dessin.contour !== null && (
            <polygon
              points={dessin.contour}
              className="fill-accent/15 stroke-accent"
              strokeWidth={1.5}
              strokeDasharray="5 3"
              strokeLinejoin="round"
            />
          )}
          {dessin.points
            .filter((p) => !p.propre)
            .map((p, i) => (
              <circle key={`a${i}`} cx={p.x} cy={p.y} r={2} className="fill-encre-douce/50" />
            ))}
          {dessin.points
            .filter((p) => p.propre)
            .map((p, i) => (
              <circle key={`p${i}`} cx={p.x} cy={p.y} r={3.2} className="fill-encre" />
            ))}
        </svg>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div>
            <p className="text-sm font-medium text-encre-douce">{LIBELLE_GENRE[element.genre]}</p>
            <h3 className="text-lg font-bold tracking-tight break-words text-encre">
              {element.nom}
            </h3>
          </div>
          <p className="text-sm text-encre-douce">{phraseAvant(element)}</p>
          {element.raison !== null ? (
            <p className="text-base text-encre">{phraseATracer(element.raison)}</p>
          ) : (
            <p className="text-base text-encre">
              <span className="font-semibold">Proposition : {decompte}.</span>{' '}
              <span className="text-encre-douce">
                Contour des biens de la zone, élargi de 30 m
                {enPlus > 0 ? ` (${accorder(enPlus, 'bien')} d’autres rues en plus)` : ''}.
              </span>
            </p>
          )}

          {secteurAvant !== null && (
            <Message genre="info">
              Reprenez d’abord le secteur « {secteurAvant.nom} » : un secteur se convertit avant ses
              quartiers.
            </Message>
          )}
          {erreur !== null && <Message genre="erreur">{erreur}</Message>}

          {reportee ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-encre-douce">Reportée : elle reste dans la liste.</p>
              <Bouton variante="discret" onClick={() => onReporter(element.cle, false)}>
                Reprendre
              </Bouton>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {aTracer ? (
                <Bouton
                  icone="modifier"
                  disabled={secteurAvant !== null}
                  onClick={() => onRetoucher(element)}
                >
                  Tracer la zone
                </Bouton>
              ) : (
                <>
                  <Bouton
                    icone="succes"
                    disabled={secteurAvant !== null || enCours}
                    onClick={() => void valider()}
                  >
                    {enCours ? 'Conversion…' : 'Valider'}
                  </Bouton>
                  <Bouton
                    variante="secondaire"
                    icone="modifier"
                    disabled={secteurAvant !== null || enCours}
                    onClick={() => onRetoucher(element)}
                  >
                    Retoucher
                  </Bouton>
                </>
              )}
              <Bouton
                variante="sobre"
                disabled={enCours}
                onClick={() => onReporter(element.cle, true)}
              >
                Plus tard
              </Bouton>
              <Bouton
                variante="sobre"
                icone="fermer"
                disabled={enCours}
                onClick={() => setConfirmation(true)}
              >
                Ne pas reprendre
              </Bouton>
            </div>
          )}
        </div>
      </article>
      <FenetreModale
        ouverte={confirmation}
        titre={`Ne pas reprendre « ${element.nom} » ?`}
        onFermer={() => setConfirmation(false)}
        pied={
          <>
            <Bouton variante="secondaire" onClick={() => setConfirmation(false)}>
              Annuler
            </Bouton>
            <Bouton disabled={enCours} onClick={() => void ecarter()}>
              {enCours ? 'Un instant…' : 'Ne pas reprendre'}
            </Bouton>
          </>
        }
      >
        <div className="flex flex-col gap-2 text-base text-encre">
          {phraseRefus(element, enfants).map((ligne) => (
            <p key={ligne}>{ligne}</p>
          ))}
        </div>
      </FenetreModale>
    </Carte>
  )
}
