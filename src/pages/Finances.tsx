import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import ChoixSegmente from '../components/ChoixSegmente'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Icone from '../components/Icone'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import Page from '../components/Page'
import {
  commissionsDeLAnnee,
  commissionsParMois,
  nomMois,
  totauxCommissions,
  type Commission,
} from '../features/finances/commissions'
import { libelleCategorie, listerDepenses, type Depense } from '../features/finances/depenses'
import { nomFichierTableur, tableurAnnee } from '../features/finances/export-tableur'
import FenetreDepense from '../features/finances/FenetreDepense'
import FenetreTrajet from '../features/finances/FenetreTrajet'
import {
  formaterCentimes,
  formaterKilometres,
  sommeKilometres,
} from '../features/finances/montants'
import { synthese } from '../features/finances/synthese'
import { listerTrajets, type Trajet } from '../features/finances/trajets'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import {
  lienDossier,
  lireDossiers,
  titreDossier,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { dateDuJour, formaterDate, formaterDateCourte } from '../lib/dates'
import { accorder, formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'
import { telechargerTableur } from '../lib/telechargement'

type Vue = 'synthese' | 'commissions' | 'frais' | 'kilometres'

const VUES: readonly { valeur: Vue; libelle: string }[] = [
  { valeur: 'synthese', libelle: 'Synthèse' },
  { valeur: 'commissions', libelle: 'Commissions' },
  { valeur: 'frais', libelle: 'Frais' },
  { valeur: 'kilometres', libelle: 'Trajets' },
]

function lireVue(texte: string | null): Vue {
  return VUES.find((vue) => vue.valeur === texte)?.valeur ?? 'synthese'
}

type Donnees = { dossiers: Dossier[]; depenses: Depense[]; trajets: Trajet[] }

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annee: number; donnees: Donnees }

type Fenetre = { genre: 'depense'; depense?: Depense } | { genre: 'trajet'; trajet?: Trajet } | null

/** Un écart signé : « +500 € », « −500 € », « 0 € ». */
function ecartEnEuros(euros: number): string {
  if (euros === 0) return formaterPrix(0)
  return `${euros > 0 ? '+' : '−'}${formaterPrix(Math.abs(euros))}`
}

/** Un chiffre clé : son nom, sa valeur, une précision. */
function Chiffre({
  libelle,
  valeur,
  detail,
}: {
  libelle: string
  valeur: string
  detail?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-surface p-4 ring-1 ring-bord">
      <p className="text-sm font-medium text-encre-douce">{libelle}</p>
      <p className="text-2xl font-bold tracking-tight text-encre tabular-nums">{valeur}</p>
      {detail !== undefined && <p className="text-sm text-encre-douce">{detail}</p>}
    </div>
  )
}

/** Un tableau simple, mois par mois : défile de côté sur un téléphone étroit. */
function TableauMois({
  entetes,
  lignes,
  total,
}: {
  entetes: readonly string[]
  lignes: readonly { cle: string; cellules: readonly ReactNode[] }[]
  total?: readonly ReactNode[]
}) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-bord text-encre-douce">
            {entetes.map((entete, rang) => (
              <th
                key={entete}
                scope="col"
                className={`py-2 font-medium ${rang === 0 ? 'pr-2' : 'px-1 text-right'}`}
              >
                {entete}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-bord">
          {lignes.map((ligne) => (
            <tr key={ligne.cle}>
              {ligne.cellules.map((cellule, rang) =>
                rang === 0 ? (
                  <th
                    key={rang}
                    scope="row"
                    className="py-2 pr-2 font-medium whitespace-nowrap text-encre"
                  >
                    {cellule}
                  </th>
                ) : (
                  <td
                    key={rang}
                    className="px-1 py-2 text-right whitespace-nowrap text-encre tabular-nums"
                  >
                    {cellule}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
        {total !== undefined && (
          <tfoot>
            <tr className="border-t border-bord-fort/60 font-semibold">
              {total.map((cellule, rang) =>
                rang === 0 ? (
                  <th key={rang} scope="row" className="py-2 pr-2 text-encre">
                    {cellule}
                  </th>
                ) : (
                  <td
                    key={rang}
                    className="px-1 py-2 text-right whitespace-nowrap text-encre tabular-nums"
                  >
                    {cellule}
                  </td>
                ),
              )}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Une ligne de commission : le bien, ce qui est prévu, ce qui est encaissé, l'écart. */
function LigneCommission({ commission }: { commission: Commission }) {
  const { vente, prevu, prevuLe, encaisse, encaisseLe, ecart } = commission
  const prevuTexte =
    prevu === null
      ? 'Honoraires à préciser'
      : `Prévu ${formaterPrix(prevu)}${prevuLe === null ? ', date à préciser' : ` le ${formaterDateCourte(prevuLe)}`}`
  const encaisseTexte =
    encaisseLe === null || encaisse === null
      ? 'Pas encore encaissé'
      : `Encaissé ${formaterPrix(encaisse)} le ${formaterDateCourte(encaisseLe)}${ecart === null || ecart === 0 ? '' : ` (écart ${ecartEnEuros(ecart)})`}`
  const titre = titreDossier(vente)
  return (
    <LigneListe
      icone={encaisseLe === null ? 'horloge' : 'succes'}
      titre={titre}
      titreSurDeuxLignes
      titreFiche={titre}
      detail={vente.personne === null ? prevuTexte : `${vente.personne} · ${prevuTexte}`}
      detailSurDeuxLignes
      sousDetail={encaisseTexte}
      vers={lienDossier(vente) ?? undefined}
    />
  )
}

/**
 * Commissions et frais (étape 4.4) : ce qui est encaissé et ce qui est dépensé, par mois et
 * sur l'année, avec l'export pour le comptable. Une aide, pas une comptabilité : la
 * facturation reste hors du CRM. Quatre vues (adresse `?vue=`), une année (`?annee=`).
 */
export default function Finances() {
  const aujourdhui = dateDuJour()
  const anneeEnCours = Number(aujourdhui.slice(0, 4))
  const [parametres, setParametres] = useSearchParams()
  const vue = lireVue(parametres.get('vue'))
  const anneeLue = Number(parametres.get('annee'))
  const annees = [anneeEnCours - 1, anneeEnCours, anneeEnCours + 1]
  const annee = annees.includes(anneeLue) ? anneeLue : anneeEnCours
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre>(null)
  const relire = useCallback(() => setVersion((v) => v + 1), [])

  // Sur cette page, le « + » ouvre directement une nouvelle dépense.
  useCreationDeLaPage('depense')

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireDossiers(client, aujourdhui),
      listerDepenses(client, annee),
      listerTrajets(client, annee),
    ]).then(([dossiers, depenses, trajets]) => {
      if (!actif) return
      const echec = [dossiers, depenses, trajets].find((resultat) => !resultat.ok)
      if (echec !== undefined && !echec.ok) {
        setLecture({ phase: 'erreur', message: echec.erreur.message })
        return
      }
      if (!dossiers.ok || !depenses.ok || !trajets.ok) return
      setLecture({
        phase: 'pret',
        annee,
        donnees: {
          dossiers: dossiers.donnees,
          depenses: depenses.donnees,
          trajets: trajets.donnees,
        },
      })
    })
    return () => {
      actif = false
    }
  }, [annee, aujourdhui, version])

  const changerParametre = (cle: string, valeur: string) =>
    setParametres(
      (actuels) => {
        const suivants = new URLSearchParams(actuels)
        suivants.set(cle, valeur)
        return suivants
      },
      { replace: true },
    )

  const pret = lecture.phase === 'pret' && lecture.annee === annee ? lecture.donnees : null
  const calculs = useMemo(() => {
    if (pret === null) return null
    const commissions = commissionsDeLAnnee(pret.dossiers, annee, anneeEnCours)
    return {
      commissions,
      totaux: totauxCommissions(commissions),
      parMois: commissionsParMois(commissions, annee),
      synthese: synthese(annee, commissions, pret.depenses, pret.trajets),
    }
  }, [pret, annee, anneeEnCours])

  function exporter() {
    if (pret === null || calculs === null) return
    telechargerTableur(
      nomFichierTableur(annee),
      tableurAnnee(annee, calculs.commissions, pret.depenses, pret.trajets),
    )
  }

  const enTete = (
    <div className="flex flex-col gap-4">
      <Message genre="info">
        Une aide, pas une comptabilité : sans TVA, charges ni impôt. Votre comptable fait foi.
      </Message>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <ChoixSegmente
          libelle="Année"
          options={annees.map((a) => ({ valeur: String(a), libelle: String(a) }))}
          valeur={String(annee)}
          onChange={(valeur) => changerParametre('annee', valeur)}
        />
        <Bouton
          variante="secondaire"
          icone="document"
          disabled={pret === null}
          onClick={exporter}
          title="Exporter l’année en tableur (CSV), pour le comptable"
        >
          Export tableur
        </Bouton>
      </div>
      <Onglets
        libelle="Vue"
        forme="soulignee"
        options={VUES}
        valeur={vue}
        onChange={(valeur) => changerParametre('vue', valeur)}
      />
    </div>
  )

  let contenu: ReactNode
  if (lecture.phase === 'erreur') {
    contenu = (
      <Message genre="erreur">Les chiffres n’ont pas pu être lus. {lecture.message}</Message>
    )
  } else if (pret === null || calculs === null) {
    contenu = <EtatChargement libelle="Lecture des commissions et des frais…" />
  } else if (vue === 'synthese') {
    const { total, mois, parCategorie } = calculs.synthese
    contenu = (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Chiffre libelle="Encaissé" valeur={formaterCentimes(total.encaisse)} />
          <Chiffre libelle="Frais" valeur={formaterCentimes(total.frais)} />
          <Chiffre
            libelle="Encaissé moins frais"
            valeur={formaterCentimes(total.solde)}
            detail="Avant charges et impôt"
          />
          <Chiffre libelle="Kilomètres" valeur={formaterKilometres(total.kilometres)} />
        </div>
        <Carte titre={`Mois par mois, ${annee}`}>
          <TableauMois
            entetes={['Mois', 'Encaissé', 'Frais', 'Reste', 'Km']}
            lignes={mois.map((m) => ({
              cle: m.mois,
              cellules: [
                nomMois(m.mois),
                formaterCentimes(m.encaisse),
                formaterCentimes(m.frais),
                formaterCentimes(m.solde),
                formaterKilometres(m.kilometres),
              ],
            }))}
            total={[
              'Année',
              formaterCentimes(total.encaisse),
              formaterCentimes(total.frais),
              formaterCentimes(total.solde),
              formaterKilometres(total.kilometres),
            ]}
          />
        </Carte>
        <Carte titre="Frais par catégorie">
          <dl className="divide-y divide-bord">
            {parCategorie.map((c) => (
              <div key={c.categorie} className="flex min-h-11 items-center justify-between gap-3">
                <dt className="text-sm text-encre">{c.libelle}</dt>
                <dd className="text-sm font-medium text-encre tabular-nums">
                  {formaterCentimes(c.montant)}
                </dd>
              </div>
            ))}
          </dl>
        </Carte>
        <p className="text-sm text-encre-douce">
          L’encaissé vient des ventes dont les honoraires sont notés encaissés (fiche de la vente, «
          Honoraires encaissés »). Les kilomètres ne sont pas convertis en euros : le barème est
          l’affaire de votre comptable.
        </p>
      </div>
    )
  } else if (vue === 'commissions') {
    const { totaux, parMois, commissions } = calculs
    contenu = (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Chiffre libelle="Prévu" valeur={formaterPrix(totaux.prevu)} detail="Votre part" />
          <Chiffre libelle="Encaissé" valeur={formaterPrix(totaux.encaisse)} />
          <Chiffre libelle="Reste à encaisser" valeur={formaterPrix(totaux.reste)} />
          <Chiffre
            libelle="Écart"
            valeur={ecartEnEuros(totaux.ecart)}
            detail="Encaissé moins prévu, ventes encaissées"
          />
        </div>
        {totaux.sansMontant > 0 && (
          <p className="text-sm text-alerte">
            {accorder(totaux.sansMontant, 'vente')} sans honoraires saisis : complétez-les dans la
            fiche de la vente (« Modifier »).
          </p>
        )}
        <Carte titre="Ventes">
          {commissions.length === 0 ? (
            <EtatVide titre={`Aucune commission en ${annee}`} icone="euro">
              Les ventes apparaissent ici dès l’offre acceptée, à la date d’encaissement prévue.
            </EtatVide>
          ) : (
            <Liste>
              {commissions.map((commission) => (
                <LigneCommission
                  key={commission.vente.id ?? titreDossier(commission.vente)}
                  commission={commission}
                />
              ))}
            </Liste>
          )}
        </Carte>
        <Carte titre={`Prévu et encaissé, mois par mois`}>
          <TableauMois
            entetes={['Mois', 'Prévu', 'Encaissé']}
            lignes={parMois.map((m) => ({
              cle: m.mois,
              cellules: [nomMois(m.mois), formaterPrix(m.prevu), formaterPrix(m.encaisse)],
            }))}
            total={['Année', formaterPrix(totaux.prevu), formaterPrix(totaux.encaisse)]}
          />
          <p className="mt-2 text-sm text-encre-douce">
            Une vente compte dans le « prévu » du mois de son encaissement prévu, et dans l’«
            encaissé » du mois où il a eu lieu.
          </p>
        </Carte>
      </div>
    )
  } else if (vue === 'frais') {
    const total = pret.depenses.reduce((s, d) => s + d.montant, 0)
    contenu = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-encre">
            <span className="font-semibold tabular-nums">{formaterCentimes(total)}</span> en {annee}
            , {accorder(pret.depenses.length, 'dépense')}
          </p>
          <Bouton icone="ajouter" onClick={() => setFenetre({ genre: 'depense' })}>
            Nouvelle dépense
          </Bouton>
        </div>
        {pret.depenses.length === 0 ? (
          <EtatVide titre={`Aucune dépense en ${annee}`} icone="euro">
            Le bouton « + » enregistre une dépense en quelques secondes, photo du ticket comprise.
          </EtatVide>
        ) : (
          <Liste>
            {pret.depenses.map((depense) => (
              <LigneListe
                key={depense.id}
                icone="euro"
                titre={`${formaterCentimes(depense.montant)} · ${libelleCategorie(depense.categorie)}`}
                finTitre={
                  depense.justificatif === null ? undefined : (
                    <span className="inline-flex items-center gap-1 text-sm text-encre-douce">
                      <Icone nom="photo" className="size-4" />
                      <span className="sr-only">Justificatif joint</span>
                    </span>
                  )
                }
                detail={
                  depense.note === ''
                    ? formaterDate(depense.depense_le)
                    : `${formaterDate(depense.depense_le)} · ${depense.note}`
                }
                onAction={() => setFenetre({ genre: 'depense', depense })}
              />
            ))}
          </Liste>
        )}
      </div>
    )
  } else {
    const total = sommeKilometres(pret.trajets.map((t) => t.distance))
    const mois = calculs.synthese.mois.filter((m) => m.kilometres > 0)
    contenu = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-encre">
            <span className="font-semibold tabular-nums">{formaterKilometres(total)}</span> en{' '}
            {annee}, {accorder(pret.trajets.length, 'trajet')}
          </p>
          <Bouton icone="ajouter" onClick={() => setFenetre({ genre: 'trajet' })}>
            Nouveau trajet
          </Bouton>
        </div>
        {mois.length > 0 && (
          <Carte titre="Par mois">
            <TableauMois
              entetes={['Mois', 'Kilomètres']}
              lignes={mois.map((m) => ({
                cle: m.mois,
                cellules: [nomMois(m.mois), formaterKilometres(m.kilometres)],
              }))}
              total={['Année', formaterKilometres(total)]}
            />
          </Carte>
        )}
        {pret.trajets.length === 0 ? (
          <EtatVide titre={`Aucun trajet en ${annee}`} icone="trajet">
            Notez chaque déplacement professionnel : date, motif et distance. Un rendez-vous du jour
            se choisit en un geste.
          </EtatVide>
        ) : (
          <Liste>
            {pret.trajets.map((trajet) => (
              <LigneListe
                key={trajet.id}
                icone="trajet"
                titre={`${formaterKilometres(trajet.distance)} · ${trajet.motif}`}
                detail={
                  trajet.tache_id === null
                    ? formaterDate(trajet.trajet_le)
                    : `${formaterDate(trajet.trajet_le)} · lié à un rendez-vous`
                }
                onAction={() => setFenetre({ genre: 'trajet', trajet })}
              />
            ))}
          </Liste>
        )}
      </div>
    )
  }

  return (
    <Page titre="Commissions et frais" retour={{ vers: '/plus/activite', libelle: 'Mon activité' }}>
      {enTete}
      {contenu}
      {fenetre?.genre === 'depense' && (
        <FenetreDepense
          depense={fenetre.depense}
          onFermer={() => setFenetre(null)}
          onFait={relire}
        />
      )}
      {fenetre?.genre === 'trajet' && (
        <FenetreTrajet trajet={fenetre.trajet} onFermer={() => setFenetre(null)} onFait={relire} />
      )}
    </Page>
  )
}
