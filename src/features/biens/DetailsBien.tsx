import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Carte from '../../components/Carte'
import Icone from '../../components/Icone'
import Information from '../../components/Information'
import { formaterDate } from '../../lib/dates'
import { formaterNombre, formaterPrix, formaterSurface } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import PositionBien from '../carte/PositionBien'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import CarteMandat from '../mandats/CarteMandat'
import type { EtatMandatsLies } from '../mandats/mandats-lies'
import { LIEN_MENTION_AGENT, lireReglages } from '../reglages/reglages'
import {
  champUtilise,
  libelleEtage,
  libelleEtat,
  libelleNatureCommerce,
  libelleOccupation,
  libelleTypes,
  type Bien,
  type ChampSelonType,
} from './biens'
import { mentionsObligatoires } from './fiche-bien'
import PhotosBien from './PhotosBien'

type Props = {
  bien: Bien
  /** Le mandat du bien : les honoraires (mentions obligatoires) et la carte « Mandat ». */
  mandats: EtatMandatsLies
  aujourdhui: string
  lectureSeule: boolean
  /** Après un geste (position, mandat) : la fiche se relit. */
  onChangement: () => void
  /** Après un ajout, un retrait ou un changement d'ordre des photos. */
  onPhotos: () => void
  /** « Fiche créée le … · modifiée … », en bas de l'onglet. */
  ligneDates: string
}

const ouiNon = (valeur: boolean) => (valeur ? 'Oui' : 'Non')
const montant = (euros: number, unite = '') => `${formaterPrix(euros)}${unite}`

const CLASSES_LIEN_CARTE =
  'inline-flex min-h-11 items-center text-sm font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte'

/** Un diagnostic (DPE ou GES) sur une ligne : « Classe C · 150 kWh/m²/an · le 4 mai 2026 ». */
function diagnostic(
  classe: string | null,
  valeur: number | null,
  unite: string,
  date: string | null,
) {
  const morceaux = [
    classe === null ? null : `Classe ${classe}`,
    valeur === null ? null : `${formaterNombre(valeur)} ${unite}`,
    date === null ? null : `le ${formaterDate(date)}`,
  ].filter((morceau) => morceau !== null)
  return morceaux.length === 0 ? null : morceaux.join(' · ')
}

/**
 * L'onglet « Détails et photos » de la fiche d'un bien (maquette b05, étape H.10) : les
 * caractéristiques, celles propres à son type comprises (chaque ligne n'apparaît que si son
 * champ concerne ce type et qu'elle est renseignée), les diagnostics, la position sur la carte
 * (épingle à corriger), la description avec la vérification des mentions obligatoires de
 * l'annonce, les photos, puis le mandat (honoraires, ce qui manque pour les visites, mandats
 * précédents) et les dates de la fiche. « Modifier » mène à la section du formulaire.
 */
export default function DetailsBien({
  bien,
  mandats,
  aujourdhui,
  lectureSeule,
  onChangement,
  onPhotos,
  ligneDates,
}: Props) {
  // La mention du statut d'agent commercial (Réglages), pour les mentions obligatoires.
  const [mention, setMention] = useState<string | null>(null)
  useEffect(() => {
    let actif = true
    void lireReglages(exigerSupabase()).then((resultat) => {
      if (actif) setMention(resultat.ok ? resultat.donnees.mention_agent_commercial : null)
    })
    return () => {
      actif = false
    }
  }, [])

  const utilise = (champ: ChampSelonType) => champUtilise(bien, champ)
  const modifier = (section: string) =>
    lectureSeule ? undefined : (
      <Link to={`/biens/${bien.id}/modifier#${section}`} className={CLASSES_LIEN_CARTE}>
        Modifier
      </Link>
    )

  // Le type d'abord, puis chaque ligne qui concerne ce type et qui est renseignée.
  const caracteristiques: [string, string | null][] = [
    ['Type', libelleTypes(bien)],
    ['Surface', utilise('surface') && bien.surface !== null ? formaterSurface(bien.surface) : null],
    [
      'Surface du terrain',
      utilise('surface_terrain') && bien.surface_terrain !== null
        ? formaterSurface(bien.surface_terrain)
        : null,
    ],
    ['Pièces', utilise('pieces') && bien.pieces !== null ? String(bien.pieces) : null],
    ['Chambres', utilise('chambres') && bien.chambres !== null ? String(bien.chambres) : null],
    ['Étage', utilise('etage') && bien.etage !== null ? libelleEtage(bien.etage) : null],
    [
      'Année de construction',
      utilise('annee_construction') && bien.annee_construction !== null
        ? String(bien.annee_construction)
        : null,
    ],
    ['État', utilise('etat') ? libelleEtat(bien.etat) : null],
  ]

  // Ce qui est propre au type principal (commerce, terrain) et au type secondaire (ancien,
  // neuf, viager).
  const lignesPropres: [ChampSelonType, string, string | null][] = [
    ['copropriete', 'Copropriété', bien.copropriete === null ? null : ouiNon(bien.copropriete)],
    [
      'charges_annuelles',
      'Charges',
      bien.charges_annuelles === null ? null : montant(bien.charges_annuelles, ' par an'),
    ],
    [
      'taxe_fonciere',
      'Taxe foncière',
      bien.taxe_fonciere === null ? null : montant(bien.taxe_fonciere, ' par an'),
    ],
    ['programme', 'Programme', bien.programme || null],
    ['lot', 'Lot', bien.lot || null],
    [
      'date_livraison',
      'Livraison',
      bien.date_livraison === null ? null : formaterDate(bien.date_livraison),
    ],
    [
      'viager_bouquet',
      'Bouquet',
      bien.viager_bouquet === null ? null : montant(bien.viager_bouquet),
    ],
    [
      'viager_rente',
      'Rente',
      bien.viager_rente === null ? null : montant(bien.viager_rente, ' par mois'),
    ],
    ['viager_occupation', 'Occupation', libelleOccupation(bien.viager_occupation)],
    [
      'viager_ages',
      'Crédirentiers',
      bien.viager_ages.length === 0
        ? null
        : `${bien.viager_ages.map((age) => `${age} ans`).join(' et ')} (âge noté à la saisie)`,
    ],
    ['commerce_nature', 'Vente', libelleNatureCommerce(bien.commerce_nature)],
    ['commerce_activite', 'Activité', bien.commerce_activite || null],
    ['commerce_bail', 'Bail', bien.commerce_bail || null],
    [
      'commerce_loyer',
      'Loyer',
      bien.commerce_loyer === null ? null : montant(bien.commerce_loyer, ' par an'),
    ],
    [
      'constructible',
      'Constructible',
      bien.constructible === null ? null : ouiNon(bien.constructible),
    ],
    ['viabilise', 'Viabilisé', bien.viabilise === null ? null : ouiNon(bien.viabilise)],
  ]
  const lignes = [
    ...caracteristiques,
    ...lignesPropres.filter(([champ]) => utilise(champ)).map(([, nom, valeur]) => [nom, valeur]),
  ] as [string, string | null][]
  const renseignees = lignes.filter(([, valeur]) => valeur !== null)

  const diagnostics: [string, string | null][] = utilise('dpe_classe')
    ? [
        ['DPE', diagnostic(bien.dpe_classe, bien.dpe_valeur, 'kWh/m²/an', bien.dpe_date)],
        ['GES', diagnostic(bien.ges_classe, bien.ges_valeur, 'kg CO₂/m²/an', bien.ges_date)],
      ]
    : []
  const diagnosticsRenseignes = diagnostics.filter(([, valeur]) => valeur !== null)

  const mandatActif = mandats.phase === 'pret' ? mandats.actif : null
  const mentions =
    mention === null ? null : mentionsObligatoires({ bien, mandat: mandatActif, mention })
  const statutManquant = mentions?.some((m) => m.cle === 'statut' && !m.presente) === true

  const liste = (paires: [string, string | null][]) => (
    <dl className="divide-y divide-bord">
      {paires.map(([nom, valeur]) => (
        <Information key={nom} nom={nom}>
          {valeur}
        </Information>
      ))}
    </dl>
  )

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Carte titre="Caractéristiques" action={modifier('le-bien')}>
          {renseignees.length <= 1 && (
            <p className="mb-2 text-sm text-encre-douce">
              Rien d'autre de renseigné pour l'instant. « Modifier » permet de compléter.
            </p>
          )}
          {liste(renseignees)}
        </Carte>
        <div className="flex flex-col gap-4">
          {diagnostics.length > 0 && (
            <Carte titre="Diagnostics" action={modifier('diagnostics')}>
              {diagnosticsRenseignes.length === 0 ? (
                <p className="text-sm text-encre-douce">DPE et GES non renseignés.</p>
              ) : (
                liste(diagnosticsRenseignes)
              )}
            </Carte>
          )}
          <PositionBien bien={bien} lectureSeule={lectureSeule} onChangement={onChangement} />
        </div>
      </div>

      <Carte titre="Description de l’annonce" action={modifier('description')}>
        <div className="flex flex-col gap-3">
          {mentions !== null && (
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-encre-douce">Mentions obligatoires :</span>
                {mentions.map((m) => (
                  <span
                    key={m.cle}
                    className={`inline-flex items-center gap-1 font-medium ${
                      m.presente ? 'text-succes' : 'text-alerte'
                    }`}
                  >
                    {m.libelle}
                    <Icone nom={m.presente ? 'succes' : 'erreur'} className="size-4 shrink-0" />
                    <span className="sr-only">{m.presente ? ', présente' : ', manquante'}</span>
                  </span>
                ))}
              </p>
              {mentions.some((m) => !m.presente) && (
                <p className="text-sm text-encre-douce">
                  {statutManquant && (
                    <>
                      <Link to={LIEN_MENTION_AGENT} className={CLASSES_LIEN}>
                        Ajouter la mention de votre statut
                      </Link>{' '}
                      dans les Réglages.{' '}
                    </>
                  )}
                  {mentions.some((m) => m.cle === 'honoraires' && !m.presente) &&
                    (mandatActif === null
                      ? 'Les honoraires se notent avec le mandat. '
                      : 'Les honoraires sont à noter sur le mandat. ')}
                  {mentions.some((m) => (m.cle === 'dpe' || m.cle === 'ges') && !m.presente) &&
                    'Les classes DPE et GES se notent dans « Diagnostics ».'}
                </p>
              )}
            </div>
          )}
          {bien.description === '' ? (
            <p className="text-sm text-encre-douce">
              Pas de description pour l'instant. « Modifier » permet de l'écrire.
            </p>
          ) : (
            <p className="text-base break-words whitespace-pre-wrap text-encre">
              {bien.description}
            </p>
          )}
        </div>
      </Carte>

      <PhotosBien bienId={bien.id} onChangement={onPhotos} lectureSeule={lectureSeule} />

      <CarteMandat
        etat={mandats}
        aujourdhui={aujourdhui}
        onChangement={onChangement}
        lectureSeule={lectureSeule}
      />

      <p className="text-sm text-encre-douce">{ligneDates}</p>
    </>
  )
}
