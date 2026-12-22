import { useLayoutEffect, useRef } from 'react'
import { dateDuJour } from '../../lib/dates'
import { animer, COURBES, mouvementReduit } from '../../lib/mouvement'
import type { Progression } from './maintenant'

/** Le dernier jour fêté sur cet appareil : la fête n'a lieu qu'une fois par jour. */
const CLE_FETE = 'immocrm.journee.fetee'
const DUREE_MESSAGE_MS = 2600
const ECLATS = Array.from({ length: 12 }, (_, rang) => rang)
const COULEURS_ECLATS = ['bg-succes', 'bg-accent', 'bg-acquereur']

function aFeter(complet: boolean): boolean {
  if (!complet || mouvementReduit()) return false
  try {
    return window.localStorage.getItem(CLE_FETE) !== dateDuJour()
  } catch {
    return false
  }
}

const RAYON = 22
const CIRCONFERENCE = 2 * Math.PI * RAYON

/**
 * L'anneau de progression, à droite du titre « Bonjour … » de l'écran Aujourd'hui (40 px sur
 * téléphone) : il se remplit à mesure que les tâches et relances du jour sont cochées, et se
 * marque d'une coche quand tout est fait. Il n'apparaît qu'au premier geste
 * (`progression.anneau`) : vide, il ressemblerait à un chargement. Le nombre est écrit dans
 * la phrase de résumé ; le dessin est caché aux lecteurs d'écran.
 */
export default function AnneauProgression({ progression }: { progression: Progression }) {
  const rempli = Math.min(1, Math.max(0, progression.part)) * CIRCONFERENCE
  const complet = progression.faites >= progression.total
  const anneau = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const element = anneau.current
    if (element === null || !aFeter(complet)) return
    try {
      window.localStorage.setItem(CLE_FETE, dateDuJour())
    } catch {
      // Sans mémoire, la fête n'a pas lieu (voir `aFeter`).
    }
    animer(element.querySelector('[data-plein]'), [{ scale: 0 }, { scale: 1 }], {
      duration: 420,
      delay: 250,
      easing: COURBES.ressort,
      fill: 'both',
    })
    element.querySelectorAll('[data-eclat]').forEach((eclat, rang) => {
      const angle = (rang * Math.PI) / 6
      const rayon = 34 + (rang % 2) * 10
      animer(
        eclat,
        [
          { opacity: 1, translate: '0 0', rotate: '0deg', scale: 1 },
          {
            opacity: 0,
            translate: `${Math.cos(angle) * rayon}px ${Math.sin(angle) * rayon}px`,
            rotate: '160deg',
            scale: 0.4,
          },
        ],
        { duration: 650, delay: 330 },
      )
    })
    animer(
      element.querySelector('[data-message]'),
      [
        { opacity: 0, translate: '0 8px' },
        { opacity: 1, translate: '0 0', offset: 0.12 },
        { opacity: 1, translate: '0 0', offset: 0.85 },
        { opacity: 0, translate: '0 0' },
      ],
      { duration: DUREE_MESSAGE_MS, delay: 250, fill: 'both' },
    )
  }, [complet])

  return (
    <span
      ref={anneau}
      aria-hidden="true"
      className="relative flex size-10 shrink-0 items-center justify-center md:size-12"
    >
      <svg viewBox="0 0 56 56" className="absolute inset-0 size-full -rotate-90">
        <circle
          cx="28"
          cy="28"
          r={RAYON}
          fill="none"
          strokeWidth="7"
          className="stroke-bord-fort/35"
        />
        <circle
          cx="28"
          cy="28"
          r={RAYON}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${rempli} ${CIRCONFERENCE}`}
          className="stroke-succes transition-[stroke-dasharray] duration-500"
        />
      </svg>
      {complet && (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="relative size-5 text-succes md:size-6"
        >
          <path d="m6.5 12.5 3.5 3.5 7.5-8" />
        </svg>
      )}
      {complet && (
        <>
          <span
            data-plein=""
            className="scale-0 absolute inset-0 flex items-center justify-center rounded-full bg-succes text-xl font-bold text-surface"
          >
            ✓
          </span>
          {ECLATS.map((rang) => (
            <span
              key={rang}
              data-eclat=""
              className={`pointer-events-none absolute size-1.5 rounded-xs opacity-0 ${COULEURS_ECLATS[rang % 3]}`}
            />
          ))}
          <span
            data-message=""
            className="opacity-0 pointer-events-none absolute top-full right-0 z-10 mt-2 rounded-full bg-succes-doux px-3 py-1 text-sm font-semibold whitespace-nowrap text-succes"
          >
            Journée terminée
          </span>
        </>
      )}
    </span>
  )
}
