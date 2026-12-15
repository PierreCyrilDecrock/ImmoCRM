import { useCallback, useEffect, useMemo, useState } from 'react'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import Tableau, { type ColonneAffichee } from '../../components/Tableau'
import Tuile from '../../components/Tuile'
import { etatAvecTitre } from '../../lib/navigation'
import { formaterPrix } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { titreFicheMandat } from '../mandats/regles-mandat'
import { adresseCourte } from '../projets/carte-pipeline'
import { useChangementEtapeTransaction } from './changement-etape-transaction'
import { lireSuiviVentes } from './dossier'
import {
  chiffresTuilesVentes,
  partiesCourtes,
  resumerVente,
  retenueParTuile,
  textePieces,
  trierLignesVentes,
  VIDE_TUILE,
  type ResumeVente,
  type TuileVentes,
} from './liste-ventes'
import { libelleEtapeTransaction } from './regles-transaction'
import TableauPipelineTransaction from './TableauPipelineTransaction'
import {
  lirePipelineTransactions,
  MAX_TRANSACTIONS_PIPELINE,
  type TransactionAffichee,
} from './transactions'

/** Tableau (par défaut) ou Colonnes : l'ancien pipeline des cinq étapes, sur ordinateur. */
export type AffichageVentes = 'tableau' | 'colonnes'

type Props = {
  aujourdhui: string
  affichage: AffichageVentes
  tuile: TuileVentes | null
  onTuile: (tuile: TuileVentes | null) => void
  /** Après un changement d'étape : les nombres des onglets se relisent. */
  onChangement: () => void
}

type LigneEnCours = {
  id: string
  affichee: TransactionAffichee
  transaction: TransactionAffichee['transaction']
  resume: ResumeVente
}

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; lignes: LigneEnCours[]; tronque: boolean }

/** Lit les ventes en cours, puis leurs échéanciers et leurs pièces (trois lectures en tout). */
async function lireVentesEnCours(aujourdhui: string): Promise<Etat> {
  const client = exigerSupabase()
  const pipeline = await lirePipelineTransactions(client)
  if (!pipeline.ok) return { phase: 'erreur', message: pipeline.erreur.message }
  const { transactions } = pipeline.donnees
  const suivi = await lireSuiviVentes(
    client,
    transactions.map((affichee) => affichee.id),
  )
  if (!suivi.ok) return { phase: 'erreur', message: suivi.erreur.message }
  const lignes = transactions.map((affichee) => {
    const dossier = suivi.donnees.get(affichee.id) ?? { echeances: [], pieces: [] }
    return {
      id: affichee.id,
      affichee,
      transaction: affichee.transaction,
      resume: resumerVente(affichee.transaction, dossier.echeances, dossier.pieces, aujourdhui),
    }
  })
  return { phase: 'pret', lignes: trierLignesVentes(lignes), tronque: pipeline.donnees.tronque }
}

/**
 * Les ventes en cours (étape H.13, maquette p04) : quatre tuiles qui filtrent (honoraires en
 * attente d'acte, échéance dépassée, échéances dans 7 jours, pièces manquantes), puis le
 * tableau Vente, Étape, Prochaine échéance (rouge dépassée), Pièces « 4 sur 6 », Honoraires.
 * Sur ordinateur, « Colonnes » garde le pipeline des cinq étapes et son glisser-déposer.
 */
export default function VentesEnCours({
  aujourdhui,
  affichage,
  tuile,
  onTuile,
  onChangement,
}: Props) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [version, setVersion] = useState(0)
  const relire = useCallback(() => {
    setVersion((v) => v + 1)
    onChangement()
  }, [onChangement])
  const changement = useChangementEtapeTransaction(relire)

  useEffect(() => {
    let actif = true
    void lireVentesEnCours(aujourdhui).then((suivant) => {
      if (actif) setEtat(suivant)
    })
    return () => {
      actif = false
    }
  }, [aujourdhui, version])

  const lignes = etat.phase === 'pret' ? etat.lignes : null
  const chiffres = useMemo(() => chiffresTuilesVentes(lignes ?? []), [lignes])
  const retenues = useMemo(
    () => (lignes ?? []).filter((ligne) => retenueParTuile(ligne, tuile)),
    [lignes, tuile],
  )

  if (etat.phase === 'chargement') return <EtatChargement />
  if (etat.phase === 'erreur') {
    return <Message genre="erreur">Les ventes n'ont pas pu être lues. {etat.message}</Message>
  }
  if (etat.lignes.length === 0) {
    return (
      <EtatVide icone="pipelines" titre="Aucune vente en cours">
        Une vente s’ouvre quand une offre est acceptée : saisissez l’offre depuis la fiche du projet
        d’achat ou du bien, rubrique « Offres », puis acceptez-la.
      </EtatVide>
    )
  }

  const choisir = (choisie: TuileVentes) => onTuile(tuile === choisie ? null : choisie)
  const tuiles = (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Tuile
        valeur={formaterPrix(chiffres.honorairesAttente)}
        libelle="Honoraires en attente d’acte"
        onChoisir={() => choisir('honoraires')}
        choisie={tuile === 'honoraires'}
      />
      <Tuile
        valeur={chiffres.depassees}
        libelle={chiffres.depassees > 1 ? 'Échéances dépassées' : 'Échéance dépassée'}
        etat={chiffres.depassees > 0 ? 'retard' : 'neutre'}
        onChoisir={() => choisir('depassee')}
        choisie={tuile === 'depassee'}
      />
      <Tuile
        valeur={chiffres.dansLaSemaine}
        libelle={chiffres.dansLaSemaine > 1 ? 'Échéances dans 7 jours' : 'Échéance dans 7 jours'}
        etat={chiffres.dansLaSemaine > 0 ? 'surveiller' : 'neutre'}
        onChoisir={() => choisir('semaine')}
        choisie={tuile === 'semaine'}
      />
      <Tuile
        valeur={chiffres.piecesManquantes}
        libelle={chiffres.piecesManquantes > 1 ? 'Pièces manquantes' : 'Pièce manquante'}
        {...(chiffres.ventesAvecPieces > 0
          ? {
              detail: `dans ${chiffres.ventesAvecPieces} vente${chiffres.ventesAvecPieces > 1 ? 's' : ''}`,
            }
          : {})}
        onChoisir={() => choisir('pieces')}
        choisie={tuile === 'pieces'}
      />
    </div>
  )

  const colonnes: ColonneAffichee<LigneEnCours>[] = [
    {
      cle: 'vente',
      titre: 'Vente',
      largeur: '34%',
      rendu: ({ affichee }) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold break-words text-encre">
            {partiesCourtes(affichee.vendeur, affichee.acquereur)}
          </span>
          <span className="text-sm break-words text-encre-douce">
            {affichee.bien === null ? 'Bien introuvable' : adresseCourte(affichee.bien)}
          </span>
        </span>
      ),
    },
    {
      cle: 'etape',
      titre: 'Étape',
      rendu: ({ affichee }) => libelleEtapeTransaction(affichee.transaction.etape),
    },
    {
      cle: 'echeance',
      titre: 'Prochaine échéance',
      largeur: '26%',
      rendu: ({ resume }) =>
        resume.echeance === null ? (
          <span className="text-encre-douce">—</span>
        ) : (
          <span className={resume.echeance.depassee ? 'font-semibold text-danger' : 'text-encre'}>
            {resume.echeance.texte}
          </span>
        ),
    },
    {
      cle: 'pieces',
      titre: 'Pièces',
      masqueeTablette: true,
      rendu: ({ resume }) => (
        <span
          className={
            resume.pieces !== null && resume.piecesManquantes > 0
              ? 'text-encre'
              : 'text-encre-douce'
          }
        >
          {textePieces(resume.pieces)}
        </span>
      ),
    },
    {
      cle: 'honoraires',
      titre: 'Honoraires',
      droite: true,
      telephone: 'fin',
      rendu: ({ affichee }) =>
        affichee.transaction.honoraires_prevus === null ? (
          <span className="text-encre-douce">À préciser</span>
        ) : (
          formaterPrix(affichee.transaction.honoraires_prevus)
        ),
    },
  ]

  return (
    <>
      {tuiles}
      {etat.tronque && (
        <Message genre="info">
          Seules les {MAX_TRANSACTIONS_PIPELINE} ventes les plus anciennes dans leur étape sont
          affichées.
        </Message>
      )}
      {affichage === 'colonnes' ? (
        <TableauPipelineTransaction
          transactions={retenues.map((ligne) => ligne.affichee)}
          aujourdhui={aujourdhui}
          echeanceDe={(affichee) =>
            retenues.find((ligne) => ligne.id === affichee.id)?.resume.echeance ?? null
          }
          onDeposer={(affichee, cible) => changement.demander(affichee.transaction, cible)}
          enCours={changement.enCours}
        />
      ) : (
        <Tableau
          libelle="Ventes en cours"
          colonnes={colonnes}
          lignes={retenues}
          versLigne={({ id }) => `/ventes/${id}`}
          etatLigne={({ affichee }) => etatAvecTitre(null, titreFicheMandat(affichee.bien))}
          vide={
            <p className="rounded-2xl bg-surface p-4 text-base text-encre-douce ring-1 ring-bord">
              {tuile === null ? 'Aucune vente.' : VIDE_TUILE[tuile]}
            </p>
          }
        />
      )}
      {retenues.length > 0 && (
        <p className="text-sm text-encre-douce">
          L’acte signé termine le mandat ; la vente est conclue une fois les honoraires encaissés,
          depuis sa fiche.
        </p>
      )}
      {changement.fenetre}
    </>
  )
}
