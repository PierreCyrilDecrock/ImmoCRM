import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import ChoixPropositions from '../components/ChoixPropositions'
import ConfirmationDepart from '../components/ConfirmationDepart'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import {
  brouillonBienDepuis,
  changerPrixBien,
  lireBien,
  modifierBien,
  LONGUEUR_MAX_MOTIF_PRIX,
  preparerBien,
  prixChange,
  type Bien,
  type BrouillonBien,
  type ErreursBien,
} from '../features/biens/biens'
import FormulaireBien from '../features/biens/FormulaireBien'
import { adresseBiensMemorisee } from '../features/biens/liste-biens'
import ProprietairesBien, { type EtatProprietaires } from '../features/biens/ProprietairesBien'
import { listerProprietaires } from '../features/biens/proprietaires'
import {
  idSectionBien,
  sectionBienDemandee,
  sectionsDuType,
  type SectionBien,
} from '../features/biens/sections-bien'
import { placerApresEnregistrement } from '../features/carte/positions'
import { CLASSES_LIEN } from '../features/contacts/coordonnees'
import { useMandatsLies } from '../features/mandats/mandats-lies'
import { resumeHonoraires } from '../features/mandats/regles-mandat'
import LienRueBien from '../features/zones/LienRueBien'
import { brouillonModifie } from '../lib/brouillon'
import { useTailleEcran } from '../lib/ecran'
import { formaterPrix } from '../lib/nombres'
import {
  estVide,
  MOTIFS_PRIX,
  PROPOSITION_VIDE,
  type MotifPrix,
  type Proposition,
} from '../lib/propositions'
import { exigerSupabase } from '../lib/supabase'
import { verrousBien } from '../features/biens/dossier-en-cours'
import { useVenteEnCours } from '../features/transactions/use-vente-en-cours'

type Etat =
  { phase: 'chargement' } | { phase: 'erreur'; message: string } | { phase: 'pret'; bien: Bien }

const ID_FORMULAIRE = 'formulaire-bien'

/** Amène une section à l'écran (sommaire, ancre de l'adresse) et y met le curseur. */
function allerA(section: SectionBien) {
  const element = document.getElementById(idSectionBien(section))
  if (element === null) return
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ block: 'start', behavior: reduit ? 'auto' : 'smooth' })
  element.querySelector<HTMLElement>('input, select, textarea, button')?.focus({
    preventScroll: true,
  })
}

/**
 * Modifier un bien (maquette b06, étape H.10) : le formulaire complet en six sections
 * (Adresse, Le bien, Prix, Diagnostics, Propriétaires, Description), avec un sommaire ancré à
 * gauche sur ordinateur et en pastilles sur tablette ; Annuler et Enregistrer à droite du
 * titre, et collés en bas de l'écran au téléphone. Mêmes champs par type et mêmes règles
 * qu'avant (`preparerBien` ; en changeant de type, les champs propres à l'ancien type sont
 * vidés à l'enregistrement). Les propriétaires s'enregistrent à chaque geste, comme sur la
 * fiche ; les honoraires se lisent ici et se modifient sur le mandat.
 */
export default function ModifierBien() {
  const { id = '' } = useParams()
  const naviguer = useNavigate()
  const location = useLocation()
  const { notifier } = useNotifications()
  const taille = useTailleEcran()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [brouillon, setBrouillon] = useState<BrouillonBien | null>(null)
  // Le brouillon tel qu'à l'ouverture, pour savoir s'il y a quelque chose à enregistrer.
  const [initial, setInitial] = useState<BrouillonBien | null>(null)
  const [motifPrix, setMotifPrix] = useState<Proposition<MotifPrix>>(PROPOSITION_VIDE)
  const [erreurs, setErreurs] = useState<ErreursBien>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  // Une fois la fiche enregistrée, on repart sans la question « Quitter sans enregistrer ? ».
  const [enregistre, setEnregistre] = useState(false)
  const [proprietaires, setProprietaires] = useState<EtatProprietaires>({ phase: 'chargement' })
  const [versionProprietaires, setVersionProprietaires] = useState(0)
  const mandats = useMandatsLies({ bienId: id }, 0)
  const venteEnCours = useVenteEnCours(id)
  const retour = `/biens/${id}`

  useEffect(() => {
    let actif = true
    void lireBien(exigerSupabase(), id).then((resultat) => {
      if (!actif) return
      if (resultat.ok) {
        setBrouillon(brouillonBienDepuis(resultat.donnees))
        setInitial(brouillonBienDepuis(resultat.donnees))
        setEtat({ phase: 'pret', bien: resultat.donnees })
      } else setEtat({ phase: 'erreur', message: resultat.erreur.message })
    })
    return () => {
      actif = false
    }
  }, [id])

  useEffect(() => {
    let actif = true
    void listerProprietaires(exigerSupabase(), id).then((resultat) => {
      if (!actif) return
      setProprietaires(
        resultat.ok
          ? { phase: 'pret', proprietaires: resultat.donnees }
          : { phase: 'erreur', message: resultat.erreur.message },
      )
    })
    return () => {
      actif = false
    }
  }, [id, versionProprietaires])

  // « Modifier » d'une carte de la fiche mène à `…/modifier#diagnostics` : la section, une
  // fois lue.
  const pret = etat.phase === 'pret'
  useEffect(() => {
    if (!pret) return
    const section = sectionBienDemandee(location.hash)
    if (section !== null) window.requestAnimationFrame(() => allerA(section))
  }, [pret, location.hash])

  const prixConnu = etat.phase === 'pret' ? etat.bien.prix : null

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    if (brouillon === null) return
    const preparation = preparerBien(brouillon)
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) {
      setEchec('Une information est à corriger : elle est signalée en rouge dans le formulaire.')
      // Le formulaire est long : on amène à l'écran le premier champ en erreur.
      window.requestAnimationFrame(() => {
        const champ = document.querySelector<HTMLElement>('[aria-invalid="true"]')
        champ?.scrollIntoView({ block: 'center' })
        champ?.focus({ preventScroll: true })
      })
      return
    }
    setEnvoi(true)
    setEchec(null)
    const client = exigerSupabase()
    // Le prix d'abord, avec son motif : la base les note ensemble dans l'historique.
    const prix = preparation.valeurs.prix ?? null
    const motive = !estVide(motifPrix) && prix !== null && prixChange(prixConnu, brouillon.prix)
    if (motive) {
      const change = await changerPrixBien(client, id, prix, motifPrix)
      if (!change.ok) {
        setEnvoi(false)
        setEchec(`L'enregistrement a échoué. ${change.erreur.message}`)
        return
      }
    }
    const resultat = await modifierBien(client, id, preparation.valeurs)
    if (!resultat.ok) {
      setEnvoi(false)
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    // Adresse changée à la main : la base a effacé l'ancienne position, on cherche la nouvelle.
    await placerApresEnregistrement(client, resultat.donnees)
    setEnvoi(false)
    notifier('succes', 'Bien enregistré')
    setEnregistre(true)
  }

  // Après le rendu où la retenue est levée.
  useEffect(() => {
    if (enregistre) void naviguer(retour)
  }, [enregistre, naviguer, retour])

  if (etat.phase !== 'pret' || brouillon === null) {
    return (
      <Page titre="Modifier le bien" retour={{ vers: retour, libelle: 'Fiche' }}>
        {etat.phase === 'erreur' ? (
          <Message genre="erreur">La fiche n'a pas pu être ouverte. {etat.message}</Message>
        ) : (
          <EtatChargement />
        )}
      </Page>
    )
  }

  const { bien } = etat
  const modifie = brouillonModifie(initial, brouillon)
  const sections = sectionsDuType(brouillon.type)
  const mandatActif = mandats.phase === 'pret' ? mandats.actif : null
  const honoraires =
    mandatActif === null ? (
      <p className="text-encre-douce">
        Les honoraires se notent avec le mandat, au passage du projet de vente à « Mandat signé ».
      </p>
    ) : (
      <p className="flex flex-col gap-1">
        <span className="font-semibold">Honoraires</span>
        <span>
          {resumeHonoraires(mandatActif, formaterPrix) ?? 'Pas encore notés sur le mandat.'}
        </span>
        <Link to={`/mandats/${mandatActif.id}`} className={`${CLASSES_LIEN} self-start`}>
          Les modifier sur le mandat
        </Link>
      </p>
    )

  const boutons = (
    <>
      <Bouton variante="secondaire" onClick={() => void naviguer(retour)}>
        Annuler
      </Bouton>
      {/* Règle 2 : « Enregistrer » ne passe au bleu qu'une fois quelque chose modifié. */}
      <Bouton
        type="submit"
        form={ID_FORMULAIRE}
        variante={modifie ? 'principal' : 'secondaire'}
        disabled={envoi}
      >
        {envoi ? 'Enregistrement…' : 'Enregistrer'}
      </Bouton>
    </>
  )

  return (
    <Page
      titre="Modifier le bien"
      enTete={
        <EnTetePage
          fil={[
            { libelle: 'Biens', vers: adresseBiensMemorisee() },
            { libelle: bien.adresse, vers: retour },
            { libelle: 'Modifier' },
          ]}
          titre="Modifier le bien"
          {...(taille === 'telephone' ? {} : { autresActions: boutons })}
        />
      }
    >
      <ConfirmationDepart
        actif={modifie && !enregistre}
        explication="Les modifications de ce bien ne sont pas enregistrées : elles seront perdues. Les propriétaires, eux, sont déjà enregistrés."
      />
      {taille === 'tablette' && (
        <nav aria-label="Sections du formulaire" className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => allerA(section.id)}
              className="inline-flex min-h-11 items-center rounded-full bg-surface px-3.5 text-sm font-medium text-encre ring-1 ring-bord-fort/40 ring-inset hover:bg-creux focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-texte"
            >
              {section.libelle}
            </button>
          ))}
        </nav>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
        {taille === 'ordinateur' && (
          <nav aria-label="Sections du formulaire" className="sticky top-10">
            <ul className="flex flex-col gap-0.5 border-l border-bord">
              {sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => allerA(section.id)}
                    className="-ml-px flex min-h-11 w-full items-center border-l-2 border-transparent px-3 text-left text-sm font-medium text-encre-douce hover:border-bord-fort hover:text-encre focus-visible:outline-2 focus-visible:outline-accent-texte"
                  >
                    {section.libelle}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="flex min-w-0 flex-col gap-4">
          <FormulaireBien
            verrous={verrousBien({ mandatActif: mandatActif !== null, venteEnCours })}
            brouillon={brouillon}
            erreurs={erreurs}
            onChange={setBrouillon}
            envoi={{ id: ID_FORMULAIRE, onSubmit: (evenement) => void enregistrer(evenement) }}
            rattachement={
              <LienRueBien zoneId={bien.zone_id} bienId={bien.id} prefixe="Rangé dans la rue" />
            }
            motifPrix={
              prixChange(prixConnu, brouillon.prix) ? (
                <ChoixPropositions
                  libelle="Motif du changement"
                  mention="facultatif"
                  groupes={MOTIFS_PRIX}
                  valeur={motifPrix}
                  onChange={setMotifPrix}
                  longueurMax={LONGUEUR_MAX_MOTIF_PRIX}
                  exemple="Trois visiteurs ont cité le prix"
                />
              ) : undefined
            }
            honoraires={honoraires}
            // Les propriétaires s'enregistrent à chaque geste : leur carte est posée entre les
            // balises de formulaire (ses fenêtres ont leurs propres formulaires).
            proprietaires={
              <ProprietairesBien
                bienId={bien.id}
                etat={proprietaires}
                onChangement={() => setVersionProprietaires((v) => v + 1)}
                lectureSeule={bien.archived_at !== null}
              />
            }
          />
          {echec !== null && <Message genre="erreur">{echec}</Message>}
        </div>
      </div>
      {taille === 'telephone' && (
        <BarreActionsFiche libelle="Enregistrer les modifications">
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{boutons}</div>
        </BarreActionsFiche>
      )}
    </Page>
  )
}
