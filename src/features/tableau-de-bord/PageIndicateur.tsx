import type { ReactNode } from 'react'
import EnTetePage from '../../components/EnTetePage'
import LienBouton from '../../components/LienBouton'
import Onglets from '../../components/Onglets'
import Page from '../../components/Page'
import { initialesDe } from '../saisie/recents'
import { libelleOnglet, lienOnglet, type OngletTableau } from './dossiers-indicateur'
import { PERIODES, type ClePeriodeTableau } from './pilotage'

type Props = {
  onglet: OngletTableau
  periode: ClePeriodeTableau
  titre: string
  /** Le chiffre de la tuile ; rien tant que la liste n'est pas lue. */
  nombre?: string | number
  /** Ce qui suit le titre : le chiffre redit, ou « Doit tendre vers zéro. … ». */
  sousTitre?: ReactNode
  /** La liste dépend de la période : la commande Semaine, 12 semaines, Année est montrée. */
  onPeriode?: (cle: ClePeriodeTableau) => void
  children: ReactNode
}

/**
 * La page des dossiers d'un indicateur (étape H.15, maquette t02) : le fil « Tableau de bord ›
 * Hygiène », le titre et le chiffre de la tuile, la phrase qui le dit (« Doit tendre vers
 * zéro » quand c'est le cas), puis une ligne par dossier avec son geste.
 */
export default function PageIndicateur({
  onglet,
  periode,
  titre,
  nombre,
  sousTitre,
  onPeriode,
  children,
}: Props) {
  return (
    <Page
      titre={titre}
      large
      enTete={
        <EnTetePage
          titre={titre}
          compteur={nombre}
          sousTitre={sousTitre}
          fil={[
            { libelle: 'Tableau de bord', vers: lienOnglet('effort', periode) },
            { libelle: libelleOnglet(onglet), vers: lienOnglet(onglet, periode) },
            { libelle: titre },
          ]}
          autresActions={
            onPeriode === undefined ? undefined : (
              <Onglets
                libelle="Période"
                options={PERIODES.map((p) => ({
                  valeur: p.cle,
                  libelle: p.court,
                  precision: p.long,
                }))}
                valeur={periode}
                onChange={onPeriode}
              />
            )
          }
        />
      }
    >
      {children}
    </Page>
  )
}

/** Une ligne d'un dossier : ses initiales, ce qu'il est, un chiffre au bout, et son geste. */
export function LigneDossier({
  titre,
  detail,
  fin,
  vers,
  geste = 'Ouvrir la fiche',
  icone = 'chevron',
  personne,
}: {
  titre: string
  detail?: ReactNode
  fin?: ReactNode
  vers: string | null
  geste?: string
  icone?: Parameters<typeof LienBouton>[0]['icone']
  /** Le nom qui donne les initiales ; sans lui, le titre. */
  personne?: string | null
}) {
  return (
    <li className="flex min-h-15 flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-creux text-sm font-semibold text-encre-douce"
        >
          {initialesDe(personne ?? titre)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-base font-semibold text-encre lg:text-sm">{titre}</span>
          {detail !== undefined && <span className="text-sm text-encre-douce">{detail}</span>}
        </span>
      </span>
      {fin !== undefined && fin !== null && (
        <span className="shrink-0 text-sm font-medium text-encre tabular-nums sm:text-right">
          {fin}
        </span>
      )}
      {vers !== null && (
        <span className="shrink-0">
          <LienBouton vers={vers} icone={icone} aria-label={`${geste} : ${titre}`}>
            {geste}
          </LienBouton>
        </span>
      )}
    </li>
  )
}

/** Les lignes d'une liste de dossiers, dans une carte blanche. */
export function ListeDossiers({ children }: { children: ReactNode }) {
  return (
    <ul className="flex flex-col divide-y divide-bord rounded-2xl bg-surface ring-1 ring-bord">
      {children}
    </ul>
  )
}
