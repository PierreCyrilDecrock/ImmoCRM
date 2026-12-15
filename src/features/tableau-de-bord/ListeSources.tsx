import { useEffect, useState, type ReactNode } from 'react'
import EtatChargement from '../../components/EtatChargement'
import EtatVide from '../../components/EtatVide'
import Message from '../../components/Message'
import { dateDuJour, depuisQuand, ecartJours, formaterDateCourte } from '../../lib/dates'
import { accorder } from '../../lib/nombres'
import { exigerSupabase } from '../../lib/supabase'
import { nomComplet } from '../contacts/contacts'
import type { CleListeSources } from './dossiers-indicateur'
import { bornesPeriode, type ClePeriodeTableau } from './pilotage'
import PageIndicateur, { LigneDossier, ListeDossiers } from './PageIndicateur'
import {
  formaterDelaiReponse,
  JOURS_SPHERE,
  lireSources,
  lireSphereSansNouvelles,
  meilleursPrescripteurs,
  minutesEntre,
  remerciementsAFaire,
  type DonneesSources,
} from './sources'

type Props = {
  cle: CleListeSources
  periode: ClePeriodeTableau
  onPeriode: (cle: ClePeriodeTableau) => void
}

type Lecture =
  | { phase: 'chargement' }
  | { phase: 'erreur'; message: string }
  | { phase: 'pret'; donnees: DonneesSources }

/** Proches lus pour la liste entière (la tuile en dit le nombre exact). */
const SPHERE_LUE = 500

const TITRES: Record<CleListeSources, string> = {
  'sources-demandes': 'Demandes entrantes',
  'sources-prescripteurs': 'Prescripteurs',
  'sources-remerciements': 'Remerciements à faire',
  'sources-sphere': 'Proches sans nouvelles',
}

/** Les listes qui dépendent de la période (les deux autres regardent l'année écoulée ou plus). */
const SELON_PERIODE: readonly CleListeSources[] = ['sources-demandes', 'sources-prescripteurs']

/**
 * Les dossiers d'une tuile de l'onglet Sources (étape H.15) : les demandes entrantes de la
 * période et leur délai de réponse, les prescripteurs, les remerciements à faire, les proches
 * de la sphère personnelle sans nouvelles. Mêmes lectures que l'onglet.
 */
export default function ListeSources({ cle, periode, onPeriode }: Props) {
  const aujourdhui = dateDuJour()
  const bornes = bornesPeriode(periode, aujourdhui)
  const [lecture, setLecture] = useState<Lecture>({ phase: 'chargement' })

  useEffect(() => {
    let actif = true
    const client = exigerSupabase()
    void Promise.all([
      lireSources(client, bornes, aujourdhui),
      cle === 'sources-sphere' ? lireSphereSansNouvelles(client, aujourdhui, SPHERE_LUE) : null,
    ]).then(([sources, sphere]) => {
      if (!actif) return
      if (!sources.ok) {
        setLecture({ phase: 'erreur', message: sources.erreur.message })
        return
      }
      const donnees =
        sphere !== null && sphere.ok
          ? {
              ...sources.donnees,
              sphere: { contacts: sphere.donnees.lignes, total: sphere.donnees.total ?? 0 },
            }
          : sources.donnees
      setLecture({ phase: 'pret', donnees })
    })
    return () => {
      actif = false
    }
    // La période se résume à ses bornes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, bornes.debut, bornes.fin, aujourdhui])

  const page = (nombre: number | undefined, sousTitre: ReactNode, contenu: ReactNode) => (
    <PageIndicateur
      onglet="sources"
      periode={periode}
      titre={TITRES[cle]}
      nombre={nombre}
      sousTitre={sousTitre}
      onPeriode={SELON_PERIODE.includes(cle) ? onPeriode : undefined}
    >
      {contenu}
    </PageIndicateur>
  )

  if (lecture.phase === 'chargement') return page(undefined, null, <EtatChargement />)
  if (lecture.phase === 'erreur') {
    return page(
      undefined,
      null,
      <Message genre="erreur">La liste n’a pas pu être lue. {lecture.message}</Message>,
    )
  }
  const { donnees } = lecture
  const vide = (texte: string) => <EtatVide titre="Aucun dossier">{texte}</EtatVide>

  switch (cle) {
    case 'sources-demandes': {
      const demandes = [...donnees.demandes].sort((a, b) => b.recueLe.localeCompare(a.recueLe))
      return page(
        demandes.length,
        `Les demandes reçues sur ${bornes.libelle}. La réponse est le premier échange noté au journal avec la personne.`,
        demandes.length === 0 ? (
          vide(`Aucune demande reçue sur ${bornes.libelle}.`)
        ) : (
          <ListeDossiers>
            {demandes.map((d) => (
              <LigneDossier
                key={`${d.contactId}-${d.recueLe}`}
                titre={d.personne || 'Contact sans nom'}
                detail={`Reçue le ${formaterDateCourte(dateDuJour(new Date(d.recueLe)), aujourdhui)}`}
                fin={
                  d.reponduLe === null ? (
                    <span className="text-alerte">Sans réponse</span>
                  ) : (
                    `Répondu en ${formaterDelaiReponse(minutesEntre(d.recueLe, d.reponduLe))}`
                  )
                }
                vers={
                  d.projetAcquereurId === null
                    ? `/contacts/${d.contactId}`
                    : `/projets/acquereurs/${d.projetAcquereurId}`
                }
              />
            ))}
          </ListeDossiers>
        ),
      )
    }
    case 'sources-prescripteurs': {
      const prescripteurs = meilleursPrescripteurs(donnees.recommandations, bornes)
      return page(
        prescripteurs.length,
        `Les personnes qui vous ont recommandé quelqu’un sur ${bornes.libelle}, celles qui rapportent le plus d’abord.`,
        prescripteurs.length === 0 ? (
          vide(`Aucune recommandation sur ${bornes.libelle}.`)
        ) : (
          <ListeDossiers>
            {prescripteurs.map((p) => (
              <LigneDossier
                key={p.id}
                titre={p.nom || 'Contact sans nom'}
                detail={`${accorder(p.recommandations, 'recommandation')}${
                  p.mandats > 0 ? ` · ${accorder(p.mandats, 'mandat')}` : ''
                }${p.ventes > 0 ? ` · ${accorder(p.ventes, 'vente')}` : ''}`}
                vers={`/contacts/${p.id}`}
              />
            ))}
          </ListeDossiers>
        ),
      )
    }
    case 'sources-remerciements': {
      const remerciements = remerciementsAFaire(donnees.recommandations, aujourdhui)
      return page(
        remerciements.length,
        'Doit tendre vers zéro. Les prescripteurs sans aucun échange depuis leur recommandation (moins d’un an) : un échange noté au journal les retire de la liste.',
        remerciements.length === 0 ? (
          vide('Tous vos prescripteurs ont été remerciés.')
        ) : (
          <ListeDossiers>
            {remerciements.map((r) => (
              <LigneDossier
                key={r.prescripteurId}
                titre={r.prescripteur || 'Contact sans nom'}
                detail={`A recommandé ${r.recommandes.map((x) => x.personne).join(', ')}`}
                vers={`/contacts/${r.prescripteurId}`}
                geste="Remercier"
              />
            ))}
          </ListeDossiers>
        ),
      )
    }
    case 'sources-sphere': {
      const { contacts, total } = donnees.sphere
      return page(
        total,
        `Doit tendre vers zéro. Vos proches sans prise de nouvelles depuis plus de ${JOURS_SPHERE} jours, les plus anciens d’abord.`,
        total === 0 ? (
          vide(`Tous vos proches ont eu de vos nouvelles depuis moins de ${JOURS_SPHERE} jours.`)
        ) : (
          <>
            <ListeDossiers>
              {contacts.map((contact) => (
                <LigneDossier
                  key={contact.id}
                  titre={nomComplet(contact)}
                  detail={
                    contact.dernier_contact_le === null
                      ? 'Jamais contacté'
                      : `Dernier échange ${depuisQuand(ecartJours(contact.dernier_contact_le, aujourdhui))}`
                  }
                  vers={`/contacts/${contact.id}`}
                  geste="Prendre des nouvelles"
                />
              ))}
            </ListeDossiers>
            {total > contacts.length && (
              <p className="text-sm text-encre-douce">
                Les {contacts.length} plus anciens sur {total}.
              </p>
            )}
          </>
        ),
      )
    }
  }
}
