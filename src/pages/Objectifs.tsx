import Chiffre from '../components/Chiffre'
import { useEffect, useState } from 'react'
import BarreEnregistrement from '../components/BarreEnregistrement'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import ConfirmationDepart from '../components/ConfirmationDepart'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  calculerChaine,
  effortDuCalcul,
  etapesCalcul,
  formaterTaux,
  formaterVolume,
  jourDesTauxReels,
  phraseEcart,
  TAUX,
  tauxReels,
  tauxReelsDisponibles,
  VOLUMES,
  type Chaine,
  type CleTaux,
  type DonneesReelles,
} from '../features/objectifs/calcul'
import {
  anneesProposees,
  brouillonObjectif,
  ecrireTaux,
  enregistrerObjectif,
  lireDonneesReelles,
  lireObjectifs,
  nombreChampsModifies,
  objectifPrecedent,
  parametresDuBrouillon,
  phraseModifications,
  verifierObjectif,
  type Brouillon,
  type ChampBrouillon,
  type ErreursObjectif,
  type Objectif,
} from '../features/objectifs/objectifs'
import { dateDuJour, formaterDate } from '../lib/dates'
import { accorder, formaterNombre } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; objectifs: Objectif[] }

/** Les taux réels : lus une fois, à l'ouverture ; leur échec ne bloque pas l'écran. */
type LectureReels =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; donnees: DonneesReelles }

/**
 * L'aide d'un effort que le calcul connaît : laissé vide, l'objectif est le chiffre du
 * calcul, arrondi au-dessus.
 */
function aideEffort(arrondi: number | undefined, exact: number | undefined): string {
  if (arrondi === undefined || exact === undefined) return 'Laissé vide : le chiffre du calcul.'
  const detail =
    formaterVolume(exact) === String(arrondi) ? '' : ` (${formaterVolume(exact)} arrondi)`
  return `Laissé vide : ${arrondi} par semaine, le chiffre du calcul${detail}.`
}

const ENTETES_VOLUMES = ['Par an', 'Par mois', 'Par semaine'] as const

/** Ce qu'il faut, par an, par mois et par semaine, puis le calcul pas à pas. */
function CarteChaine({ chaine, etapes }: { chaine: Chaine | null; etapes: string[] }) {
  return (
    <Carte titre="Ce qu'il vous faut">
      {chaine === null ? (
        <p className="text-sm text-encre-douce">
          Le calcul apparaît dès que l'objectif, l'honoraire moyen et les trois taux sont remplis.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-bord text-encre-douce">
                <th scope="col" className="py-2 pr-2 font-medium">
                  <span className="sr-only">Volume</span>
                </th>
                {ENTETES_VOLUMES.map((entete) => (
                  <th
                    key={entete}
                    scope="col"
                    className="px-1 py-2 text-right font-medium whitespace-nowrap"
                  >
                    {entete}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-bord">
              {VOLUMES.map(({ cle, pluriel }) => (
                <tr key={cle}>
                  <th scope="row" className="py-2.5 pr-2 font-medium text-encre">
                    {pluriel.charAt(0).toUpperCase() + pluriel.slice(1)}
                  </th>
                  <td className="px-1 py-2.5 text-right font-semibold text-encre tabular-nums">
                    <Chiffre texte={formaterNombre(chaine[cle].an)} nom={`${cle}-an`} />
                  </td>
                  <td className="px-1 py-2.5 text-right text-encre tabular-nums">
                    {formaterVolume(chaine[cle].mois)}
                  </td>
                  <td className="px-1 py-2.5 text-right font-semibold text-encre tabular-nums">
                    <Chiffre texte={formaterVolume(chaine[cle].semaine)} nom={`${cle}-semaine`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rounded-xl bg-creux px-3 py-2.5">
            <h3 className="text-sm font-semibold text-encre">Le calcul</h3>
            <ol className="mt-1 flex flex-col gap-0.5 text-sm text-encre-douce tabular-nums">
              {etapes.map((etape) => (
                <li key={etape}>{etape}</li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-encre-douce">
              Chaque nombre annuel est arrondi à l'unité supérieure. Par mois : ÷ 12 ; par semaine :
              ÷ 52.
            </p>
          </div>
        </div>
      )}
    </Carte>
  )
}

/** Ce que les taux réels disent face au brouillon : à proposer champ par champ (maquette t05). */
type TauxReelsLus = {
  /** Phrase sous le titre des taux : la période mesurée, ou pourquoi rien n'est proposé. */
  phrase: string | null
  reels: Record<CleTaux, number | null> | null
  /** Les taux réels différents des taux saisis : « Accepter » les reprend. */
  aPrendre: Partial<Record<CleTaux, number>>
}

function lireTauxReels(lecture: LectureReels, brouillon: Brouillon): TauxReelsLus {
  if (lecture.phase === 'chargement') return { phrase: null, reels: null, aPrendre: {} }
  if (lecture.phase === 'erreur') {
    return {
      phrase: `Vos taux réels n'ont pas pu être lus. ${lecture.message}`,
      reels: null,
      aPrendre: {},
    }
  }
  const donnees = lecture.donnees
  if (!tauxReelsDisponibles(donnees.premiereDonnee, dateDuJour())) {
    const jour = jourDesTauxReels(donnees.premiereDonnee)
    return {
      phrase:
        jour === null
          ? 'Vos taux réels vous seront proposés après trois mois de données.'
          : `Vos taux réels vous seront proposés à partir du ${formaterDate(jour)}, après trois mois de données.`,
      reels: null,
      aPrendre: {},
    }
  }
  const reels = tauxReels(donnees)
  const saisis = parametresDuBrouillon(brouillon)?.taux
  const aPrendre: Partial<Record<CleTaux, number>> = {}
  for (const { cle } of TAUX) {
    const reel = reels[cle]
    if (reel !== null && reel !== saisis?.[cle]) aPrendre[cle] = reel
  }
  return {
    phrase: `Taux réels du ${formaterDate(donnees.debut)} au ${formaterDate(donnees.fin)} : ${accorder(donnees.contacts, 'nouveau contact', 'nouveaux contacts')}, ${accorder(donnees.estimations, 'estimation')}, ${accorder(donnees.mandats, 'mandat signé', 'mandats signés')}, ${accorder(donnees.ventes, 'vente')} (offre acceptée, hors ventes annulées).`,
    reels,
    aPrendre,
  }
}

/** « Réel : 22 % · Accepter » sous un taux (maquette t05) ; rien sans taux réel. */
function LigneTauxReel({
  cle,
  libelle,
  lus,
  saisi,
  onPrendre,
}: {
  cle: CleTaux
  libelle: string
  lus: TauxReelsLus
  saisi: number | undefined
  onPrendre: (valeurs: Partial<Record<CleTaux, number>>) => void
}) {
  if (lus.reels === null) return null
  const reel = lus.reels[cle]
  const aPrendre = lus.aPrendre[cle]
  return (
    <p className="-mt-2 flex flex-wrap items-center gap-x-2 text-sm text-encre-douce tabular-nums">
      {reel === null ? (
        'Réel : pas encore assez de données'
      ) : (
        <>
          <span>
            Réel : {formaterTaux(reel)}
            {saisi !== undefined && aPrendre !== undefined && ` · ${phraseEcart(saisi, reel)}`}
          </span>
          {aPrendre !== undefined && (
            <Bouton
              variante="discret"
              aria-label={`Accepter le taux réel ${libelle}`}
              onClick={() => onPrendre({ [cle]: aPrendre })}
            >
              Accepter
            </Bouton>
          )}
        </>
      )}
    </p>
  )
}

/** Les trois taux, leur champ du brouillon et leur aide. */
const TAUX_CHAMPS: readonly {
  cle: CleTaux
  champ: ChampBrouillon
  libelle: string
  aide: string
}[] = [
  {
    cle: 'contactsEstimations',
    champ: 'contactsEstimations',
    libelle: 'Contacts → estimations',
    aide: 'Sur 100 nouveaux contacts, combien mènent à une estimation.',
  },
  {
    cle: 'estimationsMandats',
    champ: 'estimationsMandats',
    libelle: 'Estimations → mandats',
    aide: 'Sur 100 estimations, combien mènent à un mandat.',
  },
  {
    cle: 'mandatsVentes',
    champ: 'mandatsVentes',
    libelle: 'Mandats → ventes',
    aide: 'Sur 100 mandats, combien se vendent.',
  },
]

/**
 * Écran Objectifs (étape 3.1 ; nouvelle interface, étape H.15, maquette t05) : l'objectif
 * annuel d'honoraires remonte le pipeline jusqu'au nombre de nouveaux contacts par semaine.
 * L'année dans un menu et « Enregistrer » en tête (la barre d'enregistrement, collée en bas,
 * sous 1024 px) ; sous chaque taux, le taux réel et « Accepter ». La chaîne se recalcule à chaque frappe ; une
 * barre propose d'enregistrer dès qu'un champ change. Après trois mois de données, le CRM
 * propose ses taux réels à côté des taux saisis.
 */
export default function Objectifs() {
  const { notifier } = useNotifications()
  const anneeCourante = Number(dateDuJour().slice(0, 4))
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [reels, setReels] = useState<LectureReels>({ phase: 'chargement' })
  const [annee, setAnnee] = useState(anneeCourante)
  const [brouillon, setBrouillon] = useState<Brouillon>(() => brouillonObjectif(null, null))
  const [erreurs, setErreurs] = useState<ErreursObjectif>({})
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void lireObjectifs(client).then((resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setLecture({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      setLecture({ phase: 'pret', objectifs: resultat.donnees })
      const enregistre = resultat.donnees.find((o) => o.annee === anneeCourante) ?? null
      setBrouillon(
        brouillonObjectif(enregistre, objectifPrecedent(anneeCourante, resultat.donnees)),
      )
    })
    void lireDonneesReelles(client).then((resultat) => {
      if (!actif) return
      setReels(
        resultat.ok
          ? { phase: 'pret', donnees: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [anneeCourante])

  const objectifs = lecture.phase === 'pret' ? lecture.objectifs : []
  const enregistre = objectifs.find((o) => o.annee === annee) ?? null
  const precedent = objectifPrecedent(annee, objectifs)
  const reference = brouillonObjectif(enregistre, precedent)
  // Une année neuve part de sa référence (taux de départ ou de l'année précédente) : la
  // barre apparaît dès qu'un champ change, à commencer par l'objectif, vide au départ.
  const modifications = nombreChampsModifies(brouillon, reference)
  const barre = phraseModifications(modifications)

  const parametres = parametresDuBrouillon(brouillon)
  const chaine = parametres === null ? null : calculerChaine(parametres)
  const etapes = parametres === null || chaine === null ? [] : etapesCalcul(parametres, chaine)
  const effortCalcule = chaine === null ? null : effortDuCalcul(chaine)

  function changer(champ: ChampBrouillon, valeur: string) {
    setBrouillon((actuel) => ({ ...actuel, [champ]: valeur }))
    if (erreurs[champ] !== undefined)
      setErreurs((actuelles) => ({ ...actuelles, [champ]: undefined }))
  }

  function choisirAnnee(valeur: string) {
    const choisie = Number(valeur)
    setAnnee(choisie)
    setErreurs({})
    setBrouillon(
      brouillonObjectif(
        objectifs.find((o) => o.annee === choisie) ?? null,
        objectifPrecedent(choisie, objectifs),
      ),
    )
  }

  function prendre(valeurs: Partial<Record<CleTaux, number>>) {
    setBrouillon((actuel) => {
      const suite = { ...actuel }
      for (const { cle } of TAUX) {
        const valeur = valeurs[cle]
        if (valeur !== undefined) suite[cle] = ecrireTaux(valeur)
      }
      return suite
    })
    const nombre = Object.keys(valeurs).length
    notifier(
      'succes',
      nombre > 1
        ? 'Taux réels repris : enregistrez pour les garder'
        : 'Taux réel repris : enregistrez pour le garder',
    )
  }

  async function enregistrer() {
    const verification = verifierObjectif(annee, brouillon)
    if (!verification.ok) {
      setErreurs(verification.erreurs)
      notifier('erreur', 'Certains champs sont à corriger.')
      return
    }
    setEnvoi(true)
    const resultat = await enregistrerObjectif(exigerSupabase(), verification.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      notifier('erreur', `L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    const suivants = [...objectifs.filter((o) => o.annee !== annee), resultat.donnees].sort(
      (a, b) => a.annee - b.annee,
    )
    setLecture({ phase: 'pret', objectifs: suivants })
    setBrouillon(brouillonObjectif(resultat.donnees, null))
    setErreurs({})
    notifier('succes', `Objectifs ${annee} enregistrés`)
  }

  function annuler() {
    setBrouillon(reference)
    setErreurs({})
  }

  const champ = (
    nom: ChampBrouillon,
    libelle: string,
    options: { decimal?: boolean; aide?: string } = {},
  ) => (
    <ChampSaisie
      libelle={libelle}
      inputMode={options.decimal === true ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={brouillon[nom]}
      aide={options.aide}
      erreur={erreurs[nom]}
      onChange={(evenement) => changer(nom, evenement.target.value)}
    />
  )

  const lus = lireTauxReels(reels, brouillon)
  const saisis = parametresDuBrouillon(brouillon)?.taux

  return (
    <Page
      titre="Objectifs"
      large
      enTete={
        <EnTetePage
          titre={`Objectifs ${annee}`}
          sousTitre="Saisissez les honoraires visés : le CRM remonte le pipeline jusqu'à l'effort de chaque semaine."
          autresActions={
            lecture.phase === 'pret' ? (
              <MenuFiltre
                libelle="Année"
                options={anneesProposees(anneeCourante, objectifs).map((a) => ({
                  valeur: String(a),
                  libelle: String(a),
                }))}
                valeur={String(annee)}
                onChange={(valeur) => {
                  if (valeur === '') return
                  if (modifications > 0) {
                    notifier(
                      'erreur',
                      'Enregistrez ou annulez vos changements pour passer à une autre année.',
                    )
                    return
                  }
                  choisirAnnee(valeur)
                }}
              />
            ) : undefined
          }
          action={
            lecture.phase === 'pret' ? (
              <span className="hidden lg:inline-flex">
                <Bouton
                  variante="principal"
                  icone="succes"
                  disabled={modifications === 0 || envoi}
                  onClick={() => void enregistrer()}
                >
                  {envoi ? 'Enregistrement…' : 'Enregistrer'}
                </Bouton>
              </span>
            ) : undefined
          }
        />
      }
    >
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les objectifs n'ont pas pu être lus. {lecture.message}</Message>
      ) : lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : (
        <>
          {modifications > 0 && (
            <p className="text-sm text-encre-douce">
              {barre} Enregistrez ou annulez pour passer à une autre année.{' '}
              <span className="hidden lg:inline">
                <Bouton variante="discret" onClick={annuler}>
                  Annuler les changements
                </Bouton>
              </span>
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            <Carte titre={`Objectif ${annee}`}>
              <div className="flex flex-col gap-4">
                {champ('honorairesVises', 'Honoraires visés (€)')}
                {champ('honoraireMoyen', 'Honoraire moyen par vente (€)', {
                  aide: 'Ce que vous rapporte une vente, en moyenne.',
                })}
                <h3 className="pt-2 text-sm font-semibold text-encre">Taux de transformation</h3>
                {enregistre === null && precedent === null && (
                  <p className="-mt-2 text-sm text-encre-douce">
                    Des taux de départ courants sont proposés : remplacez-les par les vôtres.
                  </p>
                )}
                {TAUX_CHAMPS.map(({ cle, champ: nom, libelle, aide }) => (
                  <div key={cle} className="flex flex-col gap-4">
                    {champ(nom, `${libelle} (%)`, { decimal: true, aide })}
                    <LigneTauxReel
                      cle={cle}
                      libelle={libelle}
                      lus={lus}
                      saisi={saisis?.[cle]}
                      onPrendre={prendre}
                    />
                  </div>
                ))}
                {lus.phrase !== null && <p className="text-xs text-encre-douce">{lus.phrase}</p>}
                {Object.keys(lus.aPrendre).length > 1 && (
                  <div>
                    <Bouton
                      variante="secondaire"
                      icone="retablir"
                      onClick={() => prendre(lus.aPrendre)}
                    >
                      Accepter mes taux réels
                    </Bouton>
                  </div>
                )}
              </div>
            </Carte>
            <div className="flex flex-col gap-4">
              <CarteChaine chaine={chaine} etapes={etapes} />
              <Carte titre="Effort chaque semaine">
                <div className="flex flex-col gap-4">
                  {champ('effortAppels', 'Appels de prospection')}
                  {champ('effortPortes', 'Portes frappées')}
                  {champ('effortContacts', 'Nouveaux contacts', {
                    aide: aideEffort(effortCalcule?.contacts, chaine?.contacts.semaine),
                  })}
                  {champ('effortEstimations', 'Estimations', {
                    aide: aideEffort(effortCalcule?.estimations, chaine?.estimations.semaine),
                  })}
                  <p className="text-xs text-encre-douce">
                    Laissé vide, un champ reprend le chiffre du calcul.
                  </p>
                </div>
              </Carte>
            </div>
          </div>
          {barre !== null && (
            <div className="lg:hidden">
              <BarreEnregistrement
                texte={barre}
                envoi={envoi}
                onAnnuler={annuler}
                onEnregistrer={() => void enregistrer()}
              />
            </div>
          )}
          <ConfirmationDepart
            actif={modifications > 0}
            explication={
              modifications === 1
                ? 'Le champ modifié sera perdu.'
                : `Les ${modifications} champs modifiés seront perdus.`
            }
          />
        </>
      )}
    </Page>
  )
}
