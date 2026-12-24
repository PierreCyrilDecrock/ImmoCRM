import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import BarreActionsFiche from '../components/BarreActionsFiche'
import Bouton from '../components/Bouton'
import ConfirmationDepart from '../components/ConfirmationDepart'
import EnTetePage from '../components/EnTetePage'
import EtatChargement from '../components/EtatChargement'
import Message from '../components/Message'
import { useNotifications } from '../components/notifications-contexte'
import Page from '../components/Page'
import AlerteDoublons from '../features/contacts/AlerteDoublons'
import {
  brouillonDepuis,
  lireContact,
  modifierContact,
  nomComplet,
  preparerContact,
  type BrouillonContact,
  type Contact,
  type ErreursContact,
  type ValeursContact,
} from '../features/contacts/contacts'
import { chercherDoublons, doublonsAVerifier } from '../features/contacts/doublons'
import FormulaireContact from '../features/contacts/FormulaireContact'
import {
  idSection,
  SECTIONS_CONTACT,
  sectionDemandee,
  type SectionContact,
} from '../features/contacts/sections-contact'
import { brouillonModifie } from '../lib/brouillon'
import { useTailleEcran } from '../lib/ecran'
import { exigerSupabase } from '../lib/supabase'

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; contact: Contact; recommandePar: Contact | null }

const ID_FORMULAIRE = 'formulaire-contact'

/** Amène une section à l'écran (sommaire, ancre de l'adresse) et y met le curseur. */
function allerA(section: SectionContact) {
  const element = document.getElementById(idSection(section))
  if (element === null) return
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ block: 'start', behavior: reduit ? 'auto' : 'smooth' })
  element.querySelector<HTMLElement>('input, select, textarea, button')?.focus({
    preventScroll: true,
  })
}

/**
 * Modifier un contact (maquette c04, étape H.8) : le formulaire complet en six sections
 * (Identité, Coordonnées, Rôles et suivi, Origine, Consentement, À savoir), avec un sommaire
 * ancré à gauche sur ordinateur et en pastilles sur tablette ; Annuler et Enregistrer à droite
 * du titre, et collés en bas de l'écran au téléphone. Mêmes règles qu'avant (`preparerContact` :
 * téléphones français, courriels, dates) ; si le nom, un téléphone ou un courriel change, les
 * fiches qui se ressemblent sont signalées avant d'enregistrer (« Enregistrer quand même »).
 */
export default function ModifierContact() {
  const { id = '' } = useParams()
  const naviguer = useNavigate()
  const location = useLocation()
  const { notifier } = useNotifications()
  const taille = useTailleEcran()
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' })
  const [brouillon, setBrouillon] = useState<BrouillonContact | null>(null)
  // Le brouillon tel qu'à l'ouverture, pour savoir s'il y a quelque chose à enregistrer.
  const [initial, setInitial] = useState<BrouillonContact | null>(null)
  const [erreurs, setErreurs] = useState<ErreursContact>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  // Une fois la fiche enregistrée, on repart sans la question « Quitter sans enregistrer ? ».
  const [enregistre, setEnregistre] = useState(false)
  // Les fiches qui ressemblent à la saisie, et les valeurs pour lesquelles on les a cherchées.
  const [doublons, setDoublons] = useState<{ fiches: Contact[]; valeurs: ValeursContact } | null>(
    null,
  )
  const retour = `/contacts/${id}`

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    async function charger() {
      const fiche = await lireContact(client, id)
      if (!fiche.ok) return fiche
      // Le nom de la personne qui a recommandé : son absence n'empêche pas de modifier le reste.
      const origine =
        fiche.donnees.recommande_par_id === null
          ? null
          : await lireContact(client, fiche.donnees.recommande_par_id)
      const recommandePar = origine !== null && origine.ok ? origine.donnees : null
      return { ok: true, contact: fiche.donnees, recommandePar } as const
    }
    void charger().then((resultat) => {
      if (!actif) return
      if (!resultat.ok) {
        setEtat({ phase: 'erreur', message: resultat.erreur.message })
        return
      }
      setBrouillon(brouillonDepuis(resultat.contact))
      setInitial(brouillonDepuis(resultat.contact))
      setEtat({ phase: 'pret', contact: resultat.contact, recommandePar: resultat.recommandePar })
    })
    return () => {
      actif = false
    }
  }, [id])

  // « Enregistrer son accord » mène à `…/modifier#consentement` : la section, une fois lue.
  const pret = etat.phase === 'pret'
  useEffect(() => {
    if (!pret) return
    const section = sectionDemandee(location.hash)
    if (section !== null) window.requestAnimationFrame(() => allerA(section))
  }, [pret, location.hash])

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault()
    if (brouillon === null) return
    const preparation = preparerContact(brouillon)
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
    const avant = initial === null ? null : preparerContact(initial)
    // Les doublons déjà montrés pour cette même saisie : « Enregistrer quand même ».
    const dejaMontres =
      doublons !== null && !brouillonModifie(doublons.valeurs, preparation.valeurs)
    if (
      !dejaMontres &&
      (avant === null || !avant.ok || doublonsAVerifier(avant.valeurs, preparation.valeurs))
    ) {
      const controle = await chercherDoublons(client, preparation.valeurs, id)
      // Un échec de la recherche n'empêche pas d'enregistrer : la vérification est une aide.
      if (controle.ok && controle.donnees.length > 0) {
        setEnvoi(false)
        setDoublons({ fiches: controle.donnees, valeurs: preparation.valeurs })
        window.scrollTo({ top: 0 })
        return
      }
    }
    const resultat = await modifierContact(client, id, preparation.valeurs)
    setEnvoi(false)
    if (!resultat.ok) {
      setEchec(`L'enregistrement a échoué. ${resultat.erreur.message}`)
      return
    }
    notifier('succes', 'Contact enregistré')
    setEnregistre(true)
  }

  // Après le rendu où la retenue est levée.
  useEffect(() => {
    if (enregistre) void naviguer(retour)
  }, [enregistre, naviguer, retour])

  if (etat.phase !== 'pret' || brouillon === null) {
    return (
      <Page titre="Modifier le contact" retour={{ vers: retour, libelle: 'Fiche' }}>
        {etat.phase === 'erreur' ? (
          <Message genre="erreur">La fiche n'a pas pu être ouverte. {etat.message}</Message>
        ) : (
          <EtatChargement />
        )}
      </Page>
    )
  }

  const nom = nomComplet(etat.contact)
  const modifie = brouillonModifie(initial, brouillon)
  const forcer = doublons !== null && !brouillonModifie(doublons.valeurs, preparerValeurs())
  const libelleEnregistrer = envoi
    ? 'Enregistrement…'
    : forcer
      ? 'Enregistrer quand même'
      : 'Enregistrer'

  /** Les valeurs de la saisie en cours, si elle est valable (pour « Enregistrer quand même »). */
  function preparerValeurs(): ValeursContact | null {
    if (brouillon === null) return null
    const preparation = preparerContact(brouillon)
    return preparation.ok ? preparation.valeurs : null
  }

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
        {libelleEnregistrer}
      </Bouton>
    </>
  )

  return (
    <Page
      titre={`Modifier ${nom}`}
      enTete={
        <EnTetePage
          fil={[
            { libelle: 'Contacts', vers: '/contacts' },
            { libelle: nom, vers: retour },
            { libelle: 'Modifier' },
          ]}
          titre={`Modifier ${nom}`}
          {...(taille === 'telephone' ? {} : { autresActions: boutons })}
        />
      }
    >
      <ConfirmationDepart
        actif={modifie && !enregistre}
        explication="Les modifications de cette fiche ne sont pas enregistrées : elles seront perdues."
      />
      {taille === 'tablette' && (
        <nav aria-label="Sections du formulaire" className="flex flex-wrap gap-2">
          {SECTIONS_CONTACT.map((section) => (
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
              {SECTIONS_CONTACT.map((section) => (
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
        <form
          id={ID_FORMULAIRE}
          noValidate
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(evenement) => void enregistrer(evenement)}
        >
          {doublons !== null && forcer && (
            <AlerteDoublons
              doublons={doublons.fiches}
              valeurs={doublons.valeurs}
              forcer="Enregistrer quand même"
            />
          )}
          <FormulaireContact
            brouillon={brouillon}
            erreurs={erreurs}
            onChange={setBrouillon}
            idContact={id}
            recommandePar={etat.recommandePar}
          />
          {echec !== null && <Message genre="erreur">{echec}</Message>}
        </form>
      </div>
      {taille === 'telephone' && (
        <BarreActionsFiche libelle="Enregistrer les modifications">
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{boutons}</div>
        </BarreActionsFiche>
      )}
    </Page>
  )
}
