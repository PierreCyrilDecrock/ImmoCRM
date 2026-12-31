# ImmoCRM — Avancement de l'historique (phase J)

Ce tableau suit les 13 étapes du [plan de développement de l'historique](plan-developpement-historique.md), d'après l'[inventaire](inventaire-historique.md) et la maquette des listes ([maquettes/listes-de-propositions.html](maquettes/listes-de-propositions.html)). La référence de la phase est [historique.md](historique.md). Il est mis à jour à la fin de chaque étape J, à la place de [avancement.md](avancement.md), de [avancement-design.md](avancement-design.md) et de [avancement-zones.md](avancement-zones.md).

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Préparer | J.0 | 1 sur 1 | terminée |
| Enregistrer | J.1 à J.6 | 0 sur 6 | à faire |
| Montrer | J.7 à J.11 | 0 sur 5 | à faire |
| Vérifier | J.12 | 0 sur 1 | à faire |

Version cible : 4.3.0. Ordre conseillé : celui des numéros. J.1 précède toutes les étapes qui enregistrent ; J.7 (maquette validée par vous) précède tous les écrans. Les premiers vrais dossiers se saisissent après J.6, une fois les migrations appliquées sur le projet réel.

## Étapes

| Étape | Intitulé | Lignes de l'inventaire | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| J.0 | Référence de la phase J | Toutes | terminée | 31/12/2026 | [#159](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/159) | Référence [historique.md](historique.md) : règles, 57 lignes et trois listes avec leurs étapes, tables et colonnes suivies (vérifiées dans les migrations et les types), modèle de la table `historique`, ce qu'on n'enregistre pas. 16 informations écrasées absentes de l'inventaire relevées, dont 11 ajoutées avec l'accord de l'utilisateur (lignes 47 à 57, prompts du plan adaptés) ; 7 écarts du plan relevés ; 12 décisions à confirmer. Aucune migration, aucun code. |
| J.1 | Socle de l'historique et contacts | 1 à 5, 47, 48 | à faire | | | |
| J.2 | Biens et projets | 6, 9 à 19, 50 à 52 | à faire | | | |
| J.3 | Mandats, ventes, tâches, prospection, gestion | 21 à 33, 35, 37, 44 à 46, 49, 53 à 55, 57 | à faire | | | |
| J.4 | Listes de propositions | 7, 56 et les trois listes ajoutées | à faire | | | |
| J.5 | Tours de négociation d'une offre | 20 | à faire | | | |
| J.6 | Photos régulières des chiffres | 34, 39 à 41 | à faire | | | |
| J.7 | Maquette des écrans, sans code | Toutes celles à afficher | à faire | | | |
| J.8 | Affichage : contacts, biens, projets, Journal | 42, et affichage de 1 à 7, 9 à 19, 47, 48, 50 à 52, 56 | à faire | | | |
| J.9 | Affichage : mandats, ventes, tâches, prospection, gestion | 43, et affichage de 20 à 33, 35, 44 à 46, 49, 53 à 55, 57 | à faire | | | |
| J.10 | Tableau de bord et zones | 36, 38, et affichage de 34, 37, 39 à 41 | à faire | | | |
| J.11 | Carte du secteur à une date passée | 8 | à faire | | | |
| J.12 | Recette et version 4.3.0 | Toutes | à faire | | | |

## Décisions du plan à confirmer

Recommandations de l'étape J.0 ; sans réponse, la recommandation s'applique. Détail dans [historique.md](historique.md), « Décisions à confirmer » et « Informations écrasées laissées de côté ».

| N° | Sujet | État |
| --- | --- | --- |
| D1 à D8 | Tableau « Décisions prises dans ce plan » | à confirmer |
| D9 | Garder chaque report d'une date de vente, même le même jour (ajout J.0) | à confirmer |
| D10 | Garder ensemble les colonnes qui changent ensemble (ajout J.0) | à confirmer |
| D11 | Origine « fusion » (ajout J.0) | à confirmer |
| D12 | Anonymiser efface aussi le motif de la vente, les agences consultées et les critères écrits des projets (ajout J.0, à faire en J.1) | **confirmée** (31/12/2026) |
| O1 à O11 | Informations écrasées ajoutées au lot : lignes 47 à 57 | **confirmé** (31/12/2026) |
| O12 à O16 | Informations écrasées laissées de côté | recommandation appliquée, sauf avis contraire |

## Écarts et décisions

Les 7 écarts relevés à l'étape J.0 (31/12/2026) sont détaillés dans [historique.md](historique.md), « Écarts et points de vigilance relevés dans le plan ».
