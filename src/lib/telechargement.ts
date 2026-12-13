/**
 * Fait enregistrer un fichier texte par le navigateur (dossier Téléchargements, ou
 * « Enregistrer dans Fichiers » sur téléphone). Rien n'est envoyé sur Internet : le fichier
 * est fabriqué dans l'appareil.
 */
export function telechargerTexte(nomFichier: string, contenu: string): void {
  // La marque en tête fait reconnaître les accents par les anciens éditeurs de texte.
  telechargerFichier(nomFichier, new Blob(['﻿', contenu], { type: 'text/plain;charset=utf-8' }))
}

/**
 * Fait enregistrer un fichier JSON (export complet). Pas de marque en tête : le format JSON
 * l'interdit, et les outils qui le lisent savent qu'il est en UTF-8.
 */
export function telechargerJson(nomFichier: string, contenu: string): void {
  telechargerFichier(nomFichier, new Blob([contenu], { type: 'application/json' }))
}

/**
 * Fait enregistrer un tableau au format CSV, ouvrable dans tout tableur. La marque UTF-8 en
 * tête fait lire les accents à Excel.
 */
export function telechargerTableur(nomFichier: string, contenu: string): void {
  telechargerFichier(nomFichier, new Blob(['\uFEFF', contenu], { type: 'text/csv;charset=utf-8' }))
}

/**
 * Fait ouvrir un fichier d'agenda (.ics) : sur téléphone, l'application Calendrier propose
 * d'ajouter l'événement ; sur ordinateur, le fichier s'ouvre avec l'agenda installé.
 */
export function telechargerCalendrier(nomFichier: string, contenu: string): void {
  telechargerFichier(nomFichier, new Blob([contenu], { type: 'text/calendar;charset=utf-8' }))
}

/** Fait enregistrer un fichier fabriqué dans l'appareil. */
function telechargerFichier(nomFichier: string, fichier: Blob): void {
  const adresse = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nomFichier
  document.body.append(lien)
  lien.click()
  lien.remove()
  // Le navigateur a besoin d'un instant pour commencer l'enregistrement.
  window.setTimeout(() => URL.revokeObjectURL(adresse), 10_000)
}
