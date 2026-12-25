import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton'
import Icone from '../../components/Icone'
import LienBouton from '../../components/LienBouton'
import { libelleEtapeAcquereur } from '../acquereurs/pipeline-acquereur'
import { adresseBien } from '../biens/biens'
import { nomComplet, type Contact } from '../contacts/contacts'
import InitialesRole from '../contacts/InitialesRole'
import { detailSansActionAccueil } from '../contacts/jamais-contactes'
import { rolesDuContact, teinteRole } from '../contacts/ligne-contact'
import { titreMandat, type Mandat } from '../mandats/regles-mandat'
import { phraseEcheance, phraseSansNouvelles } from '../mandats/suivi-vendeur'
import { libelleEtape } from '../projets/pipeline-vendeur'
import { phraseEcheanceProche } from '../transactions/echeancier'
import { ancienneteExport } from '../sauvegarde/rappel-export'
import { formaterDate } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { libelleNature, phraseEcheancePro } from '../obligations/echeances-pro'
import { phraseCompteur, phraseReste } from '../obligations/formations'
import { initialesDe } from '../saisie/recents'
import ReportsRapides from '../taches/ReportsRapides'
import { phraseMiseEnVenteEnRetard, phraseRetractationMandat } from './alertes'
import BoutonAppel from './BoutonAppel'
import { joursDepuis } from './journee'
import type { Alerte } from './lecture-journee'

type Props = {
  alerte: Alerte
  aujourdhui: string
  /** Rangée parmi les urgentes : son échéance est dépassée, elle se dit en rouge (règle 16). */
  urgente?: boolean
  /** Ouvre la création d'une prochaine action pour ce contact. */
  onPlanifier: (contact: Contact) => void
  /** Une issue d'un mandat qui arrive à échéance : avenant de prolongation ou de prix, clôture. */
  onIssueMandat: (mandat: Mandat, issue: IssueEcheance) => void
  /**
   * Traitée (`traitee`, par exemple après l'appel) ou reportée à un jour : l'alerte ne revient
   * pas avant (jamais le jour même).
   */
  onReporter: (jour: string | 'traitee') => void
  /** Le calendrier : reporter l'alerte à une autre date. */
  onAutreDate: () => void
}

/** Les trois issues d'un mandat qui arrive à échéance. */
export type IssueEcheance = 'renouveler' | 'renegocier' | 'cloturer'

const CLASSES_LIGNE =
  'flex min-h-16 min-w-0 flex-1 items-start gap-3 rounded-lg py-2 pr-1 pl-0 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte'

/**
 * Une alerte de l'écran Aujourd'hui, avec le geste qui la traite. Chaque genre d'alerte a
 * son affichage.
 *
 * Une échéance de vente proche ou dépassée (étape 2.4) mène à la fiche de la vente, où
 * l'échéancier se met à jour ; Appeler (l'acquéreur) à côté.
 *
 * Un mandat qui arrive à échéance (étape 2.2) porte ses trois issues : renouveler (avenant de
 * prolongation), renégocier le prix (avenant de prix), clôturer. Un vendeur sans nouvelles
 * mène à la préparation de son compte rendu, avec Appeler à côté.
 *
 * Un contact sans prochaine action tient en une ligne de 64 px (étape F.2, proposition 5) :
 * les initiales colorées selon le rôle, le nom, le rôle et « jamais contacté » ou « il y a
 * 3 sem. » ; toucher la ligne ouvre la fiche ; un seul geste, le rond « Planifier »
 * (calendrier), qui ouvre la création d'une action pour ce contact.
 *
 * Règle 17 (étape G.4) : sur ordinateur, les gestes sont écrits (« Appeler », « Reporter »,
 * « Planifier ») ; au téléphone et à la tablette, les ronds gardent leur dessin, avec leur nom
 * lu par les lecteurs d'écran et en bulle, et le menu des reports dit chaque choix en mots.
 */
export default function LigneAlerte({
  alerte,
  aujourdhui,
  urgente = false,
  onPlanifier,
  onIssueMandat,
  onReporter,
  onAutreDate,
}: Props) {
  /** Le second geste de chaque alerte : la remettre à plus tard (Demain, Dans 3 jours…). */
  const reporter = (titre: string) => (
    <ReportsRapides
      avecLibelle="ordinateur"
      aujourdhui={aujourdhui}
      titre={titre}
      onReporter={onReporter}
      onAutreDate={onAutreDate}
    />
  )
  /** Appeler depuis une alerte la traite pour aujourd'hui. */
  const appel = (contact: Contact) => (
    <BoutonAppel contact={contact} rond nommeSurOrdinateur onAppel={() => onReporter('traitee')} />
  )

  if (alerte.genre === 'retractation_mandat') {
    const { mandat, fin, bien } = alerte.retractation
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to={`/mandats/${mandat.id}`} className={CLASSES_LIGNE}>
          <Icone nom="alerte" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {titreMandat(mandat)} signé hors établissement
            </span>
            {bien !== null && (
              <span className="block text-sm break-words text-encre-douce">
                {adresseBien(bien)}
              </span>
            )}
            <span className="block text-sm font-semibold text-alerte">
              {phraseRetractationMandat(fin, aujourdhui)} · diffusion bloquée
            </span>
            <span className="sr-only">, ouvrir le mandat</span>
          </span>
        </Link>
        {reporter('Rétractation du vendeur')}
      </li>
    )
  }

  if (alerte.genre === 'checklist_retard') {
    const { retard } = alerte
    const qui = retard.contact === null ? null : nomComplet(retard.contact)
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to={`/mandats/${retard.mandatId}`} className={CLASSES_LIGNE}>
          <Icone nom="taches" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {retard.bien === null ? (qui ?? 'Mise en vente') : adresseBien(retard.bien)}
            </span>
            {retard.bien !== null && qui !== null && (
              <span className="block text-sm break-words text-encre-douce">Vendeur : {qui}</span>
            )}
            <span className="block text-sm font-semibold text-danger">
              {phraseMiseEnVenteEnRetard(retard.libelles, retard.premiereEcheance, aujourdhui)}
            </span>
            <span className="sr-only">, ouvrir la mise en vente du mandat</span>
          </span>
        </Link>
        {reporter('Mise en vente en retard')}
      </li>
    )
  }

  if (alerte.genre === 'export_a_faire') {
    return (
      <li data-ligne={alerte.cle} className="flex items-start gap-3 py-3">
        <Icone nom="document" className="mt-1 size-6 text-encre-douce" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold break-words text-encre">Exportez vos données</p>
          <p className="text-sm font-semibold text-alerte">
            {alerte.jours === null
              ? "Aucun export n'a encore été fait."
              : `Dernier export ${ancienneteExport(alerte.jours)}.`}
          </p>
          <p className="text-sm text-encre-douce">
            Un fichier complet, rangé hors de cet appareil, protège votre fichier clients.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <LienBouton icone="document" variante="secondaire" vers="/reglages">
              Exporter
            </LienBouton>
            {reporter('Exporter vos données')}
          </div>
        </div>
      </li>
    )
  }

  if (alerte.genre === 'sauvegarde_en_retard') {
    return (
      <li data-ligne={alerte.cle} className="flex items-start gap-3 py-3">
        <Icone nom="document" className="mt-1 size-6 text-encre-douce" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold break-words text-encre">
            La sauvegarde automatique ne se fait plus
          </p>
          <p className="text-sm font-semibold text-alerte">
            Dernière sauvegarde {ancienneteExport(alerte.jours)}.
          </p>
          <p className="text-sm text-encre-douce">
            Sur GitHub, onglet Actions, « Sauvegarde » : réactivez le workflow ou lisez l’erreur.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <LienBouton icone="document" variante="secondaire" vers="/reglages">
              Voir
            </LienBouton>
            {reporter('Sauvegarde automatique')}
          </div>
        </div>
      </li>
    )
  }

  if (alerte.genre === 'tri_inactives') {
    return (
      <li data-ligne={alerte.cle} className="flex items-start gap-3 py-3">
        <Icone nom="cadenas" className="mt-1 size-6 text-encre-douce" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold break-words text-encre">
            Faites le tri des fiches inactives
          </p>
          <p className="text-sm font-semibold text-alerte">
            {accorder(alerte.nombre, 'fiche', 'fiches')} sans échange depuis longtemps.{' '}
            {alerte.triLe === null
              ? 'Aucun tri noté.'
              : `Dernier tri le ${formaterDate(alerte.triLe)}.`}
          </p>
          <p className="text-sm text-encre-douce">
            Le RGPD demande de ne pas garder sans raison les données d’un prospect : relancez,
            anonymisez ou supprimez.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <LienBouton icone="cadenas" variante="secondaire" vers="/fiches-inactives">
              Faire le tri
            </LienBouton>
            {reporter('Faire le tri des fiches inactives')}
          </div>
        </div>
      </li>
    )
  }

  if (alerte.genre === 'echeance_pro') {
    const { echeance, palier } = alerte
    // Second rappel ou date dépassée : en rouge ; premier rappel : en orange.
    const couleur = palier === 60 ? 'text-alerte' : 'text-danger'
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to="/formation" className={CLASSES_LIGNE}>
          <Icone nom="document" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {echeance.libelle}
            </span>
            {echeance.libelle !== libelleNature(echeance.nature) && (
              <span className="block text-sm break-words text-encre-douce">
                {libelleNature(echeance.nature)}
              </span>
            )}
            <span className={`block text-sm font-semibold ${couleur}`}>
              {phraseEcheancePro(echeance.fin_le, aujourdhui)}
            </span>
            <span className="sr-only">, ouvrir Mon activité pour la renouveler</span>
          </span>
        </Link>
        {reporter(echeance.libelle)}
      </li>
    )
  }

  if (alerte.genre === 'formation_retard') {
    const { compteur } = alerte
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to="/formation" className={CLASSES_LIGNE}>
          <Icone nom="objectif" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              Formation {compteur.annee} : {phraseCompteur(compteur)}
            </span>
            <span className="block text-sm font-semibold text-alerte">
              {phraseReste(compteur, aujourdhui)}
            </span>
            <span className="sr-only">, ouvrir Mon activité</span>
          </span>
        </Link>
        {reporter('Formation continue')}
      </li>
    )
  }

  if (alerte.genre === 'mandat_echeance') {
    const { mandat, contact, bien, premier } = alerte.echeance
    const qui = contact === null ? null : nomComplet(contact)
    return (
      <li data-ligne={alerte.cle} className="flex flex-col gap-1 py-1">
        <Link to={`/mandats/${mandat.id}`} className={CLASSES_LIGNE}>
          <Icone nom="calendrier" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {titreMandat(mandat)}
              {qui === null ? '' : ` · ${qui}`}
            </span>
            {bien !== null && (
              <span className="block text-sm break-words text-encre-douce">
                {adresseBien(bien)}
              </span>
            )}
            <span
              className={`block text-sm font-semibold ${premier ? 'text-alerte' : 'text-danger'}`}
            >
              {mandat.date_fin === null ? '' : phraseEcheance(mandat.date_fin, aujourdhui)}
            </span>
            <span className="sr-only">, ouvrir le mandat</span>
          </span>
        </Link>
        <div className="flex flex-wrap gap-2 pl-11">
          <Bouton
            variante="secondaire"
            icone="calendrier"
            onClick={() => onIssueMandat(mandat, 'renouveler')}
          >
            Renouveler
          </Bouton>
          <Bouton
            variante="secondaire"
            icone="estimation"
            onClick={() => onIssueMandat(mandat, 'renegocier')}
          >
            Renégocier le prix
          </Bouton>
          <Bouton variante="sobre" icone="fermer" onClick={() => onIssueMandat(mandat, 'cloturer')}>
            Clôturer
          </Bouton>
          {reporter(titreMandat(mandat))}
        </div>
      </li>
    )
  }

  if (alerte.genre === 'vendeur_sans_nouvelles') {
    const { suivi } = alerte
    const nom = suivi.contact === null ? 'Vendeur inconnu' : nomComplet(suivi.contact)
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to={`/mandats/${suivi.mandatId}/compte-rendu`} className={CLASSES_LIGNE}>
          <Icone nom="sms" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">{nom}</span>
            {suivi.bien !== null && (
              <span className="block text-sm break-words text-encre-douce">
                {adresseBien(suivi.bien)}
              </span>
            )}
            <span
              className={`block text-sm font-semibold ${urgente ? 'text-danger' : 'text-alerte'}`}
            >
              {phraseSansNouvelles(suivi.depuis, suivi.derniere, aujourdhui)}
            </span>
            <span className="sr-only">, préparer le compte rendu</span>
          </span>
        </Link>
        {suivi.contact !== null && appel(suivi.contact)}
        {reporter(`Nouvelles à ${nom}`)}
      </li>
    )
  }

  if (alerte.genre === 'echeance_vente') {
    const { echeance } = alerte
    const qui = echeance.contact === null ? null : nomComplet(echeance.contact)
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link to={`/ventes/${echeance.transactionId}`} className={CLASSES_LIGNE}>
          <Icone nom="document" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {echeance.libelle}
            </span>
            <span className="block text-sm break-words text-encre-douce">
              {[
                qui === null ? null : `Vente à ${qui}`,
                echeance.bien === null ? null : adresseBien(echeance.bien),
              ]
                .filter((morceau) => morceau !== null)
                .join(' · ')}
            </span>
            <span
              className={`block text-sm font-semibold ${echeance.jours < 0 ? 'text-danger' : 'text-alerte'}`}
            >
              {phraseEcheanceProche(echeance.jours)}
            </span>
            <span className="sr-only">, ouvrir la vente</span>
          </span>
        </Link>
        {echeance.contact !== null && appel(echeance.contact)}
        {reporter(echeance.libelle)}
      </li>
    )
  }

  if (alerte.genre === 'projet_sans_activite') {
    const { projet } = alerte
    const vendeur = projet.genre === 'vendeur'
    const etape = vendeur ? libelleEtape(projet.etape) : libelleEtapeAcquereur(projet.etape)
    const jours = joursDepuis(projet.calmeDepuis, aujourdhui)
    const nom = projet.contact === null ? 'Contact introuvable' : nomComplet(projet.contact)
    // Règle 1 (recette D.8) : un seul geste visible, le rond Appeler ; la ligne ouvre le projet.
    return (
      <li data-ligne={alerte.cle} className="flex items-center gap-2">
        <Link
          to={`/projets/${vendeur ? 'vendeurs' : 'acquereurs'}/${projet.projetId}`}
          className="flex min-h-16 min-w-0 flex-1 items-start gap-3 rounded-lg py-2 pr-1 pl-0 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
        >
          <Icone nom="pipelines" className="mt-0.5 size-6 shrink-0 text-encre-douce" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-encre">
              {vendeur ? 'Vente' : 'Achat'} · {nom}
            </span>
            <span className="block text-sm break-words text-encre-douce">
              {[etape, projet.bien === null ? null : adresseBien(projet.bien)]
                .filter((morceau) => morceau !== null && morceau !== '')
                .join(' · ')}
            </span>
            <span
              className={`block text-sm font-semibold ${urgente ? 'text-danger' : 'text-alerte'}`}
            >
              Sans activité depuis {jours} jours
            </span>
            <span className="sr-only">, ouvrir le projet</span>
          </span>
        </Link>
        {projet.contact !== null && appel(projet.contact)}
        {reporter(`Projet de ${nom}`)}
      </li>
    )
  }

  const { contact } = alerte
  const nom = nomComplet(contact)
  const role = rolesDuContact(contact)
  return (
    <li data-ligne={alerte.cle} className="flex items-center gap-2">
      <Link
        to={`/contacts/${contact.id}`}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-1 pl-0 text-left hover:bg-creux focus-visible:outline-2 focus-visible:outline-accent-texte"
      >
        <InitialesRole initiales={initialesDe(nom)} teinte={teinteRole(contact)} role={role} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base font-semibold break-words text-encre">{nom}</span>
          <span className="sr-only">, </span>
          <span className="block truncate text-sm text-encre-douce">
            {detailSansActionAccueil(contact, aujourdhui, alerte.dernierEchangeLe)}
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => onPlanifier(contact)}
        aria-label={`Planifier une action avec ${nom}`}
        title="Planifier"
        className="flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-surface text-sm font-semibold text-encre shadow-xs ring-1 ring-bord-fort/40 ring-inset hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte lg:w-auto lg:rounded-lg lg:px-3"
      >
        <Icone nom="calendrier" className="size-5" />
        <span aria-hidden="true" className="hidden lg:inline">
          Planifier
        </span>
      </button>
    </li>
  )
}
