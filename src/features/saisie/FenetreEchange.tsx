import { animer } from '../../lib/mouvement'
import { departCochee } from '../taches/departs'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import Bouton from '../../components/Bouton'
import EtapesFenetre from '../../components/EtapesFenetre'
import FenetreModale from '../../components/FenetreModale'
import Message from '../../components/Message'
import { useNotifications } from '../../components/notifications-contexte'
import { estEnregistrement, rappelEnregistrer } from '../../lib/clavier'
import { dateDuJour, heureDuMoment } from '../../lib/dates'
import { exigerSupabase } from '../../lib/supabase'
import type { TypeActivite } from '../activites/activites'
import { listerProjetsAcquereursDuContact } from '../acquereurs/projets-acquereurs'
import type { Bien } from '../biens/biens'
import { lireContact, nomComplet, type Contact } from '../contacts/contacts'
import { lienDeFiche, type FicheOrigine } from '../liens/fiche-origine'
import { lienProjetDe } from '../liens/lien-projet'
import { listerProjetsVendeursLies, projetEnCoursDuBien } from '../projets/projets-vendeurs'
import { typeActiviteDeTache } from '../relances/boucle'
import { listerTachesLiees, type Tache, type TacheAffichee } from '../taches/taches'
import AutreCreation from './AutreCreation'
import { useReglagesRelance } from './delais-relance'
import {
  aGarder,
  brouillonDepuisGarde,
  brouillonEchange,
  brouillonMemorise,
  choisirContact,
  cleLien,
  enregistrerEchange,
  ficheEchange,
  lienRetenu,
  memoriserBrouillon,
  messageEchange,
  optionsLien,
  oublierBrouillon,
  preparerEchange,
  resteePrevue,
  tacheClose,
  verifierEtape1,
  type BrouillonEchange,
  type BrouillonGarde,
  type ErreursEchange,
  type EtapeEchange,
  type ProjetLiable,
  mentionRendezVousAVenir,
} from './echange'
import EtapeCeQuiSestDit from './EtapeCeQuiSestDit'
import EtapeEtEnsuite from './EtapeEtEnsuite'
import EtapeQuiQuoi from './EtapeQuiQuoi'

/** D'où la fenêtre est ouverte, et ce qu'on sait déjà. */
export type OuvertureEchange = {
  /** La fiche ouverte (contact, bien, projet) : son contact est préchoisi, l'échange lui est lié. */
  fiche?: FicheOrigine
  /**
   * Fiches Bien et Projet : les personnes avec qui l'échange a pu avoir lieu (propriétaires,
   * acquéreur et co-acquéreur), la première choisie d'emblée.
   */
  contacts?: readonly Contact[]
  /** Une tâche cochée : la fenêtre s'ouvre à l'étape 2, la tâche à clore cochée. */
  tache?: TacheAffichee
  /** Le type touché (pastille de l'onglet Activité). */
  type?: TypeActivite
  /** Un message envoyé à partir d'un modèle, qui fait la tâche (étape 2.8). */
  prerempli?: { type: TypeActivite; compteRendu: string }
}

type Props = OuvertureEchange & {
  onFermer: () => void
  /** Appelé après l'enregistrement : la page affichée se relit. */
  onEnregistre: () => void
  /** Ouverte par la saisie rapide : « Créer autre chose » ramène au menu Créer. */
  onAutreChose?: () => void
}

const ETAPES = ['Qui et quoi', 'Ce qui s’est dit', 'Et ensuite'] as const

/** La clé du brouillon : la tâche cochée, la fiche ouverte, ou `libre`. */
function origineDe({ tache, fiche }: OuvertureEchange): string {
  if (tache !== undefined) return `tache.${tache.tache.id}`
  if (fiche !== undefined) return ficheEchange(lienDeFiche(fiche))
  return 'libre'
}

/** Les personnes proposées d'un toucher à l'étape 1. */
function personnesProposees({ fiche, contacts, tache }: OuvertureEchange): readonly Contact[] {
  if (tache?.contact != null) return [tache.contact]
  if (fiche?.contact !== undefined) return [fiche.contact]
  if (contacts !== undefined) return contacts
  if (fiche?.projet?.contact != null) return [fiche.projet.contact]
  return []
}

/** Les projets et biens connus sans rien lire : ceux de la fiche et de la tâche. */
function liensConnus({ fiche, tache }: OuvertureEchange): {
  projets: ProjetLiable[]
  biens: Bien[]
  parDefaut: string | null
} {
  if (tache !== undefined) {
    const projet = lienProjetDe(tache.tache)
    return {
      projets: projet === null ? [] : [{ lien: projet, bien: tache.bien, nom: null }],
      biens: tache.bien === null ? [] : [tache.bien],
      parDefaut: cleLien({ bien: tache.bien, projet }),
    }
  }
  if (fiche?.projet !== undefined) {
    const { lien, bien, contact } = fiche.projet
    return {
      projets: [{ lien, bien, nom: contact === null ? null : nomComplet(contact) }],
      biens: bien === null ? [] : [bien],
      parDefaut: cleLien({ projet: lien }),
    }
  }
  if (fiche?.bien !== undefined) {
    return { projets: [], biens: [fiche.bien], parDefaut: cleLien({ bien: fiche.bien }) }
  }
  return { projets: [], biens: [], parDefaut: null }
}

/** Les projets en cours d'une personne, de vente et d'achat. */
async function projetsDuContact(contactId: string): Promise<ProjetLiable[]> {
  const client = exigerSupabase()
  const enCours = (etat: string) => etat === 'actif' || etat === 'a_recontacter'
  const [vendeurs, acquereurs] = await Promise.all([
    listerProjetsVendeursLies(client, { contactId }),
    listerProjetsAcquereursDuContact(client, contactId),
  ])
  const projets: ProjetLiable[] = []
  if (vendeurs.ok) {
    for (const affiche of vendeurs.donnees) {
      if (!enCours(affiche.projet.etat)) continue
      projets.push({
        lien: { genre: 'vendeur', id: affiche.id },
        bien: affiche.bien,
        nom: null,
      })
    }
  }
  if (acquereurs.ok) {
    for (const affiche of acquereurs.donnees) {
      if (!enCours(affiche.projet.etat)) continue
      projets.push({
        lien: { genre: 'acquereur', id: affiche.id },
        bien: null,
        nom: affiche.contact === null ? null : nomComplet(affiche.contact),
      })
    }
  }
  return projets
}

/**
 * « Consigner un échange » en trois étapes (étape H.4, maquettes s01 à s04) : Qui et quoi,
 * Ce qui s'est dit, Et ensuite. Chaque étape tient sans défiler sur ordinateur ; au
 * téléphone, la fenêtre prend tout l'écran et suit le clavier. Entrée passe à l'étape
 * suivante, « ‹ Retour » revient sans rien perdre, ⌘ Entrée (Ctrl Entrée) enregistre. La
 * saisie est gardée sur l'appareil deux semaines et reprise à la réouverture.
 */
export default function FenetreEchange({
  onFermer,
  onEnregistre,
  onAutreChose,
  ...ouverture
}: Props) {
  const { notifier } = useNotifications()
  const aujourdhui = dateDuJour()
  const { delais, automatisations } = useReglagesRelance()
  // Ce qui décrit l'ouverture ne change pas tant que la fenêtre est ouverte.
  const [depart] = useState(ouverture)
  const origine = origineDe(depart)
  const proposes = personnesProposees(depart)
  const connus = useMemo(() => liensConnus(depart), [depart])
  const sansContactPermis = depart.fiche?.bien !== undefined
  const cochee = depart.tache?.tache ?? null
  const rendezVousAVenir =
    cochee !== null && cochee.etat === 'a_faire'
      ? mentionRendezVousAVenir(cochee, { date: aujourdhui, heure: heureDuMoment() })
      : null

  const [repris, setRepris] = useState<BrouillonGarde | null>(() => brouillonMemorise(origine))
  const [etape, setEtape] = useState<EtapeEchange>(() =>
    repris !== null ? repris.etape : depart.tache !== undefined ? 2 : 1,
  )
  const [brouillon, setBrouillon] = useState<BrouillonEchange>(() => {
    const maintenant = { date: aujourdhui, heure: heureDuMoment() }
    const premier = proposes[0] ?? null
    if (repris !== null) {
      const contact =
        repris.contactId === 'aucun'
          ? null
          : (proposes.find((personne) => personne.id === repris.contactId) ??
            (repris.contactId === '' ? premier : null))
      return brouillonDepuisGarde(repris, contact, maintenant)
    }
    const type =
      depart.prerempli?.type ??
      depart.type ??
      (depart.tache === undefined ? 'appel' : typeActiviteDeTache(depart.tache.tache.categorie))
    return {
      ...brouillonEchange(premier, maintenant, type),
      compteRendu: depart.prerempli?.compteRendu ?? '',
    }
  })
  /** Les tâches à faire lues, et pour quel contact. */
  const [lues, setLues] = useState<{ pour: string; taches: Tache[] } | null>(null)
  /** Les projets en cours lus, et pour quel contact. */
  const [projetsLus, setProjetsLus] = useState<{ pour: string; projets: ProjetLiable[] } | null>(
    null,
  )
  const [projetDuBien, setProjetDuBien] = useState<ProjetLiable | null>(null)
  const [erreurs, setErreurs] = useState<ErreursEchange>({})
  const [echec, setEchec] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  /** L'activité est déjà au journal (essai interrompu) : seule la tâche reste à créer. */
  const [activiteCreee, setActiviteCreee] = useState(false)
  const corps = useRef<HTMLDivElement>(null)

  const contact = brouillon.contact
  const contactId = contact?.id ?? null

  // Un brouillon repris avec une personne cherchée ailleurs : sa fiche est relue.
  const aRelire =
    repris !== null &&
    contact === null &&
    repris.contactId !== '' &&
    repris.contactId !== 'aucun' &&
    !brouillon.sansContact
      ? repris.contactId
      : null
  useEffect(() => {
    if (aRelire === null) return
    let actif = true
    void lireContact(exigerSupabase(), aRelire).then((resultat) => {
      if (actif && resultat.ok) {
        setBrouillon((actuel) =>
          actuel.contact === null ? { ...actuel, contact: resultat.donnees } : actuel,
        )
      }
    })
    return () => {
      actif = false
    }
  }, [aRelire])

  // Les tâches à faire de la personne : celle que l'échange clôt, et ce qui reste prévu.
  useEffect(() => {
    if (contactId === null) return
    let actif = true
    void listerTachesLiees(exigerSupabase(), { contactId }).then((resultat) => {
      if (!actif) return
      const taches = resultat.ok ? resultat.donnees.map((affichee) => affichee.tache) : []
      setLues({ pour: contactId, taches })
    })
    return () => {
      actif = false
    }
  }, [contactId])

  // Ses projets en cours, proposés dans « Lié à ».
  useEffect(() => {
    if (contactId === null) return
    let actif = true
    void projetsDuContact(contactId).then((projets) => {
      if (actif) setProjetsLus({ pour: contactId, projets })
    })
    return () => {
      actif = false
    }
  }, [contactId])

  // Depuis un bien : son projet de vente en cours, s'il en a un.
  const bienFiche = depart.fiche?.bien ?? null
  useEffect(() => {
    if (bienFiche === null) return
    let actif = true
    void projetEnCoursDuBien(exigerSupabase(), bienFiche.id).then((resultat) => {
      if (actif && resultat.ok && resultat.donnees !== null) {
        setProjetDuBien({
          lien: { genre: 'vendeur', id: resultat.donnees.id },
          bien: bienFiche,
          nom: null,
        })
      }
    })
    return () => {
      actif = false
    }
  }, [bienFiche])

  // La saisie est gardée sur l'appareil à chaque changement : fermer ne la perd pas.
  useEffect(() => {
    if (!activiteCreee) memoriserBrouillon(origine, brouillon, etape)
  }, [origine, brouillon, etape, activiteCreee])

  // À chaque étape, le clavier va au premier choix (ou au texte, à l'étape 2).
  const etapeAffichee = useRef(etape)
  useEffect(() => {
    if (etapeAffichee.current === etape) return
    etapeAffichee.current = etape
    const repere = corps.current?.querySelector<HTMLElement>('[data-autofocus]')
    const champ = 'button:not([disabled]), textarea:not([disabled]), input:not([disabled])'
    const cible = repere?.matches(champ) ? repere : repere?.querySelector<HTMLElement>(champ)
    cible?.focus()
  }, [etape])

  const taches = contactId === null ? [] : lues?.pour === contactId ? lues.taches : null
  const projets = useMemo(() => {
    const tous = [
      ...connus.projets,
      ...(projetDuBien === null ? [] : [projetDuBien]),
      ...(contactId !== null && projetsLus?.pour === contactId ? projetsLus.projets : []),
    ]
    const vus = new Set<string>()
    return tous.filter((projet) => {
      const cle = `${projet.lien.genre}:${projet.lien.id}`
      if (vus.has(cle)) return false
      vus.add(cle)
      return true
    })
  }, [connus, projetDuBien, contactId, projetsLus])
  const options = useMemo(
    () => optionsLien({ projets, biens: connus.biens }),
    [projets, connus.biens],
  )
  const lien = lienRetenu(options, brouillon.lien, connus.parDefaut)
  const { candidate, close } = tacheClose(brouillon, { taches, lien, aujourdhui, cochee })
  const suite = taches === null ? null : resteePrevue(taches, close, aujourdhui, automatisations)

  function changer(suivant: Partial<BrouillonEchange>) {
    setBrouillon((actuel) => ({ ...actuel, ...suivant }))
  }

  function choisir(personne: Contact | null, sansContact = false) {
    setBrouillon((actuel) => choisirContact(actuel, personne, sansContact))
    setErreurs({})
  }

  function continuer() {
    if (etape === 1) {
      const trouvees = verifierEtape1(brouillon, { aujourdhui, sansContactPermis })
      setErreurs(trouvees)
      if (Object.keys(trouvees).length === 0) setEtape(2)
      return
    }
    if (etape === 2) {
      if (brouillon.type === 'note' && brouillon.compteRendu.trim() === '') {
        setErreurs({ compteRendu: 'Écrivez ou dictez la note.' })
        return
      }
      setErreurs({})
      setEtape(3)
    }
  }

  async function enregistrer() {
    if (envoi || taches === null) return
    const preparation = preparerEchange(brouillon, {
      aujourdhui,
      delais,
      automatisations,
      taches,
      close: activiteCreee ? null : close,
      lien,
      sansContactPermis,
    })
    setErreurs(preparation.ok ? {} : preparation.erreurs)
    if (!preparation.ok) {
      setEtape(preparation.etape)
      return
    }
    setEnvoi(true)
    setEchec(null)
    const resultat = await enregistrerEchange(exigerSupabase(), preparation.envoi, activiteCreee)
    setEnvoi(false)
    if (!resultat.ok) {
      setActiviteCreee(resultat.activiteCreee)
      setEchec(resultat.message)
      return
    }
    oublierBrouillon(origine)
    notifier('succes', messageEchange(contact, preparation.envoi.echeance, aujourdhui))
    if (resultat.avertissement !== null) notifier('erreur', resultat.avertissement)
    onFermer()
    // La tâche que l'échange clôt se coche sous la fenêtre, puis la liste se relit.
    if (close === null || activiteCreee) onEnregistre()
    else void departCochee(close.id).finie.then(onEnregistre)
  }

  function soumettre(evenement: FormEvent) {
    evenement.preventDefault()
    if (etape === 3) void enregistrer()
    else continuer()
  }

  function surTouche(evenement: KeyboardEvent<HTMLFormElement>) {
    // Entrée sur une pastille ou une case passe aussi à l'étape suivante (l'espace les
    // touche) : sans cela, elle retoucherait la pastille qui vient d'être choisie.
    const cible = evenement.target
    const choix =
      cible instanceof HTMLElement &&
      (cible.hasAttribute('aria-pressed') ||
        (cible instanceof HTMLInputElement && cible.type === 'checkbox'))
    const entreeSeule =
      evenement.key === 'Enter' &&
      !evenement.altKey &&
      !evenement.shiftKey &&
      !evenement.ctrlKey &&
      !evenement.metaKey
    // À l'étape 3, seul ⌘ Entrée (ou le bouton) enregistre : Entrée dans un champ ne fait rien.
    if (etape === 3 && entreeSeule && cible instanceof HTMLInputElement) {
      evenement.preventDefault()
      return
    }
    const entreeSurChoix = entreeSeule && choix && etape < 3
    if (!estEnregistrement(evenement) && !entreeSurChoix) return
    evenement.preventDefault()
    if (etape === 3) void enregistrer()
    else continuer()
  }

  function effacerRepris() {
    oublierBrouillon(origine)
    setRepris(null)
    setBrouillon(
      brouillonEchange(proposes[0] ?? null, { date: aujourdhui, heure: heureDuMoment() }),
    )
    setEtape(depart.tache !== undefined ? 2 : 1)
  }

  // L'étape suivante entre d'un côté, la précédente de l'autre, et la hauteur suit sans sauter.
  const etapeAvant = useRef(etape)
  const hauteurAvant = useRef(0)
  useLayoutEffect(() => {
    const element = corps.current
    if (element === null) return
    if (etapeAvant.current !== etape) {
      const sens = etape > etapeAvant.current ? 1 : -1
      etapeAvant.current = etape
      animer(
        element,
        [
          { opacity: 0, translate: `${40 * sens}px 0`, height: `${hauteurAvant.current}px` },
          { opacity: 1, translate: '0 0', height: `${element.offsetHeight}px` },
        ],
        { duration: 260 },
      )
    }
    hauteurAvant.current = element.offsetHeight
  })

  const garde = aGarder(brouillon)
  const etatBrouillon =
    repris !== null ? (
      <span className="flex items-center gap-1 text-sm text-encre-douce">
        <span className="max-sm:hidden">Brouillon repris</span>
        <Bouton variante="discret" onClick={effacerRepris} disabled={envoi}>
          Effacer
        </Bouton>
      </span>
    ) : garde ? (
      <span className="text-sm text-encre-douce max-sm:hidden">
        Brouillon gardé sur cet appareil
      </span>
    ) : null

  return (
    <FenetreModale
      ouverte
      large
      suitClavier
      titre="Consigner un échange"
      brouillonGarde
      onFermer={onFermer}
      actionEnTete={
        etatBrouillon === null && onAutreChose === undefined ? undefined : (
          <>
            {etatBrouillon}
            {onAutreChose !== undefined && <AutreCreation onClick={onAutreChose} />}
          </>
        )
      }
      sousEnTete={<EtapesFenetre etapes={ETAPES} etape={etape} />}
      pied={
        <div className="flex w-full items-center gap-2">
          {etape === 1 ? (
            <Bouton variante="discret" onClick={onFermer} disabled={envoi}>
              Annuler
            </Bouton>
          ) : (
            <Bouton
              variante="discret"
              disabled={envoi}
              onClick={() => {
                setErreurs({})
                setEtape(etape === 3 ? 2 : 1)
              }}
            >
              ‹ Retour
            </Bouton>
          )}
          <span className="flex-1" />
          <span className="text-sm text-encre-douce [@media(hover:none)]:hidden" aria-hidden>
            {etape === 3 ? rappelEnregistrer() : 'Entrée pour continuer'}
          </span>
          <Bouton
            type="submit"
            form="consigner-echange"
            disabled={envoi || (etape === 3 && taches === null)}
            aria-keyshortcuts={etape === 3 ? 'Meta+Enter Control+Enter' : 'Enter'}
          >
            {etape < 3
              ? 'Continuer'
              : envoi
                ? 'Enregistrement…'
                : activiteCreee
                  ? 'Réessayer'
                  : 'Enregistrer l’échange'}
          </Bouton>
        </div>
      }
    >
      <form
        id="consigner-echange"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={soumettre}
        onKeyDown={surTouche}
      >
        <div ref={corps} className="flex flex-col gap-5">
          {echec !== null && <Message genre="erreur">{echec}</Message>}
          {rendezVousAVenir !== null && (
            <p role="status" className="text-sm text-alerte">
              {rendezVousAVenir}
            </p>
          )}
          <fieldset disabled={envoi || activiteCreee} className="flex min-w-0 flex-col gap-5">
            {etape === 1 && (
              <EtapeQuiQuoi
                brouillon={brouillon}
                proposes={proposes}
                sansContactPermis={sansContactPermis}
                options={options}
                lien={lien}
                aujourdhui={aujourdhui}
                erreurs={erreurs}
                onChange={changer}
                onChoisir={choisir}
                onEchec={setEchec}
              />
            )}
            {etape === 2 && (
              <EtapeCeQuiSestDit
                brouillon={brouillon}
                lien={lien}
                aujourdhui={aujourdhui}
                candidate={candidate}
                close={close}
                erreurs={erreurs}
                onChange={changer}
                onModifier={() => setEtape(1)}
              />
            )}
          </fieldset>
          {etape === 3 && (
            <fieldset disabled={envoi} className="flex min-w-0 flex-col gap-5">
              <EtapeEtEnsuite
                brouillon={brouillon}
                lien={lien}
                close={activiteCreee ? null : close}
                suite={suite}
                tachesLues={taches !== null}
                aujourdhui={aujourdhui}
                delais={delais}
                erreurs={erreurs}
                onChange={changer}
              />
            </fieldset>
          )}
        </div>
      </form>
    </FenetreModale>
  )
}
