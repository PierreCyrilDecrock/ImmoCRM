import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNotifications } from '../../components/notifications-contexte'
import { exigerSupabase } from '../../lib/supabase'
import type { Json } from '../../lib/types-base'
import {
  biensCommuns,
  contenuDuContour,
  contourVersTrace,
  validerTrace,
  zonesDessinees,
  type Chevauchement,
  type Sommet,
} from '../zones/contour'
import {
  annulerSommet,
  assezDeSommets,
  deplacerSommet,
  erreurDuTrace,
  fermerTrace,
  insererSommet,
  poserSommet,
  supprimerSommet,
  TRACE_VIDE,
  type EtatTrace,
} from '../zones/trace'
import {
  creerZoneDessinee,
  lireApercuContour,
  modifierZone,
  validerZone,
  type Zone,
} from '../zones/zones'
import type { PointCarte } from './carte'

/** Ce que le décompte en direct montre. `null` : pas encore connu (« – » ou « … »). */
export type DecompteTrace = {
  rues: number | null
  biens: number | null
  /** Les contacts viennent de la base, après une courte pause. `undefined` : en cours. */
  contacts: number | null | undefined
  /** Les noms des rues touchées. */
  ruesNoms: string[]
}

export type TraceZone = {
  /** Le mode tracé est ouvert. */
  actif: boolean
  /** L'identifiant de la zone retouchée, ou `null` pour une nouvelle zone. */
  retouche: string | null
  /** Le titre du panneau : « Nouvelle zone », « Modifier le tracé ». */
  titre: string
  trace: EtatTrace
  nom: string
  setNom: (nom: string) => void
  /** Le message du dernier refus (tracé qui se croise, nom manquant, échec d'enregistrement). */
  erreur: string | null
  decompte: DecompteTrace
  chevauchements: Chevauchement[]
  enregistrement: boolean
  /** Le tracé a trois points au moins, valide, et la zone a un nom : on peut enregistrer. */
  peutEnregistrer: boolean
  /** Pour cadrer la carte quand une retouche s'ouvre. */
  cadrage: { sommets: readonly Sommet[] } | null
  demarrer: () => void
  retoucher: (zone: Zone) => void
  /** Ouvre le tracé sur un contour déjà fermé (zone créée depuis une commune ou un IRIS). */
  demarrerDepuis: (sommets: readonly Sommet[], nom: string) => void
  poser: (sommet: Sommet) => void
  terminer: () => boolean
  annuler: () => void
  deplacer: (indice: number, sommet: Sommet) => void
  /** Ajoute un sommet entre le sommet `indice` et le suivant (tracé fermé). */
  inserer: (indice: number, sommet: Sommet) => void
  /** Retire un sommet (tracé fermé, trois sommets au moins). */
  supprimer: (indice: number) => void
  abandonner: () => void
  enregistrer: () => void
}

const PAUSE_CONTACTS_MS = 300

/**
 * Le tracé d'une zone sur la carte (étape I.2) : l'état du tracé, le décompte en direct (biens
 * et rues calculés ici, d'après les points déjà chargés ; contacts demandés à la base après une
 * courte pause), les chevauchements, puis l'enregistrement. Les règles sont dans `contour.ts` et
 * `trace.ts`, testées ; ce crochet ne fait que les relier à la page.
 */
export function useTracerZone(options: {
  points: readonly PointCarte[]
  zones: readonly Zone[]
  /** Appelé après l'enregistrement : la page relit la carte et les zones. */
  onEnregistree: (zone: Zone) => void
  /** Appelé quand le mode se ferme (enregistré ou abandonné). */
  onFerme: () => void
}): TraceZone {
  const { points, zones, onEnregistree, onFerme } = options
  const { notifier } = useNotifications()
  const [actif, setActif] = useState(false)
  const [retouche, setRetouche] = useState<string | null>(null)
  const [trace, setTrace] = useState<EtatTrace>(TRACE_VIDE)
  const [nom, setNomBrut] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [enregistrement, setEnregistrement] = useState(false)
  const [cadrage, setCadrage] = useState<{ sommets: readonly Sommet[] } | null>(null)
  const [contactsLus, setContactsLus] = useState<{ cle: string; n: number | null } | null>(null)

  const controle = useMemo(
    () => (assezDeSommets(trace) ? validerTrace(trace.sommets) : null),
    [trace],
  )
  const contour = controle !== null && controle.ok ? controle.contour : null
  const cle = contour === null ? null : JSON.stringify(contour)

  const contenu = useMemo(
    () => (contour === null ? null : contenuDuContour(contour, points)),
    [contour, points],
  )
  const dessinees = useMemo(() => zonesDessinees(zones), [zones])
  const chevauchements = useMemo(
    () => (contour === null ? [] : biensCommuns(contour, dessinees, points, retouche)),
    [contour, dessinees, points, retouche],
  )
  const ruesNoms = useMemo(() => {
    if (contenu === null) return []
    const noms = new Map(zones.filter((z) => z.type === 'rue').map((z) => [z.id, z.nom]))
    return contenu.ruesIds.map((id) => noms.get(id)).filter((n): n is string => n !== undefined)
  }, [contenu, zones])

  // Les contacts : un appel à la base par tracé, au plus un toutes les 300 ms.
  useEffect(() => {
    if (cle === null) return
    let vivant = true
    const minuteur = window.setTimeout(() => {
      void lireApercuContour(exigerSupabase(), JSON.parse(cle) as Json).then((resultat) => {
        if (vivant) setContactsLus({ cle, n: resultat.ok ? resultat.donnees.contacts : null })
      })
    }, PAUSE_CONTACTS_MS)
    return () => {
      vivant = false
      window.clearTimeout(minuteur)
    }
  }, [cle])

  const decompte: DecompteTrace = {
    rues: contenu === null ? null : contenu.ruesIds.length,
    biens: contenu === null ? null : contenu.biens,
    contacts:
      cle === null
        ? null
        : contactsLus !== null && contactsLus.cle === cle
          ? contactsLus.n
          : undefined,
    ruesNoms,
  }

  const erreurRetouche = erreurDuTrace(trace)
  const nomValide = validerZone({ nom, type: 'zone', commune: '', notes: '' }).ok
  const peutEnregistrer = actif && contour !== null && erreurRetouche === null && nomValide

  const fermer = useCallback(() => {
    setActif(false)
    setRetouche(null)
    setTrace(TRACE_VIDE)
    setNomBrut('')
    setErreur(null)
    setCadrage(null)
    setEnregistrement(false)
    onFerme()
  }, [onFerme])

  const demarrer = useCallback(() => {
    setActif(true)
    setRetouche(null)
    setTrace(TRACE_VIDE)
    setNomBrut('')
    setErreur(null)
  }, [])

  const retoucher = useCallback((zone: Zone) => {
    const sommets = contourVersTrace(zone.contour)
    if (sommets === null) return
    setActif(true)
    setRetouche(zone.id)
    setTrace({ sommets, ferme: true })
    setNomBrut(zone.nom)
    setErreur(null)
    setCadrage({ sommets })
  }, [])

  const demarrerDepuis = useCallback((sommets: readonly Sommet[], nom: string) => {
    setActif(true)
    setRetouche(null)
    setTrace({ sommets: [...sommets], ferme: true })
    setNomBrut(nom)
    setErreur(null)
    setCadrage({ sommets })
  }, [])

  const poser = useCallback((sommet: Sommet) => {
    setErreur(null)
    setTrace((avant) => poserSommet(avant, sommet))
  }, [])

  const terminer = useCallback(() => {
    const resultat = fermerTrace(trace)
    if (!resultat.ok) {
      setErreur(resultat.message)
      return false
    }
    setErreur(null)
    setTrace(resultat.trace)
    return true
  }, [trace])

  const annuler = useCallback(() => {
    setErreur(null)
    setTrace((avant) => annulerSommet(avant))
  }, [])

  const deplacer = useCallback((indice: number, sommet: Sommet) => {
    setErreur(null)
    setTrace((avant) => deplacerSommet(avant, indice, sommet))
  }, [])

  const inserer = useCallback((indice: number, sommet: Sommet) => {
    setErreur(null)
    setTrace((avant) => insererSommet(avant, indice, sommet))
  }, [])

  const supprimer = useCallback((indice: number) => {
    setErreur(null)
    setTrace((avant) => supprimerSommet(avant, indice))
  }, [])

  const enregistrer = useCallback(() => {
    const saisie = validerZone({ nom, type: 'zone', commune: '', notes: '' })
    if (!saisie.ok) {
      setErreur(saisie.erreurs.nom ?? 'Donnez un nom à la zone.')
      return
    }
    const controleFinal = validerTrace(trace.sommets)
    // Un tracé encore ouvert (trois points au moins) se ferme tout seul à l'enregistrement.
    if (!controleFinal.ok) {
      setErreur(controleFinal.message)
      return
    }
    const client = exigerSupabase()
    const contourJson = controleFinal.contour as unknown as Json
    setEnregistrement(true)
    setErreur(null)
    const appel =
      retouche === null
        ? creerZoneDessinee(client, { nom: saisie.valeurs.nom, contour: contourJson })
        : modifierZone(client, retouche, { nom: saisie.valeurs.nom, contour: contourJson })
    void appel.then((resultat) => {
      if (!resultat.ok) {
        setEnregistrement(false)
        setErreur(resultat.erreur.message)
        return
      }
      notifier(
        'succes',
        retouche === null ? `Zone « ${resultat.donnees.nom} » enregistrée.` : 'Tracé enregistré.',
      )
      // La zone est signalée avant la fermeture : le retour à la fenêtre de campagne (I.5) la lit.
      onEnregistree(resultat.donnees)
      fermer()
    })
  }, [nom, trace, retouche, notifier, fermer, onEnregistree])

  return {
    actif,
    retouche,
    titre: retouche === null ? 'Nouvelle zone' : 'Modifier le tracé',
    trace,
    nom,
    setNom: (valeur) => {
      setNomBrut(valeur)
      setErreur(null)
    },
    erreur: erreurRetouche ?? erreur,
    decompte,
    chevauchements,
    enregistrement,
    peutEnregistrer,
    cadrage,
    demarrer,
    retoucher,
    demarrerDepuis,
    poser,
    terminer,
    annuler,
    deplacer,
    inserer,
    supprimer,
    abandonner: fermer,
    enregistrer,
  }
}
