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
  poserSommet,
  TRACE_VIDE,
  type EtatTrace,
} from '../zones/trace'
import type { ElementReprise } from '../zones/reprise'
import {
  convertirEnZone,
  creerZoneDepuisRue,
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
  /** La zone d'avant que l'on reprend (étape I.3), ou `null`. */
  reprise: ElementReprise | null
  /** Le titre du panneau : « Nouvelle zone », « Modifier le tracé » ou « Reprendre … ». */
  titre: string
  trace: EtatTrace
  nom: string
  setNom: (nom: string) => void
  /** Le message du dernier refus (tracé qui se croise, nom manquant, échec d'enregistrement). */
  erreur: string | null
  decompte: DecompteTrace
  chevauchements: Chevauchement[]
  enregistrement: boolean
  /** Le tracé est fermé, valide, et la zone a un nom : on peut enregistrer. */
  peutEnregistrer: boolean
  /** Pour cadrer la carte quand une retouche s'ouvre. */
  cadrage: { sommets: readonly Sommet[] } | null
  demarrer: () => void
  retoucher: (zone: Zone) => void
  /** Reprise : ouvre le tracé sur la proposition (ou vide, « à tracer »), nom prérempli. */
  reprendre: (element: ElementReprise) => void
  poser: (sommet: Sommet) => void
  terminer: () => boolean
  annuler: () => void
  deplacer: (indice: number, sommet: Sommet) => void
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
  const [reprise, setReprise] = useState<ElementReprise | null>(null)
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
  const peutEnregistrer =
    actif && trace.ferme && contour !== null && erreurRetouche === null && nomValide

  const fermer = useCallback(() => {
    setActif(false)
    setRetouche(null)
    setReprise(null)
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
    setReprise(null)
    setTrace(TRACE_VIDE)
    setNomBrut('')
    setErreur(null)
  }, [])

  const reprendre = useCallback((element: ElementReprise) => {
    const sommets = element.proposition === null ? null : contourVersTrace(element.proposition)
    setActif(true)
    setRetouche(null)
    setReprise(element)
    setTrace(sommets === null ? TRACE_VIDE : { sommets, ferme: true })
    setNomBrut(element.nom)
    setErreur(null)
    setCadrage(sommets === null ? null : { sommets })
  }, [])

  const retoucher = useCallback((zone: Zone) => {
    const sommets = contourVersTrace(zone.contour)
    if (sommets === null) return
    setActif(true)
    setRetouche(zone.id)
    setReprise(null)
    setTrace({ sommets, ferme: true })
    setNomBrut(zone.nom)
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

  const enregistrer = useCallback(() => {
    const saisie = validerZone({ nom, type: 'zone', commune: '', notes: '' })
    if (!saisie.ok) {
      setErreur(saisie.erreurs.nom ?? 'Donnez un nom à la zone.')
      return
    }
    const controleFinal = validerTrace(trace.sommets)
    if (!trace.ferme || !controleFinal.ok) {
      setErreur(
        controleFinal.ok ? 'Terminez le tracé avant de l’enregistrer.' : controleFinal.message,
      )
      return
    }
    const client = exigerSupabase()
    const contourJson = controleFinal.contour as unknown as Json
    setEnregistrement(true)
    setErreur(null)
    const appel = (() => {
      if (reprise !== null && reprise.genre === 'rue') {
        return creerZoneDepuisRue(
          client,
          { id: reprise.zoneId, nom: saisie.valeurs.nom, commune: reprise.commune },
          contourJson,
          reprise.campagnes.map((c) => c.id),
        )
      }
      if (reprise !== null) {
        return convertirEnZone(
          client,
          { id: reprise.zoneId, type: reprise.genre },
          { contour: contourJson, nom: saisie.valeurs.nom },
        )
      }
      return retouche === null
        ? creerZoneDessinee(client, { nom: saisie.valeurs.nom, contour: contourJson })
        : modifierZone(client, retouche, { nom: saisie.valeurs.nom, contour: contourJson })
    })()
    void appel.then((resultat) => {
      if (!resultat.ok) {
        setEnregistrement(false)
        setErreur(resultat.erreur.message)
        return
      }
      notifier(
        'succes',
        reprise !== null
          ? `Zone « ${resultat.donnees.nom} » ${reprise.genre === 'rue' ? 'créée' : 'convertie'}.`
          : retouche === null
            ? `Zone « ${resultat.donnees.nom} » enregistrée.`
            : 'Tracé enregistré.',
      )
      // La zone est signalée avant la fermeture : le retour à la fenêtre de campagne (I.5) la lit.
      onEnregistree(resultat.donnees)
      fermer()
    })
  }, [nom, trace, retouche, reprise, notifier, fermer, onEnregistree])

  return {
    actif,
    retouche,
    reprise,
    titre:
      reprise !== null
        ? `Reprendre « ${reprise.nom} »`
        : retouche === null
          ? 'Nouvelle zone'
          : 'Modifier le tracé',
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
    reprendre,
    poser,
    terminer,
    annuler,
    deplacer,
    abandonner: fermer,
    enregistrer,
  }
}
