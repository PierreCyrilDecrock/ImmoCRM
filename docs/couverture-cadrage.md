# ImmoCRM — Couverture du cadrage

État au 23 décembre 2026 (version 4.2.0). Chaque ligne du [cadrage](cadrage.md) renvoie à l'écran qui y répond, ou dit « non couvert » avec la raison. Les noms d'écran sont ceux de la navigation.

## Les douze besoins

| Besoin | Écran qui y répond |
| --- | --- |
| Contacts | Contacts, fiche contact, fusion des doublons, recherche (⌘K) |
| Biens | Biens et mandats, fiche bien (détails, photos, historique des prix) |
| Projets vendeurs | Projets (onglet Vendeurs), fiche projet |
| Projets acquéreurs | Projets (onglet Acquéreurs), fiche projet, rapprochement avec les biens |
| Tâches et agenda | Tâches, Réglages → Agenda du téléphone |
| Journal d'activité | Onglet Activité des fiches, Journal |
| Prospection | Carte du secteur, Zones, Campagnes, mode terrain, Pige |
| Transactions | Ventes, fiche de la vente |
| Pilotage | Tableau de bord, Objectifs, Revue du vendredi |
| Mandats | Biens et mandats (vue Mandats), fiche mandat |
| Communication | Réglages → Modèles de messages. **Non couvert** : envois groupés (annulés le 13/12/2026), lettre d'information de secteur (non construite) |
| Administratif | Commissions et frais, Formation et échéances |

## Les objets

| Objet | Écran |
| --- | --- |
| Contact | Contacts |
| Bien | Biens et mandats |
| Projet vendeur | Projets |
| Projet acquéreur | Projets |
| Mandat | Fiche mandat |
| Transaction | Ventes |
| Activité | Activité des fiches, Journal |
| Tâche | Tâches |
| Zone (secondaire) | Zones : rues et zones dessinées sur la carte |
| Campagne (secondaire) | Campagnes |

## Les pipelines

| Étape ou règle | Écran |
| --- | --- |
| Vendeur : Premier contact, Découverte, Estimation, Suivi, Mandat signé, avec critère de sortie | Frise de la fiche projet et colonnes de Projets |
| Acquéreur : Demande, Qualification, Sélection, Visites | Frise de la fiche projet et colonnes de Projets |
| Transaction : Offre, Compromis, Financement, Acte, Honoraires | Frise et échéancier de la fiche de la vente |
| Sorties « À recontacter » et « Perdu » (avec motif), sans suppression | Menu « … » de la fiche projet |
| Mandat concurrent qui expire | Relance créée 15 jours avant sa fin |
| Veille client après l'acte | Tâches automatiques (avis, recommandation, 6 mois, anniversaire) |

## L'écran « Aujourd'hui » et les rituels

| Bloc ou règle | Écran |
| --- | --- |
| Agenda du jour, itinéraire, appel | « Ma journée » |
| À rappeler | Onglet À rappeler |
| Tâches : cocher, reporter | Onglet Tâches |
| Tâches : déléguer | **Non couvert** : un seul utilisateur |
| Alertes | Onglet Alertes |
| Nouveautés (demandes, biens à proposer) | Onglets Nouvelles demandes et Biens à proposer |
| Le matin, après chaque échange, le vendredi | Aujourd'hui, « Consigner un échange », Revue du vendredi ([guide](guide-utilisateur.md)) |
| Toute tâche a une date ; récurrences ; prospection bloquée à l'agenda | Tâches ; étape 5 de la revue |

## Les quatre règles d'interface

| Règle | Réponse |
| --- | --- |
| Chaque geste rapide a un équivalent visible | Boutons à côté des gestes de glissement |
| Tout au clavier sur ordinateur, clavier visible | Raccourcis et contour de focus ([guide](guide-utilisateur.md)) |
| Zones à toucher de 44 px au moins | Composants communs ([design.md](design.md)) |
| Contrastes vérifiés dans les deux thèmes | [recette-interface-v3.md](recette-interface-v3.md), [recette-nouvelle-interface.md](recette-nouvelle-interface.md) |

## Suivi de prospection

| Point | Écran |
| --- | --- |
| Source de chaque contact : pige, porte-à-porte, boitage, recommandation, demandes entrantes, réseaux et site, sphère | Fiche contact ; Pige ; mode terrain ; Campagnes ; demande entrante ; Tableau de bord → Sources |
| Température et relance par défaut (chaque semaine, mois, trimestre, deux fois par an) | Fiche contact ; délais dans Réglages |
| Carte du secteur en couleurs | Carte du secteur |
| Compteur d'effort hebdomadaire | Aujourd'hui (ligne d'effort), Tableau de bord → Effort |

## Les automatisations

| Déclencheur | Réponse |
| --- | --- |
| Relance clôturée | Prochaine action proposée selon la température |
| Estimation réalisée | Tâches à J+2 et J+7 |
| Mandat signé | Checklist de mise en vente |
| Mandat actif | Compte rendu au vendeur tous les 15 jours |
| Mandat proche de son terme | Alertes à 30 et 15 jours |
| Visite terminée | Compte rendu, rappel à J+1 |
| Bien nouveau ou prix en baisse | Acquéreurs correspondants, Biens à proposer |
| Compromis signé | Échéancier de la vente |
| Acte signé | Avis, recommandation, 6 mois, anniversaire |
| Contact sans prochaine action | Alertes, Contacts, Revue du vendredi |
| Modèles de messages préremplis, jamais envoyés sans vous | Réglages → Modèles de messages |

## Les indicateurs

| Question | Écran |
| --- | --- |
| Effort | Tableau de bord → Effort |
| Transformation | Tableau de bord → Transformation |
| Revenu | Tableau de bord → Revenu |
| Sources | Tableau de bord → Sources |
| Hygiène | Tableau de bord → Hygiène |
| Remonter de l'objectif annuel à l'effort par semaine | Objectifs |

## Conformité

Les règles sont résumées de mémoire dans le cadrage : **à faire valider par un juriste**.

| Obligation | Écran |
| --- | --- |
| RGPD : origine, export, suppression, purge des fiches inactives | Fiche contact ; Fiches inactives ; Réglages → export. L'information des personnes se fait hors de l'application |
| Démarchage téléphonique : accord daté et prouvé, blocage | Fiche contact ; bouton Appeler |
| Loi Hoguet : mandat numéroté avant toute visite | Fiche mandat ; visite refusée sans mandat actif. Le registre officiel reste chez le titulaire de la carte |
| Mandat hors établissement : 14 jours | Bandeau de diffusion bloquée sur la fiche mandat |
| Annonces : mentions obligatoires | Contrôle avant de cocher « Annonce rédigée » |
| Blanchiment : identité, origine des fonds | Pièces du dossier de la vente |
| Formation 14 h par an, habilitation, assurance | Formation et échéances |

## Architecture technique

| Point | Réponse |
| --- | --- |
| Site statique, Supabase, un seul compte | En place ([CLAUDE.md](../CLAUDE.md)) |
| Hébergement dans l'Union européenne | Projet réel en Irlande |
| Données chiffrées | Chiffrement assuré par Supabase ; sauvegardes chiffrées par 7-Zip |
| Sauvegarde chaque jour | **Non couvert** : sauvegarde chaque semaine et export à la demande ([sauvegarde.md](sauvegarde.md)). Quotidienne avec l'offre payante |
| Passage chez un hébergeur web | Préparé, non fait ([migration-hebergeur.md](migration-hebergeur.md)) |

## Priorités et exclusions

| Version | État |
| --- | --- |
| V1 à V3 | Livrées ([v1](recette-v1.md), [v2](recette-v2.md), [v3](recette-v3.md)) |
| V4 | Livrée pour les commissions et frais ; notes vocales, résumé et envois groupés annulés ([recette-v4.md](recette-v4.md)) |
| Critère « moins de 15 minutes de saisie par jour » | À mesurer à l'usage |

Exclus par le cadrage, et vérifiés comme non construits : rédaction des mandats et des compromis, diffusion des annonces, signature électronique, facturation, location et gestion locative.
