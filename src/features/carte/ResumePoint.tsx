import { useEffect, useState } from 'react'
import Icone from '../../components/Icone'
import LienBouton from '../../components/LienBouton'
import Message from '../../components/Message'
import { listerPage } from '../../lib/donnees'
import { dateDuJour, depuisLeMoment, formaterDate } from '../../lib/dates'
import { accorder, formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { cartesDeLAppareil, lienItineraire } from '../aujourdhui/journee'
import {
  adresseBien,
  communeBien,
  libelleEtage,
  libelleTypes,
  lireBien,
  type Bien,
} from '../biens/biens'
import PastilleStatut from '../biens/PastilleStatut'
import { listerProprietaires } from '../biens/proprietaires'
import { nomComplet } from '../contacts/contacts'
import { CATEGORIES_CARTE, libelleCategorie, type PointCarte } from './carte'
import { phraseSituation } from './carte-passee'

/** La carte montre une date passée : ce jour-là, et les points d'aujourd'hui pour comparer. */
type PasseMontre = { jour: string; actuels: readonly PointCarte[] }

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; bien: Bien; proprietaires: string[]; opposes: string[] }

/** La pastille de couleur d'une catégorie, comme sur la carte. */
export function PuceCategorie({ categorie }: { categorie: PointCarte['categorie'] }) {
  const classe = CATEGORIES_CARTE.find((c) => c.valeur === categorie)?.classe ?? 'bg-carte-retire'
  return (
    <span
      aria-hidden
      className={`inline-block size-3.5 shrink-0 rounded-full ring-2 ring-carte-contour ${classe}`}
    />
  )
}

function phraseEchange(dernierEchange: string | null, aujourdhui: string): string {
  if (dernierEchange === null) return 'Aucun échange noté'
  return `Dernier échange ${depuisLeMoment(dernierEchange, aujourdhui)} (${formaterDate(dernierEchange)})`
}

/**
 * Le résumé d'un bien touché sur la carte : adresse, statut, dernier échange, puis « Ouvrir la
 * fiche » et « Itinéraire » (étape H.14, maquette r01). À une date passée (étape J.11, maquette
 * K1) : l'adresse et la situation d'alors seulement, sans le prix ni les propriétaires du jour,
 * et sans lien vers la fiche, qui se modifie.
 */
function ResumeBien({ point, passe }: { point: PointCarte; passe: PasseMontre | null }) {
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([lireBien(client, point.id), listerProprietaires(client, point.id)]).then(
      ([bien, proprietaires]) => {
        if (!actif) return
        if (!bien.ok) setLecture({ phase: 'erreur', message: bien.erreur.message })
        else
          setLecture({
            phase: 'pret',
            bien: bien.donnees,
            proprietaires: proprietaires.ok
              ? proprietaires.donnees.map((p) => nomComplet(p.contact))
              : [],
            opposes: proprietaires.ok
              ? proprietaires.donnees
                  .filter((p) => p.contact.opposition_demarchage)
                  .map((p) => nomComplet(p.contact))
              : [],
          })
      },
    )
    return () => {
      actif = false
    }
  }, [point.id])

  if (lecture.phase === 'chargement') {
    return <p className="py-2 text-encre-douce">Chargement…</p>
  }
  if (lecture.phase === 'erreur') {
    return <p className="py-2 text-danger">Le bien n'a pas pu être lu. {lecture.message}</p>
  }
  const { bien, proprietaires, opposes } = lecture
  const commune = communeBien(bien)
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="text-lg leading-snug font-semibold text-encre">{bien.adresse}</p>
        {(bien.complement !== '' || commune !== '') && (
          <p className="text-encre-douce">
            {[bien.complement, commune].filter((m) => m !== '').join(' · ')}
          </p>
        )}
      </div>
      {passe !== null ? (
        <>
          <p className="flex items-start gap-2 text-encre">
            <span className="flex h-6 items-center">
              <PuceCategorie categorie={point.categorie} />
            </span>
            {phraseSituation(
              point,
              passe.actuels.find((actuel) => actuel.id === point.id),
              passe.jour,
            )}
          </p>
          <p className="text-sm text-encre-douce">
            {point.dernierEchange === null
              ? 'Aucun échange noté à cette date'
              : `Dernier échange à cette date : ${formaterDate(point.dernierEchange)}`}
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <PastilleStatut statut={bien.statut} />
            <span className="inline-flex items-center gap-1.5 text-sm text-encre-douce">
              <PuceCategorie categorie={point.categorie} />
              {libelleCategorie(point.categorie)}
            </span>
          </div>
          <p className="text-encre">
            {libelleTypes(bien)}
            {bien.prix !== null && ` · ${formaterPrix(bien.prix)}`}
          </p>
          {proprietaires.length > 0 && (
            <p className="text-encre">
              <span className="text-encre-douce">
                {proprietaires.length > 1 ? 'Propriétaires : ' : 'Propriétaire : '}
              </span>
              {proprietaires.join(', ')}
            </p>
          )}
          {opposes.length > 0 && (
            <Message genre="erreur">S’oppose au démarchage : {opposes.join(', ')}.</Message>
          )}
          <p className="text-sm text-encre-douce">
            {phraseEchange(point.dernierEchange, dateDuJour())}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <LienBouton icone="chevron" vers={`/biens/${bien.id}`} variante="principal">
              Ouvrir la fiche
            </LienBouton>
            <LienBouton
              icone="itineraire"
              variante="secondaire"
              nouvelOnglet
              href={lienItineraire(adresseBien(bien), cartesDeLAppareil(navigator.userAgent))}
              aria-label={`Itinéraire jusqu’au ${bien.adresse}`}
            >
              Itinéraire
            </LienBouton>
          </div>
        </>
      )}
    </div>
  )
}

/** Les biens d'un même endroit (un immeuble) : adresse, complément, étage et statut. */
function ListeEndroit({
  points,
  touches,
  onChoisir,
}: {
  points: readonly PointCarte[]
  touches: readonly string[]
  onChoisir: (id: string) => void
}) {
  const [biens, setBiens] = useState<Bien[] | null>(null)
  const [echec, setEchec] = useState<string | null>(null)
  // Les biens touchés, même absents à la date montrée : le curseur ne relit pas la liste.
  const ids = touches.join(',')

  useEffect(() => {
    let actif = true
    void listerPage(exigerSupabase(), 'biens', {
      archives: 'avec',
      filtres: [{ colonne: 'id', genre: 'parmi', valeur: ids.split(',').slice(0, 200) }],
      tri: [
        { colonne: 'adresse', croissant: true },
        { colonne: 'complement', croissant: true },
        { colonne: 'id' },
      ],
      debut: 0,
      taille: 200,
    }).then((resultat) => {
      if (!actif) return
      if (resultat.ok) setBiens(resultat.donnees.lignes)
      else setEchec(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [ids])

  if (echec !== null)
    return <p className="py-2 text-danger">Les biens n'ont pas pu être lus. {echec}</p>
  if (biens === null) return <p className="py-2 text-encre-douce">Chargement…</p>
  const categories = new Map(points.map((p) => [p.id, p.categorie]))
  return (
    <ul className="-mx-2 flex flex-col">
      {biens.map((bien) => {
        const categorie = categories.get(bien.id)
        if (categorie === undefined) return null
        const precision = [bien.complement, bien.etage === null ? '' : libelleEtage(bien.etage)]
          .filter((m) => m !== '')
          .join(' · ')
        return (
          <li key={bien.id}>
            <button
              type="button"
              onClick={() => onChoisir(bien.id)}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
            >
              <PuceCategorie categorie={categorie} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-encre">{bien.adresse}</span>
                <span className="block truncate text-sm text-encre-douce">
                  {[libelleCategorie(categorie), libelleTypes(bien), precision]
                    .filter((m) => m !== '')
                    .join(' · ')}
                </span>
              </span>
              <Icone nom="chevron" className="size-5 shrink-0 text-encre-douce" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

type Props = {
  /** Les biens touchés : un seul, ou plusieurs au même endroit. */
  points: readonly PointCarte[]
  /** Les identifiants touchés, y compris ceux qui n'existaient pas à la date montrée. */
  touches: readonly string[]
  /** Le bien montré quand il y en a plusieurs. */
  choisi: string | null
  onChoisir: (id: string | null) => void
  onFermer: () => void
  /** `null` : la carte montre aujourd'hui. */
  passe: PasseMontre | null
}

/**
 * Le panneau qui s'ouvre au toucher d'un point : en bas de la carte sur téléphone, à droite
 * sur un grand écran. Plusieurs biens au même endroit (un immeuble) : leur liste d'abord.
 */
export default function ResumePoint({
  points,
  touches,
  choisi,
  onChoisir,
  onFermer,
  passe,
}: Props) {
  const plusieurs = touches.length > 1
  const montre = plusieurs ? points.find((p) => p.id === choisi) : points[0]
  const nombre = accorder(points.length, 'bien')
  return (
    // « data-masque-plus » : le « + » flottant ne recouvre pas ce résumé.
    <section
      data-masque-plus
      aria-label="Bien choisi sur la carte"
      className="absolute inset-x-2 bottom-2 z-[1000] max-h-[70%] overflow-y-auto rounded-2xl bg-surface p-4 shadow-lg ring-1 ring-bord md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:w-96 md:max-h-[calc(100%-1.5rem)]"
    >
      <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
        {plusieurs && montre !== undefined ? (
          <button
            type="button"
            onClick={() => onChoisir(null)}
            className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
          >
            <Icone nom="retour" className="size-5" />
            {nombre} à cet endroit
          </button>
        ) : (
          <h2 className="font-semibold text-encre">
            {plusieurs ? `${nombre} à cet endroit` : 'Bien'}
          </h2>
        )}
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer le résumé"
          className="flex size-11 items-center justify-center rounded-full text-encre-douce hover:bg-creux hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone nom="fermer" className="size-5" />
        </button>
      </div>
      {montre !== undefined ? (
        <ResumeBien key={montre.id} point={montre} passe={passe} />
      ) : (
        <ListeEndroit
          key={touches.join(',')}
          points={points}
          touches={touches}
          onChoisir={onChoisir}
        />
      )}
    </section>
  )
}
