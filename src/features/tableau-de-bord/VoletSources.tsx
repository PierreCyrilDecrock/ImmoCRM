import { Link } from 'react-router-dom'
import Message from '../../components/Message'
import { depuisQuand, ecartJours, formaterDateCourte } from '../../lib/dates'
import { accorder, montantCourt } from '../../lib/nombres'
import { nomComplet } from '../contacts/contacts'
import { CLASSES_LIEN } from '../contacts/coordonnees'
import { FILTRES_VIDES, memoriserFiltres } from '../contacts/filtres'
import type { Periode } from './pilotage'
import {
  bilanSources,
  delaisDemandes,
  formaterDelaiReponse,
  JOURS_SPHERE,
  meilleursPrescripteurs,
  MINUTES_REPONSE_RAPIDE,
  PRESCRIPTEURS_MONTRES,
  remerciementsAFaire,
  rendementSource,
  type DonneesSources,
  type LigneSource,
} from './sources'

type Props = {
  donnees: DonneesSources
  periode: Periode
  aujourdhui: string
}

const CARTE = 'flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-bord'

/** Le nom d'une source, qui ouvre la liste des contacts de cette origine. */
function NomSource({ ligne }: { ligne: LigneSource }) {
  if (ligne.source === 'non_renseignee') {
    return <span className="font-medium text-encre">{ligne.libelle}</span>
  }
  const source = ligne.source
  return (
    <Link
      to="/contacts"
      onClick={() => memoriserFiltres({ ...FILTRES_VIDES, source })}
      className={`font-medium ${CLASSES_LIEN}`}
    >
      {ligne.libelle}
      <span className="sr-only"> : voir les contacts de cette origine</span>
    </Link>
  )
}

/**
 * Le volet Sources du tableau de bord (étape 3.4) : « où investir le temps de prospection ? ».
 * Pour chaque origine, sur la période choisie plus haut : contacts créés, mandats signés,
 * ventes ; puis les demandes entrantes (délai de première réponse), les recommandations
 * (meilleurs prescripteurs, remerciements à faire) et la sphère personnelle (proches sans
 * nouvelles).
 */
export default function VoletSources({ donnees, periode, aujourdhui }: Props) {
  const bilan = bilanSources(donnees.lignes)
  const delais = delaisDemandes(donnees.demandes)
  const prescripteurs = meilleursPrescripteurs(donnees.recommandations, periode).slice(
    0,
    PRESCRIPTEURS_MONTRES,
  )
  const remerciements = remerciementsAFaire(donnees.recommandations, aujourdhui)
  const { sphere } = donnees

  return (
    <section aria-labelledby="sources-titre" className="flex flex-col gap-4">
      <div>
        <h2 id="sources-titre" className="text-xl font-semibold tracking-tight text-encre">
          Sources
        </h2>
        <p className="text-sm text-encre-douce">
          Où investir le temps de prospection ? Les contacts créés, mandats signés et ventes sur{' '}
          {periode.libelle}, selon l’origine notée sur la fiche (celle du vendeur pour un mandat ou
          une vente).
        </p>
      </div>

      {bilan.meilleure !== null && (
        <Message genre="info">
          C’est la source « {bilan.meilleure.libelle} » qui rapporte le plus :{' '}
          {accorder(bilan.meilleure.mandats, 'mandat')} et{' '}
          {accorder(bilan.meilleure.ventes, 'vente')} pour{' '}
          {accorder(bilan.meilleure.contacts, 'contact')}.
        </Message>
      )}

      <div className={CARTE}>
        <ul className="flex flex-col divide-y divide-bord">
          {bilan.lignes.map((ligne) => {
            const rendement = rendementSource(ligne)
            const largeur =
              bilan.maxContacts === 0 ? 0 : Math.round((ligne.contacts / bilan.maxContacts) * 100)
            return (
              <li key={ligne.source} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <NomSource ligne={ligne} />
                  <span className="text-sm text-encre-douce tabular-nums">
                    {accorder(ligne.contacts, 'contact')} · {accorder(ligne.mandats, 'mandat')} ·{' '}
                    {accorder(ligne.ventes, 'vente')}
                    {ligne.honoraires > 0 && ` · ${montantCourt(ligne.honoraires)}`}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-creux" aria-hidden="true">
                  <div
                    className={`h-full rounded-full ${ligne.mandats > 0 ? 'bg-accent' : 'bg-encre-douce/40'}`}
                    style={{ width: `${largeur}%` }}
                  />
                </div>
                {rendement !== null && (
                  <span className="text-xs text-encre-douce">{rendement}</span>
                )}
              </li>
            )
          })}
        </ul>
        <p className="border-t border-bord pt-2 text-sm text-encre-douce tabular-nums">
          En tout : {accorder(bilan.totaux.contacts, 'contact')},{' '}
          {accorder(bilan.totaux.mandats, 'mandat')}, {accorder(bilan.totaux.ventes, 'vente')}.
        </p>
      </div>

      <div className="grid gap-3 xl:grid-cols-3">
        <div className={CARTE}>
          <h3 className="text-base font-semibold text-encre">Demandes entrantes</h3>
          {delais.demandes === 0 ? (
            <p className="text-sm text-encre-douce">Aucune demande reçue sur {periode.libelle}.</p>
          ) : (
            <>
              <p className="text-3xl font-semibold tracking-tight text-encre tabular-nums">
                {delais.moyenne === null ? '—' : formaterDelaiReponse(delais.moyenne)}
              </p>
              <p className="text-sm text-encre-douce">
                Délai moyen de première réponse, sur{' '}
                {accorder(delais.repondues, 'demande répondue', 'demandes répondues')} ;{' '}
                {delais.dansLHeure} dans l’heure.
              </p>
              {delais.sansReponse.length > 0 && (
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-alerte">
                    {accorder(delais.sansReponse.length, 'demande', 'demandes')} sans réponse
                  </p>
                  <ul className="flex flex-col gap-0.5 text-sm">
                    {delais.sansReponse.slice(0, 5).map((d) => (
                      <li key={`${d.contactId}-${d.recueLe}`}>
                        <Link to={`/contacts/${d.contactId}`} className={CLASSES_LIEN}>
                          {d.personne || 'Contact sans nom'}
                        </Link>{' '}
                        <span className="text-encre-douce">
                          reçue le {formaterDateCourte(d.recueLe.slice(0, 10), aujourdhui)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-encre-douce">
                Repère : répondre dans les {MINUTES_REPONSE_RAPIDE} minutes. La réponse est le
                premier échange noté au journal avec la personne.
              </p>
            </>
          )}
        </div>

        <div className={CARTE}>
          <h3 className="text-base font-semibold text-encre">Recommandations</h3>
          {prescripteurs.length === 0 ? (
            <p className="text-sm text-encre-douce">
              Aucune recommandation sur {periode.libelle}. Renseignez « Recommandé par » sur la
              fiche d’un contact pour suivre vos prescripteurs.
            </p>
          ) : (
            <>
              <p className="text-sm font-medium text-encre-douce">Meilleurs prescripteurs</p>
              <ol className="flex flex-col gap-1 text-sm">
                {prescripteurs.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <Link to={`/contacts/${p.id}`} className={CLASSES_LIEN}>
                      {p.nom || 'Contact sans nom'}
                    </Link>
                    <span className="text-encre-douce tabular-nums">
                      {accorder(p.recommandations, 'recommandation')}
                      {p.mandats > 0 && ` · ${accorder(p.mandats, 'mandat')}`}
                      {p.ventes > 0 && ` · ${accorder(p.ventes, 'vente')}`}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {remerciements.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-bord pt-2">
              <p className="text-sm font-medium text-alerte">
                {accorder(remerciements.length, 'remerciement', 'remerciements')} à faire
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {remerciements.map((r) => (
                  <li key={r.prescripteurId}>
                    <Link to={`/contacts/${r.prescripteurId}`} className={CLASSES_LIEN}>
                      {r.prescripteur || 'Contact sans nom'}
                    </Link>{' '}
                    <span className="text-encre-douce">
                      a recommandé {r.recommandes.map((x) => x.personne).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-encre-douce">
                Un prescripteur sort de cette liste dès qu’un échange avec lui est noté au journal.
              </p>
            </div>
          )}
        </div>

        <div className={CARTE}>
          <h3 className="text-base font-semibold text-encre">Sphère personnelle</h3>
          {sphere.total === 0 ? (
            <p className="text-sm text-encre-douce">
              Tous vos proches ont eu de vos nouvelles depuis moins de {JOURS_SPHERE} jours.
            </p>
          ) : (
            <>
              <p className="text-sm text-encre-douce">
                <span className="font-medium text-alerte">
                  {accorder(sphere.total, 'proche', 'proches')}
                </span>{' '}
                sans prise de nouvelles depuis plus de {JOURS_SPHERE} jours :
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {sphere.contacts.map((contact) => (
                  <li key={contact.id} className="flex items-baseline justify-between gap-3">
                    <Link to={`/contacts/${contact.id}`} className={`min-w-0 ${CLASSES_LIEN}`}>
                      {nomComplet(contact)}
                    </Link>
                    <span className="shrink-0 text-encre-douce">
                      {depuisQuand(ecartJours(contact.dernier_contact_le, aujourdhui))}
                    </span>
                  </li>
                ))}
              </ul>
              {sphere.total > sphere.contacts.length && (
                <p className="text-xs text-encre-douce">
                  Les {sphere.contacts.length} plus anciens sur {sphere.total}.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
