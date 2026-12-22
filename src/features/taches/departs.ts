/**
 * Les animations d'une ligne de tâche ou d'alerte qui s'en va (cochée, reportée) ou revient
 * (« Annuler »). La ligne porte `data-ligne`. Le geste part aussitôt ; seule la relecture de la
 * liste attend la fin de l'animation, et un échec remet la ligne comme avant.
 */
import { animer, COURBES, fini } from '../../lib/mouvement'

const REPLI_MS = 340
/** Passé ce délai, une ligne toujours là (changée de groupe) reparaît. */
const RETOUR_MS = 2500

/** Les lignes à déplier à leur retour dans la liste. */
const revenues = new Set<string>()

export type Depart = {
  /** La fin de l'animation. */
  finie: Promise<void>
  /** Remet la ligne telle qu'avant (le geste a échoué). */
  annuler: () => void
}

function lignes(id: string): HTMLElement[] {
  if (typeof document === 'undefined') return []
  return [...document.querySelectorAll<HTMLElement>(`[data-ligne="${CSS.escape(id)}"]`)].filter(
    (ligne) => ligne.getClientRects().length > 0,
  )
}

function depart(animations: (Animation | null)[], retirer: () => void = () => {}): Depart {
  const vraies = animations.filter((animation) => animation !== null)
  const annuler = () => {
    vraies.forEach((animation) => animation.cancel())
    document.querySelectorAll<HTMLElement>('[data-partie]').forEach((ligne) => {
      delete ligne.dataset.partie
    })
    retirer()
  }
  const finie = Promise.all(vraies.map(fini)).then(() => {
    if (vraies.length > 0) window.setTimeout(annuler, RETOUR_MS)
  })
  return { finie, annuler }
}

function replier(ligne: HTMLElement, glisse: string, delai: number): Animation | null {
  const hauteur = `${ligne.getBoundingClientRect().height}px`
  const animation = animer(
    ligne,
    [
      { height: hauteur, opacity: 1, translate: '0 0', scale: 1 },
      { height: hauteur, opacity: 0, translate: glisse, scale: 0.96, offset: 0.5 },
      { height: '0px', minHeight: '0px', opacity: 0, translate: glisse, borderTopWidth: '0px' },
    ],
    { duration: REPLI_MS, delay: delai, fill: 'forwards' },
  )
  if (animation) {
    ligne.style.overflow = 'hidden'
    // La liste qui la voit partir n'a plus rien à déplacer (`liste-animee.ts`).
    ligne.dataset.partie = ''
  }
  return animation
}

/** La case se remplit de vert avec un rebond, la coche se dessine, le titre se barre. */
export function cocherCase(zone: Element): (Animation | null)[] {
  const rond = zone.querySelector<HTMLElement>('[data-case]')
  if (rond === null) return []
  const vert = 'var(--succes)'
  const animations = [
    animer(
      rond,
      [
        { scale: 1 },
        { scale: 0.8, offset: 0.3 },
        { scale: 1, backgroundColor: vert, borderColor: vert, color: 'var(--surface)' },
      ],
      { duration: 300, easing: COURBES.ressort, fill: 'forwards' },
    ),
  ]
  rond.querySelectorAll('svg *').forEach((trace) => {
    trace.setAttribute('pathLength', '1')
    animations.push(
      animer(
        trace,
        [
          { strokeDasharray: '1', strokeDashoffset: 1 },
          { strokeDasharray: '1', strokeDashoffset: 0 },
        ],
        { duration: 240, delay: 80, fill: 'backwards' },
      ),
    )
  })
  return animations
}

export function departCochee(id: string): Depart {
  const animations = lignes(id).flatMap((ligne) => {
    const titre = ligne.querySelector<HTMLElement>('[data-titre]')
    return [
      ...cocherCase(ligne),
      animer(
        titre,
        [
          { textDecorationLine: 'line-through', textDecorationColor: 'transparent' },
          { textDecorationLine: 'line-through', textDecorationColor: 'currentColor' },
        ],
        { duration: 220, delay: 80, fill: 'forwards' },
      ),
      replier(ligne, '24px 0', 260),
    ]
  })
  return depart(animations)
}

/** La ligne se réduit et file vers une étiquette avec sa nouvelle date. */
export function departReportee(id: string, date: string): Depart {
  let etiquette: HTMLElement | null = null
  const animations = lignes(id).flatMap((ligne) => {
    const rect = ligne.getBoundingClientRect()
    const vol = replier(ligne, `${Math.round(rect.width * 0.3)}px -24px`, 0)
    if (vol === null || etiquette !== null) return [vol]
    etiquette = document.createElement('div')
    etiquette.setAttribute('aria-hidden', 'true')
    etiquette.className =
      'pointer-events-none fixed z-40 rounded-full bg-alerte-doux px-3 py-1 text-sm font-semibold text-alerte'
    etiquette.textContent = date
    etiquette.style.top = `${Math.max(8, rect.top - 14)}px`
    etiquette.style.right = `${Math.max(8, window.innerWidth - rect.right + 8)}px`
    document.body.append(etiquette)
    const pose = etiquette
    void fini(
      animer(
        pose,
        [
          { opacity: 0, scale: 0.7 },
          { opacity: 1, scale: 1, offset: 0.25 },
          { opacity: 1, scale: 1.12, offset: 0.55 },
          { opacity: 1, scale: 1, offset: 0.8 },
          { opacity: 0, scale: 1 },
        ],
        { duration: 800 },
      ),
    ).then(() => pose.remove())
    return [vol]
  })
  return depart(animations)
}

/** « Annuler » : la ligne se dépliera quand la liste l'aura relue. */
export function annoncerRetour(id: string): void {
  revenues.add(id)
}

/** À appeler quand une ligne entre dans la page. */
export function deplierSiRevenue(id: string, ligne: HTMLElement | null): void {
  if (ligne === null || !revenues.delete(id)) return
  const hauteur = `${ligne.getBoundingClientRect().height}px`
  animer(
    ligne,
    [
      { height: '0px', minHeight: '0px', opacity: 0, overflow: 'hidden' },
      { height: hauteur, opacity: 1, overflow: 'hidden' },
    ],
    { duration: 300 },
  )
}
