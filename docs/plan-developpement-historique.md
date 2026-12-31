# Plan de développement : historique et listes de propositions (phase J)

Version du 31/12/2026. Le lot comprend les 57 lignes de l'[inventaire](inventaire-historique.md), toutes priorités (dont 11 ajoutées à l'étape J.0), et les quatre listes de la [maquette](maquettes/listes-de-propositions.html).

## Résumé

Le travail se fait en **13 étapes, de J.0 à J.12**. Chacune correspond à un prompt, une session et une pull request. Version visée : **4.3.0**.

| Partie | Étapes | Résultat |
| --- | --- | --- |
| Préparer | J.0 | Les règles et le modèle de données sont écrits. |
| Enregistrer | J.1 à J.6 | Rien ne se perd plus. Les listes sont utilisables. |
| Montrer | J.7 à J.11 | Une maquette, puis les écrans et les graphiques. |
| Vérifier | J.12 | Recette complète et version 4.3.0. |

**Point important :** saisissez vos premiers vrais dossiers après J.6, une fois les migrations appliquées sur la base réelle. L'historique sera alors complet dès le départ. Les étapes J.7 à J.12 peuvent attendre.

## Les étapes

| Étape | Contenu | Lignes de l'inventaire | Dépend de |
| --- | --- | --- | --- |
| J.0 | Référence, sans code | Toutes | Rien |
| J.1 | Socle de l'historique et contacts | 1 à 5, 47, 48 | J.0 |
| J.2 | Biens et projets | 6, 9 à 19, 50 à 52 | J.1 |
| J.3 | Mandats, ventes, tâches, prospection, gestion | 21 à 33, 35, 37, 44 à 46, 49, 53 à 55, 57 | J.1 |
| J.4 | Listes de propositions | 7, 56 et les trois listes ajoutées | J.2 |
| J.5 | Tours de négociation d'une offre | 20 | J.1 |
| J.6 | Photos régulières des chiffres | 34, 39 à 41 | J.1 |
| J.7 | Maquette des écrans, sans code | Toutes celles à afficher | J.0 |
| J.8 | Affichage : contacts, biens, projets, Journal | 42, et affichage de 1 à 7, 9 à 19, 47, 48, 50 à 52, 56 | J.2, J.4, J.7 |
| J.9 | Affichage : mandats, ventes, tâches, prospection, gestion | 43, et affichage de 20 à 33, 35, 44 à 46, 49, 53 à 55, 57 | J.3, J.5, J.7 |
| J.10 | Tableau de bord et zones | 36, 38, et affichage de 34, 37, 39 à 41 | J.2, J.3, J.6, J.7 |
| J.11 | Carte du secteur à une date passée | 8 | J.2, J.7 |
| J.12 | Recette et version 4.3.0 | Toutes | Tout le reste |

L'ordre conseillé est celui des numéros.

## Décisions prises dans ce plan

Elles sont modifiables. J.0 vous les fera confirmer.

| Sujet | Choix proposé | Pourquoi |
| --- | --- | --- |
| Stockage | Une table commune `historique`, remplie par la base elle-même | Un changement est noté quel que soit l'écran d'où il vient. |
| Valeurs corrigées le même jour (prix, honoraires, critères, dates) | Seule la dernière valeur de la journée est gardée | Une faute de frappe ne fausse pas les graphiques. |
| Événements (étape, statut, perte, reprise, consentement, température, report) | Tous sont gardés, même le même jour | Un projet peut franchir deux étapes dans la journée. Les calculs ignoreront un aller-retour du même jour. |
| Prix d'un bien et avenants | Leurs historiques actuels restent la référence | Aucune information n'est notée deux fois. |
| Photos régulières | Prises à la première ouverture de la semaine ou du mois | L'application n'a pas de serveur. Une période sans ouverture reste vide et se voit. |
| Vie privée | Supprimer une fiche supprime son historique. L'anonymiser efface ses textes libres et garde dates et chiffres | Respecte le droit à l'effacement. |
| Protection | L'application lit l'historique, mais ne peut ni l'écrire ni le modifier | Un historique modifiable ne prouve rien. |
| Passé | Aucun passé n'est inventé | Les graphiques indiquent leur date de départ. |

## Mode d'emploi

1. Ouvrez un nouveau fil dans ce projet et collez **un seul prompt**, tel quel.
2. Faites les vérifications « À tester » sur la version de test.
3. Si l'étape contient une migration, donnez votre accord pour la base réelle **avant** de fusionner la pull request. Le site publié a besoin de cette mise à jour.
4. Fusionnez, puis passez à l'étape suivante.

Le plan, l'inventaire et la maquette sont dans le dépôt. Tous les prompts s'y réfèrent.

## Les prompts

### J.0 : Référence de la phase J

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/donnees.md, docs/zones-dessinees.md (pour la forme), docs/plan-developpement-historique.md, docs/inventaire-historique.md et docs/maquettes/listes-de-propositions.html. Si l'un des trois derniers est introuvable, arrête-toi : la pull request qui les ajoute n'est pas fusionnée.

ÉTAPE EN COURS : J.0 Référence de la phase J (aucun code, aucune migration)
- Écris docs/historique.md, la référence de la phase J, lisible sans ouvrir d'artefact :
  - les 46 lignes de docs/inventaire-historique.md avec leur numéro, l'existant, l'évolution, l'étape qui enregistre et l'étape qui affiche ; plus les trois listes ajoutées ;
  - pour chaque ligne à enregistrer : table et colonnes suivies, vérifiées dans supabase/migrations et src/lib/types-base.ts, et leur genre, « valeur » (dernière du jour) ou « événement » (tous gardés) ;
  - le modèle de données de la table historique : colonnes, index, droits, déclencheur commun, règle du jour (fuseau Europe/Paris), purge à la suppression, anonymisation, fusion de contacts, export, sauvegarde et restauration ;
  - ce qu'on n'enregistre pas : notes, coordonnées, caractéristiques d'un bien, photos, modèles de messages, apparence.
- Relis tout le code qui modifie ces colonnes. Signale-moi toute information écrasée qui manque à l'inventaire, sans l'ajouter toi-même.
- Crée docs/avancement-historique.md (étapes J.0 à J.12, même forme que docs/avancement-zones.md). Ajoute ces deux nouveaux documents à CLAUDE.md, et le suivi de la phase J à la procédure de fin d'étape.
- Termine par les décisions du plan à confirmer, avec ta recommandation pour chacune.

À TESTER
- Chaque ligne de 1 à 46 apparaît une fois, avec une étape.
- Je comprends docs/historique.md sans être développeur.

Applique la procédure de fin d'étape. Étape suivante : J.1.
```

### J.1 : Socle de l'historique et contacts

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/plan-developpement-historique.md, docs/donnees.md, .claude/skills/supabase/SKILL.md et docs/avancement-historique.md. Vérifie que J.0 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.1 Socle de l'historique et contacts (lignes 1 à 5, 47 et 48)
Objectif : la base note seule les changements des contacts. Rien ne change à l'écran.
- Nouvelle migration, au prochain numéro libre (0060 à la date du plan) :
  - table historique : propriétaire, date et heure, jour (Europe/Paris), objet, identifiant de l'objet, champ, ancienne et nouvelle valeur, origine (fiche, échange, automatisation), contact concerné s'il y en a un. Règles d'accès par ligne ; lecture seule pour le compte connecté ; aucun droit pour un visiteur ;
  - une fonction de déclencheur commune, réutilisable par J.2 et J.3, qui reçoit les colonnes à suivre et leur genre. Elle seule écrit dans la table, au nom du propriétaire de la ligne modifiée, avec un search_path vide, et n'est pas appelable par l'application ;
  - genre « valeur » : une seule ligne par champ et par jour, avec la première ancienne valeur et la dernière nouvelle ; si la valeur revient au point de départ dans la journée, la ligne disparaît. Genre « événement » : une ligne par changement ;
  - la valeur initiale est notée à la création de la fiche. Pour les fiches déjà présentes, aucun passé n'est inventé ;
  - contacts suivis : température ; accord d'appel, date, preuve et opposition ; prochaine action et période sans suite ; rôles et étiquettes ; archivage et restauration ; source et son détail, campagne d'origine, « recommandé par » ; client existant.
- Vie privée : la suppression définitive emporte l'historique de la fiche et de tout ce qui part avec elle ; l'anonymisation en efface les textes libres ; la fusion de deux contacts rattache l'historique à la fiche gardée. Un déclenchement en cascade ne doit rien réécrire après l'effacement.
- Anonymisation complétée (décision D12 de docs/historique.md) : anonymiser_contact efface aussi le motif de la vente, les agences consultées et les critères écrits des projets. La base refuse un motif vide à partir de l'étape Estimation : remplace-le alors par « Effacé (fiche anonymisée) ». Ajoute ces effacements au message de confirmation des fiches inactives, seul changement à l'écran.
- Ajoute la table à TABLES, à l'export complet, à la remise à zéro du projet de test et à la sauvegarde ou restauration si elles listent les tables. La restauration ne doit créer aucune ligne d'historique.
- Adapte supabase/tests/securite-acces.sql et securite-ecriture.sql, et écris supabase/tests/historique.sql : règle du jour, événements multiples, origine, suppression, anonymisation, fusion, essai d'écriture directe refusé.
- Applique sur le projet de TEST seulement, lance les tests, régénère les types. Mesure le temps d'enregistrement d'un contact avant et après.

À TESTER
- Changer une température trois fois dans la journée laisse trois lignes.
- Repasser un accord d'appel à « inconnu » garde l'ancien accord et sa preuve dans l'historique.
- Supprimer définitivement un contact fictif ne laisse aucune ligne.
- Anonymiser un contact fictif efface le motif de vente, les agences consultées et les critères écrits de ses projets.

Demande mon accord explicite avant toute migration sur le projet réel, sans jamais y lire de fiche. Applique la procédure de fin d'étape. Étape suivante : J.2.
```

### J.2 : Enregistrer les biens et les projets

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/donnees.md, .claude/skills/supabase/SKILL.md et docs/avancement-historique.md. Vérifie que J.1 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.2 Biens et projets (lignes 6, 9 à 19 et 50 à 52)
Objectif : étendre le déclencheur commun de J.1. Rien ne change à l'écran.
- Nouvelle migration, au prochain numéro libre, qui suit :
  - biens : statut (événement), DPE et GES avec valeur et date (valeur), archivage. Le prix reste dans biens_prix : ne le note pas deux fois ;
  - projets_vendeurs : étape, état, motif de perte, date de rappel (événements) ; estimations basse et haute avec leur date, date de remise de l'avis de valeur, prix espéré, motif de vente, échéance souhaitée, agences consultées, mandat ailleurs et sa fin (valeurs) ; archivage ;
  - projets_acquereurs : étape, état, motif de perte, date de rappel, offre acceptée (événements) ; budget, secteurs, types, catégories, surface, pièces, urgence, financement, accord de principe, apport, « doit vendre avant d'acheter » (valeurs) ; archivage ;
  - biens_proposes : réaction et raison du refus, date et prix de la proposition (événements).
- Une sortie ou une reprise doit garder ensemble l'état, le motif et l'étape atteinte à ce moment-là.
- Vérifie les changements faits par la base elle-même (mandat signé, offre acceptée, vente annulée, automatisations) : ils sont notés avec l'origine « automatisation », une seule fois.
- Écris des fonctions pures et testées dans src/features/historique : passages d'étape, durée de chaque étape, aller-retour du même jour ignoré, étape encore en cours, historique commencé après la création du projet. Elles serviront à J.8 et J.10.
- Complète supabase/tests/historique.sql et les données fictives. Applique sur le projet de TEST seulement et régénère les types.

À TESTER
- Un projet passé de Découverte à Estimation puis Suivi donne deux passages datés.
- Un projet perdu puis remis dans le pipeline garde la perte, son motif et la reprise.
- Une réaction « intéressé » puis « refusé » après visite garde les deux.

Demande mon accord explicite avant toute migration sur le projet réel, sans jamais y lire de fiche. Applique la procédure de fin d'étape. Étape suivante : J.3.
```

### J.3 : Enregistrer mandats, ventes, tâches, prospection et gestion

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/donnees.md, .claude/skills/supabase/SKILL.md et docs/avancement-historique.md. Vérifie que J.1 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.3 Mandats, ventes, tâches, prospection, gestion (lignes 21 à 33, 35, 37, 44 à 46, 49, 53 à 55 et 57)
Objectif : terminer le suivi automatique. Rien ne change à l'écran.
- Nouvelle migration, au prochain numéro libre, qui étend le déclencheur commun à :
  - mandats : honoraires (montant, pourcentage, payeur), type, dates (signature comprise), durée, reconduction, signé hors établissement, demande expresse et sa date. Un changement déjà porté par un avenant n'est pas noté deux fois ; mandats_checklist : échéance et date faite ;
  - transactions : étape et retours en arrière, prix, honoraires prévus, votre part, dates prévues, dates du compromis et de sa notification, case « sans prêt », date de la vigilance sur l'origine des fonds (jamais sa note), encaissement et ses corrections ; transactions_echeances : date et date faite. La même date recopiée entre la vente et son échéancier n'est notée qu'une fois ; transactions_pieces : date de réception ;
  - taches : échéance (événement, avec la date d'origine retrouvable), état et réouverture ; alertes_reportees : chaque traitement ou report ;
  - annonces_pige : prix, date de rappel, et réponse précise de chaque appel ; pour la réponse, une réponse identique à la précédente doit aussi être gardée, donc relie-la à l'appel du journal ;
  - zones : contour ; campagnes : dates, exemplaires, objectif ; retrait et retour des campagnes, des annonces de pige et des zones ;
  - objectifs : toutes les valeurs ; echeances_pro : date de fin ; reglages : délais de relance, automatisations, durée d'inactivité et objectif annuel d'heures de formation seulement, jamais l'apparence ;
  - fiches inactives : chaque tri, avec le nombre de fiches anonymisées depuis le tri précédent et le nombre restant.
- Une tâche repoussée par la base (échéance de vente déplacée, compte rendu suivant) porte l'origine « automatisation » : elle ne compte pas comme un report de ma part.
- Un report annulé tout de suite par « Annuler » ne compte pas comme deux reports : écris la règle dans une fonction pure testée.
- Vérifie la taille des lignes pour les contours de zone. Mesure « tout reporter » avec 200 tâches, avant et après.
- Complète supabase/tests/historique.sql et les données fictives. Applique sur le projet de TEST seulement et régénère les types.

À TESTER
- Baisser les honoraires d'un mandat garde l'ancien montant.
- Repousser deux fois la date de l'acte garde les trois dates.
- Reporter une tâche depuis Aujourd'hui, Tâches et une fiche note chaque report.

Demande mon accord explicite avant toute migration sur le projet réel, sans jamais y lire de fiche. Applique la procédure de fin d'étape. Étape suivante : J.4.
```

### J.4 : Listes de propositions

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/maquettes/listes-de-propositions.html, docs/design.md, docs/donnees.md, .claude/skills/supabase/SKILL.md et docs/avancement-historique.md. Vérifie que J.2 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.4 Listes de propositions (lignes 7 et 56, et les trois listes ajoutées)
Reprends exactement les libellés, les groupes et l'ordre de la maquette.
- Motif de vente, un seul choix : Mutation, Agrandissement, Achat d'un autre bien, Séparation, Succession, Retraite, Investissement, Logement trop grand, Raison financière, Charges ou travaux trop lourds, Autre. Il est demandé partout où le motif l'est aujourd'hui (formulaire du projet et passage d'étape).
- Points négatifs d'une visite, plusieurs choix, et raison du refus d'un bien, la même liste :
  - Prix : Prix trop élevé, Charges ou taxe foncière ;
  - Le bien : Travaux à prévoir, Trop petit, Agencement, Manque de lumière, Performance énergétique ;
  - Extérieur et immeuble : Pas d'extérieur, Pas de stationnement, Étage ou ascenseur, Copropriété ;
  - Environnement : Bruit, Vis-à-vis, Quartier, Trop loin ;
  - Autre.
  Après une visite, les points négatifs cochés préremplissent la raison du refus, modifiable.
- Changement de prix, un seul choix, facultatif : Retours des visites, Bien sans offre depuis longtemps, Nouvelle estimation, Demande du vendeur, Correction d'une erreur, Autre. Proposé dans l'avenant de prix et dans la modification du prix d'un bien. biens_prix garde aussi l'origine (bien, mandat, avenant). Une « Correction d'une erreur » n'est jamais comptée comme une baisse.
- Prix effacé d'un bien (ligne 56) : la table historique note l'effacement et sa date. biens_prix ne change pas, car elle exige un prix.
- Chaque liste garde une précision libre facultative, dans les champs texte actuels. « Autre » demande une précision sans la rendre obligatoire.
- Nouvelle migration, au prochain numéro libre : valeurs bornées par la base. Reprise des textes existants : un texte identique à un raccourci devient ce choix ; tout autre texte devient « Autre » et reste en précision. Aucun texte n'est perdu. Un motif effacé par l'anonymisation devient « Autre » sans précision, et anonymiser_contact fait désormais de même. L'ancienne version du site doit continuer à enregistrer entre la migration et la fusion : la règle d'étape accepte l'ancien texte ou le nouveau choix.
- Adapte tout ce qui lit ces champs : fonctions SQL de clôture de tâche et de visite, compte rendu au vendeur, journal, fiches, export d'un contact, anonymisation, données fictives, déclencheur de J.2 (il suit le nouveau choix).
- Un seul composant de choix, réutilisé quatre fois, avec les pastilles existantes. Cibles de 44 px, clavier, thème sombre, téléphone.

À TESTER
- Sur téléphone, je consigne une visite avec deux points négatifs et le refus est déjà rempli.
- Un ancien motif écrit à la main reste visible.
- Une correction de prix n'apparaît pas comme une baisse.

Applique la migration sur le projet de TEST, puis demande mon accord explicite avant le projet réel, sans jamais y lire de fiche. Applique la procédure de fin d'étape, avec des captures au téléphone et à l'ordinateur. Étape suivante : J.5.
```

### J.5 : Tours de négociation d'une offre

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/design.md, docs/donnees.md, .claude/skills/supabase/SKILL.md, src/features/transactions et docs/avancement-historique.md. Vérifie que J.1 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.5 Tours de négociation (ligne 20)
Aujourd'hui, une offre n'accepte qu'une contre-proposition. Objectif : noter autant de tours que nécessaire.
- Nouvelle migration, au prochain numéro libre : table des tours d'une offre (rang, auteur acquéreur ou vendeur, montant, date, conditions, détail), aux conventions de docs/donnees.md. Le premier tour est l'offre elle-même. Reprends les offres et contre-propositions existantes sans rien perdre.
- Un tour enregistré ne se modifie plus, sauf correction le jour même. Les auteurs alternent. Aucun tour après une acceptation ou un refus.
- « Accepter l'offre » reprend le montant du dernier tour. Les colonnes actuelles de l'offre restent justes, pour ne casser ni les écrans ni les calculs qui les lisent.
- Écran, dans les offres du projet d'achat et du bien : le dernier montant en évidence, les tours en dessous, du plus récent au plus ancien, avec l'écart au prix affiché. Une seule fenêtre pour ajouter un tour : qui, combien, quand. Réutilise les composants existants.
- Suppression et anonymisation d'un contact, export, remise à zéro du test : ajoute la nouvelle table.
- Tests des règles, et du parcours offre, contre-proposition, nouvelle offre, acceptation, vente ouverte au bon prix.

À TESTER
- Quatre tours sur une offre fictive, puis acceptation : la vente s'ouvre au dernier montant.
- Une offre simple acceptée tout de suite demande autant de gestes qu'avant.

Applique la migration sur le projet de TEST, puis demande mon accord explicite avant le projet réel, sans jamais y lire de fiche. Applique la procédure de fin d'étape, avec des captures. Étape suivante : J.6.
```

### J.6 : Photos régulières des chiffres

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/donnees.md, .claude/skills/supabase/SKILL.md, src/features/tableau-de-bord, src/features/revue, src/features/zones et docs/avancement-historique.md. Vérifie que J.1 est fusionnée, sinon arrête-toi.

ÉTAPE EN COURS : J.6 Photos régulières des chiffres (lignes 34 et 39 à 41)
Une « photo » est un relevé de chiffres à une date. Elle ne contient aucun nom, seulement des nombres et des identifiants.
- Nouvelle migration, au prochain numéro libre : table des photos, une seule par genre, période et objet. Une photo prise ne se modifie plus.
- Chaque semaine (lundi, Europe/Paris) : prévision de revenu mois par mois, signé et potentiel séparés ; les trois compteurs d'hygiène. Chaque mois : compteurs de chaque zone (biens, contacts, mandats, ventes).
- Prise à la première ouverture de la période, en arrière-plan, sans ralentir l'écran Aujourd'hui ni afficher d'erreur. Deux appareils ouverts ensemble ne créent qu'une photo. Une lecture incomplète n'enregistre rien et réessaie à l'ouverture suivante. Hors connexion : même règle.
- Une période manquée reste vide : n'invente aucune valeur.
- Réutilise les calculs actuels du tableau de bord et des zones, pour que la photo soit égale à l'écran du même jour.
- Revue du vendredi : à la validation, fige les chiffres et les objectifs affichés avec la revue. La refaire la même semaine les met à jour. Les anciennes revues restent lisibles.
- Ajoute la table à l'export, à la sauvegarde et à la remise à zéro du test. Suppression d'une zone ou d'un compte : aucune ligne orpheline.
- Rien de nouveau à l'écran, hormis ce que la revue enregistre.

À TESTER
- Première ouverture du lundi : une photo. Deuxième ouverture : aucune autre.
- Les chiffres de la photo sont ceux du tableau de bord au même moment.
- Une revue validée garde ses chiffres, même si je modifie un objectif ensuite.

Applique la migration sur le projet de TEST, puis demande mon accord explicite avant le projet réel, sans jamais y lire de fiche. Rappelle-moi que, une fois J.1 à J.6 en place sur le projet réel, je peux saisir mes vrais dossiers. Applique la procédure de fin d'étape. Étape suivante : J.7.
```

### J.7 : Maquette des écrans

```text
Travaille dans ce projet, sans modifier l'application. Lis dans le dépôt PierreCyrilDecrock/ImmoCRM : CLAUDE.md, docs/historique.md, docs/plan-developpement-historique.md, docs/design.md, docs/nouvelle-interface.md, docs/avancement-historique.md et les pages concernées.

ÉTAPE EN COURS : J.7 Maquette des écrans de l'historique (aucun code applicatif)
Crée un artefact interactif, dans le style exact de l'application, en clair et en sombre, au téléphone et à l'ordinateur, avec des données fictives. Montre :
- fiche contact : évolution de la température, suite des accords d'appel ;
- fiche bien : frise de vie (statuts, prix et leur motif, diagnostics) ;
- fiches projet : durée de chaque étape, pertes et reprises, estimations face au prix espéré, évolution de la recherche ;
- fiche mandat et fiche vente : honoraires négociés, dates repoussées, prévu face au réel ;
- tâches : « reportée 3 fois » et la date d'origine ;
- pige, zones, campagnes, finances, échéances, réglages et fiches inactives : la plus petite forme utile ;
- Journal et onglet Activité : changements mêlés aux échanges, avec un filtre pour les masquer ;
- tableau de bord : durée des étapes, pertes par mois et par étape, prévisions passées, courbes d'hygiène, objectif en vigueur chaque semaine ; Revues passées avec leurs chiffres ;
- carte du secteur : curseur de date.
Règles : l'historique complète les fiches sans les alourdir. Résumé court d'abord, détail au toucher. Aucune nouvelle entrée de menu, un seul défilement par page. Prévois l'état « pas encore d'historique » et la date de départ des données. Pour chaque écran, dis en une phrase à quelle question il répond ; propose de ne pas afficher ce qui ne répond à aucune.
Vérifie le rendu et les interactions, puis demande-moi ce que je garde, retire ou modifie. Une fois la maquette validée, enregistre-la dans les fichiers du projet, copie-la dans docs/maquettes/ avec une pull request, et note mes choix dans docs/historique.md.

À TESTER
- Chaque ligne de l'inventaire est montrée, ou écartée avec une raison.
- La maquette se lit bien sur mon téléphone.

Étape suivante : J.8, seulement après ma validation.
```

### J.8 : Afficher l'historique des contacts, biens et projets

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md (dont mes choix de J.7), la maquette de J.7 dans docs/maquettes/, docs/design.md, docs/nouvelle-interface.md et docs/avancement-historique.md. Vérifie que J.2, J.4 et J.7 sont fusionnées, sinon arrête-toi.

ÉTAPE EN COURS : J.8 Affichage dans les fiches et le Journal (ligne 42, et affichage des lignes 1 à 7, 9 à 19, 47, 48, 50 à 52 et 56)
- Construis les écrans validés : fiche contact, fiche bien, fiche projet de vente, fiche projet d'achat.
- Journal et onglet Activité des fiches : ajoute les changements aux échanges, regroupés par jour, avec un filtre pour les masquer, mémorisé. Un changement n'est jamais compté comme un échange : ni dans « dernier contact », ni dans l'effort, ni dans les relances.
- Chaque changement se lit en français simple : « Température : tiède, puis chaud ». Jamais un nom de colonne.
- Composants communs et réutilisables par J.9, avec leur exemple dans la page Composants et docs/design.md.
- Lecture par pages, seulement quand la rubrique s'ouvre. Mesure l'ouverture d'une fiche avec 500 changements.
- États à traiter : aucun historique, historique commencé après la création de la fiche, lecture impossible, fiche anonymisée.
- Aucune migration, sauf fonction de lecture nécessaire ; dans ce cas, même procédure que J.1.

À TESTER
- La fiche d'un bien fictif raconte sa vie, du repérage à la vente.
- Masquer les changements rend le Journal identique à celui d'aujourd'hui.
- Les fiches ne s'ouvrent pas plus lentement.

Applique la procédure de fin d'étape, avec des captures au téléphone et à l'ordinateur. Étape suivante : J.9.
```

### J.9 : Afficher l'historique des mandats, ventes, tâches, prospection et gestion

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md (dont mes choix de J.7), la maquette de J.7 dans docs/maquettes/, docs/design.md et docs/avancement-historique.md. Vérifie que J.3, J.5, J.7 et J.8 sont fusionnées, sinon arrête-toi.

ÉTAPE EN COURS : J.9 Affichage dans les dossiers et la gestion (ligne 43, et affichage des lignes 20 à 33, 35, 44 à 46, 49, 53 à 55 et 57)
Réutilise les composants de J.8.
- Fiche mandat : honoraires successifs, corrections du contrat, étapes de mise en vente retardées.
- Offres : reprends l'affichage des tours fait en J.5, ajuste-le à la maquette si besoin.
- Fiche vente : dates repoussées dans l'échéancier avec le nombre de jours de retard, première prévision d'honoraires face à la dernière et au réel, pièces et retours en arrière.
- Tâches et Aujourd'hui : mention discrète du nombre de reports et de la date d'origine, à partir de deux reports. Les reports automatiques ne comptent pas.
- Pige : baisses de prix et réponse de chaque appel. Campagnes et fiche zone : valeurs de départ et tracés précédents.
- Commissions et frais : colonne d'écart avec la première prévision, dans l'écran et dans l'export tableur, sans changer les colonnes existantes.
- Échéances professionnelles, réglages de relance et fiches inactives : la forme validée dans la maquette.
- Aucune migration, sauf fonction de lecture nécessaire ; dans ce cas, même procédure que J.1.

À TESTER
- Une vente fictive dont l'acte a été repoussé deux fois montre les trois dates et le retard total.
- Une tâche reportée trois fois se repère dans la liste.
- Les totaux de Commissions et frais n'ont pas changé.

Applique la procédure de fin d'étape, avec des captures au téléphone et à l'ordinateur. Étape suivante : J.10.
```

### J.10 : Tableau de bord et zones

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md (dont mes choix de J.7), la maquette de J.7 dans docs/maquettes/, docs/design.md, src/features/tableau-de-bord et docs/avancement-historique.md. Vérifie que J.2, J.3, J.6 et J.7 sont fusionnées, sinon arrête-toi.

ÉTAPE EN COURS : J.10 Tableau de bord et zones (lignes 36 et 38, et affichage des lignes 34, 37 et 39 à 41)
- Transformation : durée médiane de chaque étape, étape où les projets se perdent, pertes par mois, projets repris. Vendeurs et acquéreurs séparés. Un projet encore en cours n'entre pas dans une durée terminée.
- Effort : chaque semaine est comparée à l'objectif en vigueur cette semaine-là. Avant le début de l'historique, l'objectif connu est montré comme aujourd'hui, avec une mention.
- Objectifs : révisions de l'année et leur date.
- Revenu : prévisions passées face aux encaissements réels.
- Hygiène : courbe des trois compteurs. Une semaine sans photo est un trou, pas un zéro.
- Revues passées : chiffres et objectifs figés. Une ancienne revue dit simplement qu'elle n'en a pas.
- Zones et fiche zone : progression mois par mois, avec un repère quand le contour a changé.
- Avec moins de cinq dossiers, montre les dossiers plutôt qu'une moyenne. Chaque chiffre mène à la liste qui l'explique, et chaque graphique a son tableau lisible au clavier et par lecteur d'écran.
- Calculs dans des fonctions pures testées, dont les fuseaux, les années et les données partielles. Mesure les pages avec les dossiers fictifs en volume.

À TESTER
- Je vérifie à la main la durée d'une étape sur trois projets fictifs.
- Changer un objectif aujourd'hui ne modifie pas les semaines passées.
- Avec une base vide, chaque volet explique ce qui viendra.

Applique la procédure de fin d'étape, avec des captures au téléphone et à l'ordinateur. Étape suivante : J.11.
```

### J.11 : Carte du secteur à une date passée

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md (dont mes choix de J.7), la maquette de J.7 dans docs/maquettes/, docs/carte-deux-onglets.md, src/features/carte et docs/avancement-historique.md. Vérifie que J.2 et J.7 sont fusionnées, sinon arrête-toi.

ÉTAPE EN COURS : J.11 Carte à une date passée (ligne 8)
- Onglet Prospection : un choix de date, du début de l'historique à aujourd'hui, par mois, qui recolore les biens selon leur statut à cette date. Un bien pas encore enregistré n'apparaît pas. « Aujourd'hui » reste l'affichage par défaut.
- La catégorie « jamais contacté » se recalcule avec les échanges connus à cette date. Positions et contours affichés sont ceux d'aujourd'hui : dis-le à l'écran si un contour a changé depuis.
- En date passée, un bandeau l'indique, et tout ce qui crée ou modifie est masqué. Un geste ramène à aujourd'hui.
- Les filtres, les regroupements de points et les zones continuent de fonctionner. Le curseur reste utilisable au doigt sans déplacer la carte.
- Le calcul du statut à une date est une fonction pure testée. Ne relis pas la base à chaque pas du curseur. Mesure avec les biens fictifs en volume.
- Aucune migration, sauf fonction de lecture nécessaire ; dans ce cas, même procédure que J.1.

À TESTER
- Un bien fictif passe de « en estimation » à « en mandat » puis « vendu » quand j'avance le curseur.
- Impossible de modifier quoi que ce soit en date passée.
- À « Aujourd'hui », la carte est identique à celle d'avant.

Applique la procédure de fin d'étape, avec des captures au téléphone et à l'ordinateur. Étape suivante : J.12.
```

### J.12 : Recette et version 4.3.0

```text
Travaille sur le dépôt PierreCyrilDecrock/ImmoCRM. Lis CLAUDE.md, docs/historique.md, docs/plan-developpement-historique.md, docs/avancement-historique.md, docs/recette-zones-dessinees.md (pour la forme) et .claude/skills/supabase/SKILL.md. Vérifie que J.0 à J.11 sont fusionnées, sinon arrête-toi.

ÉTAPE EN COURS : J.12 Recette de la phase J et version 4.3.0
- Écris docs/recette-historique.md. Reprends les 57 lignes et les listes une par une : enregistré, affiché, vérifié, ou écarté par mon choix de J.7.
- Déroule un dossier fictif complet au navigateur sur le projet de test : contact, bien, estimation, projet perdu puis repris, mandat, baisse de prix motivée, visites, refus, offre à plusieurs tours, vente avec date repoussée, encaissement. Compare chaque écran d'historique à ce qui a été saisi.
- Vie privée : suppression définitive, anonymisation et fusion d'un contact fictif avec un historique complet. Cherche ensuite son nom et ses textes dans toutes les tables et dans l'export : rien ne doit rester.
- Sécurité : tests d'accès et d'écriture sur toutes les tables, alertes Supabase. Sauvegarde puis restauration sur le projet de test : même nombre de lignes d'historique, aucune en double.
- Non-régression : totaux du tableau de bord, relances, effort et finances identiques à ceux calculés sans l'historique. Anciennes adresses valides.
- Rapidité et place : mesures avant et après, et estimation de la taille de l'historique après trois ans d'usage, face à la limite de l'offre Supabase relue sur son site.
- Corrige les défauts trouvés, chacun avec son test. Demande-moi avant tout changement de comportement.
- Mets à jour docs/guide-utilisateur.md en quelques lignes, passe à la version 4.3.0 et marque la phase J terminée.
- Compare la structure du projet réel aux migrations du dépôt, sans lire aucune fiche, et dis-moi s'il manque une migration.

À TESTER
- Je déroule un dossier fictif sur mon téléphone avec la liste de vérifications que tu me donnes.
- L'export complet contient l'historique.

Applique la procédure de fin d'étape, puis résume ce qui reste à faire de mon côté.
```
