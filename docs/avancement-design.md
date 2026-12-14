# ImmoCRM — Avancement de la nouvelle interface (phase H)

Ce tableau suit les 20 étapes du [plan de développement de la nouvelle interface](plan-developpement-design.md), d'après les maquettes « ImmoCRM, nouvelles maquettes » (53 écrans). Il est mis à jour à la fin de chaque étape H, à la place de [avancement.md](avancement.md), qui garde un renvoi vers ce document.

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Fondations | H.0 à H.4 | 2 sur 5 | en cours |
| Quotidien | H.5 et H.6 | 0 sur 2 | à faire |
| Rubriques | H.7 à H.17 | 0 sur 11 | à faire |
| Finitions et recette | H.18 (facultative) et H.19 | 0 sur 2 | à faire |

La phase H se place avant l'étape 4.7 (recette finale et migration d'hébergement), qui vérifiera la nouvelle interface.

## Étapes

| Étape | Intitulé | Écrans des maquettes | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| H.0 | Référence de la refonte | Tous (copiés dans `docs/maquettes/`) | terminée | 14/12/2026 | [#95](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/95) | Maquettes copiées (53 écrans, 7 variantes Forêt, 2 composants) avec leur texte dans `docs/maquettes/README.md` ; `docs/nouvelle-interface.md` : règles, inventaire complété (44 lignes ajoutées), plan des 45 adresses, téléphone et tablette. Liens de l'agenda inchangés. |
| H.1 | Système de design | a00-Principes, Nav | terminée | 14/12/2026 | [#NUM](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/NUM) | Manrope pour les titres, Inter 14 px sur ordinateur ; fond `#f3f4f6`, accent `#2a44d4`, coins de 14 px, marges de 40 px, lignes de 60 px ; couleurs vendeur, acquéreur, nouveau (contrastes testés en clair et en sombre) ; composants `EnTetePage`, `OngletsPage`, `Tableau`, `Pagination`, `Tuile`, `FriseEtapes` (calculs testés) ; règle 16 remplacée. Aucune page réorganisée. |
| H.2 | Coquille et navigation en cinq familles | Nav, x01-Connexion | à faire | | | |
| H.3 | Recherche ⌘K, menu Créer et créations rapides | q04, s05 | à faire | | | |
| H.4 | Consigner un échange en trois étapes | s01 à s04 | à faire | | | |
| H.5 | Aujourd'hui en onglets | q01, q02 | à faire | | | |
| H.6 | Tâches et agenda | q03 | à faire | | | |
| H.7 | Contacts : la liste | c01 | à faire | | | |
| H.8 | Fiche contact, modifier, fusionner | c02 à c05 | à faire | | | |
| H.9 | Biens : vues Biens et Mandats | b01, b02 | à faire | | | |
| H.10 | Fiche bien et formulaire | b03 à b06 | à faire | | | |
| H.11 | Fiche mandat et compte rendu au vendeur | b07, b08 | à faire | | | |
| H.12 | Projets et fiches projet | p01 à p03 | à faire | | | |
| H.13 | Ventes et fiche vente | p04, p05 | à faire | | | |
| H.14 | Prospection | r01 à r08 | à faire | | | |
| H.15 | Pilotage | t01, t01b, t02 à t06 | à faire | | | |
| H.16 | Mon activité | m01 à m03 | à faire | | | |
| H.17 | Réglages en six onglets | g01 à g06 | à faire | | | |
| H.18 | Thème Forêt (facultative) | f00 à f1t01 | à faire | | | |
| H.19 | Recette de la nouvelle interface, version 4.0.0 | Tous | à faire | | | |

## Écarts et décisions

À remplir au fil des étapes : chaque écart accepté par rapport aux maquettes ou à l'inventaire, avec sa date et sa raison.

Décisions prises dans le plan (modifiables) :

- Navigation au téléphone : barre du bas Aujourd'hui, Tâches, Contacts, Biens, Menu ; « Menu » ouvre une feuille avec les cinq familles et Réglages.
- Nouveautés des maquettes non construites pendant la refonte : importer des contacts, historique des tris, écarter un bien correspondant (et refuser un acquéreur correspondant), tri des contacts par prochaine action, filtres des projets. Liste complète dans [nouvelle-interface.md](nouvelle-interface.md).
- Phase H avant l'étape 4.7.
- Thème Forêt facultatif (H.18).

Écarts relevés à l'étape H.0 (14/12/2026) :

- « Annuler la dernière porte » existe déjà dans le mode terrain (`src/pages/Terrain.tsx`) : elle est gardée (H.14) et retirée de la liste des nouveautés non construites.
- Copie des maquettes : téléphones ramenés dans la tranche fictive 06 39 98 et prénom de l'utilisateur remplacé par « Alex », pour le dépôt public.
- Tablette en hauteur : barre du bas et Menu, comme le téléphone.

Écarts et décisions de l'étape H.1 (14/12/2026) :

- Les couleurs neutres et le bleu de l'action prennent les valeurs des maquettes (fond `#f3f4f6`, encre `#151821`, accent `#2a44d4`) ; le sombre est recalculé dans le même esprit. Les thèmes déjà créés dans Apparence gardent leurs propres couleurs.
- Les couleurs exactes du vendeur et de l'acquéreur ne sont pas dans la copie des maquettes (la feuille de style commune de l'artefact n'est pas copiée) : bleu nuit `#1e3a6e` et orange brûlé `#a4470f`, choisis pour les contrastes. « Nouveau » reprend le bleu de l'action, comme dans les maquettes.
- Niveau d'arrondis « Doux » ramené à 10, 12, 14 et 20 px (cartes de 14 px) ; les autres niveaux ne changent pas.
- Texte de 14 px dès 1024 px de large ; le texte secondaire passe à 13 px. Un thème qui choisit une autre police l'emploie aussi pour les titres.
- Règle d'interface 16 remplacée par les couleurs qui portent un sens (le rouge réservé aux retards) ; les autres règles sont gardées (tableau dans [design.md](design.md)).
- `BarreEtapes` reste en service jusqu'aux étapes H.12 et H.13, où `FriseEtapes` la remplace.
