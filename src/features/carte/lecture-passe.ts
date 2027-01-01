import type { SupabaseClient } from '@supabase/supabase-js'
import { listerColonnes, type Resultat } from '../../lib/donnees'
import { preparerPasse, type LigneChangement, type Passe } from './carte-passee'

/**
 * Lire, en une fois, de quoi montrer la carte à n'importe quelle date (étape J.11) : quelques
 * colonnes, sans nom ni compte rendu. Le curseur ne relit jamais la base.
 */

export type PasseLu = {
  passe: Passe
  /** Les tracés de zones modifiés, sans les premiers tracés. */
  contours: readonly LigneChangement[]
}

type Changements = {
  objet: 'biens' | 'contacts' | 'zones'
  champs: string[]
  /** Seulement les changements qui partent de cette valeur, ou qui y arrivent. */
  valeur?: { colonne: 'ancienne' | 'nouvelle'; vaut: string }
}

/** `ancienne` est vide pour une valeur de départ : la création de la fiche suffit à la dater. */
function lireChangements(client: SupabaseClient, { objet, champs, valeur }: Changements) {
  return listerColonnes(
    client,
    'historique',
    ['objet_id', 'champ', 'ancienne', 'nouvelle', 'change_le', 'jour'],
    {
      filtres: [
        { colonne: 'objet', genre: 'egal', valeur: objet },
        { colonne: 'champ', genre: 'parmi', valeur: champs },
        { colonne: 'ancienne', genre: 'nonVide' },
        ...(valeur === undefined
          ? []
          : [
              {
                colonne: valeur.colonne,
                genre: 'egal',
                valeur: JSON.stringify(valeur.vaut),
              } as const,
            ]),
      ],
      tri: [{ colonne: 'change_le' }, { colonne: 'id' }],
    },
  )
}

export async function lirePasse(client: SupabaseClient): Promise<Resultat<PasseLu>> {
  const tri = [{ colonne: 'id' }] as const
  const [
    biens,
    changementsBiens,
    liens,
    echanges,
    enVeille,
    entreesVeille,
    sortiesVeille,
    archives,
    changementsArchivage,
    contours,
  ] = await Promise.all([
    listerColonnes(
      client,
      'biens',
      [
        'id',
        'created_at',
        'archived_at',
        'latitude',
        'longitude',
        'statut',
        'type',
        'zone_id',
        'adresse_numero',
        'adresse_suffixe',
        'position_source',
      ],
      { archives: 'avec', filtres: [{ colonne: 'latitude', genre: 'nonVide' }], tri },
    ),
    lireChangements(client, { objet: 'biens', champs: ['statut', 'archived_at'] }),
    listerColonnes(
      client,
      'biens_proprietaires',
      ['bien_id', 'contact_id', 'created_at', 'archived_at'],
      { archives: 'avec', tri },
    ),
    listerColonnes(
      client,
      'activites',
      [
        'bien_id',
        'contact_id',
        'zone_id',
        'type',
        'porte_numero',
        'porte_resultat',
        'date_activite',
      ],
      { tri },
    ),
    listerColonnes(client, 'contacts', ['id'], {
      archives: 'avec',
      filtres: [{ colonne: 'temperature', genre: 'egal', valeur: 'veille' }],
      tri,
    }),
    lireChangements(client, {
      objet: 'contacts',
      champs: ['temperature'],
      valeur: { colonne: 'nouvelle', vaut: 'veille' },
    }),
    lireChangements(client, {
      objet: 'contacts',
      champs: ['temperature'],
      valeur: { colonne: 'ancienne', vaut: 'veille' },
    }),
    listerColonnes(client, 'contacts', ['id'], { archives: 'seulement', tri }),
    lireChangements(client, { objet: 'contacts', champs: ['archived_at'] }),
    lireChangements(client, { objet: 'zones', champs: ['contour'] }),
  ])
  if (!biens.ok) return biens
  if (!changementsBiens.ok) return changementsBiens
  if (!liens.ok) return liens
  if (!echanges.ok) return echanges
  if (!enVeille.ok) return enVeille
  if (!entreesVeille.ok) return entreesVeille
  if (!sortiesVeille.ok) return sortiesVeille
  if (!archives.ok) return archives
  if (!changementsArchivage.ok) return changementsArchivage
  if (!contours.ok) return contours
  return {
    ok: true,
    donnees: {
      passe: preparerPasse({
        biens: biens.donnees,
        changementsBiens: changementsBiens.donnees,
        liens: liens.donnees,
        // Une note n'est pas un échange avec la personne.
        echanges: echanges.donnees.filter(({ type }) => type !== 'note'),
        contactsEnVeille: enVeille.donnees.map(({ id }) => id),
        changementsVeille: [...entreesVeille.donnees, ...sortiesVeille.donnees],
        contactsArchives: archives.donnees.map(({ id }) => id),
        changementsArchivage: changementsArchivage.donnees,
      }),
      contours: contours.donnees,
    },
  }
}
