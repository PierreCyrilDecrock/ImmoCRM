/**
 * L'aide pour s'abonner au flux d'agenda, appareil par appareil (onglet Agenda du téléphone,
 * étape H.17). Du texte seulement : les étapes sont celles de chaque application.
 */

export type AppareilAgenda = 'iphone' | 'android' | 'mac' | 'outlook' | 'google'

export const APPAREILS_AGENDA: readonly { valeur: AppareilAgenda; libelle: string }[] = [
  { valeur: 'iphone', libelle: 'iPhone' },
  { valeur: 'android', libelle: 'Android' },
  { valeur: 'mac', libelle: 'Mac' },
  { valeur: 'outlook', libelle: 'Outlook' },
  { valeur: 'google', libelle: 'Google Agenda' },
]

export type AideAppareil = { etapes: readonly string[]; frequence: string }

const AIDES: Record<AppareilAgenda, AideAppareil> = {
  iphone: {
    etapes: [
      'Ouvrez ImmoCRM dans Safari sur l’iPhone, puis touchez « S’abonner sur cet appareil ».',
      'Sinon : Réglages de l’iPhone → Calendrier → Comptes → Ajouter un compte → Autre → Ajouter un calendrier avec abonnement.',
      'Collez le lien, Suivant, Enregistrer.',
    ],
    frequence: 'Nouvelles données : toutes les 15 minutes, selon le réglage de l’iPhone.',
  },
  android: {
    etapes: [
      'Android n’ajoute pas de lien d’abonnement depuis le téléphone : faites-le depuis un ordinateur.',
      'Ouvrez Google Agenda sur ordinateur, avec le compte du téléphone : « Autres agendas » → « À partir de l’URL ».',
      'Collez le lien (« Copier le lien » ci-dessus) puis « Ajouter un agenda ». Il apparaît ensuite sur le téléphone.',
    ],
    frequence: 'Google Agenda relit le flux quelques fois par jour seulement.',
  },
  mac: {
    etapes: [
      'Ouvrez ImmoCRM dans Safari sur le Mac, puis cliquez sur « S’abonner sur cet appareil ».',
      'Sinon : dans Calendrier, menu Fichier → Nouvel abonnement à un calendrier, collez le lien.',
      'Choisissez la fréquence de mise à jour, puis OK.',
    ],
    frequence:
      'Nouvelles données : à la fréquence choisie dans Calendrier (toutes les 15 minutes au mieux).',
  },
  outlook: {
    etapes: [
      'Dans Outlook (web), ouvrez Calendrier → Ajouter un calendrier → S’abonner à partir du web.',
      'Collez le lien, donnez un nom au calendrier (« ImmoCRM »), puis Importer.',
    ],
    frequence: 'Outlook relit le flux toutes les quelques heures ; ce n’est pas instantané.',
  },
  google: {
    etapes: [
      'Sur ordinateur, ouvrez Google Agenda : « Autres agendas » (le « + ») → « À partir de l’URL ».',
      'Collez le lien (« Copier le lien » ci-dessus), puis « Ajouter un agenda ».',
    ],
    frequence: 'Google Agenda relit le flux quelques fois par jour seulement.',
  },
}

export function aideAppareil(appareil: AppareilAgenda): AideAppareil {
  return AIDES[appareil]
}
