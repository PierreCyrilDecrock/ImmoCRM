# ImmoCRM — Avancement de l'historique (phase J)

Ce tableau suit les 13 étapes du [plan de développement de l'historique](plan-developpement-historique.md), d'après l'[inventaire](inventaire-historique.md) et la maquette des listes ([maquettes/listes-de-propositions.html](maquettes/listes-de-propositions.html)). La référence de la phase est [historique.md](historique.md). Il est mis à jour à la fin de chaque étape J, à la place de [avancement.md](avancement.md), de [avancement-design.md](avancement-design.md) et de [avancement-zones.md](avancement-zones.md).

États possibles : **à faire**, **en cours**, **terminée**, **annulée**. Une étape est « terminée » quand sa pull request est ouverte ; elle n'est acquise qu'une fois vos vérifications faites et la pull request fusionnée dans `main`.

## Résumé

| Partie | Étapes | Terminées | État |
| --- | --- | --- | --- |
| Préparer | J.0 | 1 sur 1 | terminée |
| Enregistrer | J.1 à J.6 | 6 sur 6 | terminée |
| Montrer | J.7 à J.11 | 5 sur 5 | terminée |
| Vérifier | J.12 | 1 sur 1 | terminée |

**La phase J est terminée** (01/01/2027, version 4.3.0). Recette : [recette-historique.md](recette-historique.md).

Version cible : 4.3.0. Ordre conseillé : celui des numéros. J.1 précède toutes les étapes qui enregistrent ; J.7 (maquette validée par vous) précède tous les écrans. Les premiers vrais dossiers se saisissent après J.6, une fois les migrations appliquées sur le projet réel.

## Étapes

| Étape | Intitulé | Lignes de l'inventaire | État | Date | Pull request | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| J.0 | Référence de la phase J | Toutes | terminée | 31/12/2026 | [#159](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/159) | Référence [historique.md](historique.md) : règles, 57 lignes et trois listes avec leurs étapes, tables et colonnes suivies (vérifiées dans les migrations et les types), modèle de la table `historique`, ce qu'on n'enregistre pas. 16 informations écrasées absentes de l'inventaire relevées, dont 11 ajoutées avec l'accord de l'utilisateur (lignes 47 à 57, prompts du plan adaptés) ; 7 écarts du plan relevés ; 12 décisions à confirmer. Aucune migration, aucun code. |
| J.1 | Socle de l'historique et contacts | 1 à 5, 47, 48 | terminée | 31/12/2026 | [#160](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/160) | Migration `0060_historique_contacts`, appliquée sur le projet de test (à la main dans l'éditeur SQL : la confirmation demandée par Supabase ne s'affichait pas). Table `historique` en lecture seule, déclencheur commun `noter_historique` prêt pour J.2 et J.3, contacts suivis, suppression, anonymisation (D12 comprise) et fusion. Export complet et export d'un contact complétés. `supabase/tests/historique.sql` : 31 vérifications sur 31, et les deux tests de sécurité « OK » sur chaque table (projet de test, lancés par l'utilisateur). Migration appliquée aussi sur le projet réel le 31/12/2026, à la main par l'utilisateur ; structure contrôlée sans lire de fiche. Passée à la main, elle n'apparaît pas dans la liste des migrations de Supabase. Une restauration locale redonne l'historique à l'identique, sans ligne en plus. Temps dans la base du projet de test, avant puis après : créer un contact 0,5 puis 1,5 ms ; changer température et rôles 0,4 puis 1,1 ms ; changer une note 0,4 puis 0,6 ms. |
| J.2 | Biens et projets | 6, 9 à 19, 50 à 52 | terminée | 31/12/2026 | [#161](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/161) | Migration `0061_historique_biens_projets` : le déclencheur commun est branché sur les biens, les projets de vente et d'achat et les biens proposés ; `signer_mandat` et `accepter_offre` se déclarent « automatisation ». Appliquée sur le projet de test, puis sur le projet réel le 31/12/2026 avec l'accord de l'utilisateur ; structure contrôlée sans lire de fiche. `supabase/tests/historique.sql` : 51 vérifications sur 51 sur une base locale, puis « OK » partout sur le projet de test (lancé par l'utilisateur). Types régénérés, sans différence. Fonctions pures `src/features/historique/passages.ts`. Export d'un contact et données fictives complétés. |
| J.3 | Mandats, ventes, tâches, prospection, gestion | 21 à 33, 35, 37, 44 à 46, 49, 53 à 55, 57 | terminée | 31/12/2026 | [#162](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/162) | Migration `0062_historique_mandats_ventes` : le déclencheur commun est complété et branché sur treize tables. Appliquée sur le projet de test, puis sur le projet réel le 31/12/2026 avec l'accord de l'utilisateur ; liste des migrations et alertes de sécurité contrôlées, sans lire de fiche. `supabase/tests/historique.sql` : 81 vérifications sur 81 sur une base locale montée avec les 62 migrations. Sur le projet de test, fonctions et déclencheurs identiques à ceux de la base locale, et les trois essais de l'étape réussis (honoraires, acte, tâche), puis essais de l'utilisateur déclarés concluants. Types régénérés, sans différence. « Tout reporter » avec 200 tâches, dans la base du projet de test : 284 ms avant, 305 ms après (médianes de 11 essais). Contour de zone : 20 Ko au plus pour 500 points. Fonctions pures `src/features/historique/reports.ts`. Export d'un contact et données fictives complétés. |
| J.4 | Listes de propositions | 7, 56 et les trois listes ajoutées | terminée | 31/12/2026 | [#163](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/163) | Migration `0063_listes_propositions` : choix bornés par la base, reprise des textes existants, origine et motif de chaque prix, prix effacé noté dans `historique`. Appliquée sur le projet de test le 31/12/2026, à la main par l’utilisateur dans l’éditeur SQL ; fonctions, déclencheurs, contraintes, colonnes et droits identiques à ceux de la base locale, aucune alerte de sécurité nouvelle, types régénérés. Appliquée aussi sur le projet réel le 31/12/2026, à la main par l’utilisateur, avec son accord ; tables, colonnes et contraintes identiques à celles du test, alertes de sécurité inchangées, sans lire de fiche. Passée à la main, elle n’apparaît pas dans la liste des migrations de Supabase. `supabase/tests/listes-propositions.sql` : 21 vérifications sur 21 et `supabase/tests/historique.sql` : 81 sur 81, sur une base locale montée avec les 63 migrations. Un seul composant, `ChoixPropositions`, utilisé pour les quatre listes. Les trois essais de l'étape déroulés dans le navigateur sur la base locale, au téléphone et à l'ordinateur. |
| J.5 | Tours de négociation d'une offre | 20 | terminée | 31/12/2026 | [#164](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/164) | Migration `0064_tours_negociation`, appliquée sur le projet de test le 31/12/2026, à la main par l'utilisateur dans l'éditeur SQL ; table, contraintes, règles d'accès, fonctions, déclencheurs et droits identiques à ceux de la base locale, aucune offre sans tour, aucune alerte de sécurité nouvelle. Appliquée de la même façon sur le projet réel le 31/12/2026, après accord de l'utilisateur ; structure identique à celle du projet de test, contrôlée sans lire de fiche. Table `offres_tours`, reprise contrôlée des offres et contre-propositions, règles d'un tour, colonnes de l'offre tenues à jour par ses tours, anonymisation et remise à zéro complétées. Sur une base locale montée avec les 64 migrations : `supabase/tests/tours-negociation.sql` 23 vérifications sur 23, `historique.sql` 81 sur 81, `listes-propositions.sql` 21 sur 21, tests de sécurité « OK » partout. Les deux essais de l'étape déroulés dans le navigateur sur cette base : quatre tours puis une vente ouverte au dernier montant ; une offre simple acceptée avec les mêmes gestes qu'avant. Types régénérés depuis le projet de test. Export complet, export d'un contact et données fictives complétés. |
| J.6 | Photos régulières des chiffres | 34, 39 à 41 | terminée | 31/12/2026 | [#165](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/165) | Migration `0065_photos_chiffres`, appliquée sur le projet de test le 31/12/2026 (structure, règles et fonctions identiques à la base locale), puis sur le projet réel le même jour, après accord (structure identique). Table `photos_chiffres` et colonne `revues.chiffres`. Sur une base locale montée avec les 65 migrations : `supabase/tests/photos-chiffres.sql` 31 vérifications sur 31, `historique.sql` 81 sur 81, `listes-propositions.sql` 21 sur 21, `tours-negociation.sql` 23 sur 23, tests de sécurité « OK » partout ; une restauration redonne les photos à l'identique, périodes passées comprises. Déroulé dans le navigateur sur cette base : première et deuxième ouverture, semaine suivante, deux appareils ensemble, lecture en échec, hors connexion, chiffres comparés au tableau de bord et aux zones, revue refaite après un changement d'objectif. Export complet et remise à zéro complétés. |
| J.7 | Maquette des écrans, sans code | Toutes celles à afficher | terminée | 01/01/2027 | [#166](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/166) | Maquette interactive [historique.html](maquettes/historique.html) : 24 écrans et la liste du tri, téléphone et ordinateur, clair et sombre, trois états de données. Les 57 lignes et les 3 listes sont classées. Choix validés par l'utilisateur : 19 lignes affichées sur une page, 8 en graphique, 15 et les 3 listes en réserve pour de futurs graphiques, 15 non affichées. Détail par étape dans [historique.md](historique.md), « Choix de l'étape J.7 » ; prompts J.8 à J.10 du plan adaptés. Aucun code applicatif. |
| J.8 | Affichage : contacts, biens, projets, Journal | 42, et affichage de 2, 6, 7, 10 à 13, 15 à 17, 48, 50, 56 | terminée | 01/01/2027 | [#167](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/167) | Les dix affichages retenus en J.7, sans migration. Sept composants communs, prêts pour J.9, avec leurs exemples. Essais sur une base de données locale et des données fictives (ni le projet de test ni le projet réel n'ont été touchés). Avec 500 changements, la fiche s'ouvre dans le même temps qu'avant (voir « Étape J.8 »). Pastille éteinte, le contenu du Journal et de l'onglet Activité est identique à celui d'avant. |
| J.9 | Affichage : mandats, ventes, tâches, prospection, gestion | Affichage de 20, 24, 28, 31 | terminée | 01/01/2027 | [#168](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/168) | Les quatre affichages retenus en J.7, sans migration, avec les composants de J.8. Essais dans le navigateur sur une base locale montée avec les 65 migrations et des données fictives (ni le projet de test ni le projet réel n'ont été touchés) : acte repoussé deux fois, tâche reportée trois fois, prix baissé deux fois, offre en quatre tours, report puis « Annuler », lecture en échec. |
| J.10 | Tableau de bord et zones | 36, 38, et affichage de 33, 34, 37, 39 à 41 | terminée | 01/01/2027 | [#169](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/169) | Les six affichages retenus en J.7, sans migration. Essais dans le navigateur sur une base locale montée avec les 65 migrations, où six mois fictifs ont été rejoués jour par jour (ni le projet de test ni le projet réel n'ont été touchés) : durées de trois projets égales au calcul à la main, objectif passé de 30 à 40 sans changer les onze semaines passées, base vide, clavier, clair et sombre. Mesures avec 30 000 contacts, 1 200 projets de vente et 1 050 d’achat : voir « Étape J.10 ». |
| J.11 | Carte du secteur à une date passée | 8 | terminée | 01/01/2027 | [#170](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/170) | Bouton « À une date » dans l'onglet Prospection, sans migration. Essais dans le navigateur sur une base locale montée avec les 65 migrations, 5 018 biens fictifs et six mois de changements antidatés (ni le projet de test ni le projet réel n'ont été touchés) : un bien suivi d'estimation à mandat puis vendu, curseur au doigt, aucune création possible, carte du jour identique à celle d'avant, lecture en échec. À la date du jour, le calcul redonne la carte de la base pour chaque bien. Mesures : voir « Étape J.11 ». |
| J.12 | Recette et version 4.3.0 | Toutes | terminée | 01/01/2027 | [#171](https://github.com/PierreCyrilDecrock/ImmoCRM/pull/171) | [Recette](recette-historique.md) : les 57 lignes et les 3 listes, le dossier fictif au navigateur sur une base locale, la non-régression, les mesures. Migration `0066_effacement_complet` (textes restés après une suppression ou une anonymisation), vérifiée sur la base locale ; appliquée sur le projet de test le 01/01/2027, à la main par l'utilisateur (la confirmation demandée par Supabase est restée sans réponse), fonctions et droits identiques à ceux de la base locale ; appliquée de la même façon sur le projet réel le même jour, avec son accord, structure identique, sans lire de fiche. Deux défauts d'affichage corrigés avec leurs tests. Sauvegarde puis restauration du projet de test : historique identique. Structure du projet réel identique aux migrations `0001` à `0065`. |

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

**Étape J.1 (31/12/2026).**

- Les réglages internes (`immocrm.origine`, `immocrm.historique`) sont posés dans le corps des fonctions : Supabase refuse de les écrire dans leur en-tête. `boucler_tache` et `fusionner_contacts` sont donc recréées, sans autre changement.
- Vide, « non » et « inconnu » ne sont pas notés comme valeurs de départ à la création d'une fiche.
- La prochaine action porte toujours l'origine « automatisation », car la base la recalcule elle-même.
- Une fiche anonymisée avant la migration garde le motif de vente, les agences et les critères de ses projets : seules les anonymisations suivantes les effacent.
- La fenêtre « Suppression impossible », qui propose aussi d'anonymiser, garde son ancien message : seul celui des fiches inactives devait changer.

**Étape J.2 (31/12/2026).**

- L'archivage des biens et des projets (ligne 5) est noté ici, comme prévu dans la référence.
- L'export d'un contact montre maintenant les changements de ses projets : chaque ligne dit de quel dossier il s'agit. Rien d'autre ne change à l'écran, sauf six fiches de plus pour le bouton « Données fictives » du projet de test.
- Le lot fictif « Parcours de projets » est daté du jour : l'application ne peut pas antidater l'historique. Pour essayer les durées à l'écran (J.8, J.10), il faudra un script SQL réservé au projet de test.
- Une perte ou un passage d'étape défait le jour même reste dans la table, mais les calculs l'ignorent (décision D3).

**Étape J.3 (31/12/2026).**

- La date de l'acte et la limite du prêt se lisent sur la vente, puis sur son échéancier : chaque date n'est notée qu'une fois. La façon de les réunir est dans [historique.md](historique.md).
- « Annuler » écrit une deuxième ligne ; ce sont les calculs qui ignorent la paire. Une tâche remise à sa date le jour même, même à la main, ne compte pas non plus comme reportée (décision D3).
- Avancer une tâche n'est pas un report : le changement est noté, mais pas compté.
- L'annulation d'une vente est notée avec son étape ; son motif reste sur la vente, qui ne se rouvre pas.
- L'export d'un contact montre maintenant les reports et les clôtures de ses tâches, les alertes à son nom et les réponses aux appels de pige. Rien d'autre ne change à l'écran, sauf neuf fiches de plus pour le bouton « Données fictives » du projet de test.

**Étape J.4 (31/12/2026).**

- Une précision écrite sans choix coché compte comme « Autre », dans les quatre listes.
- Le motif du changement ne se propose que si le bien avait déjà un prix. Avec un mandat actif, le prix se change toujours par un avenant.
- Un prix changé en modifiant le mandat garde l'origine « mandat », sans motif : le plan ne le demande que dans l'avenant et sur la fiche du bien.
- L'historique des prix montre déjà le motif sous chaque prix ; l'affichage complet reste à l'étape J.8. Le prix faux porte « Prix corrigé ensuite ».
- Dans « Consigner un échange », la question « Pourquoi ? » apparaît dès que la réaction est « Refusé ». Elle suit les points négatifs cochés jusqu'à ce que vous la corrigiez.
- Entre la migration et la fusion, l'ancienne version du site enregistre normalement, mais montre vide le texte d'un motif devenu un choix : fusionner sans attendre.

**Étape J.5 (31/12/2026).**

- « Qui » est écrit dans la fenêtre, pas demandé : les parties alternent, donc le dernier tour le dit déjà.
- Un tour se corrige le jour de sa saisie, tant que l'offre n'a pas de réponse. Après une acceptation, le prix se change sur la vente.
- La date de l'offre reste celle du premier tour : les indicateurs continuent de compter une offre par mois, quel que soit le nombre de tours.
- La validité saisie avec l'offre ne compte plus dès que l'acquéreur propose un autre montant.
- L'écart se calcule avec le prix affiché aujourd'hui, même pour un tour ancien.
- Entre la migration et la fusion, l'ancienne version du site continue d'enregistrer : sa contre-proposition devient un tour.

**Étape J.6 (31/12/2026).**

- Une ouverture est aussi un retour de l'application au premier plan : sur un téléphone, elle reste souvent ouverte plusieurs jours.
- Les zones photographiées sont les zones dessinées, comme sur la page Zones. Les rues n'ont pas de photo.
- La photo porte la date réelle de la prise, en plus de sa semaine ou de son mois.
- Les chiffres figés avec la revue sont ceux de ses étapes Chiffres et Hygiène. Si l'étape Hygiène a été passée, ses compteurs sont lus à la validation.
- Seul mot changé à l'écran : refaire une revue « met à jour sa note, son plan et ses chiffres ».
- La migration est nécessaire avant la fusion : sans la nouvelle colonne, une revue ne s'enregistrerait pas.

**Étape J.7 (01/01/2027).**

- La première maquette montrait trop d'informations. L'utilisateur veut des fiches légères et un historique qui serve surtout à des graphiques : le tri a été refait, puis complété par sept blocs à afficher.
- J.9 s'allège beaucoup : quatre affichages seulement. L'écart avec la première prévision (ligne 43) n'est pas construit.
- Les futurs graphiques tirés des lignes en réserve n'ont pas d'étape dans la phase J.

**Étape J.8 (01/01/2027).**

- La pastille « Changements » a sa propre ligne, sous les filtres. Un seul réglage vaut pour le Journal et toutes les fiches, sur chaque appareil. Une fiche qui n'a jamais changé ne la montre pas.
- Le fil d'un contact montre ses changements et ceux de ses projets. Ceux d'un bien se lisent sur la fiche du bien.
- Le nombre d'activités affiché ne compte toujours que les échanges.
- Compléter un critère de recherche resté vide n'est pas un changement de recherche.
- Une vie très mouvementée montre ses douze dernières périodes ; les autres s'ouvrent au toucher.
- Mesures (ordinateur ralenti quatre fois, réseau de téléphone simulé, 500 changements par fiche, médiane de 8 ouvertures), avant puis après : bien 276 et 282 ms, projet de vente 305 et 298 ms, contact 227 et 223 ms, onglet Activité 393 et 410 ms. L'historique arrive ensuite, vers 0,75 s, sans retenir la fiche.
- La base n'a pas encore de vraies durées : l'historique commence le 31/12/2026. Les phrases se rempliront avec le temps.

**Étape J.9 (01/01/2027).**

- La mention des reports apparaît partout où une tâche s'affiche en liste : Tâches et agenda, onglet Tâches d'Aujourd'hui, fiches, étape Retards de la revue. Les cartes « À rappeler » et « Prochaine action » ne l'ont pas : la maquette ne la montre que dans les listes.
- La tâche créée par une échéance de vente suit la date de la vente : c'est la base qui la déplace, elle ne dit donc rien. Le report se lit sur la fiche vente.
- Une date de vente avancée se lit dans le détail, sans compter comme un report.
- Une seule baisse de prix se dit aussi : « Prix baissé de 10 000 € le 11 juin ».
- Les tours d'une offre tiennent maintenant en une phrase, comme sur la maquette ; en J.5, ils étaient tous affichés.
- Deux prix notés le même jour n'en font qu'un : deux baisses ne se voient qu'à partir de deux jours différents. Les exemples de la page Composants les montrent tout de suite.
- La tâche fictive du lot « Suivi des dossiers » est maintenant reportée trois fois.

**Étape J.10 (01/01/2027).**

- Les cartes de l'historique viennent sous le contenu existant de chaque onglet, qui ne change pas. Les durées et les pertes portent sur douze mois, quelle que soit la période choisie en haut.
- Les tuiles de l'onglet Effort additionnent l'objectif de chaque semaine, et non plus celui du jour multiplié.
- Une perte termine l'étape : sa durée compte. Un projet mis de côté n'y compte pas.
- La maquette disait combien de biens viennent d'un contour agrandi. Les relevés ne le savent pas : la fiche dit seulement qu'une partie de l'écart vient du nouveau tracé.
- Les nombres passés d'une zone ou de l'hygiène n'ont pas de liste : une photo ne garde que le nombre. Les titres des courbes d'hygiène mènent aux listes du jour.
- L'ancien graphique de l'effort n'avait pas de tableau ; il en a un.
- Une base de test ne montre rien de tout cela avant plusieurs semaines : la base refuse une photo d'une période passée.
- **Mesures** (téléphone simulé, processeur quatre fois plus lent, réseau de 60 ms ; médiane de trois ouvertures), contenu existant avant puis après : Effort 1,4 s et 1,4 s ; Transformation 1,4 s et 1,9 s, ses nouvelles cartes à 2,9 s ; Revenu 1,4 s et 1,4 s ; Hygiène 0,3 s et 0,4 s ; fiche zone 0,9 s et 0,9 s ; listes des durées et des pertes 2 s. Transformation lit tous les changements d'étape : 5 700 lignes ici, pour 1 200 projets de vente en un an.

**Étape J.11 (01/01/2027).**

- Le curseur est sous la carte, pas dessus : le doigt ne peut pas la déplacer. Il s'ouvre sur aujourd'hui.
- En date passée, le résumé d'un bien montre son adresse et sa situation d'alors, comparée à celle d'aujourd'hui. Il ne montre ni prix, ni propriétaires, ni lien vers la fiche, comme sur la maquette. Les liens vers les fiches des zones sont masqués aussi.
- « Consigner », « Créer », le « + » et les raccourcis clavier s'arrêtent tant que la carte montre une date passée. Le reste du menu fonctionne.
- Changer d'onglet, commencer un tracé ou quitter la page ramène à aujourd'hui.
- Une zone dessinée depuis s'affiche aussi aux dates d'avant : les contours sont ceux d'aujourd'hui. Seul un contour modifié est signalé.
- L'historique commence le 31/12/2026 : le curseur n'a que deux positions en janvier 2027, puis une de plus à chaque fin de mois.
- **Mesures** avec 5 000 biens (téléphone simulé, processeur quatre fois plus lent, réseau de 60 ms) : première ouverture de « À une date » 1,3 s (environ 300 Ko), puis plus aucune lecture ; un pas du curseur, 45 ms en général, 205 ms au plus. Ouverture de la page inchangée (1,3 s avant et après). Calcul seul, sur l'ordinateur d'essai : 1 ms pour 5 000 biens, 6 ms pour 30 000.

Les 7 écarts relevés à l'étape J.0 (31/12/2026) sont détaillés dans [historique.md](historique.md), « Écarts et points de vigilance relevés dans le plan ».
