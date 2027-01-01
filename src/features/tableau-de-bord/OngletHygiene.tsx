import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import LienBouton from '../../components/LienBouton'
import Tuile from '../../components/Tuile'
import { depuisQuand, ecartJours } from '../../lib/dates'
import { memoriserSansFiltre } from '../contacts/filtres'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import GabaritOnglet from './GabaritOnglet'
import { hygieneParfaite, JOURS_COMPTE_RENDU, LISTES_HYGIENE, type Hygiene } from './hygiene'

type Props = {
  hygiene: Hygiene
  aujourdhui: string
  /** Les trois compteurs semaine après semaine (étape J.10). */
  suite: ReactNode
}

/** Vendeurs montrés dans l'onglet ; les autres sont dans leur liste. */
const VENDEURS_MONTRES = 4

/**
 * L'onglet Hygiène du tableau de bord (étape H.15) : « Est-ce que rien ne traîne ? ». Trois
 * compteurs qui doivent tendre vers zéro, chacun ouvrant sa liste (contacts sans prochaine
 * action, tâches en retard, vendeurs sans compte rendu), puis les vendeurs qui attendent leur
 * compte rendu et le geste qui ramène chaque compteur à zéro.
 */
export default function OngletHygiene({ hygiene, aujourdhui, suite }: Props) {
  const { compteurs, vendeurs } = hygiene
  const parfaite = hygieneParfaite(compteurs)

  return (
    <GabaritOnglet
      id="hygiene"
      question="Est-ce que rien ne traîne ?"
      aide={
        parfaite
          ? 'Tout est à jour.'
          : 'Trois compteurs qui doivent tendre vers zéro. Chacun ouvre sa liste.'
      }
      tuiles={compteurs.map((compteur) => (
        <Tuile
          key={compteur.cle}
          valeur={compteur.nombre ?? '—'}
          libelle={compteur.libelle}
          etat={
            compteur.nombre === null
              ? 'neutre'
              : compteur.nombre === 0
                ? 'fait'
                : compteur.cle === 'en_retard'
                  ? 'retard'
                  : 'surveiller'
          }
          detail={compteur.nombre === null ? 'Le nombre n’a pas pu être lu.' : undefined}
          vers={LISTES_HYGIENE[compteur.cle]}
          onOuvrir={compteur.cle === 'sans_action' ? () => memoriserSansFiltre() : undefined}
        />
      ))}
      graphique={{
        titre: `Vendeurs sans compte rendu depuis ${JOURS_COMPTE_RENDU} jours`,
        meta:
          vendeurs.length > VENDEURS_MONTRES ? (
            <Link to={LISTES_HYGIENE.vendeurs} className={CLASSES_LIEN}>
              Voir les {vendeurs.length}
            </Link>
          ) : undefined,
        contenu:
          vendeurs.length === 0 ? (
            <p className="text-sm text-encre-douce">
              Chaque mandat actif a reçu son compte rendu depuis moins de {JOURS_COMPTE_RENDU}{' '}
              jours.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-bord">
              {vendeurs.slice(0, VENDEURS_MONTRES).map((v) => (
                <li
                  key={v.mandatId}
                  className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-encre">
                      {v.vendeur ?? 'Vendeur non renseigné'} · {v.titre}
                    </span>
                    <span className="text-xs text-encre-douce">
                      Dernier envoi ou début du mandat :{' '}
                      {depuisQuand(ecartJours(v.dernierLe, aujourdhui))}
                    </span>
                  </span>
                  <LienBouton vers={`/mandats/${v.mandatId}/compte-rendu`} icone="document">
                    Préparer le compte rendu
                  </LienBouton>
                </li>
              ))}
            </ul>
          ),
      }}
      liste={{
        titre: 'Pour revenir à zéro',
        contenu: (
          <ul className="flex flex-col divide-y divide-bord">
            {compteurs.map((compteur) => (
              <li key={compteur.cle} className="flex flex-col gap-0.5 py-2 text-sm">
                <Link
                  to={LISTES_HYGIENE[compteur.cle]}
                  onClick={compteur.cle === 'sans_action' ? () => memoriserSansFiltre() : undefined}
                  className={CLASSES_LIEN}
                >
                  {compteur.libelle}
                </Link>
                <span className="text-encre-douce">
                  {compteur.nombre === 0 ? 'À jour.' : compteur.geste}
                </span>
              </li>
            ))}
          </ul>
        ),
      }}
      suite={suite}
    />
  )
}
