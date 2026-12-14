# ImmoCRM — Avancement de la nouvelle interface (phase H)

Ce tableau suit les 20 étapes du [plan de développement de la nouvelle interface](plan-developpement-design.md), d'après les maquettes « ImmoCRM, nouvelles maquettes » (53 écrans). Il est mis à jour à la fin de chaque étape H, à la place de [avancement.md](avancement.md), qui garde un renvoi vers ce document.

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Fondations | H.0 à H.4 | 4 sur 5 | en cours |
| Quotidien | H.5 et H.6 | 0 sur 2 | à faire |
| Rubriques | H.7 à H.17 | 0 sur 11 | à faire |
| Finitions et recette | H.18 (facultative) et H.19 | 0 sur 2 | à faire |

La phase H se place avant l'étape 4.7 (recette finale et migration d'hébergement), qui vérifiera la nouvelle interface.

## Étapes

| Étape | Intitulé | Écrans des maquettes | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| H.0 | Référence de la refonte | Tous (copiés dans `docs/maquettes/`) | terminée | 14/12/2026 | [#95](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/95) | Maquettes copiées (53 écrans, 7 variantes Forêt, 2 composants) avec leur texte dans `docs/maquettes/README.md` ; `docs/nouvelle-interface.md` : règles, inventaire complété (44 lignes ajoutées), plan des 45 adresses, téléphone et tablette. Liens de l'agenda inchangés. |
| H.1 | Système de design | a00-Principes, Nav | terminée | 14/12/2026 | [#96](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/96) | Manrope pour les titres, Inter 14 px sur ordinateur ; fond `#f3f4f6`, accent `#2a44d4`, coins de 14 px, marges de 40 px, lignes de 60 px ; couleurs vendeur, acquéreur, nouveau (contrastes testés en clair et en sombre) ; composants `EnTetePage`, `OngletsPage`, `Tableau`, `Pagination`, `Tuile`, `FriseEtapes` (calculs testés) ; règle 16 remplacée. Aucune page réorganisée. |
| H.2 | Coquille et navigation en cinq familles | Nav, x01-Connexion | terminée | 14/12/2026 | [#97](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/97) | Colonne fixe et sombre en cinq familles (ordinateur) ; barre du bas Aujourd'hui, Tâches, Contacts, Biens, Menu et feuille « Menu » (téléphone, tablette en hauteur) ; pages Plus et Prospection supprimées ; `/projets` et `/ventes` ; adresses sans `/plus`, anciennes adresses redirigées avec leurs paramètres (`adresseRedirigee`, testée) ; connexion en x01 ; déconnexion et lien Apparence dans Réglages. Liens de l'agenda inchangés, fonction non redéployée. |
| H.3 | Recherche ⌘K, menu Créer et créations rapides | q04, s05 | terminée | 14/12/2026 | [#NUM](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/NUM) | Recherche ⌘K (`RechercheCommande`) : Contacts, Biens (nouvelle recherche bornée par `chercherBiens`), « Aller à » (navigation, sous-pages de Réglages, Composants), récentes champ vide, ↑ ↓ Entrée Échap ; plein écran depuis la loupe du téléphone. Menu Créer E C D T B F V, A gardée (`raccourcis.ts` testé). Contact express, demande entrante en deux étapes et dépense à la mise en page s05, règles inchangées. Aucune migration. |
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

Écarts et décisions de l'étape H.2 (14/12/2026) :

- **Agenda du téléphone : rien à changer.** La fonction Supabase `agenda` et `src/features/agenda` écrivent des liens `#/biens/…`, `#/contacts/…` et `#/taches`, qui ne changent pas de place (vérifié à l'étape H.0, et un test le garde dans `redirections.test.ts`). Les rendez-vous déjà dans l'agenda ouvrent toujours leur fiche ; la fonction n'a pas été redéployée et la base n'a pas été touchée.
- « Consigner » ouvre le compte rendu express et « + Créer » le menu existant, en attendant H.3 et H.4. « Rechercher ⌘K » reste le champ de recherche des contacts de la colonne (avec son rappel Ctrl K ou ⌘K) jusqu'à la recherche ⌘K de H.3.
- « Consigner » est bleu dans la colonne, comme dans la maquette : il fait partie de la coquille sombre, et la page garde son propre bouton bleu.
- La déconnexion et le courriel du compte, qui n'étaient que sur la page « Plus », passent dans une carte « Compte » en bas de Réglages ; Réglages reçoit aussi le lien vers Apparence (`/reglages/apparence`). `/reglages/agenda` et `/reglages/donnees` ouvrent Réglages sur leur carte, en attendant les onglets de H.17.
- La page `/formation` reprend la page Mon activité telle quelle, sous le titre « Formation et échéances » ; le résumé des commissions y reste jusqu'à H.16. Commissions et frais n'a plus de lien de retour (c'est une entrée de la navigation).
- Projets garde l'onglet dans l'adresse (`?onglet=acquereurs`) ; Ventes garde sa vue (en cours, vendues, annulées) pendant la session. Contenu inchangé.
- Une entrée de la colonne fait 44 px sur un écran tactile et 36 px avec une souris (la maquette en montre environ 36) : sur un ordinateur peu haut, le milieu de la colonne défile seul.
- Les écrans de connexion gardent leurs textes et leur comportement ; trois libellés suivent la maquette : « … valable sur n'importe quel appareil », « ‹ Revenir à la connexion », « Enregistrer et entrer ». L'écran d'attente de la session prend la même carte.

Écarts et décisions de l'étape H.3 (14/12/2026) :

- **⌘K, Ctrl K et « / » ouvrent toujours la fenêtre de recherche**, sur toutes les pages : sur la page Contacts, ils ne mènent plus au champ de la liste (qui reste là, relié aux filtres, et se touche comme avant). La recherche des contacts y est la même, et « Voir les N contacts » ouvre la liste avec ce qui est tapé.
- La barre « Rechercher » du haut d'Aujourd'hui (téléphone, tablette) et « Rechercher » de la colonne sont des boutons qui ont l'air d'un champ : ils ouvrent la fenêtre. `RechercheGlobale` est retiré.
- « Aller à » ajoute aux pages de la navigation Revues passées, Automatisations, Modèles de messages, Apparence, Agenda du téléphone, Export et sauvegarde, et Composants ; quelques mots-clés aident (« frais » trouve Commissions et frais, « pipelines » Projets).
- Les biens ne sont pas cherchés quand la saisie ressemble à un téléphone (« 06 12 ») : elle ne trouverait qu'un numéro de rue au hasard. « Voir les N biens » ouvre la liste des biens avec la même recherche.
- Le menu Créer n'affiche plus les fiches consultées récemment : elles sont dans la recherche, champ vide (et toujours dans la colonne sur ordinateur). Son titre devient « Créer ».
- « Créer autre chose » est dans chaque fenêtre de création ouverte par la saisie rapide (menu, touche ou « + »), Consigner compris ; les fenêtres ouvertes depuis une fiche ne l'ont pas, comme avant.
- Le compte rendu express prend le titre « Consigner un échange » en attendant la fenêtre en trois étapes de H.4.
- **Demande entrante** : la maquette met « Reçue par », le bien et le message dans l'étape 1 et ne dit pas ce que contient « Sa recherche ». Comme aucun champ n'est ajouté (règles inchangées), l'étape 1 réunit la personne (nouveau contact ou « Déjà enregistré »), par où et quand la demande est arrivée ; l'étape 2, le bien concerné, le message, la demande de rappel et l'appel de qualification. Les fiches ressemblantes sont signalées dès « Continuer ». Budget, secteurs et financement se complètent toujours sur la fiche du projet.
- **Contact express** : la température passe en commande segmentée (Froid, Tiède, Chaud, Veille) ; un choix fait ne se retire plus d'un second toucher (il reste facultatif tant qu'on n'y touche pas). La prochaine action proposée tient en une ligne, « Modifier » la déplie.
- **Dépense** : la date passe avant le ticket, comme dans la maquette ; « Galerie » reste à côté du grand bouton « Photographier ou joindre le ticket ».
- Pas de vérification à l'écran dans cette session (pas de compte de test disponible ici) : lint, tests et construction passent ; les vérifications « À tester » sont à faire sur le site de test.
