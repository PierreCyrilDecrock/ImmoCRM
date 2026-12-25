import ChampSaisie from '../../components/ChampSaisie'
import ChampTexteLong from '../../components/ChampTexteLong'
import ChoixSegmente from '../../components/ChoixSegmente'
import Pastille from '../../components/Pastille'
import { estDateValide, formaterDate } from '../../lib/dates'
import { formaterDecimal, formaterPrix, lireNombre } from '../../lib/nombres'
import { lireMontant } from '../projets/pipeline-vendeur'
import {
  CHARGES_HONORAIRES,
  DUREES_COURANTES,
  finRetractation,
  JOURS_RETRACTATION,
  LONGUEURS_MAX_MANDAT,
  montantHonoraires,
  pourcentageHonoraires,
  recalculerFin,
  TYPES_MANDAT,
  type BrouillonMandat,
  type ErreursMandat,
} from './regles-mandat'

type Props = {
  brouillon: BrouillonMandat
  erreurs: ErreursMandat
  onChange: (brouillon: BrouillonMandat) => void
  aujourdhui: string
  /** Le prix ne change que par un avenant, une fois le mandat enregistré. */
  prixFige?: boolean
}

const SECTION = 'flex flex-col gap-4 border-t border-bord pt-4 first:border-t-0 first:pt-0'
const CASE = 'flex min-h-11 items-center gap-3 text-base text-encre'

/**
 * Les champs d'un mandat : le contrat (type, numéro, signature), sa durée, le prix et les
 * honoraires, la signature hors établissement. Communs à la signature depuis le pipeline et
 * à « Modifier le mandat ». La fin suit le début et la durée ; elle reste modifiable.
 */
export default function ChampsMandat({
  brouillon,
  erreurs,
  onChange,
  aujourdhui,
  prixFige = false,
}: Props) {
  function changer<C extends keyof BrouillonMandat>(champ: C, valeur: BrouillonMandat[C]) {
    onChange({ ...brouillon, [champ]: valeur })
  }

  // Le début suit la signature tant qu'il lui était égal ; la fin suit le début et la durée.
  function changerSignature(date: string) {
    const suivi = brouillon.dateDebut === brouillon.dateSignature
    onChange(
      recalculerFin({
        ...brouillon,
        dateSignature: date,
        dateDebut: suivi ? date : brouillon.dateDebut,
      }),
    )
  }

  // L'équivalent des honoraires saisis, en aide : « soit 4,21 % du prix », « soit 14 250 € ».
  const prix = lireMontant(brouillon.prixVente)
  const montant = lireMontant(brouillon.honorairesMontant)
  const pourcentage = lireNombre(brouillon.honorairesPourcentage, 2)
  let equivalent: string | undefined
  if (typeof prix === 'number' && typeof montant === 'number') {
    const calcule = pourcentageHonoraires(prix, montant)
    if (calcule !== null) equivalent = `Soit ${formaterDecimal(calcule)} % du prix.`
  } else if (typeof prix === 'number' && typeof pourcentage === 'number') {
    equivalent = `Soit ${formaterPrix(montantHonoraires(prix, pourcentage))}.`
  }

  const finDelai = estDateValide(brouillon.dateSignature)
    ? finRetractation(brouillon.dateSignature)
    : null

  return (
    <>
      <section className={SECTION}>
        <h3 className="text-base font-semibold text-encre">Le contrat</h3>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-encre">Type de mandat</legend>
          <div className="flex flex-wrap gap-2">
            {TYPES_MANDAT.map((type) => (
              <Pastille
                key={type.valeur}
                choisie={brouillon.type === type.valeur}
                onClick={() => changer('type', type.valeur)}
              >
                {type.libelle}
              </Pastille>
            ))}
          </div>
          {erreurs.type !== undefined && <p className="text-sm text-danger">{erreurs.type}</p>}
        </fieldset>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ChampSaisie
            libelle="Numéro au registre"
            autoComplete="off"
            maxLength={LONGUEURS_MAX_MANDAT.numero}
            value={brouillon.numero}
            onChange={(evenement) => changer('numero', evenement.target.value)}
            erreur={erreurs.numero}
            aide="Donné par le registre du titulaire de la carte. Sans lui, aucune visite ne peut être planifiée."
          />
          <ChampSaisie
            libelle="Signé le"
            type="date"
            max={aujourdhui}
            value={brouillon.dateSignature}
            onChange={(evenement) => changerSignature(evenement.target.value)}
            erreur={erreurs.dateSignature}
          />
        </div>
      </section>

      <section className={SECTION}>
        <h3 className="text-base font-semibold text-encre">Durée</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <ChampSaisie
            libelle="Début"
            type="date"
            value={brouillon.dateDebut}
            onChange={(evenement) =>
              onChange(recalculerFin({ ...brouillon, dateDebut: evenement.target.value }))
            }
            erreur={erreurs.dateDebut}
          />
          <div className="flex flex-col gap-2">
            <ChampSaisie
              libelle="Durée (mois)"
              inputMode="numeric"
              autoComplete="off"
              value={brouillon.dureeMois}
              onChange={(evenement) =>
                onChange(recalculerFin({ ...brouillon, dureeMois: evenement.target.value }))
              }
              erreur={erreurs.dureeMois}
            />
            <div role="group" aria-label="Durées courantes" className="flex flex-wrap gap-2">
              {DUREES_COURANTES.map((mois) => (
                <Pastille
                  key={mois}
                  choisie={brouillon.dureeMois === String(mois)}
                  onClick={() => onChange(recalculerFin({ ...brouillon, dureeMois: String(mois) }))}
                >
                  {mois} mois
                </Pastille>
              ))}
            </div>
          </div>
          <ChampSaisie
            libelle="Fin"
            type="date"
            value={brouillon.dateFin}
            onChange={(evenement) => changer('dateFin', evenement.target.value)}
            erreur={erreurs.dateFin}
            aide={
              brouillon.finLibre
                ? 'Elle ne suit plus la durée (prolongation) : modifiez-la ici au besoin.'
                : undefined
            }
          />
        </div>
        {estDateValide(brouillon.dateFin) && brouillon.dateFin < aujourdhui && (
          <p role="status" className="text-sm text-alerte">
            Cette fin est déjà passée : le mandat sera signalé « échu ».
          </p>
        )}
        <label className={CASE}>
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={brouillon.reconduction}
            onChange={(evenement) => changer('reconduction', evenement.target.checked)}
          />
          Reconduction tacite prévue au mandat
        </label>
      </section>

      <section className={SECTION}>
        <h3 className="text-base font-semibold text-encre">Prix et honoraires</h3>
        <ChampSaisie
          libelle="Prix de vente (€)"
          inputMode="numeric"
          autoComplete="off"
          disabled={prixFige}
          value={brouillon.prixVente}
          onChange={(evenement) => changer('prixVente', evenement.target.value)}
          erreur={erreurs.prixVente}
          aide={
            prixFige
              ? 'Le prix change par un avenant : il garde ainsi son historique.'
              : 'Le bien prendra ce prix.'
          }
        />
        <div className="grid grid-cols-2 gap-4">
          <ChampSaisie
            libelle="Honoraires (€)"
            inputMode="numeric"
            autoComplete="off"
            value={brouillon.honorairesMontant}
            onChange={(evenement) =>
              onChange({
                ...brouillon,
                honorairesMontant: evenement.target.value,
                // Un seul des deux fait foi : le montant saisi efface le pourcentage.
                honorairesPourcentage: '',
              })
            }
            erreur={erreurs.honorairesMontant}
            aide={brouillon.honorairesMontant !== '' ? equivalent : undefined}
          />
          <ChampSaisie
            libelle="ou en % du prix"
            inputMode="decimal"
            autoComplete="off"
            value={brouillon.honorairesPourcentage}
            onChange={(evenement) =>
              onChange({
                ...brouillon,
                honorairesPourcentage: evenement.target.value,
                honorairesMontant: '',
              })
            }
            erreur={erreurs.honorairesPourcentage}
            aide={brouillon.honorairesPourcentage !== '' ? equivalent : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-encre">À la charge de</p>
          <ChoixSegmente
            libelle="Honoraires à la charge de"
            options={CHARGES_HONORAIRES}
            valeur={brouillon.honorairesCharge}
            onChange={(valeur) => changer('honorairesCharge', valeur)}
          />
        </div>
      </section>

      <section className={SECTION}>
        <h3 className="text-base font-semibold text-encre">Lieu de signature</h3>
        <label className={CASE}>
          <input
            type="checkbox"
            className="size-5 accent-accent-texte"
            checked={brouillon.horsEtablissement}
            onChange={(evenement) =>
              onChange({
                ...brouillon,
                horsEtablissement: evenement.target.checked,
                demandeExpresse: evenement.target.checked ? brouillon.demandeExpresse : false,
              })
            }
          />
          Signé hors établissement (au domicile du vendeur)
        </label>
        {brouillon.horsEtablissement && (
          <>
            {finDelai !== null && (
              <p className="text-sm text-encre-douce">
                Le vendeur peut se rétracter pendant {JOURS_RETRACTATION} jours, jusqu’au{' '}
                {formaterDate(finDelai)} inclus. D’ici là, la diffusion du bien est bloquée.
              </p>
            )}
            <label className={CASE}>
              <input
                type="checkbox"
                className="size-5 accent-accent-texte"
                checked={brouillon.demandeExpresse}
                onChange={(evenement) => changer('demandeExpresse', evenement.target.checked)}
              />
              Demande expresse du vendeur de diffuser avant la fin du délai
            </label>
          </>
        )}
      </section>

      <section className={SECTION}>
        <ChampTexteLong
          libelle="Notes sur le mandat (facultatif)"
          rows={3}
          maxLength={LONGUEURS_MAX_MANDAT.notes}
          value={brouillon.notes}
          onChange={(evenement) => changer('notes', evenement.target.value)}
          erreur={erreurs.notes}
        />
      </section>
    </>
  )
}
