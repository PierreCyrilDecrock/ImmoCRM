# ImmoCRM — Avancement de la nouvelle interface (phase H)

Ce tableau suit les 20 étapes du [plan de développement de la nouvelle interface](plan-developpement-design.md), d'après les maquettes « ImmoCRM, nouvelles maquettes » (53 écrans). Il est mis à jour à la fin de chaque étape H, à la place de [avancement.md](avancement.md), qui garde un renvoi vers ce document.

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Fondations | H.0 à H.4 | 5 sur 5 | terminée |
| Quotidien | H.5 et H.6 | 2 sur 2 | terminée |
| Rubriques | H.7 à H.17 | 3 sur 11 | en cours |
| Finitions et recette | H.18 (facultative) et H.19 | 0 sur 2 | à faire |

La phase H se place avant l'étape 4.7 (recette finale et migration d'hébergement), qui vérifiera la nouvelle interface.

## Étapes

| Étape | Intitulé | Écrans des maquettes | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| H.0 | Référence de la refonte | Tous (copiés dans `docs/maquettes/`) | terminée | 14/12/2026 | [#95](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/95) | Maquettes copiées (53 écrans, 7 variantes Forêt, 2 composants) avec leur texte dans `docs/maquettes/README.md` ; `docs/nouvelle-interface.md` : règles, inventaire complété (44 lignes ajoutées), plan des 45 adresses, téléphone et tablette. Liens de l'agenda inchangés. |
| H.1 | Système de design | a00-Principes, Nav | terminée | 14/12/2026 | [#96](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/96) | Manrope pour les titres, Inter 14 px sur ordinateur ; fond `#f3f4f6`, accent `#2a44d4`, coins de 14 px, marges de 40 px, lignes de 60 px ; couleurs vendeur, acquéreur, nouveau (contrastes testés en clair et en sombre) ; composants `EnTetePage`, `OngletsPage`, `Tableau`, `Pagination`, `Tuile`, `FriseEtapes` (calculs testés) ; règle 16 remplacée. Aucune page réorganisée. |
| H.2 | Coquille et navigation en cinq familles | Nav, x01-Connexion | terminée | 14/12/2026 | [#97](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/97) | Colonne fixe et sombre en cinq familles (ordinateur) ; barre du bas Aujourd'hui, Tâches, Contacts, Biens, Menu et feuille « Menu » (téléphone, tablette en hauteur) ; pages Plus et Prospection supprimées ; `/projets` et `/ventes` ; adresses sans `/plus`, anciennes adresses redirigées avec leurs paramètres (`adresseRedirigee`, testée) ; connexion en x01 ; déconnexion et lien Apparence dans Réglages. Liens de l'agenda inchangés, fonction non redéployée. |
| H.3 | Recherche ⌘K, menu Créer et créations rapides | q04, s05 | terminée | 14/12/2026 | [#98](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/98) | Recherche ⌘K (`RechercheCommande`) : Contacts, Biens (nouvelle recherche bornée par `chercherBiens`), « Aller à » (navigation, sous-pages de Réglages, Composants), récentes champ vide, ↑ ↓ Entrée Échap ; plein écran depuis la loupe du téléphone. Menu Créer E C D T B F V, A gardée (`raccourcis.ts` testé). Contact express, demande entrante en deux étapes et dépense à la mise en page s05, règles inchangées. Aucune migration. |
| H.4 | Consigner un échange en trois étapes | s01 à s04 | terminée | 14/12/2026 | [#99](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/99) | Une fenêtre `FenetreEchange` (Qui et quoi, Ce qui s'est dit, Et ensuite) remplace le bloc Consigner des fiches, le compte rendu express et la boucle de relance. Logique réunie dans `echange.ts` (testée) : mêmes enregistrements (`boucler_tache` si une relance est close, sinon activité puis tâche), accord d'appel, brouillon par appareil (2 semaines). Ouvertures : navigation, fiches (champ et barre du bas), cases des tâches et « Consigner » d'Aujourd'hui (étape 2). Aucune migration. |
| H.5 | Aujourd'hui en onglets | q01, q02 | terminée | 14/12/2026 | [#100](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/100) | En-tête (anneau, fin du dernier rendez-vous, ligne d'effort gardée) ; haut de page en deux colonnes (Maintenant ; trois actions et agenda avec « Semaine › ») ; cinq onglets chiffrés dans l'adresse (`optionsOnglets`, testé), Alertes à deux chiffres et en familles (`OngletAlertes`, `famillesAlertes`, testé) ; pastille vers `?onglet=alertes`. Compteurs et blocs repliables retirés (`PanneauJournee`). Aucune migration, aucune requête de plus. |
| H.6 | Tâches et agenda | q03 | terminée | 14/12/2026 | [#101](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/101) | En-tête Liste / Semaine (`?mode=semaine`) et « Nouvelle tâche » sur ordinateur ; onglets À faire (retards rouges et jour), Cette semaine, Plus tard, Terminées ; rubriques En retard (« Tout reporter à lundi » avec Annuler) et Aujourd'hui ; pagination dix par dix (`BlocTaches`) ; gestes des lignes (`ActionsLigneTache`) ; « Annuler » après une clôture ; grille de la semaine (`VueSemaine`, `semaine.ts` testé), liste par jour au téléphone. Aucune migration. |
| H.7 | Contacts : la liste | c01 | terminée | 14/12/2026 | [#102](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/102) | En-tête « Contacts 248 » et « Nouveau contact » ; onglets Tous, Sans prochaine action, Archivés dans l'adresse ; recherche et filtres en menus (`MenuFiltre`) gardés pendant la session, tri prochaine action, nom ou dernier échange (ordinateur). Ordinateur : `Tableau` à cinq colonnes, pages de 50 dans l'adresse (`?page=3`), retour de la fiche à la même page, « 12 sur 48 » dans l'ordre choisi. Téléphone et tablette : liste A à Z et index inchangés. Mêmes requêtes qu'avant ; première page en 25 ms au plus sur 30 000 contacts (base locale). Aucune migration. |
| H.8 | Fiche contact, modifier, fusionner | c02 à c05 | terminée | 14/12/2026 | [#103](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/103) | En-tête sur toute la largeur (`EnTeteContact` : rôles en pastilles, température en puce avec Annuler, dernier échange, SMS, Courriel, Appeler qui demande le motif sans accord, « Consigner un échange » en bleu, menu « … » avec Modifier) ; onglets Vue d'ensemble, Activité, Projets, Tâches, Biens (touches 1 à 5, J et K) ; plus de profil ni d'onglet Infos. Vue d'ensemble (`VueEnsembleContact`) : prochaine action en grand, Coordonnées, À savoir et accord avec « Détail », Projets en cours, trois derniers échanges. Modifier en six sections ancrées, doublons signalés ; Fusion en tableau champ par champ, même `fusionner_contacts`. Aucune migration. |
| H.9 | Biens : vues Biens et Mandats | b01, b02 | terminée | 14/12/2026 | [#104](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/104) | En-tête « Biens et mandats » et « Nouveau bien » ; onglets Biens et Mandats chiffrés, Archivés, dans l'adresse (`?vue=mandats`, `?vue=archives`). Vue Biens : recherche, statuts en pastilles, autres filtres dans le menu « Filtres » ; Cartes ou Tableau gardé sur l'appareil (`CarteBien`), « Afficher les 8 suivants » (50 lus par la base). Vue Mandats : quatre tuiles qui filtrent (`&tuile=`), tableau à sept colonnes (`tableau-mandats.ts`, testé), terminés sous le tableau. Téléphone : listes d'avant, mêmes onglets. Aucune migration. |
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
- Nouveautés des maquettes non construites pendant la refonte : importer des contacts, historique des tris, écarter un bien correspondant (et refuser un acquéreur correspondant), filtres des projets (le tri des contacts par prochaine action a été construit à l'étape H.7, à la demande de son prompt). Liste complète dans [nouvelle-interface.md](nouvelle-interface.md).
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

Écarts et décisions de l'étape H.4 (14/12/2026) :

- **Une seule logique** : `echange.ts` réunit l'ancien `consigner-echange.ts` et `compte-rendu-express.ts` ; `ConsignerEchange`, `CompteRenduExpress`, `BoucleRelance` et `curseur-consigner.ts` sont retirés. `boucle.ts` (préparation de `boucler_tache`) est gardé tel quel.
- **Date de l'échange avec une relance close** : `boucler_tache` date l'activité de l'instant. Quand la date ou l'heure choisies à l'étape 1 sont autres, l'activité est corrigée juste après (même contact, même type, créée dans la minute). Aucune migration ; si la correction échoue, l'échange est gardé et un avertissement le dit.
- **Le bouton « Consigner un échange » de l'en-tête des fiches** viendra avec les nouvelles fiches (H.8 et suivantes) : d'ici là, la fiche ouvre la fenêtre par le champ « Consigner un échange avec … » de l'onglet Activité et par « Consigner » de la barre du bas.
- **« Lié à »** : depuis la fiche d'un contact qui n'a qu'un projet en cours, ce projet est choisi d'office (avant, l'échange n'était lié qu'au contact) ; « Rien d'autre » reste à un toucher.
- **Visite** : l'intérêt et la suite gardent les valeurs de la base (Fort, Moyen, Faible, Aucun ; Offre envisagée…) plutôt que les libellés de la maquette, pour ne rien changer aux règles.
- **Brouillons** : un par endroit (fiche, tâche, ou ouverture libre), gardés deux semaines sur l'appareil ; un brouillon de l'ancien bloc revient à l'étape 2.
- **`EtapesFenetre`** (indicateur d'étapes commun, ✓ sur les étapes faites) remplace aussi celui de la demande entrante ; sur téléphone, seul le nom de l'étape en cours s'affiche. `FenetreModale` gagne `large`, `sousEnTete` et `suitClavier` (la fenêtre suit la zone visible quand le clavier s'ouvre).
- Rendu vérifié sur une page d'essai avec des données fictives (1440 × 900 : chaque étape sans défilement ; 390 × 844 : l'étape 1 défile de quelques pixels). Le suivi du clavier n'est vérifiable que sur un vrai téléphone. Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.

Écarts et décisions de l'étape H.5 (14/12/2026) :

- **L'onglet est gardé dans l'adresse, pas sur l'appareil** (l'inventaire disait « gardé sur l'appareil ») : le prompt de l'étape le met dans l'adresse, et la pastille doit pouvoir ouvrir Alertes. Sans `?onglet=`, l'écran s'ouvre sur À rappeler. Les blocs repliables et leur mémoire (`immocrm.aujourdhui.replies`) sont retirés avec les compteurs de l'en-tête.
- **La pastille mène toute l'entrée à l'onglet Alertes** tant qu'elle est là (colonne et barre du bas) : un nombre de 18 px sur le coin du dessin ne peut pas être un bouton à part au doigt. Ouvrir l'application (adresse `#/`) mène toujours à À rappeler.
- **Chiffre d'À rappeler** : l'onglet compte toutes les relances ; le filtre Tous, Vendeurs, Acquéreurs change la ligne sous le titre (« 3 relances · la plus urgente en premier »).
- **Familles d'alertes** : celles de q02, plus « Projets sans activité » (absente de la maquette, gardée) et « Mandats à échéance » côté À surveiller ; « Mon activité » réunit échéances professionnelles, sauvegarde, tri des fiches inactives et formation. La colonne de gauche n'apparaît qu'à partir de 1024 px ; toucher une famille fait descendre la page jusqu'à elle.
- **« Semaine › »** ouvre Tâches et agenda sur la vue Semaine actuelle (liste jusqu'à dimanche), en attendant la grille de H.6.
- « Exporter » mène à `/reglages/donnees` (avant : `/reglages`). Les messages des onglets vides renvoient à « l'onglet À rappeler » et à « la carte Maintenant » au lieu de « plus haut ».
- Rendu vérifié sur une page d'essai avec un faux client en mémoire et des données fictives (non suivie par git) : 1440 × 900, une page d'environ 1250 px et une seule zone qui défile ; changer d'onglet ne lance aucune requête (59 avant, 59 après) ; 390 px, ordre en-tête, Maintenant, trois actions, agenda, onglets. Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.

Écarts et décisions de l'étape H.6 (14/12/2026) :

- **Deux « semaine »** : l'onglet de la liste devient « Cette semaine » (de demain à dimanche, comme avant) ; « Semaine » nomme la grille. La grille se garde dans l'adresse (`?mode=semaine`, et `&semaine=` avec le lundi d'une autre semaine) ; « Semaine › » d'Aujourd'hui y mène désormais (avant : l'onglet en liste).
- **Les gestes nommés sur la ligne ne s'affichent qu'à partir de 768 px** : au téléphone, une ligne garde la case, le titre, le détail et Reporter ; la toucher ouvre la fenêtre de la tâche, qui a Écrire, Ajouter à mon agenda, Annuler et Arrêter la série. « Modifier », « Annuler » et « Arrêter la série » sont dans un menu « … » plutôt qu'en boutons (la maquette ne les montre pas tous) ; l'annulation se fait sans fenêtre de confirmation, avec « Annuler » dans le message.
- **« Écrire le message »** n'apparaît que lorsqu'un modèle est adapté à la tâche (la même règle que la fenêtre de la tâche, `usageAnnonce`) ; un rendez-vous d'estimation ou une visite le montrent donc aussi (rappel ou confirmation).
- **« Annuler » sur une tâche cochée** (ligne « Rappeler le notaire » de la maquette) : il est dans le message de confirmation, pas sur la ligne, car la tâche close quitte « À faire » aussitôt. Il rouvre la tâche et annule l'occurrence suivante qu'une série venait de créer. Une relance close par la fenêtre « Consigner » n'en a pas (l'échange est enregistré).
- **« Tout reporter à lundi »** reporte toutes les tâches en retard (lues jusqu'à 1 000), pas seulement les dix affichées ; « Annuler » rend à chacune sa date. La revue du vendredi gagne le même « Annuler ».
- **Pagination « Afficher les 10 suivantes »** (au féminin, pour des tâches) à la place du chargement au défilement ; « À faire » lit ses deux rubriques séparément, chacune paginée.
- **Grille** : les tâches faites de la semaine y restent, barrées ; les annulées n'y sont pas ; les retards d'une semaine passée restent dans la liste. La grille lit 300 tâches au plus par semaine.
- Rendu vérifié sur une page d'essai avec des données fictives (non suivie par git) : 1440 × 1000 (liste, grille, semaine suivante, « Afficher les 5 dernières »), 390 px (liste et semaine par jour). Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.

Écarts et décisions de l'étape H.7 (14/12/2026) :

- **Le tri des contacts est construit**, alors que le plan le rangeait parmi les nouveautés non construites : le prompt de l'étape le demande (« tri : prochaine action, nom, dernier échange »). Sur ordinateur seulement, par défaut « prochaine action » comme la maquette ; le téléphone et la tablette gardent l'ordre A à Z (titres de lettre et index). « Dernier échange » range **le plus ancien d'abord** (ceux qu'on n'a pas joints depuis longtemps). Dans l'onglet Sans prochaine action, aucune fiche n'a de date : le tri par prochaine action y devient le tri par nom (même résultat, servi par l'index de la base) et le menu Tri n'apparaît pas.
- **Les colonnes disent ce que la fiche sait, sans lecture de plus** : la maquette écrit « Signature jeu. 17 déc. » et « 8 j · rendez-vous », mais le motif de la prochaine action et le type du dernier échange demanderaient une lecture des tâches et du journal par page. La colonne Prochaine action dit le jour (« Relance en retard de 2 j » en rouge, « Aujourd'hui », « Demain », « jeu. 17 déc. », « Aucune » en gris) ; Dernier échange dit « Il y a 8 j », « Hier », « Jamais contacté ». Les rôles gardent leur forme (« Vendeur », pas « Vendeuse »).
- **50 lignes par page** (la maquette en montre 8) : une page du tableau est une lecture de la base, comme une page du défilement d'avant ; aucune requête de plus. Revenir directement sur la page 3 lit d'un coup les fiches qui manquent (une lecture). La page est gardée dans l'adresse sans entrée d'historique à chaque page ; le lien « ‹ Contacts » de la fiche ramène à l'onglet et à la page laissés.
- **L'onglet est dans l'adresse** (`?onglet=sans_action`, `?onglet=archives`), plus en mémoire avec les filtres : le bouton « Voir les contacts archivés » devient l'onglet Archivés. Les liens « Voir dans Contacts » d'Aujourd'hui (Alertes) et du volet Hygiène mènent à `/contacts?onglet=sans_action` ; ouvrir la liste depuis ailleurs (⌘K, Sources) retire les filtres mais garde le tri.
- **Compteur de l'onglet Sans prochaine action en gris**, pas en rouge : une fiche sans suite n'est pas un retard (le rouge est réservé aux retards). Il vient de la même lecture qu'avant.
- **Filtres en menus** (`MenuFiltre`) au lieu du panneau « Filtres » : une pastille par filtre, bleue quand un choix est fait, « Retirer les filtres » à côté. Le menu Étiquette n'apparaît que s'il existe des étiquettes.
- **Corrigé en chemin** : « Confirmé le… » s'affichait sans date, car la base garde le moment de la confirmation (un instant) et la mise en forme attendait un jour. Le jour à Paris est désormais pris (`confirmeLe`), sur le tableau comme sur la liste du téléphone.
- **Mesure** : le projet de test ne contient plus que 48 contacts (les 30 000 fiches fictives de l'étape 1.2 ont été retirées) ; sa première page répond en moins d'une milliseconde. La mesure demandée a donc été faite sur une base PostgreSQL locale montée avec les migrations 0001 à 0044 et les 30 000 fiches du script `contacts-fictifs-volume.sql` (un tiers avec une prochaine action) : première page par prochaine action 25 ms, par nom 6 ms, par dernier échange 23 ms, page 3 26 ms, Vendeur et Chaud 14 ms, recherche d'un téléphone 16 ms, compteur Sans prochaine action 3 ms (script `supabase/tests/mesures-contacts-h7.sql`, lecture seule). Aucune donnée du projet de test n'a été modifiée.
- Rendu vérifié sur une page d'essai avec un faux client et 248 contacts fictifs (non suivie par git) : 1440 et 1024 px (tableau, filtres Vendeur + Chaud, page 3, fiche « 104 sur 240 », retour à la page 3 avec une seule lecture de plus, recherche « 0612 45 78 90 »), 820 et 390 px (liste A à Z, index, « V » descend aux noms en V). Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.

Écarts et décisions de l'étape H.8 (14/12/2026) :

- **Plus de colonne de profil ni d'onglet Infos** : tout ce qu'ils portaient (coordonnées avec Copier, origine, à savoir, consentement, dates) est dans la Vue d'ensemble, premier onglet, sur tous les écrans. Un lien gardé `?onglet=infos` ouvre la Vue d'ensemble ; une adresse sans onglet aussi (avant : Activité).
- **Température en puce partout**, comme la maquette (« Chaud » à côté des rôles) : un clic ouvre Froid, Tiède, Chaud, un second enregistre, avec « Annuler » dans le message. La commande segmentée du profil (un seul clic) disparaît avec le profil ; elle reste dans « Modifier ».
- **Appeler sans accord** : le bouton n'est plus grisé avec un encadré ambre à part ; il reste blanc et ouvre la fenêtre du motif, qui commence par l'avertissement (`FenetreAppelSansAccord`). L'encadré ambre est remplacé par la ligne de l'accord dans « À savoir ». Le motif est enregistré avant que le numéro soit proposé, comme avant.
- **« Consigner un échange » est le bouton bleu** (le prompt le demande), Appeler est blanc ; la maquette faisait l'inverse. Au téléphone, Appeler reste bleu dans la barre du bas.
- **« Exporter ses données » devient « Exporter la fiche »** ; le fichier ne change pas. « Modifier » entre dans le menu « … » et reste dans la carte Coordonnées.
- **« À venir » de l'onglet Activité montre la prochaine action** (elle n'est plus au-dessus des onglets), comme la maquette c03.
- **Derniers échanges** : les trois plus récents, notes comprises (comme l'historique) ; « Dernier échange il y a 8 jours » de l'en-tête ne compte pas les notes, comme avant.
- **Projets en cours** : les projets gagnés, perdus ou à recontacter n'y sont pas ; ils restent dans l'onglet Projets (« Tout voir »), avec la création d'un projet. La frise est en segments sans libellés (la ligne dessous nomme l'étape) : cinq noms ne tiennent pas dans un tiers de largeur.
- **Historique paginé au bouton** : « Afficher les échanges plus anciens » remplace le chargement à l'approche du bas (règle 1). « Corriger » est écrit sur chaque carte ; Retirer est dans la fenêtre qu'il ouvre, comme avant.
- **Modifier** : les sections suivent la maquette (les étiquettes passent de « Qualification » à « À savoir », la température à « Rôles et suivi », la civilité en tête de l'identité). Les champs gardent leur forme (listes déroulantes pour la température et l'accord). **Nouveau** : si le nom, un téléphone ou un courriel change, les fiches qui se ressemblent sont signalées avant d'enregistrer (« Enregistrer quand même ») ; avant, seule la création le faisait.
- **Fusion** : le tableau montre tous les champs renseignés, mais seuls le nom, l'adresse, la source et la température se choisissent (les autres se réunissent, comme avant : téléphones, courriels, rôles, étiquettes, notes ; l'accord suit la règle de prudence). La fiche réunie est **archivée**, pas supprimée (la maquette dit « supprimée ») : le résumé le dit.
- Rendu vérifié sur une page d'essai avec un faux client et des données fictives (non suivie par git) : 1440 × 900 (Vue d'ensemble, Activité, Modifier et `#consentement`, Fusion), 820 et 390 px ; température Tiède puis Annuler ; touches 2 et 5 ; menu, archivage, restauration ; contact sans accord : Appeler, motif exigé, enregistré, puis lien d'appel ; J et K depuis la liste (« 1 sur 3 ») ; doublon signalé à la modification puis « Enregistrer quand même ». Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.

Écarts et décisions de l'étape H.9 (14/12/2026) :

- **Les biens archivés deviennent un onglet** (`#/biens?vue=archives`) au lieu du bouton « Voir les biens archivés » ; l'onglet Archivés n'a pas de nombre, comme la maquette (deux lectures comptées seulement, pour Biens et Mandats). Le lien « ‹ Biens » de la fiche ramène à l'onglet laissé.
- **Statuts sans pastille** : Repéré, En veille et Retiré, qui ne sont pas dans la maquette, se choisissent dans le menu « Filtres » (« Autre statut ») ; aucun filtre n'est perdu. « Mandat échu » (maquette) est montré sur la carte et dans le tableau quand le mandat en cours a passé sa date de fin ; « Propriétaire en veille » et « Jamais contacté » de la maquette ne sont pas construits (ce ne sont pas des statuts du bien).
- **Cartes ou Tableau dès la tablette** (768 px) ; le téléphone garde sa liste. La pagination montre 8 biens à la fois, comme la maquette ; le nombre de biens montrés n'est pas gardé au retour d'une fiche (on revient aux 8 premiers, avec le même affichage et les mêmes filtres).
- **Tableau des mandats** : une colonne **Compte rendu** s'ajoute aux six de la maquette (le compte rendu dû, que la liste montrait). « Mise en vente » dit d'abord ce qui bloque : diffusion bloquée pendant la rétractation, DPE manquant (pas pour un terrain), photos à faire (bien sans photo, une lecture de plus), puis l'avancement de la checklist ; « Complète » sinon. Une vente en cours prend la place de la date de fin (« Sous offre » de la maquette, et « Sous compromis », « Offre acceptée »).
- **Tuiles** : « Exclusifs » ne compte pas les semi-exclusifs ; « Finissent dans le mois » compte les mandats à 30 jours ou moins (le seuil de l'ambre), dernier jour compris ; la tuile choisie est gardée dans l'adresse. « Mandats actifs » est encadrée quand aucun filtre n'est choisi.
- **Mandats terminés** : sur tablette et ordinateur, « Voir les mandats terminés » sous le tableau (`&mandats=termines`) ; au téléphone, les pastilles En cours et Terminés de la liste d'avant restent.
- Rendu vérifié sur une page d'essai avec des données fictives servies à la place de la base (non suivie par git) : 1440 × 900 (cartes, « lilas », En mandat puis Tableau, ouvrir un bien et revenir : Tableau et En mandat gardés ; « Afficher les 8 suivants » ; menu Filtres ; vue Mandats, tuile « Échu à traiter » qui ne garde que le mandat échu ; `#/plus/mandats` qui mène à `#/biens?vue=mandats`), 820 et 390 px. Pas de compte de test ici : les vérifications « À tester » sont à faire sur le site de test.
