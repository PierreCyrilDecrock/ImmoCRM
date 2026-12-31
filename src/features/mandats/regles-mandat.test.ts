import { describe, expect, it } from 'vitest'
import { formaterPrix as formaterPrixBrut } from '../../lib/nombres'
import {
  brouillonAvenant,
  brouillonNouveauMandat,
  dateClotureProposee,
  dateFinMandat,
  datesMandat,
  dureeMandat,
  diffusionBloquee,
  dimancheDePaques,
  erreurDateCloture,
  estJourNonOuvre,
  etatAffiche,
  finRetractation,
  joursFeries,
  joursRestants,
  ligneNumeroEtFin,
  manquesPourVisites,
  montantHonoraires,
  phraseFinMandat,
  phraseJoursRestants,
  pourcentageHonoraires,
  preparerAvenant,
  preparerMandat,
  recalculerFin,
  resumeAvenant,
  resumeHonoraires,
  retractationEnCours,
  natureMandat,
  pastilleJoursRestants,
  sousTitreMandat,
  surtitreMandat,
  titreFicheMandat,
  titreMandatFiche,
  titreMandat,
  tuileJoursRestants,
  type BrouillonMandat,
  brouillonMandatDepuis,
} from './regles-mandat'
import { mandatEssai } from './mandat-essai'

/** Le prix avec des espaces ordinaires (Intl met des espaces fines insécables). */
const formaterPrix = (euros: number) => formaterPrixBrut(euros).replace(/\s/g, ' ')

const mandatSigne = (signature: string, horsEtablissement: boolean, demandeExpresse = false) => ({
  hors_etablissement: horsEtablissement,
  demande_expresse: demandeExpresse,
  date_signature: signature,
  etat: 'actif',
  archived_at: null,
})

describe('dates du mandat', () => {
  it('fixe la fin au même quantième, durée comprise', () => {
    expect(dateFinMandat('2026-12-10', 3)).toBe('2027-03-10')
    expect(dateFinMandat('2026-12-10', 12)).toBe('2027-12-10')
    // Un 31 qui n'existe pas : dernier jour du mois.
    expect(dateFinMandat('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('compte les jours restants et les dit en mots', () => {
    expect(joursRestants('2026-12-22', '2026-12-10')).toBe(12)
    expect(joursRestants(null, '2026-12-10')).toBeNull()
    expect(phraseJoursRestants('2026-12-22', '2026-12-10')).toBe('Finit dans 12 jours')
    expect(phraseJoursRestants('2026-12-11', '2026-12-10')).toBe('Finit demain')
    expect(phraseJoursRestants('2026-12-10', '2026-12-10')).toBe('Finit aujourd’hui')
    expect(phraseJoursRestants('2026-12-09', '2026-12-10')).toBe('Échu depuis hier')
    expect(phraseJoursRestants('2026-12-07', '2026-12-10')).toBe('Échu depuis 3 jours')
    expect(phraseJoursRestants(null, '2026-12-10')).toBe('Date de fin non renseignée')
  })

  it('signale un mandat actif dont la fin est passée', () => {
    expect(etatAffiche({ etat: 'actif', date_fin: '2026-12-09' }, '2026-12-10').libelle).toBe(
      'Échu',
    )
    expect(etatAffiche({ etat: 'actif', date_fin: '2026-12-10' }, '2026-12-10').libelle).toBe(
      'Actif',
    )
    expect(etatAffiche({ etat: 'vendu', date_fin: '2026-01-01' }, '2026-12-10').libelle).toBe(
      'Vendu',
    )
  })

  it('propose la date de clôture et la vérifie', () => {
    expect(dateClotureProposee('expire', { date_fin: '2026-12-01' }, '2026-12-10')).toBe(
      '2026-12-01',
    )
    expect(dateClotureProposee('resilie', { date_fin: '2026-12-01' }, '2026-12-10')).toBe(
      '2026-12-10',
    )
    expect(dateClotureProposee('expire', { date_fin: '2027-01-01' }, '2026-12-10')).toBe(
      '2026-12-10',
    )
    const mandat = { date_signature: '2026-11-01' }
    expect(erreurDateCloture('2026-12-11', mandat, '2026-12-10')).toMatch(/futur/)
    expect(erreurDateCloture('2026-10-01', mandat, '2026-12-10')).toMatch(/signé/)
    expect(erreurDateCloture('2026-12-10', mandat, '2026-12-10')).toBeNull()
  })
})

describe('jours fériés', () => {
  it('calcule Pâques', () => {
    expect(dimancheDePaques(2026)).toBe('2026-04-05')
    expect(dimancheDePaques(2027)).toBe('2027-03-28')
    expect(dimancheDePaques(2024)).toBe('2024-03-31')
  })

  it('liste les onze jours fériés', () => {
    const feries = joursFeries(2027)
    expect(feries).toHaveLength(11)
    expect(feries).toContain('2027-03-29') // lundi de Pâques
    expect(feries).toContain('2027-05-06') // Ascension
    expect(feries).toContain('2027-05-17') // lundi de Pentecôte
    expect(feries).toContain('2027-12-25')
  })

  it('reconnaît les jours où un délai ne peut pas expirer', () => {
    expect(estJourNonOuvre('2026-12-12')).toBe(true) // samedi
    expect(estJourNonOuvre('2026-12-13')).toBe(true) // dimanche
    expect(estJourNonOuvre('2026-12-25')).toBe(true) // Noël, un vendredi
    expect(estJourNonOuvre('2026-12-14')).toBe(false)
  })
})

describe('délai de rétractation (mandat signé hors établissement)', () => {
  it('dure 14 jours à compter du lendemain de la signature', () => {
    // Signé le jeudi 10 décembre 2026 : jusqu'au jeudi 24 décembre inclus.
    expect(finRetractation('2026-12-10')).toBe('2026-12-24')
  })

  it('est prorogé quand il expirerait un samedi, un dimanche ou un jour férié', () => {
    // Signé le samedi 12 décembre : le 26 est un samedi, le 27 un dimanche → lundi 28.
    expect(finRetractation('2026-12-12')).toBe('2026-12-28')
    // Signé le vendredi 11 décembre : le 25 est Noël, puis le week-end → lundi 28.
    expect(finRetractation('2026-12-11')).toBe('2026-12-28')
    // Signé le 18 décembre 2026 : le 1er janvier est férié (vendredi), puis week-end → lundi 4.
    expect(finRetractation('2026-12-18')).toBe('2027-01-04')
  })

  it('bloque la diffusion pendant le délai, jusqu’à son dernier jour inclus', () => {
    const mandat = mandatSigne('2026-12-10', true)
    expect(diffusionBloquee(mandat, '2026-12-10')).toBe(true)
    expect(diffusionBloquee(mandat, '2026-12-24')).toBe(true)
    expect(diffusionBloquee(mandat, '2026-12-25')).toBe(false)
    expect(retractationEnCours(mandat, '2026-12-24')).toBe(true)
  })

  it('ne bloque pas un mandat signé en agence', () => {
    const mandat = mandatSigne('2026-12-10', false)
    expect(retractationEnCours(mandat, '2026-12-10')).toBe(false)
    expect(diffusionBloquee(mandat, '2026-12-10')).toBe(false)
  })

  it('se lève sur demande expresse du vendeur, sans arrêter le délai', () => {
    const mandat = mandatSigne('2026-12-10', true, true)
    expect(diffusionBloquee(mandat, '2026-12-12')).toBe(false)
    expect(retractationEnCours(mandat, '2026-12-12')).toBe(true)
  })

  it('ne bloque rien pour un mandat terminé ou archivé', () => {
    expect(
      diffusionBloquee({ ...mandatSigne('2026-12-10', true), etat: 'resilie' }, '2026-12-11'),
    ).toBe(false)
    expect(
      diffusionBloquee(
        { ...mandatSigne('2026-12-10', true), archived_at: '2026-12-11T10:00:00Z' },
        '2026-12-11',
      ),
    ).toBe(false)
  })
})

describe('conditions des visites (loi Hoguet)', () => {
  const complet = {
    etat: 'actif',
    numero: 'M-2026-12',
    date_debut: '2026-12-10',
    date_fin: '2027-03-10',
    archived_at: null,
  }

  it('ne demande rien à un mandat actif numéroté et daté', () => {
    expect(manquesPourVisites(complet)).toEqual([])
  })

  it('demande le numéro et les dates qui manquent', () => {
    expect(manquesPourVisites({ ...complet, numero: '  ' })).toEqual(['le numéro au registre'])
    expect(manquesPourVisites({ ...complet, date_fin: null })).toEqual(['les dates du mandat'])
  })

  it('demande un mandat actif', () => {
    expect(manquesPourVisites({ ...complet, etat: 'vendu' })).toEqual(['un mandat actif'])
  })
})

describe('honoraires', () => {
  it('passe du montant au pourcentage et inversement', () => {
    expect(pourcentageHonoraires(285000, 12000)).toBe(4.21)
    expect(pourcentageHonoraires(0, 12000)).toBeNull()
    expect(montantHonoraires(285000, 5)).toBe(14250)
  })

  it('se résument en une ligne', () => {
    expect(
      resumeHonoraires(
        { honoraires_montant: 12000, honoraires_pourcentage: 4.21, honoraires_charge: 'vendeur' },
        formaterPrix,
      ),
    ).toBe('12 000 € (4,21 %) à la charge du vendeur')
    expect(
      resumeHonoraires(
        { honoraires_montant: null, honoraires_pourcentage: 5, honoraires_charge: 'acquereur' },
        formaterPrix,
      ),
    ).toBe('5 % à la charge de l’acquéreur')
    expect(
      resumeHonoraires(
        { honoraires_montant: null, honoraires_pourcentage: null, honoraires_charge: 'vendeur' },
        formaterPrix,
      ),
    ).toBeNull()
  })
})

describe('saisie d’un mandat', () => {
  const aujourdhui = '2026-12-10'
  const valide = (): BrouillonMandat => ({
    ...brouillonNouveauMandat(aujourdhui, { type: 'exclusif', signeLe: null, prix: 285000 }),
    numero: ' M-2026-12 ',
  })

  it('propose une signature du jour, 3 mois, avec reconduction et le prix connu', () => {
    const brouillon = brouillonNouveauMandat(aujourdhui, {
      type: 'simple',
      signeLe: null,
      prix: 285000,
    })
    expect(brouillon).toMatchObject({
      type: 'simple',
      dateSignature: aujourdhui,
      dateDebut: aujourdhui,
      dureeMois: '3',
      dateFin: '2027-03-10',
      reconduction: true,
      prixVente: '285000',
      honorairesCharge: 'vendeur',
    })
    expect(
      brouillonNouveauMandat(aujourdhui, { type: 'autre', signeLe: '2026-12-01', prix: null }),
    ).toMatchObject({ type: '', dateSignature: '2026-12-01', prixVente: '' })
  })

  it('recalcule la fin quand le début ou la durée change', () => {
    expect(recalculerFin({ ...valide(), dateDebut: '2026-12-15', dureeMois: '6' }).dateFin).toBe(
      '2027-06-15',
    )
    // Une durée illisible laisse la fin saisie.
    expect(recalculerFin({ ...valide(), dureeMois: 'x' }).dateFin).toBe('2027-03-10')
  })

  it('prépare les valeurs, honoraires calculés depuis le montant', () => {
    const preparation = preparerMandat({ ...valide(), honorairesMontant: '12 000' }, aujourdhui)
    expect(preparation.ok).toBe(true)
    if (!preparation.ok) return
    expect(preparation.valeurs).toMatchObject({
      type: 'exclusif',
      numero: 'M-2026-12',
      duree_mois: 3,
      date_fin: '2027-03-10',
      prix_vente: 285000,
      honoraires_montant: 12000,
      honoraires_pourcentage: 4.21,
    })
  })

  it('calcule le montant depuis le pourcentage', () => {
    const preparation = preparerMandat({ ...valide(), honorairesPourcentage: '5,5' }, aujourdhui)
    expect(preparation.ok && preparation.valeurs.honoraires_montant).toBe(15675)
  })

  it('accepte un mandat sans numéro (les visites attendront)', () => {
    expect(preparerMandat({ ...valide(), numero: '' }, aujourdhui).ok).toBe(true)
  })

  it('refuse les incohérences de dates et les champs manquants', () => {
    const erreurs = (brouillon: Partial<BrouillonMandat>) => {
      const preparation = preparerMandat({ ...valide(), ...brouillon }, aujourdhui)
      return preparation.ok ? {} : preparation.erreurs
    }
    expect(erreurs({ type: '' }).type).toBeDefined()
    expect(erreurs({ dateSignature: '2026-12-11' }).dateSignature).toMatch(/passée/)
    expect(erreurs({ dateDebut: '2026-12-09' }).dateDebut).toMatch(/avant/)
    expect(erreurs({ dateFin: '2026-12-10' }).dateFin).toMatch(/après/)
    expect(erreurs({ prixVente: '' }).prixVente).toBeDefined()
    expect(erreurs({ dureeMois: '0' }).dureeMois).toBeDefined()
    expect(erreurs({ honorairesPourcentage: '120' }).honorairesPourcentage).toBeDefined()
  })

  it('ne garde la demande expresse que pour un mandat signé hors établissement', () => {
    const enAgence = preparerMandat({ ...valide(), demandeExpresse: true }, aujourdhui)
    expect(enAgence.ok && enAgence.valeurs.demande_expresse).toBe(false)
    const aDomicile = preparerMandat(
      { ...valide(), horsEtablissement: true, demandeExpresse: true },
      aujourdhui,
    )
    expect(aDomicile.ok && aDomicile.valeurs.demande_expresse).toBe(true)
  })
})

describe('avenants', () => {
  const aujourdhui = '2026-12-10'
  const mandat = {
    id: 'm1',
    prix_vente: 285000,
    date_signature: '2026-10-01',
    date_debut: '2026-10-01',
    date_fin: '2027-01-01',
    duree_mois: 3,
    honoraires_montant: null,
  }

  it('propose une prolongation de la durée initiale', () => {
    expect(brouillonAvenant('prolongation', mandat, aujourdhui).nouvelleDateFin).toBe('2027-04-01')
    // Un mandat échu repart d'aujourd'hui.
    expect(
      brouillonAvenant('prolongation', { ...mandat, date_fin: '2026-12-01' }, aujourdhui)
        .nouvelleDateFin,
    ).toBe('2027-03-10')
  })

  it('prépare une baisse de prix', () => {
    const preparation = preparerAvenant(
      { ...brouillonAvenant('prix', mandat, aujourdhui), nouveauPrix: '275 000' },
      mandat,
      aujourdhui,
    )
    expect(preparation).toEqual({
      ok: true,
      valeurs: {
        mandat_id: 'm1',
        nature: 'prix',
        date_avenant: aujourdhui,
        nouveau_prix: 275000,
        nouvelle_date_fin: null,
        motif_prix: null,
        details: '',
      },
    })
  })

  it('garde le motif du changement de prix, et lui seul', () => {
    const saisie = {
      ...brouillonAvenant('prix', mandat, aujourdhui),
      nouveauPrix: '275000',
      details: 'Trois visiteurs ont cité le prix',
    }
    const motif = (preparation: ReturnType<typeof preparerAvenant>) =>
      preparation.ok ? preparation.valeurs.motif_prix : 'refusé'
    expect(
      motif(preparerAvenant({ ...saisie, motifPrix: 'demande_vendeur' }, mandat, aujourdhui)),
    ).toBe('demande_vendeur')
    expect(motif(preparerAvenant(saisie, mandat, aujourdhui))).toBe('autre')
    expect(
      motif(
        preparerAvenant(
          { ...saisie, nature: 'autre', motifPrix: 'demande_vendeur' },
          mandat,
          aujourdhui,
        ),
      ),
    ).toBeNull()
  })

  it('refuse un prix inchangé, une prolongation qui raccourcit, un autre avenant vide', () => {
    const erreurs = (preparation: ReturnType<typeof preparerAvenant>) =>
      preparation.ok ? {} : preparation.erreurs
    expect(
      erreurs(
        preparerAvenant(
          { ...brouillonAvenant('prix', mandat, aujourdhui), nouveauPrix: '285000' },
          mandat,
          aujourdhui,
        ),
      ).nouveauPrix,
    ).toMatch(/déjà/)
    expect(
      erreurs(
        preparerAvenant(
          {
            ...brouillonAvenant('prolongation', mandat, aujourdhui),
            nouvelleDateFin: '2026-12-31',
          },
          mandat,
          aujourdhui,
        ),
      ).nouvelleDateFin,
    ).toMatch(/repousse/)
    expect(
      erreurs(preparerAvenant(brouillonAvenant('autre', mandat, aujourdhui), mandat, aujourdhui))
        .details,
    ).toBeDefined()
    expect(
      erreurs(
        preparerAvenant(
          {
            ...brouillonAvenant('prix', mandat, aujourdhui),
            nouveauPrix: '1',
            dateAvenant: '2026-12-11',
          },
          mandat,
          aujourdhui,
        ),
      ).dateAvenant,
    ).toMatch(/passée/)
  })

  it('se résume en une ligne', () => {
    expect(
      resumeAvenant(
        {
          ancien_prix: 285000,
          nouveau_prix: 275000,
          ancienne_date_fin: null,
          nouvelle_date_fin: null,
          motif_prix: null,
          details: '',
        },
        formaterPrix,
      ),
    ).toBe('285 000 € → 275 000 € (−3,5 %)')
    expect(
      resumeAvenant(
        {
          ancien_prix: 285000,
          nouveau_prix: null,
          ancienne_date_fin: '2027-01-01',
          nouvelle_date_fin: '2027-04-01',
          motif_prix: null,
          details: 'Accord du vendeur',
        },
        formaterPrix,
      ),
    ).toBe('Fin repoussée du 1 janvier 2027 au 1 avril 2027 · Accord du vendeur')
  })

  it('dit le motif d’un changement de prix ; une correction n’est pas une baisse', () => {
    const avenant = {
      ancien_prix: 285000,
      nouveau_prix: 275000,
      ancienne_date_fin: null,
      nouvelle_date_fin: null,
      details: '',
    }
    expect(resumeAvenant({ ...avenant, motif_prix: 'retours_visites' }, formaterPrix)).toBe(
      '285 000 € → 275 000 € (−3,5 %) · Retours des visites',
    )
    expect(resumeAvenant({ ...avenant, motif_prix: 'correction_erreur' }, formaterPrix)).toBe(
      '285 000 € → 275 000 € · Correction d’une erreur',
    )
  })
})

describe('titreMandat', () => {
  it('donne le type et le numéro, ou signale le numéro à noter', () => {
    expect(titreMandat({ type: 'exclusif', numero: 'FICTIF-12' })).toBe('Exclusif n° FICTIF-12')
    expect(titreMandat({ type: 'semi_exclusif', numero: ' ' })).toBe(
      'Semi-exclusif, numéro à noter',
    )
  })
})

describe('phraseFinMandat', () => {
  it('dit comment et quand le mandat s’est terminé', () => {
    expect(
      phraseFinMandat({ etat: 'vendu', etat_le: '2026-10-01', date_fin: null }, '2026-12-10'),
    ).toBe('Vendu le 1 octobre 2026')
    expect(
      phraseFinMandat({ etat: 'actif', etat_le: null, date_fin: '2026-12-01' }, '2026-12-10'),
    ).toBe('Échu')
  })
})

describe('en-tête de la fiche mandat', () => {
  const AUJOURDHUI = '2026-12-11'
  const prix = formaterPrix

  it('titre par l’adresse du bien, la commune à défaut', () => {
    const bien = { adresse: '80 avenue du Test', code_postal: '00000', ville: 'Villefictive' }
    expect(titreFicheMandat(bien)).toBe('80 avenue du Test')
    expect(titreFicheMandat({ ...bien, adresse: '  ' })).toBe('00000 Villefictive')
    expect(titreFicheMandat({ adresse: '', code_postal: '', ville: '' })).toBe(
      'Adresse à compléter',
    )
    expect(titreFicheMandat(null)).toBe('Bien introuvable')
  })

  it('nomme la nature du mandat', () => {
    expect(natureMandat('exclusif')).toBe('Mandat exclusif')
    expect(natureMandat('semi_exclusif')).toBe('Mandat semi-exclusif')
    expect(natureMandat('simple')).toBe('Mandat simple')
  })

  it('dit la fin d’un mandat en cours au-dessus du titre', () => {
    expect(surtitreMandat(mandatEssai({ date_fin: '2027-01-27' }), AUJOURDHUI)).toBe(
      'Mandat exclusif · fin le 27 janv.',
    )
    expect(surtitreMandat(mandatEssai({ date_fin: null }), AUJOURDHUI)).toBe(
      'Mandat exclusif · fin à noter',
    )
    expect(surtitreMandat(mandatEssai({ date_fin: '2026-12-08' }), AUJOURDHUI)).toBe(
      'Mandat exclusif · fini le 8 déc.',
    )
  })

  it('dit la clôture d’un mandat terminé', () => {
    expect(
      surtitreMandat(
        mandatEssai({ type: 'simple', etat: 'vendu', etat_le: '2026-12-03' }),
        AUJOURDHUI,
      ),
    ).toBe('Mandat simple · clos le 3 déc.')
    expect(surtitreMandat(mandatEssai({ etat: 'expire', etat_le: null }), AUJOURDHUI)).toBe(
      'Mandat exclusif',
    )
  })

  it('met le numéro, le vendeur et le prix sous le titre', () => {
    const mandat = mandatEssai({ numero: 'SIMUL-011-A269', prix_vente: 315000 })
    expect(sousTitreMandat(mandat, 'Noa Brouillon', prix)).toBe(
      'N° SIMUL-011-A269 · Noa Brouillon · 315 000 €',
    )
    expect(sousTitreMandat({ ...mandat, numero: ' ' }, null, prix)).toBe(
      'Numéro à noter · 315 000 €',
    )
  })

  it('donne la tuile du temps restant, en libellé court', () => {
    expect(tuileJoursRestants(mandatEssai({ date_fin: '2027-01-27' }), AUJOURDHUI)).toEqual({
      nom: 'Restent',
      valeur: '47 j',
      ton: 'normal',
    })
    expect(tuileJoursRestants(mandatEssai({ date_fin: '2027-01-10' }), AUJOURDHUI).ton).toBe(
      'alerte',
    )
    expect(tuileJoursRestants(mandatEssai({ date_fin: '2026-12-11' }), AUJOURDHUI)).toEqual({
      nom: 'Restent',
      valeur: '0 j',
      ton: 'alerte',
    })
    expect(tuileJoursRestants(mandatEssai({ date_fin: '2026-12-08' }), AUJOURDHUI)).toEqual({
      nom: 'Échu depuis',
      valeur: '3 j',
      ton: 'danger',
    })
    expect(tuileJoursRestants(mandatEssai({ etat: 'vendu' }), AUJOURDHUI)).toEqual({
      nom: 'Fin',
      valeur: '—',
      ton: 'normal',
    })
  })
})

describe('le mandat vu depuis le bien et la liste (propositions 5 et 8)', () => {
  const AUJOURDHUI = '2026-12-11'

  it('donne les jours restants en pastille, couleur selon l’échéance', () => {
    expect(pastilleJoursRestants({ date_fin: '2027-01-27' }, AUJOURDHUI)).toEqual({
      texte: 'Restent 47 j',
      annonce: 'Finit dans 47 jours',
      ton: 'neutre',
    })
    expect(pastilleJoursRestants({ date_fin: '2027-01-10' }, AUJOURDHUI)).toEqual({
      texte: 'Restent 30 j',
      annonce: 'Finit dans 30 jours',
      ton: 'alerte',
    })
    expect(pastilleJoursRestants({ date_fin: '2027-01-11' }, AUJOURDHUI).ton).toBe('neutre')
    expect(pastilleJoursRestants({ date_fin: '2026-12-12' }, AUJOURDHUI).texte).toBe('Reste 1 j')
    expect(pastilleJoursRestants({ date_fin: '2026-12-11' }, AUJOURDHUI)).toEqual({
      texte: 'Dernier jour',
      annonce: 'Finit aujourd’hui',
      ton: 'alerte',
    })
    expect(pastilleJoursRestants({ date_fin: '2026-12-08' }, AUJOURDHUI)).toEqual({
      texte: 'Échu depuis 3 j',
      annonce: 'Échu depuis 3 jours',
      ton: 'danger',
    })
    expect(pastilleJoursRestants({ date_fin: null }, AUJOURDHUI)).toEqual({
      texte: 'Fin à noter',
      annonce: 'Date de fin non renseignée',
      ton: 'neutre',
    })
  })

  it('dit le numéro et la fin sur une ligne', () => {
    expect(ligneNumeroEtFin({ numero: 'SIMUL-011', date_fin: '2027-01-27' }, AUJOURDHUI)).toBe(
      'N° SIMUL-011 · fin le 27 janv.',
    )
    expect(ligneNumeroEtFin({ numero: ' ', date_fin: null }, AUJOURDHUI)).toBe(
      'Numéro à noter · fin à noter',
    )
    expect(ligneNumeroEtFin({ numero: '12', date_fin: '2026-12-08' }, AUJOURDHUI)).toBe(
      'N° 12 · fini le 8 déc.',
    )
  })
})

describe('en-tête de la fiche mandat, nouvelle interface (H.11)', () => {
  const AUJOURDHUI = '2026-12-14'

  it('titre par la nature et le numéro, insécables', () => {
    expect(titreMandatFiche({ type: 'exclusif', numero: '2026-047' })).toBe(
      'Mandat exclusif n°\u00a02026-047',
    )
    expect(titreMandatFiche({ type: 'simple', numero: '  ' })).toBe('Mandat simple, numéro à noter')
  })

  it('dit la signature et la fin sous le titre', () => {
    const mandat = mandatEssai({ date_signature: '2026-12-09', date_fin: '2027-03-09' })
    expect(datesMandat(mandat, AUJOURDHUI)).toBe('signé le 9 déc. · fin le 9 mars')
    expect(datesMandat({ ...mandat, date_fin: null }, AUJOURDHUI)).toBe(
      'signé le 9 déc. · fin à noter',
    )
    expect(datesMandat({ ...mandat, date_fin: '2026-12-10' }, AUJOURDHUI)).toBe(
      'signé le 9 déc. · fini le 10 déc.',
    )
    expect(datesMandat({ ...mandat, etat: 'vendu', etat_le: '2026-12-12' }, AUJOURDHUI)).toBe(
      'signé le 9 déc. · clos le 12 déc.',
    )
  })

  it('résume la durée du contrat', () => {
    expect(dureeMandat({ duree_mois: 3, reconduction: true })).toBe('3 mois, reconductible')
    expect(dureeMandat({ duree_mois: 6, reconduction: false })).toBe('6 mois')
    expect(dureeMandat({ duree_mois: null, reconduction: false })).toBe('Non renseignée')
  })
})

describe('corrections des tests « biens et ventes » : mandat', () => {
  const aujourdhui = '2026-12-10'
  const saisie = (valeurs: Partial<BrouillonMandat> = {}): BrouillonMandat => ({
    ...brouillonNouveauMandat(aujourdhui, { type: 'simple', signeLe: null, prix: 250000 }),
    ...valeurs,
  })

  it('refuse des honoraires supérieurs au prix, sur le champ « Honoraires »', () => {
    const preparation = preparerMandat(saisie({ honorairesMontant: '999999' }), aujourdhui)
    expect(preparation).toEqual({
      ok: false,
      erreurs: { honorairesMontant: 'Les honoraires ne peuvent pas dépasser le prix de vente.' },
    })
  })

  it('garde la fin d’un mandat prolongé quand on corrige la signature ou le début', () => {
    const prolonge = brouillonMandatDepuis(
      mandatEssai({
        date_signature: '2026-12-01',
        date_debut: '2026-12-01',
        duree_mois: 3,
        date_fin: '2027-06-25',
      }),
    )
    expect(
      recalculerFin({ ...prolonge, dateSignature: '2026-12-03', dateDebut: '2026-12-03' }).dateFin,
    ).toBe('2027-06-25')
  })

  it('fait toujours suivre la fin d’un mandat non prolongé', () => {
    const simple = brouillonMandatDepuis(
      mandatEssai({
        date_signature: '2026-12-01',
        date_debut: '2026-12-01',
        duree_mois: 3,
        date_fin: '2027-03-01',
      }),
    )
    expect(recalculerFin({ ...simple, dateDebut: '2026-12-03' }).dateFin).toBe('2027-03-03')
  })

  it('refuse un avenant de prix sous le montant des honoraires', () => {
    const mandat = {
      id: 'm1',
      prix_vente: 250000,
      date_signature: '2026-10-01',
      date_debut: '2026-10-01',
      date_fin: '2027-01-01',
      honoraires_montant: 10000,
    }
    const preparation = preparerAvenant(
      {
        ...brouillonAvenant('prix', { ...mandat, duree_mois: 3 }, aujourdhui),
        nouveauPrix: '9000',
      },
      mandat,
      aujourdhui,
    )
    expect(preparation.ok).toBe(false)
  })
})

describe('durée d’un mandat prolongé', () => {
  const mandat = {
    duree_mois: 3,
    reconduction: false,
    date_signature: '2026-12-01',
    date_debut: '2026-12-01',
    date_fin: '2027-03-01',
  }

  it('dit que la durée est celle du départ quand la fin a été repoussée', () => {
    expect(dureeMandat(mandat)).toBe('3 mois')
    expect(dureeMandat({ ...mandat, date_fin: '2027-06-25' })).toBe('3 mois au départ')
  })
})
