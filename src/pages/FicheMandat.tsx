import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import BarreEtapes from '../components/BarreEtapes'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Information from '../components/Information'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import type { ElementMenu } from '../components/MenuActions'
import Message from '../components/Message'
import Onglets from '../components/Onglets'
import { ongletDeLAdresse, parametresAvecOnglet } from '../components/onglets-page'
import Page from '../components/Page'
import { adresseBien } from '../features/biens/biens'
import { lireChecklistMandat } from '../features/checklists/checklists'
import ChecklistMiseEnVente from '../features/checklists/ChecklistMiseEnVente'
import { avancementChecklist } from '../features/checklists/regles-checklist'
import { nomComplet } from '../features/contacts/contacts'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import BandeauDiffusion from '../features/mandats/BandeauDiffusion'
import CarteCompteRenduDu from '../features/mandats/CarteCompteRenduDu'
import FenetreAvenant from '../features/mandats/FenetreAvenant'
import FenetreClotureMandat from '../features/mandats/FenetreClotureMandat'
import FenetreMandat from '../features/mandats/FenetreMandat'
import PastilleRepere from '../features/mandats/PastilleRepere'
import VisitesDuMandat from '../features/mandats/VisitesDuMandat'
import {
  compterVisitesDuMandat,
  lireBilanPeriode,
  listerComptesRendus,
  tacheCompteRendu,
  type BilanPeriode,
} from '../features/mandats/comptes-rendus'
import { lireMandatAffiche, listerAvenants, type MandatAffiche } from '../features/mandats/mandats'
import {
  datesMandat,
  dureeMandat,
  finRepoussee,
  etatAffiche,
  finRetractation,
  libelleNatureAvenant,
  manquesPourVisites,
  pastilleJoursRestants,
  phraseFinMandat,
  phraseJoursRestants,
  resumeAvenant,
  resumeHonoraires,
  titreFicheMandat,
  titreMandatFiche,
  type Avenant,
  type NatureAvenant,
} from '../features/mandats/regles-mandat'
import {
  compteRenduAFaire,
  etatCompteRendu,
  quandProchainCompteRendu,
  resumeCompteRendu,
  resumePeriode,
  type CompteRendu,
  type EtatCompteRendu,
} from '../features/mandats/suivi-vendeur'
import { frequenceCompteRendu } from '../features/automatisations/moteur'
import { lireReglages } from '../features/reglages/reglages'
import {
  ETAPES_VENDEUR,
  ancienneteFrise,
  libelleEtape,
  libelleEtatProjet,
} from '../features/projets/pipeline-vendeur'
import { useActionsTache } from '../features/taches/actions-tache'
import ReportTache from '../features/taches/ReportTache'
import type { Tache } from '../features/taches/taches'
import {
  libelleEtapeTransaction,
  phraseIssue,
  type Transaction,
} from '../features/transactions/regles-transaction'
import { listerTransactionsLiees } from '../features/transactions/transactions'
import { dateDuJour, formaterDate } from '../lib/dates'
import { useTailleEcran } from '../lib/ecran'
import { etatsEtapes, listeEnFrancais } from '../lib/etapes'
import { accorder, formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'
import { useTitreChargement } from '../lib/fiche'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      affiche: MandatAffiche
      avenants: Avenant[] | null
      /** Les ventes ouvertes sur ce mandat (la plus récente d'abord) ; `null` : non lues. */
      ventes: Transaction[] | null
      /** L'avancement de la checklist (« 3/6 » de l'onglet) ; `null` : non lu. */
      avancement: { faites: number; total: number } | null
      /** Jours entre deux comptes rendus au vendeur. */
      frequence: number
      /** Le suivi du vendeur ; `null` : il n'a pas pu être lu. */
      suivi: {
        visites: number
        comptesRendus: CompteRendu[]
        prochain: Tache | null
        /**
         * Ce que reprendra le compte rendu, lu seulement quand il est dû ou en retard (la carte
         * ambre le dit) ; `null` sinon, ou s'il n'a pas pu être lu.
         */
        bilan: BilanPeriode | null
      } | null
    }

type Fenetre =
  | { genre: 'modifier' }
  | { genre: 'avenant'; nature: NatureAvenant }
  | { genre: 'cloture' }
  | { genre: 'reporter'; tache: Tache }

/** Les onglets de la fiche (maquette b07), gardés dans l'adresse (`?onglet=contrat`). */
const ONGLETS = ['mise_en_vente', 'contrat', 'visites', 'comptes_rendus', 'avenants'] as const
type OngletMandat = (typeof ONGLETS)[number]
const LIBELLES_ONGLETS: Record<OngletMandat, string> = {
  mise_en_vente: 'Mise en vente',
  contrat: 'Le contrat',
  visites: 'Visites',
  comptes_rendus: 'Comptes rendus',
  avenants: 'Avenants',
}
const ONGLET_PAR_DEFAUT: OngletMandat = 'mise_en_vente'
const PANNEAU = 'onglets-fiche-mandat'

const RETOUR = { vers: '/biens?vue=mandats', libelle: 'Mandats' }

const TON_PROCHAIN: Record<EtatCompteRendu['genre'], string> = {
  aucun: 'text-encre',
  a_venir: 'text-encre',
  du: 'font-semibold text-alerte',
  en_retard: 'font-semibold text-danger',
}

/**
 * Fiche d'un mandat (étape 2.1 ; nouvelle interface, maquette b07, étape H.11). En-tête :
 * « Mandat exclusif n° 2026-047 », son état, puis « adresse · vendeur · signé le … · fin le … »
 * (l'adresse et le vendeur mènent à leur fiche) ; les gestes « Compte rendu au vendeur »,
 * « Prolonger… », « Avenant de prix… » et « … » (Modifier, Clôturer). Un compte rendu dû ou en
 * retard monte en carte ambre sous l'en-tête, quel que soit l'onglet (règle 15). Cinq onglets :
 * Mise en vente « 3/6 » (bandeau de la rétractation, checklist par échéance, le contrat en
 * bref, le projet de vente lié et le prochain compte rendu), Le contrat (tout le détail),
 * Visites, Comptes rendus, Avenants. Un mandat en cours se modifie (sauf son prix), reçoit des
 * avenants et se clôture (vendu, expiré, résilié) ; le bien suit.
 */
export default function FicheMandat() {
  const { id = '' } = useParams()
  // Pendant la lecture : le titre de la ligne touchée, sinon « Mandat ».
  const titreChargement = useTitreChargement('Mandat')
  const aujourdhui = dateDuJour()
  const telephone = useTailleEcran() === 'telephone'
  const [parametres, setParametres] = useSearchParams()
  const onglet = ongletDeLAdresse(parametres.get('onglet'), ONGLETS, ONGLET_PAR_DEFAUT)
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const toutRelire = () => setVersion((v) => v + 1)
  const actions = useActionsTache(toutRelire)

  const choisirOnglet = (valeur: OngletMandat) =>
    setParametres((actuels) => parametresAvecOnglet(actuels, valeur, ONGLET_PAR_DEFAUT), {
      replace: true,
    })

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      const client = exigerSupabase()
      const lu = await lireMandatAffiche(client, id)
      if (!lu.ok) return { phase: 'erreur', message: lu.erreur.message }
      // Les avenants, la checklist et le suivi du vendeur : leur absence n'empêche pas
      // d'afficher la fiche.
      const [avenants, visites, comptesRendus, prochain, ventes, checklist, reglages] =
        await Promise.all([
          listerAvenants(client, id),
          compterVisitesDuMandat(client, lu.donnees.mandat),
          listerComptesRendus(client, id),
          tacheCompteRendu(client, id),
          listerTransactionsLiees(client, { mandatId: id }),
          lireChecklistMandat(client, id),
          lireReglages(client),
        ])
      // Compte rendu dû ou en retard : la carte ambre dit ce que le texte reprendra.
      const aFaire =
        comptesRendus.ok &&
        prochain.ok &&
        compteRenduAFaire(etatCompteRendu(prochain.donnees?.echeance ?? null, aujourdhui))
      const bilan =
        aFaire && comptesRendus.ok
          ? await lireBilanPeriode(
              client,
              lu.donnees.mandat,
              comptesRendus.donnees[0] ?? null,
              aujourdhui,
            )
          : null
      return {
        phase: 'pret',
        affiche: lu.donnees,
        avenants: avenants.ok ? avenants.donnees : null,
        ventes: ventes.ok ? ventes.donnees : null,
        avancement: checklist.ok ? avancementChecklist(checklist.donnees) : null,
        frequence: frequenceCompteRendu(reglages.ok ? reglages.donnees.automatisations : null),
        suivi:
          visites.ok && comptesRendus.ok && prochain.ok
            ? {
                visites: visites.donnees,
                comptesRendus: comptesRendus.donnees,
                prochain: prochain.donnees,
                bilan: bilan !== null && bilan.ok ? bilan.donnees : null,
              }
            : null,
      }
    }
    void charger().then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
    }
  }, [id, version, aujourdhui])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre={titreChargement} retour={RETOUR}>
        <EtatChargement silhouettes="fiche-tuiles" />
      </Page>
    )
  }
  if (etat.phase === 'erreur') {
    return (
      <Page fiche titre="Mandat" retour={RETOUR}>
        <Message genre="erreur">Le mandat n'a pas pu être ouvert. {etat.message}</Message>
      </Page>
    )
  }

  const { affiche, avenants, suivi, ventes, avancement, frequence } = etat
  const { mandat, bien, projet, contact } = affiche
  const enCours = mandat.etat === 'actif' && mandat.archived_at === null
  const pastille = etatAffiche(mandat, aujourdhui)
  const restants = enCours ? pastilleJoursRestants(mandat, aujourdhui) : null
  const manques = enCours ? manquesPourVisites(mandat) : []
  const honoraires = resumeHonoraires(mandat, formaterPrix)
  const titre = titreMandatFiche(mandat)
  const adresse = titreFicheMandat(bien)
  const vendeur = contact === null ? null : nomComplet(contact)
  const lienCompteRendu = `/mandats/${mandat.id}/compte-rendu`
  // Le prochain compte rendu : à venir, dû aujourd'hui ou en retard (mandat en cours seulement).
  const echeanceCr = enCours && suivi !== null ? (suivi.prochain?.echeance ?? null) : null
  const etatCr = etatCompteRendu(echeanceCr, aujourdhui)
  const crAFaire = compteRenduAFaire(etatCr)

  const ouvrirAvenant = (nature: NatureAvenant) => setFenetre({ genre: 'avenant', nature })
  const elementsMenu: ElementMenu[] = enCours
    ? [
        // Au téléphone, « Prolonger… » et « Avenant de prix… » rejoignent le menu : les gestes
        // tiennent sur une ligne sous le titre (revue n° 3, proposition 1).
        ...(telephone
          ? [
              {
                libelle: 'Prolonger le mandat…',
                icone: 'calendrier' as const,
                onChoisir: () => ouvrirAvenant('prolongation'),
              },
              {
                libelle: 'Avenant de prix…',
                icone: 'estimation' as const,
                onChoisir: () => ouvrirAvenant('prix'),
              },
            ]
          : []),
        {
          libelle: 'Modifier le mandat…',
          icone: 'modifier',
          onChoisir: () => setFenetre({ genre: 'modifier' }),
        },
        {
          libelle: 'Clôturer le mandat…',
          icone: 'fermer',
          onChoisir: () => setFenetre({ genre: 'cloture' }),
        },
      ]
    : []

  const gestes = enCours ? (
    <>
      <LienBouton
        icone="sms"
        // Un seul bleu par écran (règle 2) : la carte « Compte rendu dû » porte le sien.
        variante={crAFaire ? 'secondaire' : 'principal'}
        vers={lienCompteRendu}
      >
        Compte rendu au vendeur
      </LienBouton>
      {!telephone && (
        <>
          <Bouton variante="secondaire" onClick={() => ouvrirAvenant('prolongation')}>
            Prolonger…
          </Bouton>
          <Bouton variante="secondaire" onClick={() => ouvrirAvenant('prix')}>
            Avenant de prix…
          </Bouton>
        </>
      )}
    </>
  ) : undefined

  const sousTitre = (
    <div className="flex flex-col gap-1.5 md:flex-row md:flex-wrap md:items-center md:gap-x-2">
      <span className="flex flex-wrap items-center gap-2">
        <Etiquette genre={pastille.genre}>{pastille.libelle}</Etiquette>
        {restants !== null && restants.ton !== 'neutre' && <PastilleRepere repere={restants} />}
      </span>
      <span className="break-words">
        {bien === null ? (
          adresse
        ) : (
          <Link to={`/biens/${bien.id}`} className={CLASSES_LIEN}>
            {adresse}
          </Link>
        )}
        {contact !== null && vendeur !== null && (
          <>
            {' · '}
            <Link to={`/contacts/${contact.id}`} className={CLASSES_LIEN}>
              {vendeur}
            </Link>
          </>
        )}
        {' · '}
        {datesMandat(mandat, aujourdhui)}
      </span>
    </div>
  )

  const compteurs: Record<
    OngletMandat,
    { compteur?: number | string | null; retard?: boolean; annonce?: string }
  > = {
    mise_en_vente:
      avancement === null || avancement.total === 0
        ? {}
        : {
            compteur: `${avancement.faites}/${avancement.total}`,
            annonce: `${accorder(avancement.faites, 'faite')} sur ${avancement.total}`,
          },
    contrat: {},
    visites: { compteur: suivi?.visites ?? null },
    comptes_rendus: {
      compteur: suivi?.comptesRendus.length ?? null,
      retard: etatCr.genre === 'en_retard',
    },
    avenants: { compteur: avenants === null || avenants.length === 0 ? null : avenants.length },
  }

  const enTete = (
    <EnTetePage
      fil={[
        { libelle: 'Mandats', vers: RETOUR.vers },
        { libelle: mandat.numero.trim() === '' ? 'Mandat' : `n° ${mandat.numero.trim()}` },
      ]}
      titre={titre}
      sousTitre={sousTitre}
      {...(gestes === undefined ? {} : { autresActions: gestes })}
      {...(elementsMenu.length === 0
        ? {}
        : { menu: { libelle: 'Autres actions sur le mandat', elements: elementsMenu } })}
    >
      <Onglets
        libelle="Rubriques du mandat"
        forme="soulignee"
        options={ONGLETS.map((valeur) => ({
          valeur,
          libelle: LIBELLES_ONGLETS[valeur],
          ...compteurs[valeur],
        }))}
        valeur={onglet}
        onChange={choisirOnglet}
        panneau={PANNEAU}
      />
    </EnTetePage>
  )

  // « Prochain compte rendu au vendeur : 28 déc., dans 14 jours (tous les 15 jours, ou la fréquence réglée) ».
  const prochainCompteRendu = enCours && suivi !== null && (
    <p className="text-sm text-encre-douce">
      {suivi.prochain === null ? (
        `Un compte rendu au vendeur tous les ${frequence} jours.`
      ) : (
        <>
          Prochain compte rendu au vendeur :{' '}
          <span className={TON_PROCHAIN[etatCr.genre]}>
            {quandProchainCompteRendu(etatCr, suivi.prochain.echeance, aujourdhui)}
          </span>{' '}
          (tous les {frequence} jours)
        </>
      )}
    </p>
  )

  const contratEnBref = (
    <Carte titre="Le contrat, en bref">
      <dl className="divide-y divide-bord">
        <Information nom="Prix">{formaterPrix(mandat.prix_vente)}</Information>
        <Information nom="Honoraires">
          {honoraires ?? <span className="text-alerte">À compléter</span>}
        </Information>
        <Information nom="Signé à domicile">
          {mandat.hors_etablissement ? 'Oui' : 'Non'}
        </Information>
        <Information nom="Durée">{dureeMandat(mandat)}</Information>
      </dl>
    </Carte>
  )

  const projetLie = (
    <Carte titre="Projet de vente lié">
      <div className="flex flex-col gap-3">
        {projet === null ? (
          <p className="text-sm text-encre-douce">
            Aucun projet de vente lié à ce mandat.
            {bien !== null && ' Les projets du bien sont sur sa fiche.'}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              to={`/projets/vendeurs/${projet.id}`}
              className={`${CLASSES_LIEN} text-base font-semibold`}
            >
              {[vendeur, bien === null ? null : adresseBien(bien)]
                .filter((morceau): morceau is string => morceau !== null && morceau !== '')
                .join(' · ') || 'Projet de vente'}
            </Link>
            {projet.archived_at === null && (projet.etat === 'actif' || projet.etat === 'gagne') ? (
              <BarreEtapes
                etapes={etatsEtapes(ETAPES_VENDEUR, projet.etape, projet.etat === 'gagne')}
                anciennete={
                  projet.etat === 'actif'
                    ? ancienneteFrise(projet.etape_le, aujourdhui, affiche.joursEnCours)
                    : undefined
                }
              />
            ) : (
              <p className="text-sm text-encre-douce">
                {libelleEtatProjet(projet.etat)} · étape « {libelleEtape(projet.etape)} »
              </p>
            )}
          </div>
        )}
        {ventes !== null && ventes.length > 0 && (
          <Liste>
            {ventes.map((vente) => (
              <LigneListe
                key={vente.id}
                icone="document"
                titre={`Vente à ${formaterPrix(vente.prix_vente)}`}
                detail={
                  vente.etat === 'en_cours'
                    ? `En cours · étape « ${libelleEtapeTransaction(vente.etape)} »`
                    : phraseIssue(vente)
                }
                vers={`/ventes/${vente.id}`}
              />
            ))}
          </Liste>
        )}
        {prochainCompteRendu}
      </div>
    </Carte>
  )

  const contrat = (
    <Carte titre="Le contrat">
      <dl className="divide-y divide-bord">
        <Information nom="Type">{titre}</Information>
        <Information nom="Numéro au registre">
          {mandat.numero.trim() === '' ? (
            <span className="text-alerte">À noter</span>
          ) : (
            mandat.numero
          )}
        </Information>
        <Information nom="Signé le">
          {formaterDate(mandat.date_signature)}
          {mandat.hors_etablissement && (
            <span className="block text-sm text-encre-douce">
              Hors établissement (au domicile du vendeur)
            </span>
          )}
        </Information>
        <Information nom="Début">
          {mandat.date_debut === null ? (
            <span className="text-encre-douce">Non renseigné</span>
          ) : (
            formaterDate(mandat.date_debut)
          )}
        </Information>
        <Information nom="Fin">
          {mandat.date_fin === null ? (
            <span className="text-encre-douce">Non renseignée</span>
          ) : (
            <>
              {formaterDate(mandat.date_fin)}
              {mandat.duree_mois !== null &&
                !finRepoussee(mandat) &&
                ` (${mandat.duree_mois} mois)`}
              {enCours && (
                <span
                  className={`block text-sm ${
                    mandat.date_fin < aujourdhui ? 'text-alerte' : 'text-encre-douce'
                  }`}
                >
                  {phraseJoursRestants(mandat.date_fin, aujourdhui)}
                </span>
              )}
            </>
          )}
        </Information>
        <Information nom="Reconduction">{mandat.reconduction ? 'Oui' : 'Non'}</Information>
        <Information nom="Prix de vente">{formaterPrix(mandat.prix_vente)}</Information>
        {honoraires !== null && <Information nom="Honoraires">{honoraires}</Information>}
        {mandat.hors_etablissement && (
          <Information nom="Rétractation">
            Jusqu’au {formaterDate(finRetractation(mandat.date_signature))} inclus
            {mandat.demande_expresse && (
              <span className="block text-sm text-encre-douce">
                Diffusion demandée expressément par le vendeur
                {mandat.demande_expresse_le === null
                  ? ''
                  : `, le ${formaterDate(mandat.demande_expresse_le)}`}
              </span>
            )}
          </Information>
        )}
        {!enCours && <Information nom="Clôture">{phraseFinMandat(mandat, aujourdhui)}</Information>}
        {mandat.notes !== '' && (
          <Information nom="Notes">
            <span className="break-words whitespace-pre-wrap">{mandat.notes}</span>
          </Information>
        )}
      </dl>
      {enCours && (
        <div className="mt-3">
          <Bouton
            variante="secondaire"
            icone="modifier"
            onClick={() => setFenetre({ genre: 'modifier' })}
          >
            Modifier le mandat
          </Bouton>
        </div>
      )}
    </Carte>
  )

  const sectionComptesRendus = (
    <Carte
      titre="Comptes rendus au vendeur"
      action={
        enCours &&
        !crAFaire && (
          <LienBouton variante="discret" icone="sms" vers={lienCompteRendu}>
            Préparer un compte rendu
          </LienBouton>
        )
      }
    >
      {suivi === null ? (
        <p className="text-sm text-danger">Le suivi du vendeur n’a pas pu être lu.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {prochainCompteRendu}
          {suivi.comptesRendus.length === 0 ? (
            <p className="text-sm text-encre-douce">Aucun compte rendu envoyé pour l’instant.</p>
          ) : (
            <ul className="divide-y divide-bord">
              {suivi.comptesRendus.map((compteRendu) => (
                <li key={compteRendu.id} className="py-2">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer flex-col justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-accent-texte">
                      <span className="text-base text-encre">
                        Envoyé le {formaterDate(dateDuJour(new Date(compteRendu.envoye_le)))}
                      </span>
                      <span className="text-sm text-encre-douce">
                        {resumeCompteRendu(compteRendu)}
                      </span>
                    </summary>
                    <p className="mt-2 text-sm break-words whitespace-pre-wrap text-encre">
                      {compteRendu.texte}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Carte>
  )

  const sectionAvenants = (
    <Carte titre="Avenants">
      {avenants === null ? (
        <p className="text-sm text-danger">Les avenants n’ont pas pu être lus.</p>
      ) : avenants.length === 0 ? (
        <p className="text-sm text-encre-douce">
          Aucun avenant. Une baisse de prix ou une prolongation se note par un avenant.
        </p>
      ) : (
        <>
          <p className="mb-2 text-sm text-encre-douce">{accorder(avenants.length, 'avenant')}</p>
          <ul className="divide-y divide-bord">
            {avenants.map((avenant) => (
              <li key={avenant.id} className="flex flex-col gap-0.5 py-2">
                <p className="text-base text-encre">
                  {libelleNatureAvenant(avenant.nature)}, le {formaterDate(avenant.date_avenant)}
                </p>
                <p className="text-sm break-words text-encre-douce">
                  {resumeAvenant(avenant, formaterPrix)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      {enCours && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Bouton variante="secondaire" icone="ajouter" onClick={() => ouvrirAvenant('prix')}>
            Ajouter un avenant
          </Bouton>
        </div>
      )}
    </Carte>
  )

  function contenuOnglet(choisi: OngletMandat) {
    switch (choisi) {
      case 'mise_en_vente':
        return (
          <>
            {enCours && (
              <BandeauDiffusion mandat={mandat} aujourdhui={aujourdhui} onChangement={toutRelire} />
            )}
            {manques.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="min-w-0 flex-1 basis-60 text-sm text-alerte">
                  Visites impossibles : il manque {listeEnFrancais(manques)}.
                </p>
                <Bouton
                  variante="discret"
                  icone="modifier"
                  onClick={() => setFenetre({ genre: 'modifier' })}
                >
                  Compléter le mandat
                </Bouton>
              </div>
            )}
            <ChecklistMiseEnVente
              mandat={mandat}
              bien={bien}
              aujourdhui={aujourdhui}
              version={version}
              onModifierMandat={() => setFenetre({ genre: 'modifier' })}
              onChangement={toutRelire}
            />
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              {contratEnBref}
              {projetLie}
            </div>
          </>
        )
      case 'contrat':
        return contrat
      case 'visites':
        return <VisitesDuMandat mandat={mandat} total={suivi?.visites ?? null} version={version} />
      case 'comptes_rendus':
        return sectionComptesRendus
      case 'avenants':
        return sectionAvenants
    }
  }

  return (
    <Page fiche titre={titre} titreOnglet={`${titre} · ${adresse}`} enTete={enTete}>
      {crAFaire && suivi !== null && suivi.prochain !== null && (
        <CarteCompteRenduDu
          etat={etatCr}
          resume={
            suivi.bilan === null
              ? null
              : resumePeriode({
                  depuis: suivi.bilan.periode.jour,
                  visites: suivi.bilan.visites.length,
                  visitesPrevues: suivi.bilan.visitesPrevues,
                  demandes: suivi.bilan.demandes,
                })
          }
          vers={lienCompteRendu}
          occupee={actions.occupee === suivi.prochain.id}
          aujourdhui={aujourdhui}
          onReporter={(date) => {
            if (suivi.prochain !== null) void actions.reporter(suivi.prochain, date, aujourdhui)
          }}
          onAutreDate={() => {
            if (suivi.prochain !== null) setFenetre({ genre: 'reporter', tache: suivi.prochain })
          }}
        />
      )}
      {mandat.archived_at !== null && (
        <Message genre="info">
          Ce mandat est archivé depuis le {formaterDate(mandat.archived_at)}.
        </Message>
      )}
      <div
        id={PANNEAU}
        role="tabpanel"
        aria-labelledby={`${PANNEAU}-${onglet}`}
        className="flex min-w-0 flex-col gap-4"
      >
        {contenuOnglet(onglet)}
      </div>

      {fenetre?.genre === 'modifier' && (
        <FenetreMandat
          quoi={{ genre: 'modifier', mandat }}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            toutRelire()
          }}
        />
      )}
      {fenetre?.genre === 'avenant' && (
        <FenetreAvenant
          mandat={mandat}
          nature={fenetre.nature}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            toutRelire()
          }}
        />
      )}
      {fenetre?.genre === 'reporter' && (
        <ReportTache
          tache={fenetre.tache}
          aujourdhui={aujourdhui}
          envoi={actions.occupee === fenetre.tache.id}
          onFermer={() => setFenetre(null)}
          onReporter={(echeance) => {
            const tache = fenetre.tache
            setFenetre(null)
            void actions.reporter(tache, echeance, aujourdhui)
          }}
        />
      )}
      {fenetre?.genre === 'cloture' && (
        <FenetreClotureMandat
          mandat={mandat}
          onFermer={() => setFenetre(null)}
          onFait={() => {
            setFenetre(null)
            toutRelire()
          }}
        />
      )}
    </Page>
  )
}
