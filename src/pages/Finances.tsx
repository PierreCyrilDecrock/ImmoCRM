import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import EtatVide from '../components/EtatVide'
import Icone from '../components/Icone'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuFiltre from '../components/MenuFiltre'
import Message from '../components/Message'
import OngletsPage from '../components/OngletsPage'
import Page from '../components/Page'
import SuiteLocale from '../components/SuiteLocale'
import Tuile from '../components/Tuile'
import {
  commissionsDeLAnnee,
  commissionsParMois,
  nomMois,
  totauxCommissions,
  type Commission,
} from '../features/finances/commissions'
import {
  libelleCategorie,
  listerDepenses,
  premiereDepense,
  type Depense,
} from '../features/finances/depenses'
import {
  ecartDesCommissions,
  ecartSigne,
  moisDuTableau,
  partsCategories,
  ventesSansMontant,
} from '../features/finances/ecran-finances'
import { nomFichierTableur, tableurAnnee } from '../features/finances/export-tableur'
import FenetreDepense from '../features/finances/FenetreDepense'
import FenetreTrajet from '../features/finances/FenetreTrajet'
import {
  formaterCentimes,
  formaterKilometres,
  sommeKilometres,
} from '../features/finances/montants'
import { synthese } from '../features/finances/synthese'
import { listerTrajets, premierTrajet, type Trajet } from '../features/finances/trajets'
import { useCreationDeLaPage } from '../features/saisie/creation-page'
import {
  lienDossier,
  lireDossiers,
  titreDossier,
  type Dossier,
} from '../features/tableau-de-bord/pilotage'
import { anneeDemandee, anneesProposees } from '../lib/annees'
import { dateDuJour, formaterDate, formaterDateCourte } from '../lib/dates'
import { accorder, formaterPrix } from '../lib/nombres'
import { useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'
import { telechargerTableur } from '../lib/telechargement'

type Vue = 'synthese' | 'commissions' | 'frais' | 'kilometres'

const VUES: readonly { valeur: Vue; libelle: string }[] = [
  { valeur: 'synthese', libelle: 'Synthèse' },
  { valeur: 'commissions', libelle: 'Commissions' },
  { valeur: 'frais', libelle: 'Frais' },
  { valeur: 'kilometres', libelle: 'Trajets' },
]

/** Lignes ajoutées à chaque « Afficher les suivants » (frais, trajets). */
const PAR_PAGE = 20

type Donnees = { dossiers: Dossier[]; depenses: Depense[]; trajets: Trajet[] }

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; annee: number; donnees: Donnees }

type Fenetre = { genre: 'depense'; depense?: Depense } | { genre: 'trajet'; trajet?: Trajet } | null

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
      : `Encaissé ${formaterPrix(encaisse)} le ${formaterDateCourte(encaisseLe)}${ecart === null || ecart === 0 ? '' : ` (écart ${ecartSigne(ecart, formaterPrix)})`}`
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

/** Une catégorie de frais : son nom, une barre à sa part de l'année, son montant. */
function LigneCategorie({
  libelle,
  montant,
  part,
}: {
  libelle: string
  montant: number
  part: number
}) {
  return (
    <li className="flex min-h-11 items-center gap-3 text-sm">
      <span className="w-28 shrink-0 text-encre">{libelle}</span>
      <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-creux">
        <span
          className="barre-pousse block h-full rounded-full bg-accent"
          style={{ width: `${part}%` }}
        />
      </span>
      <span className="sr-only">{part} % des frais :</span>
      <span className="w-24 shrink-0 text-right font-semibold text-encre tabular-nums">
        {formaterCentimes(montant)}
      </span>
    </li>
  )
}

/** Une ligne de la liste des commissions, du résumé : nom, valeur. */
function LigneChiffre({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-bord last:border-b-0">
      <dt className="text-sm text-encre-douce">{libelle}</dt>
      <dd className="text-right text-sm font-semibold text-encre tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * Commissions et frais (étape 4.4, nouvelle mise en page à l'étape H.16, maquette m01) : ce
 * qui est encaissé et ce qui est dépensé, par mois et sur l'année, avec l'export pour le
 * comptable. Une aide, pas une comptabilité : la facturation reste hors du CRM. Quatre
 * onglets (adresse `?vue=`), une année (`?annee=`).
 */
export default function Finances() {
  const aujourdhui = dateDuJour()
  const anneeEnCours = Number(aujourdhui.slice(0, 4))
  const ecran = useTailleEcran()
  const [parametres, setParametres] = useSearchParams()
  const annee = anneeDemandee(parametres.get('annee'), anneeEnCours, 1)
  // Les jours de la plus ancienne dépense et du plus ancien trajet : ils ouvrent la liste des années.
  const [premiers, setPremiers] = useState<(string | null)[]>([])
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre>(null)
  const [fraisMontres, setFraisMontres] = useState(PAR_PAGE)
  const [trajetsMontres, setTrajetsMontres] = useState(PAR_PAGE)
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

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([premiereDepense(client), premierTrajet(client)]).then((resultats) => {
      // En cas d'échec, la liste garde les années proches : l'erreur se voit déjà à l'écran.
      if (actif) setPremiers(resultats.map((r) => (r.ok ? r.donnees : null)))
    })
    return () => {
      actif = false
    }
  }, [version])

  function changerAnnee(valeur: string) {
    setFraisMontres(PAR_PAGE)
    setTrajetsMontres(PAR_PAGE)
    setParametres(
      (actuels) => {
        const suivants = new URLSearchParams(actuels)
        suivants.set('annee', valeur)
        return suivants
      },
      { replace: true },
    )
  }

  const pret = lecture.phase === 'pret' && lecture.annee === annee ? lecture.donnees : null
  const calculs = useMemo(() => {
    if (pret === null) return null
    const commissions = commissionsDeLAnnee(pret.dossiers, annee, anneeEnCours)
    return {
      commissions,
      totaux: totauxCommissions(commissions),
      parMois: commissionsParMois(commissions, annee),
      synthese: synthese(annee, commissions, pret.depenses, pret.trajets),
      ecart: ecartDesCommissions(commissions),
      sansMontant: ventesSansMontant(commissions),
    }
  }, [pret, annee, anneeEnCours])

  // Les ventes comptent aussi : une commission peut précéder la première dépense saisie.
  const annees = anneesProposees(
    [
      ...premiers,
      ...(pret?.dossiers ?? []).flatMap((d) =>
        d.genre === 'vente' ? [d.encaisseLe, d.encaissementPrevuLe ?? d.finLe ?? d.prevuLe] : [],
      ),
    ],
    anneeEnCours,
    annee,
    1,
  )

  function exporter() {
    if (pret === null || calculs === null) return
    telechargerTableur(
      nomFichierTableur(annee),
      tableurAnnee(annee, calculs.commissions, pret.depenses, pret.trajets),
    )
  }

  const choixAnnee = (
    <MenuFiltre
      libelle="Année"
      options={annees.map((a) => ({ valeur: String(a), libelle: String(a) }))}
      valeur={String(annee)}
      onChange={(valeur) => {
        if (valeur !== '') changerAnnee(valeur)
      }}
    />
  )

  // Au téléphone, l'export passe dans le menu « … » (adaptation de m01).
  const telephone = ecran === 'telephone'
  const enTete = (
    <EnTetePage
      titre="Commissions et frais"
      sousTitre="Une aide, pas une comptabilité : votre comptable fait foi."
      autresActions={
        <>
          {choixAnnee}
          {!telephone && (
            <Bouton
              variante="secondaire"
              icone="document"
              disabled={pret === null}
              onClick={exporter}
              title="Exporter l’année en tableur (CSV), pour le comptable"
            >
              Export tableur (.csv)
            </Bouton>
          )}
        </>
      }
      action={
        <span className="hidden lg:inline-flex">
          <Bouton icone="ajouter" onClick={() => setFenetre({ genre: 'depense' })}>
            Nouvelle dépense
          </Bouton>
        </span>
      }
      menu={
        telephone
          ? {
              libelle: 'Autres actions',
              elements: [
                {
                  libelle: 'Export tableur (.csv)',
                  icone: 'document',
                  onChoisir: exporter,
                  desactive: pret === null,
                },
              ],
            }
          : undefined
      }
    />
  )

  function contenuSynthese(): ReactNode {
    if (pret === null || calculs === null) return null
    const { total, mois, parCategorie } = calculs.synthese
    const { totaux, ecart, sansMontant } = calculs
    const categories = partsCategories(parCategorie)
    const lignesMois = moisDuTableau(mois, aujourdhui)
    return (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tuile valeur={formaterCentimes(total.encaisse)} libelle="Encaissé" />
          <Tuile valeur={formaterCentimes(total.frais)} libelle="Frais" />
          <Tuile
            valeur={formaterCentimes(total.solde)}
            libelle="Encaissé moins frais"
            etat={total.solde > 0 ? 'fait' : 'neutre'}
            detail="Avant charges et impôt"
          />
          <Tuile valeur={formaterKilometres(total.kilometres)} libelle="Kilomètres" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <Carte titre="Commissions">
            <dl>
              <LigneChiffre libelle="Prévu">{formaterPrix(totaux.prevu)}</LigneChiffre>
              <LigneChiffre libelle="Encaissé">{formaterPrix(totaux.encaisse)}</LigneChiffre>
              <LigneChiffre libelle="Reste à encaisser">{formaterPrix(totaux.reste)}</LigneChiffre>
              <LigneChiffre libelle="Écart">
                {ecart === null ? (
                  formaterPrix(0)
                ) : (
                  <span className="text-alerte">
                    {ecartSigne(ecart.montant, formaterPrix)} {ecart.ou}
                  </span>
                )}
              </LigneChiffre>
            </dl>
            {sansMontant > 0 && (
              <p className="mt-3 text-sm text-encre-douce">
                « Honoraires à préciser » : {accorder(sansMontant, 'vente')} sans montant prévu.
              </p>
            )}
          </Carte>
          <Carte titre="Frais par catégorie">
            {categories.length === 0 ? (
              <p className="text-sm text-encre-douce">Aucune dépense notée en {annee}.</p>
            ) : (
              <ul className="flex flex-col">
                {categories.map((c) => (
                  <LigneCategorie
                    key={c.categorie}
                    libelle={c.libelle}
                    montant={c.montant}
                    part={c.part}
                  />
                ))}
              </ul>
            )}
          </Carte>
        </div>
        <Carte titre="Par mois">
          {lignesMois.length === 0 ? (
            <p className="text-sm text-encre-douce">L’année {annee} n’a pas commencé.</p>
          ) : (
            <TableauMois
              entetes={['Mois', 'Encaissé', 'Frais', 'Kilomètres']}
              lignes={lignesMois.map((m) => ({
                cle: m.mois,
                cellules: [
                  nomMois(m.mois),
                  formaterCentimes(m.encaisse),
                  formaterCentimes(m.frais),
                  formaterKilometres(m.kilometres),
                ],
              }))}
              total={[
                'Année',
                formaterCentimes(total.encaisse),
                formaterCentimes(total.frais),
                formaterKilometres(total.kilometres),
              ]}
            />
          )}
        </Carte>
        <p className="text-sm text-encre-douce">
          L’encaissé vient des ventes dont les honoraires sont notés encaissés (fiche de la vente, «
          Honoraires encaissés »). Les kilomètres ne sont pas convertis en euros : le barème est
          l’affaire de votre comptable.
        </p>
      </>
    )
  }

  function contenuCommissions(): ReactNode {
    if (calculs === null) return null
    const { totaux, parMois, commissions, ecart } = calculs
    return (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tuile valeur={formaterPrix(totaux.prevu)} libelle="Prévu" detail="Votre part" />
          <Tuile valeur={formaterPrix(totaux.encaisse)} libelle="Encaissé" />
          <Tuile valeur={formaterPrix(totaux.reste)} libelle="Reste à encaisser" />
          <Tuile
            valeur={ecartSigne(totaux.ecart, formaterPrix)}
            libelle="Écart"
            etat={totaux.ecart === 0 ? 'neutre' : 'surveiller'}
            detail={ecart === null ? 'Encaissé moins prévu' : ecart.ou}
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
        <Carte titre="Prévu et encaissé, mois par mois">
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
      </>
    )
  }

  function contenuFrais(): ReactNode {
    if (pret === null) return null
    const total = pret.depenses.reduce((s, d) => s + d.montant, 0)
    const avecTicket = pret.depenses.filter((d) => d.justificatif !== null).length
    return (
      <>
        <p className="text-base text-encre">
          <span className="font-semibold tabular-nums">{formaterCentimes(total)}</span> en {annee},{' '}
          {accorder(pret.depenses.length, 'dépense')}
          {pret.depenses.length > 0 && (
            <span className="text-encre-douce">
              {' '}
              · {accorder(avecTicket, 'ticket photographié', 'tickets photographiés')}
            </span>
          )}
        </p>
        {pret.depenses.length === 0 ? (
          <EtatVide titre={`Aucune dépense en ${annee}`} icone="euro">
            « Nouvelle dépense » (ou le « + ») l’enregistre en quelques secondes, photo du ticket
            comprise.
          </EtatVide>
        ) : (
          <>
            <Carte>
              <Liste>
                {pret.depenses.slice(0, fraisMontres).map((depense) => (
                  <LigneListe
                    key={depense.id}
                    icone="euro"
                    titre={`${formaterCentimes(depense.montant)} · ${libelleCategorie(depense.categorie)}`}
                    finTitre={
                      depense.justificatif === null ? undefined : (
                        <span className="inline-flex items-center gap-1 text-sm text-encre-douce">
                          <Icone nom="photo" className="size-4" />
                          <span className="sr-only">Ticket joint</span>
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
            </Carte>
            <SuiteLocale
              montrees={fraisMontres}
              total={pret.depenses.length}
              taille={PAR_PAGE}
              feminin
              onPlus={() => setFraisMontres((n) => n + PAR_PAGE)}
            />
          </>
        )}
      </>
    )
  }

  function contenuTrajets(): ReactNode {
    if (pret === null || calculs === null) return null
    const total = sommeKilometres(pret.trajets.map((t) => t.distance))
    const mois = moisDuTableau(calculs.synthese.mois, aujourdhui).filter((m) => m.kilometres > 0)
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-base text-encre">
            <span className="font-semibold tabular-nums">{formaterKilometres(total)}</span> en{' '}
            {annee}, {accorder(pret.trajets.length, 'trajet')}
          </p>
          <Bouton
            variante="secondaire"
            icone="ajouter"
            onClick={() => setFenetre({ genre: 'trajet' })}
          >
            Nouveau trajet
          </Bouton>
        </div>
        {pret.trajets.length === 0 ? (
          <EtatVide titre={`Aucun trajet en ${annee}`} icone="trajet">
            Notez chaque déplacement professionnel : date, motif et distance d’un aller, doublée
            pour le retour. Un rendez-vous du jour se choisit en un geste.
          </EtatVide>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              <Carte>
                <Liste>
                  {pret.trajets.slice(0, trajetsMontres).map((trajet) => (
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
              </Carte>
              <SuiteLocale
                montrees={trajetsMontres}
                total={pret.trajets.length}
                taille={PAR_PAGE}
                onPlus={() => setTrajetsMontres((n) => n + PAR_PAGE)}
              />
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
          </div>
        )}
      </>
    )
  }

  const compteurs: Record<Vue, number | null | undefined> = {
    synthese: undefined,
    commissions: calculs?.commissions.length ?? null,
    frais: pret?.depenses.length ?? null,
    kilometres: pret?.trajets.length ?? null,
  }

  const contenu = (
    <OngletsPage
      libelle="Commissions et frais"
      parametre="vue"
      defaut="synthese"
      id="finances-onglet"
      options={VUES.map((v) => ({ ...v, compteur: compteurs[v.valeur] }))}
    >
      {(vue) => {
        if (lecture.phase === 'erreur') {
          return (
            <Message genre="erreur">Les chiffres n’ont pas pu être lus. {lecture.message}</Message>
          )
        }
        if (pret === null || calculs === null) {
          return <EtatChargement libelle="Lecture des commissions et des frais…" />
        }
        if (vue === 'synthese') return contenuSynthese()
        if (vue === 'commissions') return contenuCommissions()
        if (vue === 'frais') return contenuFrais()
        return contenuTrajets()
      }}
    </OngletsPage>
  )

  return (
    <Page titre="Commissions et frais" large enTete={enTete}>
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
