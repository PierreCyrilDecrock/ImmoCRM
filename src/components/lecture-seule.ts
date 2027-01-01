/**
 * Un écran qui montre le passé (la carte du secteur à une date passée, étape J.11) pose
 * `data-lecture-seule` : tant qu'il est affiché, les boutons « Consigner » et « Créer » de la
 * colonne sont masqués, et ni les raccourcis clavier ni la recherche n'ouvrent une création.
 */
export const MASQUE_EN_LECTURE_SEULE = '[body:has([data-lecture-seule])_&]:invisible'

export const MESSAGE_LECTURE_SEULE =
  'La carte montre une date passée. Revenez à aujourd’hui pour créer.'

export const creationsSuspendues = () => document.querySelector('[data-lecture-seule]') !== null
