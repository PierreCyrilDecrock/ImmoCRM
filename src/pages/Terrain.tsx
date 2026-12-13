import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import ChampChoix from '../components/ChampChoix'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Etiquette from '../components/Etiquette'
import Icone from '../components/Icone'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  adressePorte,
  annulerPorte,
  COTES,
  dernierPassageParPorte,
  genreResultatPorte,
  libelleResultatPorte,
  lirePortes,
  nettoyerNumero,
  noterPorte,
  numeroDuCote,
  numeroPrecedent,
  numeroSuivant,
  pasDuCote,
  prerempliPorte,
  RESULTATS_PORTE,
  ruesDeLaZone,
  type Campagne,
  type Cote,
  type Porte,
  type ResultatPorte,
} from '../features/campagnes/campagnes'
import ContactExpress from '../features/saisie/ContactExpress'
import FenetreZone from '../features/zones/FenetreZone'
import { useZones } from '../features/zones/lecture-zones'
import type { Zone } from '../features/zones/zones'
import { dateDuJour, formaterDateCourte } from '../lib/dates'
import { lire } from '../lib/donnees'
import { accorder } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

/** Une porte saisie pendant la séance : elle s'affiche tout de suite, enregistrée ou non. */
type Saisie = {
  cle: number
  rueId: string
  numero: string
  /** La fiche créée à cette porte (« contact créé »). */
  contactId?: string
  resultat: ResultatPorte
  etat: 'envoi' | 'ok' | 'erreur'
  message?: string
  porte?: Porte
}

type LectureCampagne =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; campagne: Campagne }

/**
 * Le mode terrain du porte-à-porte, pensé pour le téléphone tenu d'une main : la rue, le côté
 * (impairs, pairs ou tous), le numéro, et quatre gros boutons. Un toucher note la porte et
 * passe à la suivante ; la saisie n'attend pas la base (une porte qui n'a pas pu être
 * enregistrée reste signalée, avec « Réessayer »). « Contact créé » ouvre le contact express
 * avec la source, la rue, le numéro et la campagne remplis.
 */
export default function Terrain() {
  const { id = '' } = useParams()
  const [lecture, setLecture] = useState<LectureCampagne>({ phase: 'chargement' })
  const zones = useZones()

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

  const retour = { vers: `/plus/prospection/campagnes/${id}`, libelle: 'Campagne' }

  if (lecture.phase !== 'pret' || zones.lecture.phase !== 'pret') {
    const erreur =
      lecture.phase === 'erreur'
        ? lecture.message
        : zones.lecture.phase === 'erreur'
          ? zones.lecture.message
          : null
    return (
      <Page titre="Terrain" retour={retour}>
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
      zones={zones.lecture.zones}
      relireZones={zones.relire}
      retour={retour}
    />
  )
}

function Seance({
  campagne,
  zones,
  relireZones,
  retour,
}: {
  campagne: Campagne
  zones: Zone[]
  relireZones: () => void
  retour: { vers: string; libelle: string }
}) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const ruesCampagne = useMemo(() => ruesDeLaZone(campagne.zone_id, zones), [campagne, zones])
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
  const [saisies, setSaisies] = useState<Saisie[]>([])
  const [dejaFrappees, setDejaFrappees] = useState<Porte[]>([])
  const [lectureRue, setLectureRue] = useState<string | null>(null)
  const [contactPour, setContactPour] = useState<string | null>(null)
  const [nouvelleRue, setNouvelleRue] = useState(false)
  const compteur = useRef(0)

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

  const saisiesRue = saisies.filter((s) => s.rueId === rueId)
  const toutesPortes = [
    ...dejaFrappees.filter((p) => !saisies.some((s) => s.porte?.id === p.id)),
    ...saisies.flatMap((s) =>
      s.porte !== undefined && s.porte.zone_id === rueId ? [s.porte] : [],
    ),
  ]
  const passages = dernierPassageParPorte(toutesPortes)
  const numeroPropre = nettoyerNumero(numero)
  const precedent = passages.get(numeroPropre)
  const duJour = saisies.filter((s) => s.etat !== 'erreur').length

  function avancer() {
    setNumero((n) => numeroSuivant(n, pasDuCote(cote)))
  }

  async function enregistrer(saisie: Saisie) {
    const rueSaisie = zones.find((z) => z.id === saisie.rueId)
    if (rueSaisie === undefined) return
    const resultat = await noterPorte(exigerSupabase(), {
      campagneId: campagne.id,
      zoneId: rueSaisie.id,
      numero: saisie.numero,
      resultat: saisie.resultat,
      adresse: adressePorte(saisie.numero, rueSaisie.nom),
      contactId: saisie.contactId,
    })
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

  function noter(resultat: ResultatPorte, numeroNote = numeroPropre, contactId?: string) {
    if (rue === undefined || numeroNote === '') return
    compteur.current += 1
    const saisie: Saisie = {
      cle: compteur.current,
      rueId: rue.id,
      numero: numeroNote,
      contactId,
      resultat,
      etat: 'envoi',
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

  async function annulerDerniere() {
    const derniere = saisies.find((s) => s.etat === 'ok' && s.porte !== undefined)
    if (derniere?.porte === undefined) return
    const resultat = await annulerPorte(exigerSupabase(), derniere.porte.id)
    if (!resultat.ok) {
      notifier('erreur', `La porte n’a pas pu être retirée. ${resultat.erreur.message}`)
      return
    }
    setSaisies((liste) => liste.filter((s) => s.cle !== derniere.cle))
    setNumero(derniere.numero)
    notifier('succes', `Porte ${derniere.numero} retirée`)
  }

  function changerCote(suite: Cote) {
    setCote(suite)
    setNumero((n) => numeroDuCote(n, suite))
  }

  const optionsRues = [
    ...ruesCampagne.map((r) => ({ valeur: r.id, libelle: r.nom })),
    ...autresRues.map((r) => ({
      valeur: r.id,
      libelle: `${r.nom}${r.commune === '' ? '' : `, ${r.commune}`}${ruesCampagne.length > 0 ? ' (hors zone)' : ''}`,
    })),
  ]
  const derniereOk = saisies.find((s) => s.etat === 'ok')

  // Les quatre résultats : un toucher note la porte et passe à la suivante.
  const boutons = (
    <div className="grid grid-cols-2 gap-2 md:gap-3">
      {RESULTATS_PORTE.map((r) => (
        <button
          key={r.valeur}
          type="button"
          disabled={numeroPropre === ''}
          onClick={() =>
            r.valeur === 'contact_cree' ? setContactPour(numeroPropre) : noter(r.valeur)
          }
          className={`min-h-14 rounded-2xl px-3 text-lg font-semibold ring-1 transition active:scale-[0.98] disabled:opacity-50 md:min-h-16 ${
            r.valeur === 'contact_cree'
              ? 'bg-accent text-sur-plein ring-accent'
              : 'bg-fond text-encre ring-bord hover:bg-creux'
          }`}
        >
          {r.libelle}
        </button>
      ))}
    </div>
  )

  return (
    <Page titre={campagne.nom} retour={retour}>
      <div className="flex flex-col gap-4">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <ChampChoix
              libelle="Rue"
              options={optionsRues}
              optionVide={optionsRues.length === 0 ? 'Aucune rue' : 'Choisir la rue'}
              value={rueId}
              onChange={(e) => {
                setRueId(e.target.value)
                setNumero(numeroDuCote('', cote))
              }}
            />
          </div>
          <Bouton variante="secondaire" icone="ajouter" onClick={() => setNouvelleRue(true)}>
            Rue
          </Bouton>
        </div>

        {rue === undefined ? (
          <EtatVide icone="lieu" titre="Choisissez la rue">
            Les rues naissent avec les biens ; une rue sans bien connu se crée avec « + Rue ».
          </EtatVide>
        ) : (
          <>
            <ChoixSegmente
              libelle="Côté de la rue"
              options={COTES}
              valeur={cote}
              onChange={changerCote}
            />

            <section
              aria-label="Porte en cours"
              className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-bord"
            >
              <div className="flex items-center justify-between gap-3">
                <Bouton
                  variante="secondaire"
                  icone="moins"
                  aria-label="Porte précédente"
                  onClick={() => setNumero((n) => numeroPrecedent(n, pasDuCote(cote)))}
                >
                  <span className="sr-only">Précédente</span>
                </Bouton>
                <label className="flex min-w-0 flex-1 flex-col items-center">
                  <span className="text-sm text-encre-douce">Numéro</span>
                  <input
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    inputMode="text"
                    autoComplete="off"
                    maxLength={12}
                    className="w-full min-w-0 rounded-xl bg-fond py-1 text-center text-4xl font-bold text-encre tabular-nums ring-1 ring-bord focus:ring-2 focus:ring-accent focus:outline-none"
                  />
                </label>
                <Bouton
                  variante="secondaire"
                  icone="ajouter"
                  aria-label="Porte suivante"
                  onClick={avancer}
                >
                  <span className="sr-only">Suivante</span>
                </Bouton>
              </div>
              <p className="text-center text-sm text-encre-douce" aria-live="polite">
                {adressePorte(numeroPropre, rue.nom)}
                {precedent !== undefined &&
                  ` · déjà frappée le ${formaterDateCourte(precedent.date_activite, aujourdhui)} : ${libelleResultatPorte(precedent.porte_resultat).toLowerCase()}`}
              </p>
              {/* Sur tablette et ordinateur, sous le numéro ; sur téléphone, en bas, sous le pouce. */}
              <div className="hidden md:block">{boutons}</div>
              <BarreActionsFiche libelle="Résultat de la porte">
                <div className="w-full">{boutons}</div>
              </BarreActionsFiche>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base text-encre" aria-live="polite">
                <span className="font-semibold tabular-nums">{accorder(duJour, 'porte')}</span>{' '}
                <span className="text-encre-douce">
                  frappée{duJour > 1 ? 's' : ''} cette séance · {accorder(passages.size, 'numéro')}{' '}
                  vu{passages.size > 1 ? 's' : ''} dans la rue
                </span>
              </p>
              {derniereOk !== undefined && (
                <Bouton variante="discret" icone="retablir" onClick={() => void annulerDerniere()}>
                  Annuler la porte {derniereOk.numero}
                </Bouton>
              )}
            </div>

            {lectureRue !== null && (
              <Message genre="erreur">
                Les passages précédents n’ont pas pu être lus. {lectureRue}
              </Message>
            )}

            {saisiesRue.length > 0 && (
              <section className="flex flex-col gap-2" aria-labelledby="terrain-seance">
                <h2 id="terrain-seance" className="text-base font-semibold text-encre">
                  Cette séance
                </h2>
                <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
                  {saisiesRue.slice(0, 40).map((s) => (
                    <li key={s.cle} className="flex min-h-12 items-center gap-3 px-4 py-2">
                      <span className="w-14 shrink-0 text-lg font-semibold text-encre tabular-nums">
                        {s.numero}
                      </span>
                      <Etiquette genre={genreResultatPorte(s.resultat)}>
                        {libelleResultatPorte(s.resultat)}
                      </Etiquette>
                      <span className="ml-auto flex items-center gap-1 text-sm text-encre-douce">
                        {s.etat === 'envoi' ? (
                          'Envoi…'
                        ) : s.etat === 'ok' ? (
                          <>
                            <Icone nom="succes" className="h-4 w-4 text-succes" />
                            Notée
                          </>
                        ) : (
                          <Bouton variante="discret" onClick={() => reessayer(s)}>
                            Réessayer
                          </Bouton>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                {saisiesRue.some((s) => s.etat === 'erreur') && (
                  <Message genre="erreur">
                    Une porte n’a pas pu être enregistrée (
                    {saisiesRue.find((s) => s.etat === 'erreur')?.message}). Touchez « Réessayer »
                    dès que le réseau revient.
                  </Message>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {contactPour !== null && rue !== undefined && (
        <ContactExpress
          prerempli={prerempliPorte({ numero: contactPour }, rue, campagne)}
          contexte={`${adressePorte(contactPour, rue.nom)}, porte-à-porte, ${campagne.nom}`}
          onFermer={() => setContactPour(null)}
          onCree={(contact) => {
            setContactPour(null)
            notifier('succes', `Contact créé au ${contactPour} ; porte suivante`)
            // La porte « contact créé » est rattachée à la fiche : elle compte comme un échange.
            noter('contact_cree', contactPour, contact.id)
          }}
        />
      )}
      <FenetreZone
        ouverte={nouvelleRue}
        onFermer={() => setNouvelleRue(false)}
        zones={zones}
        typeInitial="rue"
        onEnregistree={(zone) => {
          setNouvelleRue(false)
          relireZones()
          setRueId(zone.id)
          setNumero(numeroDuCote('', cote))
        }}
      />
    </Page>
  )
}
