import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import Carte from '../../components/Carte'
import ChampChoix from '../../components/ChampChoix'
import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChampAdresse from '../carte/ChampAdresse'
import { dateDuJour } from '../../lib/dates'
import {
  aUneCategorie,
  CATEGORIES_BIEN,
  champUtilise,
  CLASSES_ENERGIE,
  ETATS_BIEN,
  LONGUEURS_MAX_BIEN,
  NATURES_COMMERCE,
  OCCUPATIONS_VIAGER,
  OUI_NON,
  STATUTS_BIEN,
  TYPES_BIEN,
  type BrouillonBien,
  type ChampSelonType,
  type ErreursBien,
} from './biens'
import type { VerrousBien } from './dossier-en-cours'
import { idSectionBien, type SectionBien } from './sections-bien'

type Props = {
  brouillon: BrouillonBien
  erreurs: ErreursBien
  onChange: (brouillon: BrouillonBien) => void
  /** Version courte, pour la création : l'adresse et le type. */
  court?: boolean
  /** Sous l'adresse : la rue de prospection où la base a rangé le bien (modification). */
  rattachement?: ReactNode
  /** Champs à ne pas changer d'ici (mandat actif, vente en cours), avec la raison. */
  verrous?: VerrousBien
  /** Section Prix : le motif du changement, une fois un prix déjà connu modifié. */
  motifPrix?: ReactNode
  /** Section Prix : les honoraires du mandat en cours, qui se modifient sur le mandat. */
  honoraires?: ReactNode
  /**
   * Section Propriétaires : la carte des propriétaires, enregistrée à chaque geste. Elle a ses
   * propres fenêtres et formulaires : avec `envoi`, elle est posée entre deux balises de
   * formulaire, jamais dedans.
   */
  proprietaires?: ReactNode
  /**
   * Formulaire complet : les sections sont enveloppées dans des balises de formulaire (`id`
   * de la première, que vise le bouton Enregistrer) qui envoient par `onSubmit`.
   */
  envoi?: { id: string; onSubmit: (evenement: FormEvent) => void }
}

/** Les champs dont la valeur est un texte libre (tous sauf les listes de choix). */
type ChampTexte = {
  [C in keyof BrouillonBien]: string extends BrouillonBien[C] ? C : never
}[keyof BrouillonBien]

type ChampListe = Exclude<keyof BrouillonBien, ChampTexte | 'position'>

const GRILLE = 'grid gap-4 md:grid-cols-2'

/**
 * Champs du formulaire d'un bien. Complet (page « Modifier », maquette b06, étape H.10), en
 * six sections ancrées : Adresse (suggestions de la Base Adresse Nationale, rattachement à la
 * rue), Le bien (ce qui est propre au type compris), Prix, Diagnostics, Propriétaires,
 * Description. Seuls les champs des types choisis (principal et
 * secondaire) sont affichés : la règle est dans `CHAMPS_PAR_TYPE` et `CHAMPS_PAR_CATEGORIE`
 * (`biens.ts`). Ne contient ni balise de formulaire ni bouton
 * d'envoi : la page qui l'utilise s'en charge.
 */
export default function FormulaireBien({
  brouillon,
  erreurs,
  onChange,
  court = false,
  rattachement,
  motifPrix,
  honoraires,
  proprietaires,
  envoi,
  verrous = {},
}: Props) {
  const type = brouillon.type
  const categorie = brouillon.categorie === '' ? null : brouillon.categorie
  const utilise = (champ: ChampSelonType) => type !== '' && champUtilise({ type, categorie }, champ)

  // En création, le clavier s'ouvre tout de suite sur l'adresse. Le léger délai laisse la
  // fenêtre modale finir de s'ouvrir : sans lui, elle reprendrait la main.
  const premierChamp = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!court) return
    const attente = window.setTimeout(() => premierChamp.current?.querySelector('input')?.focus())
    return () => window.clearTimeout(attente)
  }, [court])

  /** Champ de saisie relié au brouillon. */
  function saisie(
    champ: ChampTexte,
    libelle: string,
    options: {
      genre?: 'texte' | 'nombre' | 'decimal' | 'date'
      aide?: string
      placeholder?: string
      maxLength?: number
      max?: string
      disabled?: boolean
    } = {},
  ) {
    const { genre = 'texte', ...reste } = options
    return (
      <ChampSaisie
        libelle={libelle}
        type={genre === 'date' ? 'date' : 'text'}
        inputMode={genre === 'nombre' ? 'numeric' : genre === 'decimal' ? 'decimal' : undefined}
        autoComplete="off"
        value={brouillon[champ]}
        onChange={(evenement) => onChange({ ...brouillon, [champ]: evenement.target.value })}
        erreur={erreurs[champ]}
        {...reste}
      />
    )
  }

  /** Liste déroulante reliée au brouillon ; la valeur reçue est toujours l'une des options. */
  function liste<C extends ChampListe>(
    champ: C,
    libelle: string,
    options: readonly { valeur: BrouillonBien[C] & string; libelle: string }[],
    optionVide?: string,
    verrou?: string,
  ) {
    return (
      <ChampChoix
        libelle={libelle}
        options={options}
        optionVide={optionVide}
        value={brouillon[champ]}
        onChange={(evenement) => {
          const choisie = options.find((option) => option.valeur === evenement.target.value)
          // Le statut n'a pas de ligne vide : on garde alors la valeur en place.
          if (choisie === undefined && optionVide === undefined) return
          onChange({ ...brouillon, [champ]: choisie?.valeur ?? '' })
        }}
        erreur={erreurs[champ]}
        disabled={verrou !== undefined}
        aide={verrou}
      />
    )
  }

  // L'adresse propose les adresses connues du service public (étape 3.7). En choisir une
  // remplit aussi le code postal et la ville, et donne la position sur la carte ; retaper
  // l'un des trois champs à la main oublie cette position.
  const champAdresse = (
    <ChampAdresse
      libelle="Adresse (numéro et voie)"
      valeur={brouillon.adresse}
      codePostal={brouillon.code_postal}
      ville={brouillon.ville}
      onChange={(adresse) => onChange({ ...brouillon, adresse, position: null })}
      onChoisir={(trouvee) =>
        onChange({
          ...brouillon,
          adresse: trouvee.adresse.slice(0, LONGUEURS_MAX_BIEN.adresse),
          code_postal: trouvee.codePostal.slice(0, LONGUEURS_MAX_BIEN.code_postal),
          ville: trouvee.ville.slice(0, LONGUEURS_MAX_BIEN.ville),
          position: trouvee.position,
        })
      }
      erreur={erreurs.adresse}
      maxLength={LONGUEURS_MAX_BIEN.adresse}
      placeholder="Commencez à taper : 12 rue…"
    />
  )
  const champCodePostal = (
    <ChampSaisie
      libelle="Code postal"
      inputMode="numeric"
      autoComplete="off"
      value={brouillon.code_postal}
      onChange={(evenement) =>
        onChange({ ...brouillon, code_postal: evenement.target.value, position: null })
      }
      maxLength={LONGUEURS_MAX_BIEN.code_postal}
    />
  )
  const champVille = (
    <ChampSaisie
      libelle="Ville"
      autoComplete="off"
      value={brouillon.ville}
      onChange={(evenement) =>
        onChange({ ...brouillon, ville: evenement.target.value, position: null })
      }
      erreur={erreurs.ville}
      maxLength={LONGUEURS_MAX_BIEN.ville}
    />
  )
  const champType = liste('type', 'Type de bien', TYPES_BIEN, 'Choisir…')
  // Un terrain n'a pas de type secondaire : le champ disparaît, la valeur est vidée à
  // l'enregistrement.
  const champCategorie =
    type === '' || aUneCategorie(type)
      ? liste('categorie', 'Ancien, neuf ou viager', CATEGORIES_BIEN, 'Non précisé')
      : null

  if (court) {
    return (
      <div className="flex flex-col gap-4">
        <div ref={premierChamp}>{champAdresse}</div>
        <div className="grid grid-cols-[8rem_1fr] gap-4">
          {champCodePostal}
          {champVille}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {champType}
          {champCategorie}
        </div>
      </div>
    )
  }

  const aujourdhui = dateDuJour()
  /** Une section ancrée : le sommaire y amène sans la coller au haut de l'écran. */
  const section = (id: SectionBien, contenu: ReactNode) => (
    <div id={idSectionBien(id)} className="scroll-mt-6">
      {contenu}
    </div>
  )
  /** Un sous-titre dans la section « Le bien » (ce qui est propre au type). */
  const sousTitre = (texte: string) => (
    <h3 className="mt-2 text-base font-semibold text-encre md:col-span-2">{texte}</h3>
  )

  /** Des sections de champs : dans un formulaire avec `envoi`, sinon telles quelles. */
  const groupe = (contenu: ReactNode, id?: string) =>
    envoi === undefined ? (
      contenu
    ) : (
      <form id={id} noValidate className="flex flex-col gap-4" onSubmit={envoi.onSubmit}>
        {contenu}
      </form>
    )

  return (
    <div className="flex flex-col gap-4">
      {groupe(
        <>
          {section(
            'adresse',
            <Carte titre="Adresse">
              <div className={GRILLE}>
                {champAdresse}
                {saisie('complement', "Complément d'adresse", {
                  maxLength: LONGUEURS_MAX_BIEN.complement,
                  placeholder: 'Bâtiment, résidence, porte…',
                })}
                {champCodePostal}
                {champVille}
              </div>
              {rattachement !== undefined && (
                <div className="mt-3 flex flex-wrap items-center gap-x-1 text-sm text-encre-douce">
                  {rattachement}
                </div>
              )}
            </Carte>,
          )}

          {section(
            'le-bien',
            <Carte titre="Le bien">
              <div className={GRILLE}>
                <div>
                  {champType}
                  {type !== '' && (
                    <p className="mt-1 text-sm text-encre-douce">
                      Le formulaire n'affiche que les champs de ces types. En changeant de type, les
                      champs qui disparaissent sont vidés à l'enregistrement.
                    </p>
                  )}
                </div>
                {champCategorie}
                {liste('statut', 'Statut', STATUTS_BIEN, undefined, verrous.statut)}
                {utilise('surface') && saisie('surface', 'Surface (m²)', { genre: 'decimal' })}
                {utilise('surface_terrain') &&
                  saisie('surface_terrain', 'Surface du terrain (m²)', { genre: 'decimal' })}
                {utilise('pieces') && saisie('pieces', 'Pièces', { genre: 'nombre' })}
                {utilise('chambres') && saisie('chambres', 'Chambres', { genre: 'nombre' })}
                {utilise('etage') &&
                  saisie('etage', 'Étage', {
                    genre: 'texte',
                    aide: '0 pour le rez-de-chaussée.',
                    maxLength: 20,
                  })}
                {utilise('annee_construction') &&
                  saisie('annee_construction', 'Année de construction', {
                    genre: 'nombre',
                    maxLength: 4,
                  })}
                {utilise('etat') && liste('etat', 'État', ETATS_BIEN, 'Non précisé')}

                {utilise('copropriete') && (
                  <>
                    {sousTitre("Propre à l'ancien")}
                    {liste('copropriete', 'En copropriété', OUI_NON, 'Non précisé')}
                    {saisie('charges_annuelles', 'Charges (€ par an)', { genre: 'nombre' })}
                    {saisie('taxe_fonciere', 'Taxe foncière (€ par an)', { genre: 'nombre' })}
                  </>
                )}

                {utilise('programme') && (
                  <>
                    {sousTitre('Propre au neuf')}
                    {saisie('programme', 'Programme', { maxLength: LONGUEURS_MAX_BIEN.programme })}
                    {saisie('lot', 'Lot', { maxLength: LONGUEURS_MAX_BIEN.lot })}
                    {saisie('date_livraison', 'Date de livraison', { genre: 'date' })}
                  </>
                )}

                {utilise('viager_rente') && (
                  <>
                    {sousTitre('Propre au viager')}
                    {saisie('viager_bouquet', 'Bouquet (€)', { genre: 'nombre' })}
                    {saisie('viager_rente', 'Rente (€ par mois)', { genre: 'nombre' })}
                    {liste(
                      'viager_occupation',
                      'Occupé ou libre',
                      OCCUPATIONS_VIAGER,
                      'Non précisé',
                    )}
                    {saisie('viager_ages', 'Âge des crédirentiers', {
                      aide: 'Un âge par personne, séparés par une virgule. Exemple : 82, 79.',
                      maxLength: 40,
                    })}
                  </>
                )}

                {utilise('commerce_nature') && (
                  <>
                    {sousTitre('Propre au commerce ou au local')}
                    {liste('commerce_nature', 'Murs ou fonds', NATURES_COMMERCE, 'Non précisé')}
                    {saisie('commerce_activite', 'Activité', {
                      maxLength: LONGUEURS_MAX_BIEN.commerce_activite,
                    })}
                    {saisie('commerce_bail', 'Bail', {
                      aide: 'Type de bail et échéance.',
                      maxLength: LONGUEURS_MAX_BIEN.commerce_bail,
                    })}
                    {saisie('commerce_loyer', 'Loyer (€ par an)', { genre: 'nombre' })}
                  </>
                )}

                {utilise('constructible') && (
                  <>
                    {sousTitre('Propre au terrain')}
                    {liste('constructible', 'Constructible', OUI_NON, 'Non précisé')}
                    {liste('viabilise', 'Viabilisé', OUI_NON, 'Non précisé')}
                  </>
                )}
              </div>
            </Carte>,
          )}

          {section(
            'prix',
            <Carte titre="Prix">
              <div className={GRILLE}>
                {saisie('prix', 'Prix affiché (€)', {
                  genre: 'nombre',
                  aide: verrous.prix ?? "Chaque changement de prix est gardé dans l'historique.",
                  disabled: verrous.prix !== undefined,
                })}
                {honoraires !== undefined && <div className="text-sm text-encre">{honoraires}</div>}
              </div>
              {motifPrix !== undefined && <div className="mt-4">{motifPrix}</div>}
            </Carte>,
          )}

          {utilise('dpe_classe') &&
            section(
              'diagnostics',
              <Carte titre="Diagnostics">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {liste('dpe_classe', 'DPE — classe', CLASSES_ENERGIE, 'Non précisé')}
                  {saisie('dpe_valeur', 'DPE — kWh/m²/an', { genre: 'nombre' })}
                  {saisie('dpe_date', 'DPE — date', { genre: 'date', max: aujourdhui })}
                  {liste('ges_classe', 'GES — classe', CLASSES_ENERGIE, 'Non précisé')}
                  {saisie('ges_valeur', 'GES — kg CO₂/m²/an', { genre: 'nombre' })}
                  {saisie('ges_date', 'GES — date', { genre: 'date', max: aujourdhui })}
                </div>
              </Carte>,
            )}
        </>,
        envoi?.id,
      )}

      {proprietaires !== undefined && section('proprietaires', proprietaires)}

      {groupe(
        section(
          'description',
          <Carte titre="Description">
            <ChampTexteLong
              libelle="Description de l’annonce"
              rows={6}
              value={brouillon.description}
              onChange={(evenement) =>
                onChange({ ...brouillon, description: evenement.target.value })
              }
              erreur={erreurs.description}
              aide={
                brouillon.description.length > LONGUEURS_MAX_BIEN.description * 0.9
                  ? `${brouillon.description.length} caractères sur ${LONGUEURS_MAX_BIEN.description}.`
                  : undefined
              }
            />
          </Carte>,
        ),
      )}
    </div>
  )
}
