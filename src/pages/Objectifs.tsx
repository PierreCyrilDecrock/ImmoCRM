import { useEffect, useState } from 'react'
import BarreEnregistrement from '../components/BarreEnregistrement'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChampSaisie from '../components/ChampSaisie'
import ChoixSegmente from '../components/ChoixSegmente'
import ConfirmationDepart from '../components/ConfirmationDepart'
import EtatChargement from '../components/EtatChargement'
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
                    {formaterNombre(chaine[cle].an)}
                  </td>
                  <td className="px-1 py-2.5 text-right text-encre tabular-nums">
                    {formaterVolume(chaine[cle].mois)}
                  </td>
                  <td className="px-1 py-2.5 text-right font-semibold text-encre tabular-nums">
                    {formaterVolume(chaine[cle].semaine)}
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

/**
 * Les taux réels des douze derniers mois, face aux taux saisis : chaque taux se prend d'un
 * geste, ou les trois à la fois. Rien ne change sans vous, et rien n'est enregistré avant la
 * barre d'enregistrement.
 */
function TauxReels({
  lecture,
  brouillon,
  onPrendre,
}: {
  lecture: LectureReels
  brouillon: Brouillon
  onPrendre: (valeurs: Partial<Record<CleTaux, number>>) => void
}) {
  if (lecture.phase === 'chargement') return null
  if (lecture.phase === 'erreur') {
    return (
      <p className="text-sm text-encre-douce">
        Vos taux réels n'ont pas pu être lus. {lecture.message}
      </p>
    )
  }
  const donnees = lecture.donnees
  const aujourdhui = dateDuJour()
  if (!tauxReelsDisponibles(donnees.premiereDonnee, aujourdhui)) {
    const jour = jourDesTauxReels(donnees.premiereDonnee)
    return (
      <p className="text-sm text-encre-douce">
        {jour === null
          ? 'Vos taux réels vous seront proposés après trois mois de données.'
          : `Vos taux réels vous seront proposés à partir du ${formaterDate(jour)}, après trois mois de données.`}
      </p>
    )
  }
  const reels = tauxReels(donnees)
  const saisis = parametresDuBrouillon(brouillon)?.taux
  const aPrendre: Partial<Record<CleTaux, number>> = {}
  for (const { cle } of TAUX) {
    const reel = reels[cle]
    if (reel !== null && reel !== saisis?.[cle]) aPrendre[cle] = reel
  }
  return (
    <section aria-labelledby="titre-taux-reels" className="flex flex-col gap-3">
      <div>
        <h3 id="titre-taux-reels" className="text-sm font-semibold text-encre">
          Vos taux réels
        </h3>
        <p className="text-sm text-encre-douce">
          Du {formaterDate(donnees.debut)} au {formaterDate(donnees.fin)} :{' '}
          {accorder(donnees.contacts, 'nouveau contact', 'nouveaux contacts')},{' '}
          {accorder(donnees.estimations, 'estimation')},{' '}
          {accorder(donnees.mandats, 'mandat signé', 'mandats signés')},{' '}
          {accorder(donnees.ventes, 'vente')} (offre acceptée, hors ventes annulées).
        </p>
      </div>
      <ul className="divide-y divide-bord rounded-xl ring-1 ring-bord">
        {TAUX.map(({ cle, libelle }) => {
          const reel = reels[cle]
          const saisi = saisis?.[cle]
          return (
            <li key={cle} className="flex items-center gap-3 py-1.5 pr-1.5 pl-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-encre">{libelle}</p>
                <p className="text-sm text-encre-douce tabular-nums">
                  {reel === null
                    ? 'Réel : pas encore assez de données'
                    : `Réel ${formaterTaux(reel)}${saisi === undefined ? '' : ` · saisi ${formaterTaux(saisi)} · ${phraseEcart(saisi, reel)}`}`}
                </p>
              </div>
              {aPrendre[cle] !== undefined && (
                <Bouton
                  variante="discret"
                  aria-label={`Prendre le taux réel ${libelle}`}
                  onClick={() => onPrendre({ [cle]: aPrendre[cle] })}
                >
                  Prendre
                </Bouton>
              )}
            </li>
          )
        })}
      </ul>
      {Object.keys(aPrendre).length > 1 && (
        <div>
          <Bouton variante="secondaire" icone="retablir" onClick={() => onPrendre(aPrendre)}>
            Prendre mes taux réels
          </Bouton>
        </div>
      )}
    </section>
  )
}

/**
 * Écran Objectifs (étape 3.1) : l'objectif annuel d'honoraires remonte le pipeline jusqu'au
 * nombre de nouveaux contacts par semaine. La chaîne se recalcule à chaque frappe ; une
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

  return (
    <Page titre="Objectifs" retour={{ vers: '/plus', libelle: 'Plus' }}>
      {lecture.phase === 'erreur' ? (
        <Message genre="erreur">Les objectifs n'ont pas pu être lus. {lecture.message}</Message>
      ) : lecture.phase === 'chargement' ? (
        <EtatChargement />
      ) : (
        <>
          <ChoixSegmente
            libelle="Année"
            options={anneesProposees(anneeCourante, objectifs).map((a) => ({
              valeur: String(a),
              libelle: String(a),
            }))}
            valeur={String(annee)}
            onChange={choisirAnnee}
            desactive={modifications > 0}
          />
          {modifications > 0 && (
            <p className="-mt-2 text-sm text-encre-douce">
              Enregistrez ou annulez vos changements pour passer à une autre année.
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <div className="flex flex-col gap-4">
              <Carte titre={`Objectif ${annee}`}>
                <div className="flex flex-col gap-4">
                  {champ('honorairesVises', "Honoraires visés sur l'année (€)")}
                  {champ('honoraireMoyen', 'Honoraire moyen par vente (€)', {
                    aide: 'Ce que vous rapporte une vente, en moyenne.',
                  })}
                </div>
              </Carte>
              <Carte titre="Taux de transformation">
                <div className="flex flex-col gap-4">
                  {enregistre === null && precedent === null && (
                    <p className="text-sm text-encre-douce">
                      Des taux de départ courants sont proposés : remplacez-les par les vôtres.
                    </p>
                  )}
                  {champ('contactsEstimations', 'Contacts → estimations (%)', {
                    decimal: true,
                    aide: 'Sur 100 nouveaux contacts, combien mènent à une estimation.',
                  })}
                  {champ('estimationsMandats', 'Estimations → mandats (%)', {
                    decimal: true,
                    aide: 'Sur 100 estimations, combien mènent à un mandat.',
                  })}
                  {champ('mandatsVentes', 'Mandats → ventes (%)', {
                    decimal: true,
                    aide: 'Sur 100 mandats, combien se vendent.',
                  })}
                  <TauxReels lecture={reels} brouillon={brouillon} onPrendre={prendre} />
                </div>
              </Carte>
            </div>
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
                </div>
              </Carte>
            </div>
          </div>
          {barre !== null && (
            <BarreEnregistrement
              texte={barre}
              envoi={envoi}
              onAnnuler={annuler}
              onEnregistrer={() => void enregistrer()}
            />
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
