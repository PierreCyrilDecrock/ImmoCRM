import { useState, type FormEvent } from 'react'
import Bouton from '../../components/Bouton'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import Pastille from '../../components/Pastille'
import { useNotifications } from '../../components/notifications-contexte'
import { dateDuJour } from '../../lib/dates'
import { listeEnFrancais } from '../../lib/etapes'
import { exigerSupabase } from '../../lib/supabase'
import { SOURCES } from '../contacts/contacts'
import ChampsMandat from '../mandats/ChampsMandat'
import { signerMandatDuProjet } from '../mandats/mandats'
import {
  brouillonNouveauMandat,
  preparerMandat,
  type BrouillonMandat,
  type ErreursMandat,
} from '../mandats/regles-mandat'
import {
  brouillonPassage,
  ETAPES_VENDEUR,
  informationsManquantes,
  libelleEtape,
  LONGUEURS_MAX_PROJET,
  MOTIFS_VENTE_COURANTS,
  preparerPassage,
  rangEtape,
  SUJETS_PASSAGE,
  type BrouillonPassage,
  type EtapeVendeur,
  type ErreursPassage,
} from './pipeline-vendeur'
import { changerEtapeProjet, type ProjetVendeurAffiche } from './projets-vendeurs'

/** Le type et la date du mandat se saisissent avec le mandat, pas à part. */
const DU_MANDAT = new Set(['mandat_type', 'mandat_le'])

/**
 * Fenêtre du passage d'étape : elle demande les informations qui manquent (critères de
 * sortie des étapes franchies), les enregistre et change l'étape. Arriver à « Mandat signé »
 * ouvre la saisie du mandat (étape 2.1) : le projet est gagné, le mandat créé, et le bien
 * passe « En mandat » au prix du mandat, en une seule opération.
 */
export default function FenetrePassage({
  demande,
  onFermer,
  onFait,
}: {
  demande: { affiche: ProjetVendeurAffiche; cible: EtapeVendeur }
  onFermer: () => void
  onFait: () => void
}) {
  const { notifier } = useNotifications()
  const { affiche, cible } = demande
  const aujourdhui = dateDuJour()
  const source = affiche.contact?.source ?? null
  const versMandat = cible === 'mandat_signe'
  const manquantes = new Set(
    informationsManquantes(affiche.projet, source, cible).filter(
      (info) => !(versMandat && DU_MANDAT.has(info)),
    ),
  )
  const [saisie, setSaisie] = useState<BrouillonPassage>(() =>
    brouillonPassage(affiche.projet, aujourdhui),
  )
  const [erreurs, setErreurs] = useState<ErreursPassage>({})
  const [mandat, setMandat] = useState<BrouillonMandat>(() =>
    brouillonNouveauMandat(aujourdhui, {
      type: affiche.projet.mandat_type,
      signeLe: affiche.projet.mandat_le,
      prix:
        affiche.bien?.prix ?? affiche.projet.prix_espere ?? affiche.projet.estimation_haute ?? null,
    }),
  )
  const [erreursMandat, setErreursMandat] = useState<ErreursMandat>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  function changer<C extends keyof BrouillonPassage>(champ: C, valeur: BrouillonPassage[C]) {
    setSaisie((actuelle) => ({ ...actuelle, [champ]: valeur }))
  }

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    // Vers « Mandat signé », le type et la date viennent de la saisie du mandat.
    const saisiePassage = versMandat
      ? { ...saisie, mandatType: mandat.type, mandatLe: mandat.dateSignature }
      : saisie
    const preparation = preparerPassage(affiche.projet, source, cible, saisiePassage, aujourdhui)
    const preparationMandat = versMandat ? preparerMandat(mandat, aujourdhui) : null
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    setErreursMandat(
      preparationMandat === null || preparationMandat.ok ? {} : preparationMandat.erreurs,
    )
    if (!preparation.ok || (preparationMandat !== null && !preparationMandat.ok)) return
    setEnvoi(true)
    setEchec(null)
    const resultat =
      preparationMandat === null
        ? await changerEtapeProjet(
            exigerSupabase(),
            affiche.projet,
            preparation.passage,
            affiche.bien,
          )
        : await signerMandatDuProjet(
            exigerSupabase(),
            affiche.projet,
            preparation.passage,
            preparationMandat.valeurs,
          )
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier(
      'succes',
      versMandat
        ? 'Mandat enregistré : le projet est gagné, le bien passe « En mandat »'
        : `Projet passé à l’étape « ${libelleEtape(cible)} »`,
    )
    onFait()
  }

  // Les étapes franchies, pour rappeler d'où viennent les questions.
  const franchies = ETAPES_VENDEUR.slice(rangEtape(affiche.projet.etape), rangEtape(cible))
  const sujets = [...new Set([...manquantes].map((info) => SUJETS_PASSAGE[info]))]
  const aideSource = SOURCES.find((option) => option.valeur === saisie.source)?.aideDetail

  return (
    <FenetreModale
      ouverte
      titre={versMandat ? 'Mandat signé' : `Passer à « ${libelleEtape(cible)} »`}
      onFermer={onFermer}
      pied={
        <>
          <Bouton type="submit" form="passage-etape" pleineLargeur disabled={envoi}>
            {envoi
              ? 'Enregistrement…'
              : versMandat
                ? 'Enregistrer le mandat'
                : 'Enregistrer et passer'}
          </Bouton>
          <Bouton variante="secondaire" pleineLargeur onClick={onFermer}>
            Annuler
          </Bouton>
        </>
      }
    >
      <form
        id="passage-etape"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evenement) => void enregistrer(evenement)}
      >
        {versMandat && (
          <p className="text-base text-encre">
            Notez le mandat tel qu’il a été signé. Le bien passera « En mandat » et prendra son prix
            ; la rédaction et le registre officiel restent hors du CRM.
          </p>
        )}
        {manquantes.size > 0 && (
          <p className="text-base text-encre">
            Pour quitter{' '}
            {franchies.map((etape, rang) => (
              <span key={etape.valeur}>
                {rang > 0 && (rang === franchies.length - 1 ? ' et ' : ', ')}« {etape.libelle} » (
                {etape.critere.toLowerCase()})
              </span>
            ))}
            , il manque {listeEnFrancais(sujets)}.
          </p>
        )}
        {echec !== null && <Message genre="erreur">{echec}</Message>}

        {manquantes.has('source') && (
          <>
            <ChampChoix
              libelle="D'où vient ce contact ?"
              options={SOURCES}
              optionVide="Choisir…"
              value={saisie.source}
              onChange={(evenement) => changer('source', evenement.target.value)}
              erreur={erreurs.source}
              aide="Enregistré sur la fiche du contact."
            />
            {saisie.source !== '' && (
              <ChampSaisie
                libelle="Détail de la source (facultatif)"
                autoComplete="off"
                value={saisie.sourceDetail}
                onChange={(evenement) => changer('sourceDetail', evenement.target.value)}
                aide={aideSource}
              />
            )}
          </>
        )}

        {manquantes.has('motif_vente') && (
          <div className="flex flex-col gap-2">
            <ChampSaisie
              libelle="Pourquoi vend-il ?"
              autoFocus
              autoComplete="off"
              maxLength={LONGUEURS_MAX_PROJET.motif_vente}
              value={saisie.motifVente}
              onChange={(evenement) => changer('motifVente', evenement.target.value)}
              erreur={erreurs.motifVente}
            />
            <div role="group" aria-label="Motifs fréquents" className="flex flex-wrap gap-2">
              {MOTIFS_VENTE_COURANTS.map((motif) => (
                <Pastille
                  key={motif}
                  choisie={saisie.motifVente === motif}
                  onClick={() => changer('motifVente', motif)}
                >
                  {motif}
                </Pastille>
              ))}
            </div>
          </div>
        )}
        {manquantes.has('echeance_souhaitee') && (
          <ChampSaisie
            libelle="Vendu idéalement avant le"
            type="date"
            value={saisie.echeanceSouhaitee}
            onChange={(evenement) => changer('echeanceSouhaitee', evenement.target.value)}
            erreur={erreurs.echeanceSouhaitee}
          />
        )}

        {(manquantes.has('estimation_basse') || manquantes.has('estimation_haute')) && (
          <div className="grid grid-cols-2 gap-4">
            <ChampSaisie
              libelle="Estimation basse (€)"
              inputMode="numeric"
              autoComplete="off"
              disabled={!manquantes.has('estimation_basse')}
              value={saisie.estimationBasse}
              onChange={(evenement) => changer('estimationBasse', evenement.target.value)}
              erreur={erreurs.estimationBasse}
            />
            <ChampSaisie
              libelle="Estimation haute (€)"
              inputMode="numeric"
              autoComplete="off"
              disabled={!manquantes.has('estimation_haute')}
              value={saisie.estimationHaute}
              onChange={(evenement) => changer('estimationHaute', evenement.target.value)}
              erreur={erreurs.estimationHaute}
            />
          </div>
        )}
        {manquantes.has('avis_remis_le') && (
          <ChampSaisie
            libelle="Avis de valeur remis le"
            type="date"
            max={aujourdhui}
            value={saisie.avisRemisLe}
            onChange={(evenement) => changer('avisRemisLe', evenement.target.value)}
            erreur={erreurs.avisRemisLe}
          />
        )}

        {versMandat && (
          <ChampsMandat
            brouillon={mandat}
            erreurs={erreursMandat}
            onChange={setMandat}
            aujourdhui={aujourdhui}
          />
        )}
      </form>
    </FenetreModale>
  )
}
