import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import ChampChoix from '../components/ChampChoix'
import ChoixSegmente from '../components/ChoixSegmente'
import ConfirmationDepart from '../components/ConfirmationDepart'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import FenetreModale from '../components/FenetreModale'
import Icone from '../components/Icone'
import LienBouton from '../components/LienBouton'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  adressePorte,
  annulerPorte,
  dernierPassageParPorte,
  libelleResultatPorte,
  lirePortes,
  nettoyerNumero,
  noterPorte,
  numeroDuCote,
  numeroPrecedent,
  numeroSuivant,
  numeroValide,
  pasDuCote,
  prerempliPorte,
  RESULTATS_PORTE,
  ruesDeLaZone,
  type Campagne,
  type Cote,
  type Porte,
  type ResultatPorte,
} from '../features/campagnes/campagnes'
import {
  COTES_TERRAIN,
  dejaEnregistree,
  garderEnAttente,
  horodatagePorte,
  ilYaMinutes,
  lireEnAttente,
  porteCorrespondante,
  porteDeSaisie,
  rueEtCote,
  toucherTropProche,
} from '../features/campagnes/terrain'
import {
  lireOppositionsRue,
  oppositionsParNumero,
  type OppositionsRue,
} from '../features/campagnes/opposition-portes'
import { nomComplet } from '../features/contacts/contacts'
import ContactExpress from '../features/saisie/ContactExpress'
import FenetreZone from '../features/zones/FenetreZone'
import { useRuesDeLaZone, useZones, useZonesAvecArchivees } from '../features/zones/lecture-zones'
import type { Zone } from '../features/zones/zones'
import { dateDuJour, formaterDateCourte } from '../lib/dates'
import { lire } from '../lib/donnees'
import { accorder } from '../lib/nombres'
import { useMaintenant } from '../lib/horloge'
import { exigerSupabase } from '../lib/supabase'

/** Une porte saisie pendant la séance : elle s'affiche tout de suite, enregistrée ou non. */
type Saisie = {
  cle: number
  rueId: string
  numero: string
  /** La fiche créée à cette porte (« contact créé »). */
  contactId?: string
  /** Le nom de la fiche créée, pour « 18 Contact créé · Marie Daniel ». */
  nomContact?: string
  resultat: ResultatPorte
  etat: 'envoi' | 'ok' | 'erreur'
  /** Le moment de la saisie, pour « il y a 3 min ». */
  le: number
  message?: string
  porte?: Porte
}

type LectureCampagne =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; campagne: Campagne }

/**
 * Le mode terrain du porte-à-porte (mise en page de l'étape H.14, maquette r06), pensé pour le
 * téléphone tenu d'une main : en tête la rue et le côté (« rue de Paris · côté pair »),
 * « Changer de rue » et « Terminer » ; au centre « Porte suivante », le numéro avec − et +,
 * Impair, Pair ou Tous ; quatre gros boutons, sous le pouce au téléphone (à la place de la
 * barre du bas) ; dessous les dernières portes, avec « Annuler la porte 22 ». Un toucher note la porte et
 * passe à la suivante ; la saisie n'attend pas la base (une porte qui n'a pas pu être
 * enregistrée reste signalée, avec « Réessayer »). « Contact créé » ouvre le contact express
 * avec la source, la rue, le numéro et la campagne remplis.
 */
export default function Terrain() {
  const { id = '' } = useParams()
  const [lecture, setLecture] = useState<LectureCampagne>({ phase: 'chargement' })
  const zones = useZones()
  // La zone d'une campagne peut être archivée : on la joint aux zones actives pour lire ses rues.
  const toutesLesZones = useZonesAvecArchivees()
  const zonesActives = zones.lecture.phase === 'pret' ? zones.lecture.zones : []
  const zoneId = lecture.phase === 'pret' ? lecture.campagne.zone_id : null
  const sienne = toutesLesZones?.find((z) => z.id === zoneId)
  const zonesDeLaSeance =
    sienne !== undefined && !zonesActives.some((z) => z.id === sienne.id)
      ? [...zonesActives, sienne]
      : zonesActives
  const ruesDeZone = useRuesDeLaZone(zonesDeLaSeance, zoneId)

  useEffect(() => {
    let actif = true
    void lire(exigerSupabase(), 'campagnes', id).then((resultat) => {
      if (!actif) return
      if (!resultat.ok) setLecture({ phase: 'erreur', message: resultat.erreur.message })
      else if (resultat.donnees === null || resultat.donnees.archived_at !== null)
        setLecture({ phase: 'erreur', message: 'Cette campagne n’existe plus.' })
      else setLecture({ phase: 'pret', campagne: resultat.donnees })
    })
    return () => {
      actif = false
    }
  }, [id])

  const zoneAttendue =
    zoneId !== null && !zonesActives.some((z) => z.id === zoneId) && toutesLesZones === null
  if (
    lecture.phase !== 'pret' ||
    zones.lecture.phase !== 'pret' ||
    !ruesDeZone.pret ||
    zoneAttendue
  ) {
    const erreur =
      lecture.phase === 'erreur'
        ? lecture.message
        : zones.lecture.phase === 'erreur'
          ? zones.lecture.message
          : null
    return (
      <Page
        titre="Terrain"
        enTete={
          <EnTetePage
            titre="Mode terrain"
            fil={[{ libelle: 'Campagne', vers: `/campagnes/${id}` }, { libelle: 'Terrain' }]}
          />
        }
      >
        {erreur === null ? (
          <EtatChargement />
        ) : (
          <Message genre="erreur">Le mode terrain n’a pas pu s’ouvrir. {erreur}</Message>
        )}
      </Page>
    )
  }

  return (
    <Seance
      campagne={lecture.campagne}
      zones={zonesDeLaSeance}
      toutesLesZones={toutesLesZones ?? []}
      ruesDeZone={ruesDeZone.ids}
      relireZones={zones.relire}
    />
  )
}

/** Les dernières portes montrées d'emblée ; la suite de la séance se déplie. */
const DERNIERES_PORTES = 8

/** Où les portes pas encore enregistrées attendent, sur ce téléphone, campagne par campagne. */
const cleEnAttente = (campagneId: string) => `immocrm:portes-en-attente:${campagneId}`

/** Les portes restées d'une séance précédente, à renvoyer. */
function saisiesGardees(campagneId: string): Saisie[] {
  try {
    return lireEnAttente(window.localStorage.getItem(cleEnAttente(campagneId))).map((porte) => ({
      ...porte,
      etat: 'erreur',
      message: 'La page a été quittée avant l’envoi.',
    }))
  } catch {
    return []
  }
}

function Seance({
  campagne,
  zones,
  toutesLesZones,
  ruesDeZone,
  relireZones,
}: {
  campagne: Campagne
  zones: Zone[]
  /** Archivées comprises : une porte gardée d'une rue retirée s'enregistre quand même. */
  toutesLesZones: readonly Zone[]
  /** Les rues d'une zone dessinée (lues à la base), vides pour une zone d'avant la reprise. */
  ruesDeZone: readonly string[]
  relireZones: () => void
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const maintenant = useMaintenant().getTime()
  const ruesCampagne = useMemo(
    () => ruesDeLaZone(campagne.zone_id, zones, ruesDeZone),
    [campagne, zones, ruesDeZone],
  )
  const autresRues = useMemo(
    () =>
      zones
        .filter((z) => z.type === 'rue' && !ruesCampagne.some((r) => r.id === z.id))
        .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [zones, ruesCampagne],
  )
  const [rueId, setRueId] = useState(ruesCampagne[0]?.id ?? '')
  const [cote, setCote] = useState<Cote>('impairs')
  const [numero, setNumero] = useState('1')
  const [saisies, setSaisies] = useState<Saisie[]>(() => saisiesGardees(campagne.id))
  const [dejaFrappees, setDejaFrappees] = useState<Porte[]>([])
  const [lectureRue, setLectureRue] = useState<string | null>(null)
  const [contactPour, setContactPour] = useState<string | null>(null)
  const [nouvelleRue, setNouvelleRue] = useState(false)
  const [choixRue, setChoixRue] = useState(false)
  const [toutesMontrees, setToutesMontrees] = useState(false)
  const compteur = useRef(Math.max(0, ...saisies.map((s) => s.cle)))
  /** Le dernier toucher sur un résultat, et les portes retirées pendant leur envoi. */
  const dernierToucher = useRef<number | null>(null)
  const retirees = useRef(new Set<number>())
  const [oppositionsLues, setOppositionsLues] = useState<{
    rueId: string
    donnees: OppositionsRue | null
    erreur: string | null
  } | null>(null)

  // Tant qu'une porte n'est pas enregistrée, elle reste écrite sur le téléphone.
  useEffect(() => {
    try {
      const texte = garderEnAttente(saisies)
      if (texte === null) window.localStorage.removeItem(cleEnAttente(campagne.id))
      else window.localStorage.setItem(cleEnAttente(campagne.id), texte)
    } catch {
      // Stockage refusé (navigation privée, plein) : la porte reste affichée dans la page.
    }
  }, [campagne.id, saisies])

  // À l'ouverture : les portes gardées que la base avait tout de même reçues sont retirées.
  useEffect(() => {
    const gardees = saisiesGardees(campagne.id)
    if (gardees.length === 0) return
    let actif = true
    void lirePortes(exigerSupabase(), campagne.id).then((resultat) => {
      if (!actif || !resultat.ok) return
      const recues = new Set(
        gardees.filter((s) => dejaEnregistree(s, resultat.donnees)).map((s) => s.cle),
      )
      setSaisies((liste) => liste.filter((s) => !(s.etat === 'erreur' && recues.has(s.cle))))
    })
    return () => {
      actif = false
    }
  }, [campagne.id])

  const rue = zones.find((z) => z.id === rueId)

  // Les portes déjà frappées dans cette rue pour la campagne : pour voir un second passage.
  useEffect(() => {
    if (rueId === '') return
    let actif = true
    void lirePortes(exigerSupabase(), campagne.id, rueId).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        setDejaFrappees(resultat.donnees)
        setLectureRue(null)
      } else setLectureRue(resultat.erreur.message)
    })
    return () => {
      actif = false
    }
  }, [campagne.id, rueId])

  // Les personnes opposées au démarchage dans cette rue, relues après une fiche créée à la porte.
  const fichesCreees = saisies.filter((s) => s.contactId !== undefined).length
  useEffect(() => {
    if (rueId === '') return
    let actif = true
    void lireOppositionsRue(exigerSupabase(), rueId).then((resultat) => {
      if (!actif) return
      setOppositionsLues(
        resultat.ok
          ? { rueId, donnees: resultat.donnees, erreur: null }
          : { rueId, donnees: null, erreur: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [rueId, fichesCreees])
  const oppositionsRue = oppositionsLues?.rueId === rueId ? oppositionsLues : null
  const oppositions = useMemo(
    () =>
      rue === undefined || oppositionsRue?.donnees === undefined || oppositionsRue.donnees === null
        ? new Map<string, string[]>()
        : oppositionsParNumero(rue, oppositionsRue.donnees),
    [rue, oppositionsRue],
  )

  const saisiesRue = saisies.filter((s) => s.rueId === rueId)
  const toutesPortes = [
    ...dejaFrappees.filter((p) => !saisies.some((s) => s.porte?.id === p.id)),
    // Une porte pas encore enregistrée compte aussi : elle a bien été frappée.
    ...saisiesRue.map((s) => s.porte ?? porteDeSaisie(s)),
  ]
  const passages = dernierPassageParPorte(toutesPortes)
  const numeroPropre = nettoyerNumero(numero)
  const precedent = passages.get(numeroPropre)
  const lisible = numeroValide(numero)
  const opposes = oppositions.get(numeroPropre)
  const duJour = saisies.filter((s) => s.etat !== 'erreur').length

  function rueDe(id: string): Zone | undefined {
    return zones.find((z) => z.id === id) ?? toutesLesZones.find((z) => z.id === id)
  }

  async function enregistrer(saisie: Saisie) {
    const rueSaisie = rueDe(saisie.rueId)
    if (rueSaisie === undefined) {
      setSaisies((liste) =>
        liste.map((s) =>
          s.cle === saisie.cle
            ? { ...s, etat: 'erreur', message: 'La rue de cette porte n’existe plus : retirez-la.' }
            : s,
        ),
      )
      return
    }
    const resultat = await noterPorte(exigerSupabase(), {
      campagneId: campagne.id,
      zoneId: rueSaisie.id,
      numero: saisie.numero,
      resultat: saisie.resultat,
      adresse: adressePorte(saisie.numero, rueSaisie.nom),
      contactId: saisie.contactId,
      le: saisie.le,
    })
    // Retirée pendant l'envoi : elle quitte aussi la base.
    if (retirees.current.has(saisie.cle)) {
      if (resultat.ok) await annulerPorte(exigerSupabase(), resultat.donnees.id)
      return
    }
    setSaisies((liste) =>
      liste.map((s) =>
        s.cle !== saisie.cle
          ? s
          : resultat.ok
            ? { ...s, etat: 'ok', porte: resultat.donnees, message: undefined }
            : { ...s, etat: 'erreur', message: resultat.erreur.message },
      ),
    )
  }

  function noter(
    resultat: ResultatPorte,
    numeroNote = numeroPropre,
    contactId?: string,
    nomContact?: string,
  ) {
    if (rue === undefined || !numeroValide(numeroNote)) return
    compteur.current += 1
    const saisie: Saisie = {
      cle: compteur.current,
      rueId: rue.id,
      numero: numeroNote,
      contactId,
      nomContact,
      resultat,
      etat: 'envoi',
      le: horodatagePorte(),
    }
    setSaisies((liste) => [saisie, ...liste])
    setNumero(numeroSuivant(numeroNote, pasDuCote(cote)))
    void enregistrer(saisie)
  }

  function reessayer(saisie: Saisie) {
    setSaisies((liste) =>
      liste.map((s) => (s.cle === saisie.cle ? { ...s, etat: 'envoi', message: undefined } : s)),
    )
    void enregistrer(saisie)
  }

  const enEchec = saisies.filter((s) => s.etat === 'erreur')
  const toutReessayer = () => enEchec.forEach(reessayer)

  /** La réponse a pu se perdre, pas la demande : la porte retirée est cherchée en base. */
  async function retirerDeLaBase(saisie: Saisie) {
    const client = exigerSupabase()
    const lues = await lirePortes(client, campagne.id, saisie.rueId)
    if (!lues.ok) return
    const gardees = new Set(saisies.map((s) => s.porte?.id))
    const porte = porteCorrespondante(
      saisie,
      lues.donnees.filter((p) => !gardees.has(p.id)),
    )
    if (porte !== undefined) await annulerPorte(client, porte.id)
  }

  /** Retire une porte pas encore enregistrée : elle ne sera pas renvoyée. */
  function retirerEnAttente(saisie: Saisie) {
    retirees.current.add(saisie.cle)
    setSaisies((liste) => liste.filter((s) => s.cle !== saisie.cle))
    if (saisie.rueId === rueId) setNumero(saisie.numero)
    notifier('succes', `Porte ${saisie.numero} retirée`)
    if (saisie.etat === 'erreur') void retirerDeLaBase(saisie)
  }

  async function annulerDerniere() {
    const derniere = saisies[0]
    if (derniere === undefined) return
    if (derniere.porte === undefined) {
      retirerEnAttente(derniere)
      return
    }
    const resultat = await annulerPorte(exigerSupabase(), derniere.porte.id)
    if (!resultat.ok) {
      notifier('erreur', `La porte n’a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    setSaisies((liste) => liste.filter((s) => s.cle !== derniere.cle))
    if (derniere.rueId === rueId) setNumero(derniere.numero)
    notifier('succes', `Porte ${derniere.numero} retirée`)
  }

  function changerCote(suite: Cote) {
    setCote(suite)
    setNumero((n) => numeroDuCote(n, suite))
  }

  function changerRue(id: string) {
    setRueId(id)
    setNumero(numeroDuCote('', cote))
    setToutesMontrees(false)
  }

  const optionsRues = [
    ...ruesCampagne.map((r) => ({ valeur: r.id, libelle: r.nom })),
    ...autresRues.map((r) => ({
      valeur: r.id,
      libelle: `${r.nom}${r.commune === '' ? '' : `, ${r.commune}`}${ruesCampagne.length > 0 ? ' (hors zone)' : ''}`,
    })),
  ]
  // Les portes gardées d'une rue qui n'est plus proposée : on ne peut les retirer que d'ici.
  const orphelines = enEchec.filter((s) => !optionsRues.some((o) => o.valeur === s.rueId))
  const montrees = toutesMontrees ? saisiesRue : saisiesRue.slice(0, DERNIERES_PORTES)

  // Les quatre résultats, en gros boutons : un toucher note la porte et passe à la suivante.
  const boutons = (
    <div className="grid grid-cols-2 gap-2 md:gap-3">
      {RESULTATS_PORTE.map((r) => (
        <button
          key={r.valeur}
          type="button"
          disabled={!lisible || rue === undefined}
          onClick={() => {
            const instant = horodatagePorte()
            if (toucherTropProche(dernierToucher.current, instant)) return
            dernierToucher.current = instant
            if (r.valeur === 'contact_cree') setContactPour(numeroPropre)
            else noter(r.valeur)
          }}
          className={`min-h-16 rounded-2xl px-3 text-lg font-semibold ring-1 transition active:scale-[0.98] disabled:opacity-50 md:min-h-20 md:text-xl ${
            r.valeur === 'contact_cree'
              ? 'bg-accent text-sur-plein ring-accent-texte hover:bg-accent-fort'
              : r.valeur === 'a_revoir'
                ? 'bg-accent-doux text-accent-fort ring-accent-texte/30 hover:bg-creux'
                : 'bg-surface text-encre ring-bord-fort/40 hover:bg-creux'
          }`}
        >
          {r.libelle}
        </button>
      ))}
    </div>
  )

  const choixDeLaRue = (
    <div className="flex flex-col gap-3">
      <ChampChoix
        libelle="Rue"
        options={optionsRues}
        optionVide={optionsRues.length === 0 ? 'Aucune rue' : 'Choisir la rue'}
        value={rueId}
        onChange={(e) => {
          changerRue(e.target.value)
          setChoixRue(false)
        }}
      />
      <div>
        <Bouton
          variante="secondaire"
          icone="ajouter"
          onClick={() => {
            setChoixRue(false)
            setNouvelleRue(true)
          }}
        >
          Nouvelle rue
        </Bouton>
      </div>
      <p className="text-sm text-encre-douce">
        Les rues naissent avec les biens ; une rue sans bien connu se crée avec « Nouvelle rue ».
      </p>
    </div>
  )

  return (
    <Page
      titre={`Terrain · ${campagne.nom}`}
      enTete={
        <EnTetePage
          titre={rue === undefined ? 'Choisissez la rue' : rueEtCote(rue.nom, cote)}
          fil={[
            { libelle: campagne.nom, vers: `/campagnes/${campagne.id}` },
            { libelle: 'Terrain' },
          ]}
          autresActions={
            rue === undefined ? undefined : (
              <Bouton variante="secondaire" icone="lieu" onClick={() => setChoixRue(true)}>
                Changer de rue
              </Bouton>
            )
          }
          action={
            <LienBouton icone="succes" variante="secondaire" vers={`/campagnes/${campagne.id}`}>
              Terminer
            </LienBouton>
          }
        />
      }
    >
      <ConfirmationDepart
        actif={saisies.some((s) => s.etat !== 'ok')}
        explication="Des portes ne sont pas encore enregistrées. Elles restent sur ce téléphone et vous les retrouverez en revenant dans le mode terrain de cette campagne."
      />
      {/* Au-dessus de tout, quelle que soit la rue affichée. */}
      {enEchec.length > 0 && (
        <div className="mx-auto mb-4 flex w-full max-w-xl flex-col gap-2">
          <Message genre="erreur">
            {accorder(enEchec.length, 'porte pas enregistrée', 'portes pas enregistrées')} (
            {enEchec
              .map((s) => adressePorte(s.numero, rueDe(s.rueId)?.nom ?? 'rue inconnue'))
              .join(', ')}
            ). {enEchec[0]?.message} Elles restent sur ce téléphone : réessayez dès que le réseau
            revient.
          </Message>
          <div className="flex flex-wrap gap-2">
            <Bouton variante="secondaire" onClick={toutReessayer}>
              Tout réessayer
            </Bouton>
            {orphelines.map((s) => (
              <Bouton key={s.cle} variante="sobre" onClick={() => retirerEnAttente(s)}>
                Retirer {adressePorte(s.numero, rueDe(s.rueId)?.nom ?? 'rue inconnue')}
              </Bouton>
            ))}
          </div>
        </div>
      )}
      {rue === undefined ? (
        <section className="rounded-2xl bg-surface p-4 ring-1 ring-bord md:max-w-lg">
          {choixDeLaRue}
        </section>
      ) : (
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
          <section
            aria-label="Porte suivante"
            className="flex flex-col gap-4 rounded-2xl bg-surface p-4 ring-1 ring-bord md:p-6"
          >
            <p className="text-center text-sm font-semibold tracking-wide text-encre-douce uppercase">
              Porte suivante
            </p>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                aria-label="Porte précédente"
                onClick={() => setNumero((n) => numeroPrecedent(n, pasDuCote(cote)))}
                className="flex size-14 shrink-0 items-center justify-center rounded-full bg-fond text-encre ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                <Icone nom="moins" className="size-6" />
              </button>
              <label className="flex min-w-0 flex-1 flex-col items-center">
                <span className="sr-only">Numéro de la porte</span>
                <input
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  inputMode="text"
                  autoComplete="off"
                  maxLength={12}
                  className="min-h-14 w-full min-w-0 rounded-xl bg-transparent py-1 text-center font-titre text-6xl font-extrabold text-encre tabular-nums focus:ring-2 focus:ring-accent-texte focus:outline-none"
                />
              </label>
              <button
                type="button"
                aria-label="Porte suivante"
                onClick={() => setNumero((n) => numeroSuivant(n, pasDuCote(cote)))}
                className="flex size-14 shrink-0 items-center justify-center rounded-full bg-fond text-encre ring-1 ring-bord hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
              >
                <Icone nom="ajouter" className="size-6" />
              </button>
            </div>
            <ChoixSegmente
              libelle="Côté de la rue"
              options={COTES_TERRAIN}
              valeur={cote}
              onChange={changerCote}
            />
            <p className="text-center text-sm text-encre-douce" aria-live="polite">
              {!lisible && numeroPropre !== '' ? (
                <span className="font-medium text-danger">
                  Numéro non reconnu : un nombre, suivi au besoin de bis, ter ou d’une lettre.
                </span>
              ) : (
                <>
                  {adressePorte(numeroPropre, rue.nom)}
                  {precedent !== undefined &&
                    ` · déjà frappée le ${formaterDateCourte(precedent.date_activite, aujourdhui)} : ${libelleResultatPorte(precedent.porte_resultat).toLowerCase()}`}
                </>
              )}
            </p>
            {opposes !== undefined && (
              <Message genre="erreur">
                S’oppose au démarchage : {opposes.join(', ')}. Ne pas prospecter à cette porte.
              </Message>
            )}
            {oppositionsRue?.erreur != null && (
              <Message genre="erreur">
                Les oppositions au démarchage de cette rue n’ont pas pu être lues.{' '}
                {oppositionsRue.erreur}
              </Message>
            )}
            {/* Sur tablette et ordinateur, sous le numéro ; sur téléphone, en bas, sous le pouce. */}
            <div className="hidden md:block">{boutons}</div>
            <BarreActionsFiche libelle="Résultat de la porte">
              <div className="w-full">{boutons}</div>
            </BarreActionsFiche>
          </section>

          {lectureRue !== null && (
            <Message genre="erreur">
              Les passages précédents n’ont pas pu être lus. {lectureRue}
            </Message>
          )}

          <section className="flex flex-col gap-2" aria-labelledby="terrain-dernieres">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="terrain-dernieres" className="text-lg font-semibold text-encre">
                Dernières portes
              </h2>
              {saisies[0] !== undefined && (
                <Bouton variante="discret" icone="retablir" onClick={() => void annulerDerniere()}>
                  Annuler la porte {saisies[0].numero}
                </Bouton>
              )}
            </div>
            <p className="text-sm text-encre-douce" aria-live="polite">
              {accorder(duJour, 'porte frappée', 'portes frappées')} cette séance ·{' '}
              {accorder(passages.size, 'numéro vu', 'numéros vus')} dans la rue
            </p>
            {saisiesRue.length > 0 && (
              <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
                {montrees.map((s) => (
                  <li key={s.cle} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <span className="w-12 shrink-0 font-titre text-lg font-bold text-encre tabular-nums">
                      {s.numero}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-encre">
                        {libelleResultatPorte(s.resultat)}
                        {s.nomContact !== undefined && (
                          <span className="font-normal text-encre-douce"> · {s.nomContact}</span>
                        )}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-sm text-encre-douce">
                      {s.etat === 'envoi' ? (
                        'Envoi…'
                      ) : s.etat === 'ok' ? (
                        <>
                          <Icone nom="succes" className="size-4 text-succes" />
                          {ilYaMinutes(s.le, maintenant)}
                        </>
                      ) : (
                        <>
                          <Bouton variante="discret" onClick={() => reessayer(s)}>
                            Réessayer
                          </Bouton>
                          <Bouton variante="sobre" onClick={() => retirerEnAttente(s)}>
                            Retirer
                          </Bouton>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {saisiesRue.length > DERNIERES_PORTES && !toutesMontrees && (
              <div>
                <Bouton variante="secondaire" onClick={() => setToutesMontrees(true)}>
                  Afficher les {saisiesRue.length - DERNIERES_PORTES} autres
                </Bouton>
              </div>
            )}
          </section>
        </div>
      )}

      <FenetreModale
        ouverte={choixRue}
        titre="Changer de rue"
        onFermer={() => setChoixRue(false)}
        etroite
      >
        {choixDeLaRue}
      </FenetreModale>
      {contactPour !== null && rue !== undefined && (
        <ContactExpress
          prerempli={prerempliPorte({ numero: contactPour }, rue, campagne)}
          contexte={`${adressePorte(contactPour, rue.nom)}, porte-à-porte, ${campagne.nom}`}
          onFermer={() => setContactPour(null)}
          onCree={(contact) => {
            setContactPour(null)
            notifier('succes', `Contact créé au ${contactPour} ; porte suivante`)
            // La porte « contact créé » est rattachée à la fiche : elle compte comme un échange.
            noter('contact_cree', contactPour, contact.id, nomComplet(contact))
          }}
        />
      )}
      <FenetreZone
        ouverte={nouvelleRue}
        onFermer={() => setNouvelleRue(false)}
        onEnregistree={(zone) => {
          setNouvelleRue(false)
          relireZones()
          changerRue(zone.id)
        }}
      />
    </Page>
  )
}
