import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Bouton from '../components/Bouton'
import Carte from '../components/Carte'
import EtatChargement from '../components/EtatChargement'
import Etiquette from '../components/Etiquette'
import Icone from '../components/Icone'
import Information from '../components/Information'
import LienBouton from '../components/LienBouton'
import LigneListe from '../components/LigneListe'
import Liste from '../components/Liste'
import MenuActions from '../components/MenuActions'
import Message from '../components/Message'
import Page from '../components/Page'
import ChecklistMiseEnVente from '../features/checklists/ChecklistMiseEnVente'
import { nomComplet } from '../features/contacts/contacts'
import BandeauDiffusion from '../features/mandats/BandeauDiffusion'
import FenetreAvenant from '../features/mandats/FenetreAvenant'
import FenetreClotureMandat from '../features/mandats/FenetreClotureMandat'
import FenetreMandat from '../features/mandats/FenetreMandat'
import {
  compterVisitesDuMandat,
  listerComptesRendus,
  tacheCompteRendu,
} from '../features/mandats/comptes-rendus'
import { lireMandatAffiche, listerAvenants, type MandatAffiche } from '../features/mandats/mandats'
import {
  etatAffiche,
  finRetractation,
  libelleNatureAvenant,
  manquesPourVisites,
  phraseFinMandat,
  phraseJoursRestants,
  resumeAvenant,
  resumeHonoraires,
  titreMandat,
  type Avenant,
  type NatureAvenant,
} from '../features/mandats/regles-mandat'
import {
  JOURS_ENTRE_COMPTES_RENDUS,
  resumeCompteRendu,
  type CompteRendu,
} from '../features/mandats/suivi-vendeur'
import { libelleEtape } from '../features/projets/pipeline-vendeur'
import type { Tache } from '../features/taches/taches'
import {
  libelleEtapeTransaction,
  phraseIssue,
  type Transaction,
} from '../features/transactions/regles-transaction'
import { listerTransactionsLiees } from '../features/transactions/transactions'
import { dateDuJour, ecartJours, formaterDate } from '../lib/dates'
import { listeEnFrancais } from '../lib/etapes'
import { accorder, formaterPrix } from '../lib/nombres'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | {
      phase: 'pret'
      affiche: MandatAffiche
      avenants: Avenant[] | null
      /** Les ventes ouvertes sur ce mandat (la plus récente d'abord) ; `null` : non lues. */
      ventes: Transaction[] | null
      /** Le suivi du vendeur ; `null` : il n'a pas pu être lu. */
      suivi: {
        visites: number
        comptesRendus: CompteRendu[]
        prochain: Tache | null
      } | null
    }

type Fenetre =
  { genre: 'modifier' } | { genre: 'avenant'; nature: NatureAvenant } | { genre: 'cloture' }

const RETOUR = { vers: '/plus/mandats', libelle: 'Mandats' }

/**
 * Fiche d'un mandat (étape 2.1) : son état, le contrat (type, numéro, dates, prix,
 * honoraires, rétractation), le bien, le vendeur et le projet, et ses avenants. Un mandat en
 * cours se modifie (sauf son prix), reçoit des avenants (prix, prolongation) et se clôture
 * (vendu, expiré, résilié) ; le bien suit. En tête, la checklist de mise en vente (étape 2.5).
 */
export default function FicheMandat() {
  const { id = '' } = useParams()
  const aujourdhui = dateDuJour()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const toutRelire = () => setVersion((v) => v + 1)

  useEffect(() => {
    let actif = true
    async function charger(): Promise<Etat> {
      const client = exigerSupabase()
      const lu = await lireMandatAffiche(client, id)
      if (!lu.ok) return { phase: 'erreur', message: lu.erreur.message }
      // Les avenants et le suivi du vendeur : leur absence n'empêche pas d'afficher la fiche.
      const [avenants, visites, comptesRendus, prochain, ventes] = await Promise.all([
        listerAvenants(client, id),
        compterVisitesDuMandat(client, lu.donnees.mandat),
        listerComptesRendus(client, id),
        tacheCompteRendu(client, id),
        listerTransactionsLiees(client, { mandatId: id }),
      ])
      return {
        phase: 'pret',
        affiche: lu.donnees,
        avenants: avenants.ok ? avenants.donnees : null,
        ventes: ventes.ok ? ventes.donnees : null,
        suivi:
          visites.ok && comptesRendus.ok && prochain.ok
            ? {
                visites: visites.donnees,
                comptesRendus: comptesRendus.donnees,
                prochain: prochain.donnees,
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
  }, [id, version])

  if (etat.phase === 'chargement') {
    return (
      <Page fiche titre="Mandat" retour={RETOUR}>
        <EtatChargement />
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

  const { affiche, avenants, suivi, ventes } = etat
  const { mandat, bien, projet, contact } = affiche
  const enCours = mandat.etat === 'actif' && mandat.archived_at === null
  const pastille = etatAffiche(mandat, aujourdhui)
  const manques = enCours ? manquesPourVisites(mandat) : []
  const honoraires = resumeHonoraires(mandat, formaterPrix)
  const titre = bien === null ? 'Mandat' : `Mandat — ${bien.adresse}`

  const modifier = enCours && (
    <Bouton variante="secondaire" onClick={() => setFenetre({ genre: 'modifier' })}>
      <Icone nom="modifier" className="size-5 md:hidden" />
      <span className="max-md:sr-only">Modifier</span>
    </Bouton>
  )
  const menu = enCours && (
    <MenuActions
      libelle="Autres actions sur le mandat"
      elements={[
        {
          libelle: 'Avenant de prix…',
          icone: 'estimation',
          onChoisir: () => setFenetre({ genre: 'avenant', nature: 'prix' }),
        },
        {
          libelle: 'Prolonger le mandat…',
          icone: 'calendrier',
          onChoisir: () => setFenetre({ genre: 'avenant', nature: 'prolongation' }),
        },
        {
          libelle: 'Clôturer le mandat…',
          icone: 'fermer',
          onChoisir: () => setFenetre({ genre: 'cloture' }),
        },
      ]}
    />
  )

  const enTete = (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-encre-douce">
          <Etiquette genre={pastille.genre}>{pastille.libelle}</Etiquette>
          <span>{bien?.adresse ?? 'Bien introuvable'}</span>
        </p>
        <h1 className="text-titre-fiche leading-tight font-bold tracking-tight break-words text-encre md:text-titre">
          {titreMandat(mandat)}
        </h1>
      </div>
      <div className="flex shrink-0 gap-2">
        {enCours && (
          <LienBouton
            icone="sms"
            variante="principal"
            vers={`/plus/mandats/${mandat.id}/compte-rendu`}
          >
            Compte rendu
          </LienBouton>
        )}
        {modifier}
        {menu}
      </div>
    </div>
  )

  const contrat = (
    <Carte titre="Le contrat">
      <dl className="divide-y divide-bord">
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
            <span className="block text-sm text-encre-douce">Hors établissement</span>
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
              {mandat.duree_mois !== null && ` (${mandat.duree_mois} mois)`}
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
    </Carte>
  )

  const liens = (
    <Liste>
      {bien !== null && (
        <LigneListe
          icone="biens"
          titre={bien.adresse}
          titreSurDeuxLignes
          detail={`Bien · ${formaterPrix(bien.prix ?? mandat.prix_vente)}`}
          vers={`/biens/${bien.id}`}
        />
      )}
      {contact !== null && (
        <LigneListe
          icone="contacts"
          titre={nomComplet(contact)}
          detail="Vendeur"
          vers={`/contacts/${contact.id}`}
        />
      )}
      {projet !== null && (
        <LigneListe
          icone="pipelines"
          titre="Projet de vente"
          detail={`Étape « ${libelleEtape(projet.etape)} »`}
          vers={`/pipelines/vendeurs/${projet.id}`}
        />
      )}
      {(ventes ?? []).map((vente) => (
        <LigneListe
          key={vente.id}
          icone="document"
          titre={`Vente à ${formaterPrix(vente.prix_vente)}`}
          detail={
            vente.etat === 'en_cours'
              ? `En cours · étape « ${libelleEtapeTransaction(vente.etape)} »`
              : phraseIssue(vente)
          }
          vers={`/pipelines/transactions/${vente.id}`}
        />
      ))}
    </Liste>
  )

  const jours = mandat.date_fin === null ? null : ecartJours(aujourdhui, mandat.date_fin)
  const chiffres = (
    <dl className="grid grid-cols-3 gap-2">
      {[
        {
          nom: enCours ? 'Jours restants' : 'Fin',
          valeur: enCours ? (jours === null ? '—' : String(Math.max(jours, 0))) : '—',
          alerte: enCours && jours !== null && jours <= 30,
        },
        { nom: 'Visites', valeur: suivi === null ? '—' : String(suivi.visites), alerte: false },
        {
          nom: 'Comptes rendus',
          valeur: suivi === null ? '—' : String(suivi.comptesRendus.length),
          alerte: false,
        },
      ].map((chiffre) => (
        <div
          key={chiffre.nom}
          className="rounded-lg bg-surface p-3 shadow-xs ring-1 ring-bord ring-inset"
        >
          <dt className="text-sm text-encre-douce">{chiffre.nom}</dt>
          <dd
            className={`text-2xl font-bold tabular-nums ${chiffre.alerte ? 'text-alerte' : 'text-encre'}`}
          >
            {chiffre.valeur}
          </dd>
        </div>
      ))}
    </dl>
  )

  const sectionComptesRendus = (
    <Carte titre="Comptes rendus au vendeur">
      {suivi === null ? (
        <p className="text-sm text-danger">Le suivi du vendeur n’a pas pu être lu.</p>
      ) : (
        <>
          {enCours && (
            <p className="mb-2 text-sm text-encre-douce">
              {suivi.prochain === null
                ? `Un compte rendu tous les ${JOURS_ENTRE_COMPTES_RENDUS} jours.`
                : `Prochain compte rendu : ${formaterDate(suivi.prochain.echeance)}${
                    suivi.prochain.echeance < aujourdhui ? ' (en retard)' : ''
                  }.`}
            </p>
          )}
          {suivi.comptesRendus.length === 0 ? (
            <p className="text-sm text-encre-douce">Aucun compte rendu envoyé pour l’instant.</p>
          ) : (
            <ul className="divide-y divide-bord">
              {suivi.comptesRendus.map((compteRendu) => (
                <li key={compteRendu.id} className="py-2">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer flex-col justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-accent">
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
        </>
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
        <div className="mt-3">
          <Bouton
            variante="secondaire"
            icone="ajouter"
            onClick={() => setFenetre({ genre: 'avenant', nature: 'prix' })}
          >
            Ajouter un avenant
          </Bouton>
        </div>
      )}
    </Carte>
  )

  return (
    <Page fiche titre={titre} retour={RETOUR} enTete={enTete}>
      {mandat.archived_at !== null && (
        <Message genre="info">
          Ce mandat est archivé depuis le {formaterDate(mandat.archived_at)}.
        </Message>
      )}
      {enCours && (
        <BandeauDiffusion mandat={mandat} aujourdhui={aujourdhui} onChangement={toutRelire} />
      )}
      {manques.length > 0 && (
        <p className="text-sm text-alerte">
          Visites impossibles : il manque {listeEnFrancais(manques)}. Touchez « Modifier » pour
          compléter.
        </p>
      )}
      {chiffres}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ChecklistMiseEnVente
            mandat={mandat}
            bien={bien}
            aujourdhui={aujourdhui}
            version={version}
            onModifierMandat={() => setFenetre({ genre: 'modifier' })}
          />
          {contrat}
          {sectionComptesRendus}
        </div>
        <div className="flex flex-col gap-4">
          {liens}
          {sectionAvenants}
        </div>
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
