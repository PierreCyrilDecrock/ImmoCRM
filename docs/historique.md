# Historique : la référence de la phase J

Version du 31/12/2026 (étape J.0), complétée le 01/01/2027 par les choix d'affichage (étape J.7). Ce document est la référence des étapes J.1 à J.12 : chacune le lit avant de commencer. Il se lit seul, sans ouvrir la maquette.

- **Pour comprendre la phase J** : lisez jusqu'à « Ce qu'on n'enregistre pas », puis les trois dernières parties (oublis, écarts, décisions).
- **Pour la construire** : les parties « Annexe technique » donnent les tables, les colonnes et les règles de la base.

Sources : le [plan de la phase J](plan-developpement-historique.md), l'[inventaire](inventaire-historique.md), la [maquette des listes](maquettes/listes-de-propositions.html), les migrations `0001` à `0059`, `src/lib/types-base.ts` et le code qui écrit dans ces tables. Aucune base n'a été consultée : tout vient du dépôt.

## L'essentiel

Aujourd'hui, quand vous changez une température, un prix ou une date, la nouvelle valeur remplace l'ancienne, qui est perdue. La phase J ajoute un **carnet** : la base y note elle-même chaque changement important, avec sa date. Vous n'avez rien de plus à saisir, sauf deux choses facultatives ou nouvelles : le motif d'un changement de prix et les tours de négociation d'une offre.

Le travail se fait en deux temps : **enregistrer** (J.1 à J.6, presque rien ne change à l'écran), puis **montrer** (J.7 à J.11). L'historique commence le jour de sa mise en service.

## Les règles

1. **Automatique.** La base note le changement, quel que soit l'écran d'où il vient.
2. **Deux genres de changement.** Une **valeur** (un budget, des honoraires) garde un seul changement par jour : une faute de frappe corrigée le jour même ne laisse pas de trace. Un **événement** (une étape, une perte, un report) est toujours gardé, même s'il y en a plusieurs dans la journée.
3. **Le jour est celui de Paris.** Un changement fait à 0 h 30 compte pour le jour qui commence.
4. **Le passé n'est pas inventé.** Une fiche créée avant la mise en service n'a pas de valeur de départ dans le carnet ; ses graphiques disent à quelle date ils commencent.
5. **On lit, on ne réécrit pas.** L'application peut lire l'historique, jamais le modifier.
6. **La vie privée passe d'abord.** Supprimer un contact supprime son historique. L'anonymiser efface ses textes et garde les dates et les chiffres.
7. **Rien n'est noté deux fois.** Les prix d'un bien, les avenants et le journal des échanges gardent leur propre historique.

### Un exemple

Un mandat signé il y a un mois prévoit 12 000 € d'honoraires. Mardi, vous saisissez 1 000 € par erreur, puis 10 000 €. Le carnet garde une ligne : « mardi, honoraires : 12 000 €, puis 10 000 € ». Si vous remettez 12 000 € avant minuit, la ligne disparaît. Mercredi, un autre changement ferait une deuxième ligne.

Un projet passé mardi de Découverte à Estimation, puis à Suivi, laisse deux lignes : une étape est un événement.

## Vocabulaire

| Mot | Sens dans la phase J |
| --- | --- |
| Historique, ou carnet | La table `historique` : une ligne par changement noté |
| Objet | La fiche ou l'élément qui a changé : un contact, un bien, un projet, une tâche… |
| Valeur | Information dont on garde un changement par jour |
| Événement | Fait dont on garde chaque occurrence |
| Origine | D'où vient le changement : la fiche, la saisie d'un échange, une automatisation |
| Photo | Relevé de chiffres à une date (rien à voir avec les photos d'un bien) |
| Déclencheur | Petit programme de la base, lancé tout seul quand une ligne change |

## Inventaire : les 57 lignes et leurs étapes

Repris de l'[inventaire](inventaire-historique.md). Ce qui s'affiche vraiment est décidé plus bas, dans « Choix de l'étape J.7 ». Chaque ligne apparaît une seule fois dans cette partie. « Rien à noter » veut dire que l'écran se construit avec ce que d'autres lignes enregistrent.

### Contacts

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 1 | Fiche contact, température (aussi dans la liste Contacts et la saisie d’un échange) | Seule la température actuelle est gardée. | Garder chaque changement avec sa date et son origine (fiche, échange, automatisation). Permet de voir qui se réchauffe et après quelle action. | J.1 | J.8 |
| 2 | Fiche contact, consentement aux appels | Seul le dernier accord est gardé. Revenir à « inconnu » efface la date et la preuve. | Garder la suite des accords, refus et oppositions avec leurs preuves. | J.1 | J.8 |
| 3 | Fiche contact, prochaine action, et liste « Sans prochaine action » | On sait depuis quand un contact est sans suite, mais cette date s’efface dès qu’une action est prévue. | Garder les périodes sans suite. Permet de mesurer les contacts laissés de côté. | J.1 | J.8 |
| 4 | Fiche contact, rôles et étiquettes | Seule la liste actuelle est gardée. | Dater l’ajout et le retrait. Permet de voir quand un acquéreur devient vendeur ou prescripteur. | J.1 | J.8 |
| 5 | Fiches archivées puis restaurées (contacts, biens, projets) | La date d’archivage s’efface à la restauration. | Garder les passages en archive et les retours. | J.1 | J.8 |

### Biens et carte

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 6 | Fiche bien, statut (aussi dans Biens et mandats) | Seul le statut actuel est gardé, sans date. | Dater chaque passage : repéré, en veille, en estimation, en mandat, sous offre, vendu. Donne la frise de vie du bien et la durée de chaque phase. | J.2 | J.8 |
| 7 | Fiche bien, Vue d’ensemble, historique des prix | Il existe déjà. Il garde le prix et le jour de saisie, sans la raison. | Ajouter l’origine (mandat, avenant, correction) et un motif facultatif. Évite de compter une faute de frappe comme une baisse. | J.4 | J.8 |
| 8 | Carte du secteur, onglet Prospection, couleur des biens | La carte montre la situation du jour. | Ajouter un curseur de date pour revoir le secteur à un moment passé. S’appuie sur la ligne 6. | Rien à noter : lit la ligne 6 (J.2) | J.11 |
| 9 | Fiche bien, Détails et photos, DPE et GES | Un nouveau diagnostic remplace l’ancien. | Garder les diagnostics successifs. Permet un avant et après travaux. | J.2 | J.8 |

### Projets de vente

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 10 | Projets, onglet Vendeurs, et fiche projet, frise des étapes | Seule la date d’entrée dans l’étape actuelle est gardée. | Garder l’entrée et la sortie de chaque étape, retours en arrière compris. Donne la durée par étape et les points de blocage. | J.2 | J.8 |
| 11 | Fiche projet, « Perdu… », « À recontacter… » et « Remettre dans le pipeline » (aussi onglets Perdus et À recontacter) | Le jour de la perte n’est pas noté. Reprendre le projet efface le motif et la date de rappel. | Dater chaque sortie et chaque reprise, avec son motif et l’étape atteinte. Donne les pertes par mois et les projets récupérés. | J.2 | J.8 |
| 12 | Fiche projet, estimation basse et haute, prix espéré | Une nouvelle valeur remplace l’ancienne. | Garder chaque estimation et chaque prix espéré. Permet de comparer estimation, prix voulu et prix vendu. | J.2 | J.8 |
| 13 | Fiche projet, motif de la vente et échéance souhaitée | Une nouvelle valeur remplace l’ancienne. | Garder les échéances successives. Repère les projets qui glissent. | J.2 | J.8 |
| 14 | Fiche projet, autres agences et mandat ailleurs | Seule la dernière situation est gardée. | Dater l’arrivée et la fin de chaque concurrent connu. | J.2 | J.8 |

### Projets d’achat

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 15 | Projets, onglet Acquéreurs, et fiche projet, frise des étapes | Seule la date d’entrée dans l’étape actuelle est gardée. | Même évolution que la ligne 10 : délai entre demande, qualification, sélection et visites. | J.2 | J.8 |
| 16 | Fiche projet, « Perdu… », « À recontacter… » et reprise | Le jour de la perte n’est pas noté. La reprise efface le motif, la date de rappel et l’offre acceptée. | Même évolution que la ligne 11. | J.2 | J.8 |
| 17 | Fiche projet, onglet Sa recherche (budget, secteurs, types, surface, pièces, urgence) | Modifier la recherche remplace les critères. | Garder les versions successives. Montre les budgets qui montent et les critères qui s’assouplissent. | J.2 | J.8 |
| 18 | Fiche projet, financement, accord de principe et apport | L’accord de principe est une case sans date. | Dater l’accord et chaque changement. Donne le délai pour obtenir un financement. | J.2 | J.8 |
| 19 | Fiche projet, Biens proposés, réaction (aussi fiche bien, Acquéreurs) | Une seule réaction par bien : celle d’après la visite remplace la première, et la raison du refus peut s’effacer. | Garder les réactions successives. Mesure l’effet d’une visite, par exemple « intéressé » puis « refusé ». | J.2 | J.8 |

### Offres et mandats

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 20 | Offres (fiche projet d’achat et fiche bien), réponse du vendeur | Une seule contre-proposition peut être notée par offre. | Pouvoir noter plusieurs tours de négociation et les garder tous. Donne le chemin entre le prix affiché, l’offre et l’accord. | J.5 | J.5, puis J.9 |
| 21 | Fiche mandat, Le contrat, honoraires | Montant, pourcentage et payeur se remplacent. Un avenant ne trace que le prix et la date de fin. | Garder chaque changement d’honoraires. Mesure ce que vous cédez en négociant. | J.3 | J.9 |
| 22 | Fiche mandat, « Modifier le mandat… » (type, dates, reconduction) | Une prolongation par avenant est tracée. Une date de fin ou un type modifié ici ne l’est pas. | Garder les anciennes valeurs, par exemple un mandat simple devenu exclusif. | J.3 | J.9 |
| 23 | Fiche mandat, Mise en vente, étapes cochées | Décocher une étape efface sa date. Une échéance modifiée remplace l’ancienne. | Garder les échéances d’origine et les reprises. Montre ce qui retarde la mise en vente. | J.3 | J.9 |

### Ventes

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 24 | Fiche vente, Échéancier (prêt, conditions, acte) | Une date repoussée remplace l’ancienne. | Garder chaque report. Donne le retard moyen des prêts et des actes. | J.3 | J.9 |
| 25 | Fiche vente, Honoraires, et « Modifier » | Prix, honoraires prévus, votre part et date d’encaissement prévue se remplacent. Une correction de l’encaissement aussi. | Garder la prévision d’origine et ses révisions. Compare le prévu au réel. | J.3 | J.9 |
| 26 | Fiche vente, Pièces du dossier | La date de réception est gardée, mais s’efface si la pièce est décochée. | Garder les réceptions et les retours en arrière. | J.3 | J.9 |
| 27 | Page Ventes, colonnes, et fiche vente, étapes | Les grandes dates sont gardées (offre, compromis, prêt, acte, encaissement). Un retour en arrière ne l’est pas. | Garder tous les passages d’étape. | J.3 | J.9 |

### Tâches et journée

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 28 | Reports de tâches (Aujourd’hui, Tâches et agenda, onglet Tâches des fiches) | La nouvelle date remplace l’ancienne. | Garder la date d’origine et chaque report. Repère les relances sans cesse repoussées. | J.3 | J.9 |
| 29 | Tâches et agenda, onglet Terminées, « Rouvrir » | Rouvrir une tâche efface sa date de clôture. | Garder les clôtures et les réouvertures. | J.3 | J.9 |
| 30 | Aujourd’hui, onglet Alertes (traitée ou reportée) | Chaque alerte n’a qu’une ligne, remplacée à chaque report. | Garder chaque traitement. Montre les alertes toujours repoussées. | J.3 | J.9 |

### Prospection

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 31 | Pige, fiche annonce, prix | Modifier le prix remplace l’ancien. | Garder chaque prix noté et sa date. Une baisse est un bon moment pour appeler. | J.3 | J.9 |
| 32 | Pige, fiche annonce, réponse obtenue et date de rappel | Chaque appel est au journal, mais la réponse précise (rendez-vous, refus d’agence…) n’est gardée que pour le dernier. | Garder la réponse précise de chaque appel. Montre combien d’appels changent un refus en rendez-vous. | J.3 | J.9 |
| 33 | Fiche zone, contour sur la carte | Un nouveau tracé remplace l’ancien, et les biens de la zone sont recalculés. | Garder les tracés successifs. Évite de prendre un agrandissement pour une progression. | J.3 | J.9 |
| 34 | Zones et fiche zone, compteurs (biens, contacts, mandats, ventes) | Les compteurs montrent la situation du jour. | Garder une photo chaque mois. Donne la progression de chaque zone. | J.6 | J.10 |
| 35 | Fiche campagne, « Modifier » (dates, exemplaires, objectif) | Les nouvelles valeurs remplacent les anciennes. | Garder les valeurs de départ. Compare le prévu au réalisé. | J.3 | J.9 |

### Pilotage

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 36 | Tableau de bord, Effort, graphique des dernières semaines | L’objectif actuel est tracé sur toutes les semaines passées. | Comparer chaque semaine à l’objectif en vigueur à ce moment-là. | Rien à noter : lit la ligne 37 (J.3) | J.10 |
| 37 | Objectifs (honoraires, taux, effort) | Une ligne par année, remplacée à chaque modification. | Garder les révisions et leur date. | J.3 | J.10 |
| 38 | Tableau de bord, Transformation | Le volet donne les taux, les motifs de perte et le délai moyen entre mandat et offre acceptée. | Ajouter la durée de chaque étape d’un projet, les pertes par mois et l’étape où l’on perd. S’appuie sur les lignes 10, 11, 15 et 16. | Rien à noter : lit les lignes 10, 11, 15 et 16 (J.2) | J.10 |
| 39 | Tableau de bord, Revenu, encaissements attendus | La prévision est recalculée à chaque visite. Celle d’avant disparaît. | Garder une photo chaque semaine. Dit si vos prévisions étaient justes. | J.6 | J.10 |
| 40 | Tableau de bord, Hygiène (sans prochaine action, retards, vendeurs sans compte rendu) | Trois compteurs du jour, sans tendance. | Garder une photo chaque semaine et afficher la courbe. | J.6 | J.10 |
| 41 | Revue du vendredi et Revues passées | La revue garde la note, le plan et les créneaux, mais pas les chiffres affichés ce jour-là. | Figer les chiffres et les objectifs de la semaine avec la revue. | J.6 | J.10 |
| 42 | Journal et onglet Activité des fiches | On y voit les échanges, pas les changements d’étape, de prix ou de température. | Y afficher ces changements, avec un filtre pour les masquer. | Rien à noter : lit tout ce que J.1 à J.5 enregistrent | J.8 |

### Gestion et réglages

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 43 | Commissions et frais, colonnes Prévu et Écart | L’écart se calcule avec la dernière prévision, pas avec celle d’origine. | Ajouter l’écart avec la première prévision. S’appuie sur la ligne 25. | Rien à noter : lit la ligne 25 (J.3) | J.9 |
| 44 | Formation et échéances, « Reporter la date de fin » (assurance, habilitation) | La nouvelle date remplace l’ancienne. | Garder chaque renouvellement. | J.3 | J.9 |
| 45 | Réglages, délais de relance et automatisations | Seul le réglage actuel est gardé. | Dater chaque changement. Permet de voir si un nouveau rythme donne de meilleurs résultats. | J.3 | J.9 |
| 46 | Fiches inactives, « J’ai fait le tri » | Seule la date du dernier tri est gardée. | Garder chaque tri et le nombre de fiches traitées. | J.3 | J.9 |

### Lignes ajoutées après la relecture du code

Oubliées par le premier inventaire, relevées à l'étape J.0 et ajoutées avec votre accord du 31/12/2026.

| N° | Page et élément | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- | --- |
| 47 | Fiche contact, source, détail, campagne d’origine et « recommandé par » (aussi « Rattacher un contact » sur la fiche campagne) | La nouvelle valeur remplace l’ancienne. Rattacher un contact à une autre campagne change le bilan des deux. | Garder chaque changement et sa date. | J.1 | J.8 |
| 48 | Fiche contact, « client existant » | Une case sans date, qui sert pourtant de motif pour appeler sans accord enregistré. | Dater chaque changement. | J.1 | J.8 |
| 49 | Campagnes, annonces de pige et zones retirées puis remises | La date de retrait s’efface quand on les remet. | Garder les retraits et les retours, comme à la ligne 5. | J.3 | J.9 |
| 50 | Fiche projet de vente, date de l’estimation et date de remise de l’avis de valeur | Une nouvelle date remplace l’ancienne. | Garder les dates successives, à côté des montants de la ligne 12. | J.2 | J.8 |
| 51 | Fiche projet d’achat, « doit vendre avant d’acheter » | Une case sans date. | Dater chaque changement. Montre combien de temps ce point bloque un achat. | J.2 | J.8 |
| 52 | Fiche projet d’achat, Biens proposés, date et prix de la proposition | Reproposer un bien après une baisse remplace les deux. | Garder chaque proposition, avec son prix. | J.2 | J.8 |
| 53 | Fiche vente, dates du compromis et de sa notification, case « sans prêt » | Une correction remplace l’ancienne valeur, alors que ces dates fixent le délai de rétractation. | Garder chaque changement. | J.3 | J.9 |
| 54 | Fiche vente, vigilance sur l’origine des fonds | Décocher la case efface la date du contrôle. | Garder les dates de contrôle et les retours en arrière, sans la note. | J.3 | J.9 |
| 55 | Fiche mandat, date de signature, « signé hors établissement » et demande expresse | La nouvelle valeur remplace l’ancienne. Décocher la demande expresse efface sa date. | Garder chaque changement : ces informations fixent le délai de rétractation du vendeur. | J.3 | J.9 |
| 56 | Fiche bien, prix effacé | Vider le prix ne laisse aucune trace dans l’historique des prix. | Dater l’effacement. | J.4 | J.8 |
| 57 | Réglages, durée d’inactivité, et Formation et échéances, objectif annuel d’heures | Seul le réglage actuel est gardé. | Dater chaque changement. | J.3 | J.9 |

### Les trois listes ajoutées

Trois textes libres deviennent des choix, chacun avec une précision facultative. Les ajouter permet de compter les réponses.

| Liste | Aujourd’hui | Évolution | Étape qui enregistre | Étape qui affiche |
| --- | --- | --- | --- | --- |
| Motif de la vente (projet de vente) | Texte libre, avec sept raccourcis | Un choix parmi onze | J.4 | J.4, puis J.8 |
| Points négatifs (compte rendu de visite) | Texte libre | Plusieurs choix parmi seize | J.4 | J.4, puis J.8 |
| Raison du refus (biens proposés) | Texte libre facultatif | La même liste, déjà cochée d’après la visite | J.4 | J.4, puis J.8 |

Les propositions, dans l'ordre de la maquette :

- **Motif de la vente** : Mutation, Agrandissement, Achat d'un autre bien, Séparation, Succession, Retraite, Investissement, Logement trop grand, Raison financière, Charges ou travaux trop lourds, Autre.
- **Points négatifs et raison du refus** :
  - Prix : Prix trop élevé, Charges ou taxe foncière ;
  - Le bien : Travaux à prévoir, Trop petit, Agencement, Manque de lumière, Performance énergétique ;
  - Extérieur et immeuble : Pas d'extérieur, Pas de stationnement, Étage ou ascenseur, Copropriété ;
  - Environnement : Bruit, Vis-à-vis, Quartier, Trop loin ;
  - Autre.
- **Motif d'un changement de prix** (ligne 7) : Retours des visites, Bien sans offre depuis longtemps, Nouvelle estimation, Demande du vendeur, Correction d'une erreur, Autre.

## Choix de l'étape J.7 : ce qui s'affiche

Validés par l'utilisateur le 01/01/2027 sur la [maquette](maquettes/historique.html). **Ils l'emportent sur la colonne « Étape qui affiche » de l'inventaire ci-dessus et sur les prompts du plan.** L'idée directrice : peu d'informations sur les fiches, l'historique sert surtout aux graphiques. Tout reste enregistré, affiché ou non.

| Classement | Lignes | Nombre |
| --- | --- | --- |
| Affiché sur une page | 2, 6, 7, 10 à 13, 15 à 17, 20, 24, 28, 31, 41, 42, 48, 50, 56 | 19 |
| Affiché en graphique seulement | 8, 33, 34, 36 à 40 | 8 |
| Non affiché, gardé pour de futurs graphiques | 1, 3, 18, 19, 21, 23, 25, 27, 30, 32, 35, 43, 47, 51, 52, et les trois listes | 15, plus 3 listes |
| Non affiché, sans graphique prévu | 4, 5, 9, 14, 22, 26, 29, 44 à 46, 49, 53 à 55, 57 | 15 |

Par rapport à la proposition du 01/01/2027, l'utilisateur a demandé d'afficher sept blocs de plus : frise de vie du bien, durée des étapes d'une vente, échéance qui glisse, date et étape des pertes, durées et pauses d'un achat, évolution de la recherche, dates repoussées d'une vente.

### Règles d'affichage

- Une phrase courte ou une frise, et le détail au toucher, dans la page. Jamais de deuxième défilement ni d'entrée de menu.
- Sans historique, une fiche n'affiche rien de plus. S'il a commencé après la création de la fiche, le détail dit depuis quelle date.
- Un changement n'est jamais compté comme un échange.

### J.8 : contacts, biens, projets, Journal

| Écran | Ce qui s'affiche | Lignes |
| --- | --- | --- |
| Fiche contact | Suite des accords d'appel et « devient client », dans le « Détail » de la ligne d'accord qui existe déjà | 2, 48 |
| Fiche bien, Vue d'ensemble | Frise « Vie du bien », une phrase, durée de chaque statut au toucher | 6 |
| Fiche bien, Vue d'ensemble | Motif et origine dans l'historique des prix, prix effacé ; une correction ne compte pas comme une baisse | 7, 56 |
| Fiche projet de vente | Durée de chaque étape dans la frise, une phrase, détail avec la période perdue | 10 |
| Fiche projet de vente | Une phrase sur l'écart entre prix espéré et estimation ; au toucher, graphique, tableau et dates de l'avis de valeur | 12, 50 |
| Fiche projet de vente | « Repoussée 2 fois, prévue au départ le… » sous l'échéance souhaitée | 13 |
| Fiche projet d'achat | Durées et pauses dans la frise, détail avec mises de côté et reprises | 15 |
| Fiche projet d'achat, Sa recherche | Une phrase sur ce qui a changé, versions au toucher | 17 |
| Projets, onglet Perdus | « Perdu le…, à l'étape… » sur chaque ligne, et « Déjà repris une fois » | 11, 16 |
| Journal et onglet Activité | Filtre « Changements », **éteint au départ**, puis mémorisé. Il montre les étapes, pertes et reprises, statuts, prix, températures et diagnostics, même si ces informations n'ont pas de bloc à elles | 42 |

### J.9 : mandats, ventes, tâches, prospection, gestion

| Écran | Ce qui s'affiche | Lignes |
| --- | --- | --- |
| Offres | « 4 tours en 4 jours », tours au toucher | 20 |
| Fiche vente, Échéancier | Nombre de jours de retard, « Repoussée 2 fois, prévue au départ le… », dates au toucher | 24 |
| Tâches | « Reportée 3 fois, prévue au départ le… », à partir de deux reports | 28 |
| Fiche annonce (pige) | « Prix baissé 2 fois », prix au toucher | 31 |

Rien d'autre à construire dans cette étape : ni mandat, ni honoraires de la vente, ni Commissions, ni alertes, ni campagnes, ni échéances, ni réglages, ni fiches inactives.

### J.10 : tableau de bord, revues et zones

| Écran | Ce qui s'affiche | Lignes |
| --- | --- | --- |
| Effort | Chaque semaine face à l'objectif en vigueur | 36, 37 |
| Transformation | Durée de chaque étape, projets perdus par mois et par étape, vendeurs et acquéreurs séparés | 38, avec 10, 11, 15, 16 |
| Revenu | Prévu un mois avant, face à l'encaissé | 39 |
| Hygiène | Trois courbes, semaine après semaine | 40 |
| Revues passées | Chiffres et objectifs figés ; une ancienne revue dit qu'elle n'en a pas | 41 |
| Fiche zone | Courbe de progression, avec un repère quand le contour a changé | 33, 34 |

La page Objectifs ne montre pas ses révisions : elles servent seulement au graphique de l'onglet Effort.

### J.11 : carte du secteur

Onglet Prospection : curseur de date, derrière le bouton « À une date » (ligne 8, d'après la ligne 6). Le fonctionnement est décrit plus bas, « La carte à une date passée ».

### En réserve, pour de futurs graphiques

Aucune étape de la phase J ne construit ces graphiques. Les données s'accumulent dès maintenant.

| Lignes | Graphique possible |
| --- | --- |
| 1 | Contacts qui se réchauffent, par mois |
| 3 | Contacts laissés sans suite, et combien de temps |
| 47 | Mandats et ventes selon la source |
| 18, 51 | Délai pour obtenir un financement ; achats bloqués par une vente |
| 19, 52 | Effet d'une visite, ou d'une baisse de prix, sur l'intérêt |
| 21 | Honoraires cédés en négociant |
| 23 | Ce qui retarde les mises en vente |
| 25, 43 | Écart entre la première prévision et l'encaissé |
| 27 | Durée de chaque étape d'une vente |
| 30 | Alertes les plus repoussées |
| 32 | Nombre d'appels pour un rendez-vous |
| 35 | Campagnes : prévu et réalisé |
| Listes | Motifs de vente ; points négatifs les plus cités ; raisons de refus les plus fréquentes |

### Non affiché, sans graphique prévu

| Lignes | Raison |
| --- | --- |
| 4, 9, 14, 26, 44, 46, 54 | La situation actuelle, déjà sur la fiche, suffit |
| 5, 29, 49 | Rare, ou simple geste corrigé |
| 22 | Les avenants sont déjà listés |
| 45, 57 | Un réglage change rarement |
| 53, 55 | Ce sont surtout des corrections |

## Ce qu'on n'enregistre pas

| Information | Pourquoi |
| --- | --- |
| Les notes, sur toutes les fiches | Texte personnel, souvent réécrit : en garder les versions n'aide aucun chiffre |
| Les coordonnées : nom, adresse, téléphones, courriels | L'ancienne valeur est surtout une erreur, et la garder irait contre la protection des données |
| Les caractéristiques d'un bien : surface, pièces, charges, description, position | Ce sont des corrections. Le DPE et le GES font exception (ligne 9) |
| Les photos d'un bien et les justificatifs | Trop lourds, et une photo retirée l'est exprès |
| Les modèles de messages | Outils de rédaction, sans lien avec un dossier |
| L'apparence (thèmes, couleurs) | Sans intérêt pour l'activité |

## Annexe technique : ce qui est suivi

Tables et colonnes vérifiées dans les migrations et dans `src/lib/types-base.ts`. Les colonnes réunies par « + » forment **un groupe** : elles changent ensemble et sont gardées ensemble, dans une seule ligne. Ainsi, une perte garde d'un bloc l'état, le motif et l'étape atteinte. La colonne « Ligne » renvoie à l'inventaire.

### J.1 : contacts

| Ligne | Table | Colonnes | Genre |
| --- | --- | --- | --- |
| 1 | `contacts` | `temperature` | événement |
| 2 | `contacts` | `accord_appel` + `accord_appel_date` + `accord_appel_preuve` | événement |
| 2 | `contacts` | `opposition_demarchage` + `opposition_demarchage_date` | événement |
| 3 | `contacts` | `prochaine_action_le` ; `sans_prochaine_action_le` | valeur |
| 4 | `contacts` | `roles` ; `etiquettes` | valeur |
| 5 | `contacts` | `archived_at` | événement |
| 47 | `contacts` | `source` + `source_detail` ; `campagne_id` ; `recommande_par_id` | valeur |
| 48 | `contacts` | `client_existant` | événement |

Ligne 3 : la base recalcule la prochaine action à chaque tâche faite ou créée. Le genre « valeur » évite de noter une fausse période sans suite entre la tâche close et la suivante, créée dans le même geste. Une période sans suite va du jour où `prochaine_action_le` se vide au jour où elle se remplit ; `sans_prochaine_action_le` dit si vous l'aviez confirmée.

### J.2 : biens et projets

| Ligne | Table | Colonnes | Genre |
| --- | --- | --- | --- |
| 5 | `biens`, `projets_vendeurs`, `projets_acquereurs` | `archived_at` | événement |
| 6 | `biens` | `statut` | événement |
| 9 | `biens` | `dpe_classe` + `dpe_valeur` + `dpe_date` | valeur |
| 9 | `biens` | `ges_classe` + `ges_valeur` + `ges_date` | valeur |
| 10 | `projets_vendeurs` | `etape` | événement |
| 11 | `projets_vendeurs` | `etat` + `motif_perte` + `motif_perte_detail` + `recontacter_le`, avec l'`etape` atteinte | événement |
| 12 | `projets_vendeurs` | `estimation_basse` + `estimation_haute`, avec `estimation_le` (ligne 50) ; `prix_espere` | valeur |
| 13 | `projets_vendeurs` | `motif_vente` ; `echeance_souhaitee` | valeur |
| 14 | `projets_vendeurs` | `agences_consultees` ; `mandat_ailleurs` + `mandat_ailleurs_fin` | valeur |
| 15 | `projets_acquereurs` | `etape` | événement |
| 16 | `projets_acquereurs` | `etat` + `motif_perte` + `motif_perte_detail` + `recontacter_le` + `offre_bien_id` + `offre_le`, avec l'`etape` atteinte | événement |
| 17 | `projets_acquereurs` | `budget_min` + `budget_max` ; `secteurs` ; `types_biens` ; `categories_biens` ; `surface_min` ; `pieces_min` ; `urgence` | valeur |
| 18 | `projets_acquereurs` | `financement` ; `accord_principe` ; `apport` | valeur |
| 19 | `biens_proposes` | `reaction` + `raison_refus` | événement |
| 50 | `projets_vendeurs` | `estimation_le`, dans le groupe de la ligne 12 ; `avis_remis_le` | valeur |
| 51 | `projets_acquereurs` | `bien_a_vendre` | valeur |
| 52 | `biens_proposes` | `propose_le` + `prix_propose` | événement |

L'étape accompagne la sortie pour la lecture, mais un simple changement d'étape ne crée pas de ligne de sortie. Le prix d'un bien (`biens.prix`) reste dans `biens_prix` ; seul son effacement est noté ici, à l'étape J.4 (ligne 56). Le suivi de `motif_vente` et de `raison_refus` passe au nouveau choix à l'étape J.4.

### J.3 : mandats, ventes, tâches, prospection, gestion

| Ligne | Table | Colonnes | Genre |
| --- | --- | --- | --- |
| 21 | `mandats` | `honoraires_montant` + `honoraires_pourcentage` + `honoraires_charge` | valeur |
| 22 | `mandats` | `type` ; `date_debut` + `duree_mois` + `date_fin` ; `reconduction` | valeur |
| 23 | `mandats_checklist` | `echeance_le` | valeur |
| 23 | `mandats_checklist` | `faite_le` | événement |
| 24 | `transactions_echeances` | `echeance_le` ; `faite_le` | événement |
| 24 | `transactions` | `compromis_prevu_le` ; `pret_limite_le` ; `acte_prevu_le` | événement |
| 25 | `transactions` | `prix_vente` ; `honoraires_prevus` ; `honoraires_part` ; `honoraires_encaissement_prevu_le` | valeur |
| 25 | `transactions` | `honoraires_encaisses` + `honoraires_encaisses_le` | valeur |
| 26 | `transactions_pieces` | `recue_le` | événement |
| 27 | `transactions` | `etape` + `etat` | événement |
| 28 | `taches` | `echeance` | événement |
| 29 | `taches` | `etat` + `cloturee_le` | événement |
| 30 | `alertes_reportees` | `cle` + `jusqu_au` + `motif` | événement |
| 31 | `annonces_pige` | `prix` | valeur |
| 32 | `annonces_pige` | `appels` + `reponse` + `rappel_le` | événement |
| 33 | `zones` | `contour` | valeur |
| 35 | `campagnes` | `date_debut` + `date_fin` ; `exemplaires` ; `objectif` | valeur |
| 37 | `objectifs` | `honoraires_vises` ; `honoraire_moyen` ; `taux_contacts_estimations` ; `taux_estimations_mandats` ; `taux_mandats_ventes` ; `effort_contacts` ; `effort_appels` ; `effort_portes` ; `effort_estimations` | valeur |
| 44 | `echeances_pro` | `fin_le` | valeur |
| 45 | `reglages` | `relance_chaud` ; `relance_tiede` ; `relance_froid` ; `relance_veille` ; `automatisations` | valeur |
| 46 | `reglages` | `tri_inactives_le`, avec le nombre de fiches anonymisées depuis le tri précédent et le nombre restant | événement |
| 49 | `campagnes`, `annonces_pige`, `zones` | `archived_at` | événement |
| 53 | `transactions` | `compromis_le` + `notification_le` ; `sans_pret` | événement |
| 54 | `transactions` | `vigilance_fonds_le` | événement |
| 55 | `mandats` | `date_signature` ; `hors_etablissement` ; `demande_expresse` + `demande_expresse_le` | valeur |
| 57 | `reglages` | `inactives_mois` ; `formation_heures_objectif` | valeur |

Règles propres à J.3 :

- **Avenants (21, 22).** Un avenant change la date de fin, ou le prix et le pourcentage des honoraires. Ces changements ne sont pas notés : l'avenant les porte déjà.
- **Dates en double (24).** La limite du prêt et la date de l'acte existent sur la vente et dans son échéancier, qui se recopient. Chaque date est notée une seule fois : sur la vente tant que l'échéancier ne la porte pas, puis sur l'échéancier. Raison : la date calculée au compromis (45 ou 90 jours) n'est inscrite que dans l'échéancier. **Pour lire la suite complète, mettez bout à bout, par `change_le`, le champ `pret_limite_le` ou `acte_prevu_le` de la vente et le champ `echeance_le` de son échéance de même nature.**
- **Deux exceptions (24).** Une date effacée sur la vente y est notée, car l'échéancier ne le dit pas. Une date changée après que l'échéance est tenue aussi, car l'échéancier ne suit plus.
- **Origine d'un report de vente (24).** Une date changée sur la fiche vente garde l'origine « fiche », même si c'est la base qui la recopie dans l'échéancier. La fin du délai de rétractation, recalculée, porte « automatisation ».
- **Tâches (28, 29).** La création d'une tâche n'est pas notée : la date d'origine est l'ancienne valeur du premier report. Une date déplacée par la base ne compte pas comme un report de votre part.
- **« Annuler » (28, 30).** Annuler un report remet l'ancienne date, donc écrit une deuxième ligne. Une fonction testée reconnaît la paire et ne compte aucun report. Même règle pour une alerte.
- **Alertes sur un contact (30).** La clé d'une alerte peut contenir l'identifiant d'un contact (`contact-…`). Dans ce cas, `contact_id` est rempli, pour que la ligne parte avec la personne.
- **Appels de pige (32).** Le compteur `appels` augmente à chaque appel : deux réponses identiques de suite laissent donc deux lignes, chacune reliée à son appel du journal (`activite_id`). Un rappel déplacé sans appel laisse une ligne où `appels` ne bouge pas et `activite_id` est vide.
- **Annonce et personne (31, 49).** Le prix et le retrait d'une annonce restent quand la personne est supprimée ; ses réponses partent avec elle.
- **Tri des fiches inactives (46).** Le champ `tri` garde la date, `anonymisees` (depuis le tri précédent) et `restantes`. Deux clics le même jour comptent pour un seul tri.
- **Contours (33).** Un tracé de 500 points, le maximum, pèse au plus 20 Ko dans la base ; un tracé courant de 40 points, moins de 2 Ko. Une ligne en garde deux, l'ancien et le nouveau : aucun réglage particulier n'est nécessaire.

- **Vigilance (54).** La note de vigilance n'est pas gardée. La date ne figure jamais dans l'export remis à une personne, comme aujourd'hui.

### J.4 : listes de propositions (migration `0063_listes_propositions`)

| Liste | Choix | Précision |
| --- | --- | --- |
| Motif de la vente | `projets_vendeurs.motif_vente_choix`, un code ou vide | `motif_vente` |
| Points négatifs d'une visite | `activites.visite_points_negatifs_choix`, plusieurs codes | `visite_points_negatifs` |
| Raison d'un refus | `biens_proposes.raison_refus_choix`, plusieurs codes de la même liste | `raison_refus` |
| Changement de prix | `mandats_avenants.motif_prix` et `biens_prix.motif`, un code ou vide | `mandats_avenants.details`, `biens_prix.motif_detail` |

- **Codes et libellés.** La base borne les codes ; les libellés, les groupes et l'ordre sont dans `src/lib/propositions.ts`. Ajouter un choix demande une migration et une ligne dans ce fichier.
- **Textes d'avant.** Un texte identique à une proposition est devenu ce choix ; tout autre texte est devenu « Autre » et reste en précision. À l'écran, « Autre » suivi d'une précision s'efface devant elle : un ancien texte se lit comme avant.
- **Ancienne version du site.** Elle n'envoie que le texte : trois déclencheurs (`projets_vendeurs_motif_du_texte`, `activites_points_negatifs_du_texte`, `biens_proposes_raison_du_texte`) en déduisent le choix, avec la même règle.
- **Origine d'un prix.** `biens_prix.origine` vaut `bien`, `mandat` ou `avenant` ; vide pour un prix noté avant `0063`. Le motif arrive par `changer_prix_bien` (fiche du bien) ou par l'avenant.
- **Correction d'une erreur.** Elle n'est jamais une baisse : ni dans l'historique des prix, ni dans le résumé d'un avenant, ni dans « Biens à proposer » (`rapprochements_nouveaux`). Le prix qu'elle corrige ne compte pas non plus. Le prix noté chez les acquéreurs à qui le bien a été proposé au prix erroné est corrigé avec lui.

### J.4 à J.6 : ce qui ne passe pas par la table `historique`

| Ligne | Où | Contenu | Étape |
| --- | --- | --- | --- |
| 7 | `biens_prix` (existe) | En plus du prix : l'origine (bien, mandat, avenant), le motif choisi et sa précision | J.4 |
| 56 | `historique` : seule exception de ce tableau | Le prix effacé d'un bien (`biens.prix` devenu vide), en événement. `biens_prix` ne change pas, car elle exige un prix | J.4 |
| Listes | `projets_vendeurs.motif_vente`, `activites.visite_points_negatifs`, `biens_proposes.raison_refus` (existent) | Le choix entre dans de nouvelles colonnes ; le texte actuel devient la précision | J.4 |
| 20 | Table `offres_tours` (migration `0064`), remplie à partir de `offres` | Une ligne par tour : rang, auteur, montant, date, conditions, détail. Règles dans [donnees.md](donnees.md), « Tours de négociation » | J.5 |
| 34 | Table `photos_chiffres`, genre `zone` | Chaque mois, par zone dessinée : biens, contacts, mandats, ventes | J.6 |
| 39 | Table `photos_chiffres`, genre `revenu` | Chaque semaine : prévision de revenu par mois, signé et potentiel séparés | J.6 |
| 40 | Table `photos_chiffres`, genre `hygiene` | Chaque semaine : les trois compteurs d'hygiène | J.6 |
| 41 | `revues.chiffres` (nouvelle colonne) | L'effort de la semaine, les objectifs et les trois compteurs d'hygiène affichés pendant la revue | J.6 |

Une photo ne contient aucun nom, seulement des nombres et des identifiants. Elle est prise à la première ouverture de la semaine ou du mois ; une période sans ouverture reste vide.

### J.6 : photos régulières des chiffres (migration `0065_photos_chiffres`)

| Genre | Période | Contenu (`chiffres`) | Même calcul que |
| --- | --- | --- | --- |
| `revenu` | Le lundi de la semaine | `mois` : une ligne par mois affiché, avec `signe` et `potentiel` | Tableau de bord, onglet Revenu, « Encaissements attendus » |
| `hygiene` | Le lundi de la semaine | `sans_action`, `en_retard`, `vendeurs` | Tableau de bord, onglet Hygiène |
| `zone` | Le premier du mois | `biens`, `contacts`, `mandats`, `ventes`, avec l'identifiant de la zone | Page Zones |

- **Jour de la prise.** `periode` dit la semaine ou le mois ; `created_at`, le moment réel. Une semaine ouverte pour la première fois le mercredi a une photo du mercredi.
- **Une ouverture** est un lancement de l'application ou son retour au premier plan. La prise commence cinq secondes après, et seulement si l'application est restée à l'écran.
- **Tout ou rien, genre par genre.** Si une lecture manque, ce genre n'est pas enregistré ; les autres le sont. L'ouverture suivante réessaie.
- **Zones photographiées.** Les zones dessinées actives, pas les rues. Une zone créée après la photo du mois attend le mois suivant ; la toute première zone, elle, est prise à l'ouverture qui suit. Une zone archivée garde ses photos passées, mais n'en reçoit plus.
- **Potentiel à zéro.** Sans objectif ni assez de ventes pour mesurer un taux, l'écran ne compte aucun potentiel : la photo non plus.
- **Passé.** La base refuse une photo d'une autre période que celle en cours. Pour essayer les courbes (J.10), il faudra un script SQL réservé au projet de test.
- **Revue.** `chiffres` vaut `{effort, objectifs, hygiene}` ; un objectif vide veut dire « aucun objectif fixé ». Refaire la revue la même semaine remplace ces chiffres. Si l'un d'eux n'a pas pu être lu, la revue s'enregistre sans, et ceux déjà figés restent. Les revues d'avant `0065` ont `chiffres` vide.


## Annexe technique : la table `historique`

### Colonnes

| Colonne | Type | Rôle |
| --- | --- | --- |
| `id`, `user_id`, `created_at`, `updated_at` | Comme toute table ([donnees.md](donnees.md)) | Pas d'`archived_at` : une ligne d'historique ne s'archive pas |
| `change_le` | `timestamptz`, `clock_timestamp()` par défaut | Moment du dernier changement de la ligne ; donne l'ordre, même entre deux changements d'une même opération |
| `jour` | `date`, calculé par la base | Le jour à Paris : `(change_le at time zone 'Europe/Paris')::date` |
| `objet` | `text` | Nom de la table suivie (`contacts`, `biens`…), borné par une contrainte |
| `objet_id` | `uuid` | Identifiant de la ligne suivie. Sans clé étrangère, car il désigne plusieurs tables |
| `champ` | `text` | Nom de la colonne, ou du groupe (`accord_appel`, `sortie`, `honoraires`…) |
| `genre` | `text` | `valeur` ou `evenement` |
| `ancienne`, `nouvelle` | `jsonb` | Avant et après : une valeur seule, ou un petit objet pour un groupe. `ancienne` est vide pour la valeur de départ |
| `origine` | `text` | `fiche`, `echange`, `automatisation` (et `fusion`, voir la décision D11) |
| `contact_id` | `uuid`, facultatif | La personne concernée. Clé étrangère vers `contacts`, `on delete cascade` |
| `activite_id` | `uuid`, facultatif | L'appel du journal (ligne 32). Clé étrangère vers `activites`, vidée si l'échange disparaît |

`contact_id` n'est rempli que si l'historique doit partir avec la personne : ses propres changements, ses projets, les biens proposés à ses projets, ses tâches, les alertes à son nom et les réponses à vos appels de pige. Il reste vide pour un bien, un mandat, une vente, une zone, une campagne ou un réglage.

### Index

| Index | Sert à |
| --- | --- |
| `(user_id, objet, objet_id, change_le)` | Lire l'historique d'une fiche |
| `(user_id, contact_id, change_le)`, si `contact_id` est rempli | Lire, effacer ou rattacher tout ce qui concerne une personne |
| `(user_id, objet, champ, jour)` | Les calculs du tableau de bord |
| Unique `(user_id, objet, objet_id, champ, jour)`, si `genre = 'valeur'` | Garantir une seule ligne par jour, même avec deux appareils |

### Droits

- Règles d'accès par ligne actives ; une seule règle, la lecture par le propriétaire.
- Compte connecté : `select` seulement. Visiteur sans session : aucun droit.
- Les fonctions qui écrivent sont des **déclencheurs** exécutés avec les droits de leur propriétaire (`security definer`), avec un `search_path` vide et sans droit d'exécution pour l'application.

### Le déclencheur commun

Une seule fonction sert à toutes les tables. Chaque table lui donne la liste de ses colonnes, de ses groupes et de leur genre. Elle se lance **après** une création ou une modification :

1. Rien n'a changé dans les colonnes suivies : elle s'arrête.
2. À la création : elle note la valeur de départ des colonnes remplies (sauf pour les tâches).
3. Événement : elle ajoute une ligne.
4. Valeur : elle ajoute la ligne du jour, ou met à jour celle qui existe en gardant la **première** ancienne valeur. Si la valeur revient au point de départ, elle retire la ligne.

Trois précautions :

- Comparer l'ancienne et la nouvelle ligne avec `is distinct from`, sans filtrer par `update of <colonne>` : `prochaine_action_le` et `archived_at` peuvent changer sans que la requête ne les cite.
- Lui donner un nom qui passe en premier dans l'ordre alphabétique : PostgreSQL lance les déclencheurs dans cet ordre, et l'historique doit précéder les réactions en chaîne.
- Remplir `user_id` avec celui de la ligne modifiée.

### Le brancher sur une table (J.2 et J.3)

Le déclencheur s'appelle toujours `a_historique`. Ses arguments : la personne concernée, `creation` ou `sans_creation`, puis une règle par champ, `genre:champ[:colonnes[:accompagnement]]`.

```sql
create trigger a_historique
  after insert or update on public.projets_vendeurs
  for each row execute function public.noter_historique(
    'contact_id', 'creation',
    'evenement:etape',
    'evenement:sortie:etat,motif_perte,motif_perte_detail,recontacter_le:etape',
    'valeur:prix_espere'
  );
```

- **Personne** : `''` (aucune), une colonne (`contact_id`), `cle` pour une alerte (seule une clé `contact-…` désigne une personne), ou `projet_acquereur_id>projets_acquereurs` quand elle se lit dans une autre table.
- **Accompagnement** : gardé avec le groupe, mais son seul changement ne crée pas de ligne (l'étape atteinte lors d'une perte).
- **Valeur de départ** : vide, « non » et « inconnu » ne sont pas notés à la création.
- Une colonne mal écrite provoque une erreur dès le premier enregistrement, plutôt qu'un oubli silencieux.
- Une nouvelle colonne de texte libre doit entrer dans la liste de `prive.historique_sans_texte`, sinon l'anonymisation la laisserait.

### Noms des groupes de J.2

| Table | Champ noté | Colonnes gardées ensemble |
| --- | --- | --- |
| `biens` | `dpe`, `ges` | Classe, valeur, date |
| `projets_vendeurs` | `sortie` | État, motif, précision, date de rappel, et l'étape atteinte |
| `projets_vendeurs` | `estimation` ; `mandat_ailleurs` | Basse, haute, date ; oui ou non, fin |
| `projets_acquereurs` | `sortie` | État, motif, précision, date de rappel, bien et date de l'offre acceptée, et l'étape atteinte |
| `projets_acquereurs` | `budget` | Minimum, maximum |
| `biens_proposes` | `reaction` ; `proposition` | Réaction, choix et précision du refus (choix depuis `0063`) ; date, prix |
| `projets_vendeurs` | `motif_vente` | Choix, précision (depuis `0063` ; une ligne plus ancienne ne porte que le texte) |

### Noms des groupes de J.3

| Table | Champ noté | Colonnes gardées ensemble |
| --- | --- | --- |
| `mandats` | `honoraires` ; `dates` ; `demande_expresse` | Montant, pourcentage, payeur ; début, durée, fin ; oui ou non, date |
| `transactions` | `etape` | Étape et état (en cours, vendue, annulée) |
| `transactions` | `compromis` ; `encaissement` | Signature, notification ; montant, date |
| `taches` | `etat` | État, moment de la clôture |
| `alertes_reportees` | `report` | Date de retour, geste (traitée ou reportée), et la clé de l'alerte |
| `annonces_pige` | `appel` | Nombre d'appels, réponse, date de rappel |
| `campagnes` | `dates` | Début, fin |
| `reglages` | `tri` | Date, fiches anonymisées, fiches restantes |

Une reprise est une ligne `sortie` dont l'état redevient `actif` : l'ancienne valeur porte la perte et son motif. À la création, `sortie` note l'état de départ (« actif ») ; ce n'est ni une sortie ni une reprise.

### Lire la vie d'un projet

`src/features/historique/passages.ts` (fonctions pures, testées) sert à J.8 et J.10. Les fonctions reçoivent les lignes d'un seul projet, de vente ou d'achat.

| Fonction | Donne |
| --- | --- |
| `passagesEtape` | Les passages datés, retours en arrière compris |
| `changementsEtat` | Les pertes, mises en attente, réussites et reprises, avec le motif et l'étape. Un motif ou un rappel corrigé n'en est pas un |
| `sejoursEtapes` | Les périodes passées dans chaque étape, et si l'historique est complet |
| `dureesEtapes` | La durée totale par étape, terminée ou non |

- **Aller-retour du même jour** : ignoré, pour une étape comme pour une perte. Le détour seul disparaît : Découverte, Estimation, Suivi, Estimation dans la journée laisse le passage à Estimation.
- **Étape encore en cours** : comptée jusqu'à aujourd'hui, et signalée (`en_cours`, `terminee: false`).
- **Projet sorti du pipeline** : le temps s'arrête à la sortie et reprend à la reprise. Dans la frise de la fiche, l'étape en cours d'un projet repris suit la même règle (`joursEnCours`, étape J.12) ; l'alerte « l'étape traîne » et le pipeline aussi (`lireJoursEtape`, `src/features/historique/jours-etape.ts`).
- **Historique commencé après la création** : le début de la première étape est inconnu (`null`), donc sa durée aussi. Si l'étape n'a jamais bougé depuis, la date gardée sur le projet (`etape_le`) sert de début.

### Lire les reports

`src/features/historique/reports.ts` (fonctions pures, testées) sert à J.9. Les fonctions reçoivent les lignes d'une seule tâche, ou d'une seule alerte.

| Fonction | Donne |
| --- | --- |
| `reportsTache` | Vos reports, dans l'ordre. Ne comptent pas : une tâche déplacée par la base, une date avancée, un report annulé |
| `dateOrigineTache` | La date prévue au départ |
| `reportsAlerte` | Les traitements et les reports d'une alerte, sans ceux que vous avez annulés |

« Annuler » écrit une deuxième ligne, qui rend l'ancienne date. La paire est reconnue si le retour a lieu le même jour (décision D3), ou moins d'une minute après, pour un geste à cheval sur minuit. Pour une alerte, un retour prévu le jour même est toujours un « Annuler ».

### Montrer l'historique dans une fiche (J.8 et J.9)

| Besoin | Fichier de `src/features/historique/` |
| --- | --- |
| Lire l'historique d'une fiche, par pages de 200 lignes | `useHistorique({ objet, ids, champs }, version)` ; `null` ne lit rien, pour attendre l'ouverture d'un détail |
| Mettre un changement en français | `phraseChangement`, `phrasePrix`, `avantPuisApres` (`phrases.ts`) |
| Raconter une vie en périodes | `vieBien`, `vieProjet` (`vie.ts`), puis `ResumeVie` |
| Raconter une date qui glisse, des pertes, des accords | `reportsEcheance`, `suiteSorties`, `phrasePerte`, `suiteAccords` (`suites.ts`), puis `ResumeHistorique` et `SuiteChangements` |
| Une date de vente ou une tâche repoussée (J.9) | `dateVenteRepoussee`, `tacheReportee` (`dates-repoussees.ts`) ; `reportsVente` (`src/features/transactions/reports-vente.ts`) réunit les lignes de la vente et de son échéancier ; `useReportsTaches` (`src/features/taches/`) lit une liste de tâches en une fois |
| Les baisses de prix d'une annonce (J.9) | `baissesAnnonce` (`prix-annonce.ts`) |
| Estimation et prix espéré, critères de recherche | `estimation.ts`, `recherche.ts` |
| Mêler les changements aux échanges | `useFilChangements` (pages de 50, seulement si la pastille est allumée) et `parJourMele` (`src/features/activites/fil-mele.ts`) |

- **Retard d'une date de vente** : la date actuelle, ou le jour où c'est fait, moins la première date connue. La fin du délai de rétractation, calculée par la base, n'en a pas.
- **Date ou prix de départ inconnu** (vente, tâche ou annonce d'avant l'historique) : la phrase dit « depuis le 31 décembre 2026 » au lieu de « prévue au départ ».
- **Ce que montre la pastille « Changements »** : étapes, pertes, mises de côté et reprises, statuts, prix, températures et diagnostics. Le Journal y ajoute les étapes des ventes et le prix des annonces, avec le nom de la personne ou du bien.
- **Aucun échange de plus** : « dernier contact », effort, relances et compteurs lisent toujours la table `activites` seule.
- **Début de l'historique** : `DEBUT_HISTORIQUE` (31/12/2026). Une fiche plus ancienne le dit dans son détail, et sa première durée devient « au moins 35 j ».
- **Fiche anonymisée** : les étapes et les durées restent ; les textes ont déjà été vidés par la base.

### Les graphiques (J.10)

Calculs purs et testés ; les jours sont ceux de Paris.

| Écran | Fichier | Règle |
| --- | --- | --- |
| Effort | `tableau-de-bord/objectifs-en-vigueur.ts` | Une semaine prend l'objectif en vigueur à sa fin (ou aujourd'hui, si elle n'est pas finie). Avant le 31/12/2026 : le plus ancien objectif connu, avec une mention |
| Transformation | `tableau-de-bord/parcours-projets.ts` | Douze mois civils, celui-ci compris, quelle que soit la période choisie. Une étape compte quand elle est finie (passage ou perte) ; un projet encore dedans, ou mis de côté, n'y entre pas. Le temps s'arrête entre une perte et une reprise. Un début inconnu n'est pas compté, et c'est dit. Les projets archivés sont écartés |
| Revenu | `tableau-de-bord/previsions.ts` | Le relevé le plus proche du 1er du mois, moins un mois (ou trois), à quinze jours près ; sinon « Pas de relevé ». Le bilan ne compte que les mois finis |
| Hygiène | `tableau-de-bord/courbes-hygiene.ts` | Douze semaines au plus, à partir du premier relevé |
| Revues passées | `revue/chiffres-figes.ts` | Les chiffres gardés avec la revue, sans recalcul |
| Fiche zone | `zones/progression.ts` | Un relevé par mois. Le repère est posé sur le premier relevé qui suit le nouveau tracé ; « modifié » si la surface change de moins de 5 % |

- **Lire** : `lireParcours` (`lecture-parcours.ts`), `lirePhotos` (`photos-chiffres/lecture-photos.ts`), `listerColonnes` (`src/lib/donnees.ts`, quelques colonnes de toutes les lignes). `useLectureGardee` lit à l'ouverture de l'onglet, une seule fois.
- **Listes** : `/tableau-de-bord/durees-vendeurs?etape=suivi`, `pertes-acquereurs?mois=2027-05`, `reprises-vendeurs`, `encaisse-mois?mois=2027-05` (`listes-parcours.ts`).

### La carte à une date passée (J.11)

Aucune migration. Tout est lu une fois, à la première ouverture de « À une date » (`src/features/carte/lecture-passe.ts`) ; ensuite, chaque pas du curseur est un calcul (`carte-passee.ts`, fonctions pures testées). Une date vaut pour la fin de la journée, à Paris.

| Élément | Règle |
| --- | --- |
| Dates proposées | `DEBUT_HISTORIQUE`, chaque fin de mois, puis aujourd'hui |
| Statut | Le dernier changement connu à cette date. Avant le premier changement : ce que le bien valait avant lui. Sans changement : le statut d'aujourd'hui |
| Bien absent | Pas encore enregistré, ou déjà archivé à cette date. Un bien archivé depuis réapparaît |
| « Jamais contacté » | Mêmes échanges que `carte_biens` (sur le bien, avec un propriétaire, à sa porte), jusqu'à cette date. C'est la date de l'échange qui compte, pas celle de sa saisie |
| Propriétaire | Compte seulement s'il était relié au bien à cette date, avec sa température d'alors |
| Position, type, rue, contours | Ceux d'aujourd'hui. Le bandeau le dit quand un contour affiché a changé depuis |

À la date d'aujourd'hui, le calcul redonne `carte_biens`, bien par bien. Une migration qui changerait les règles de `carte_biens` doit donc changer aussi `carte-passee.ts`.

`data-lecture-seule`, posé par `BandeauDate`, masque « Consigner » et « Créer » et arrête les raccourcis (`src/components/lecture-seule.ts`).

### L'origine

| Origine | Comment la base la reconnaît |
| --- | --- |
| `fusion` | La fonction `fusionner_contacts` se déclare ; elle l'emporte aussi pour les réactions en chaîne |
| `automatisation` | Le changement vient d'un autre déclencheur (`pg_trigger_depth() > 1`), même pendant un échange : la prochaine action, recalculée par la base, porte donc toujours cette origine, ou d'une fonction qui se déclare (`signer_mandat` et `accepter_offre` pour ce qu'elles changent sur les projets) |
| `echange` | Les fonctions `boucler_tache` et `changer_temperature_echange` se déclarent |
| `fiche` | Tous les autres cas |

Une fonction « se déclare » par un réglage limité à son opération, posé à son début et vidé à sa fin (`set_config('immocrm.origine', 'echange', true)`, puis `''`). L'application ne peut pas le poser elle-même. De même, `immocrm.historique` à `suspendu` arrête l'enregistrement (`anonymiser_contact`, `supprimer_contact_definitivement` depuis `0066`, `vider_donnees_test`). La forme `set immocrm…` dans l'en-tête d'une fonction est refusée par Supabase (droit absent du compte `postgres`).

`signer_mandat` et `accepter_offre` (depuis `0061`) ne se déclarent que le temps de modifier le projet : le mandat et la vente qu'elles créent restent un geste de votre part.

`pige_noter_appel` (depuis `0062`) pose de la même façon `immocrm.activite`, l'identifiant de l'appel du journal, le temps d'enregistrer la réponse.

Depuis `0063`, `mandats_avenants_appliquer` et `changer_prix_bien` posent `immocrm.prix_origine`, `immocrm.prix_motif` et `immocrm.prix_detail`, que lit `biens_noter_prix`.

**À retenir pour les étapes suivantes :** une migration qui recrée une de ces fonctions doit reprendre ses lignes `set_config`, sinon elles se perdent sans erreur. `supabase/tests/historique.sql` le détecte.

### Suppression, anonymisation, fusion

| Geste | Effet sur l'historique |
| --- | --- |
| Suppression définitive d'un contact (`supprimer_contact_definitivement`) | Son identifiant disparaît aussi des lignes « recommandé par » des autres contacts. Les lignes de la personne, de ses fiches fusionnées, de ses projets, de leurs biens proposés et de ses tâches partent par la clé `contact_id`. L'historique d'un bien ou d'un mandat reste : il ne contient aucun texte sur la personne. Depuis `0066`, l'enregistrement est suspendu le temps de vider les textes des dossiers, puis reprend avant la suppression |
| Anonymisation (`anonymiser_contact`) | L'enregistrement est **suspendu** pendant l'opération, puis les textes sont vidés dans les lignes de la personne et de ses fiches fusionnées. Sans cette suspension, passer l'accord à « inconnu » recopierait la preuve dans l'historique |
| Fusion de deux contacts (`fusionner_contacts`) | `contact_id` passe à la fiche gardée. `objet_id` ne change pas : les températures des deux fiches restent deux suites distinctes |

Textes à vider lors d'une anonymisation : `accord_appel_preuve`, `etiquettes`, `source_detail`, `motif_perte_detail`, `motif_vente` (puis sa précision après J.4), `agences_consultees`, `raison_refus` (puis sa précision). Le lien `recommande_par_id` est vidé aussi, comme sur la fiche. Le motif de la vente s'efface en entier, choix compris. Les autres choix faits dans une liste, les dates et les montants restent.

**Sur les fiches elles-mêmes (décision D12).** `anonymiser_contact` efface aussi, dès J.1, `motif_vente` et `agences_consultees` des projets de vente, `criteres_indispensables` et `criteres_souhaites` des projets d'achat. Un point à respecter : la base refuse un motif vide à partir de l'étape Estimation (contrainte `projets_vendeurs_critere_decouverte`). Un motif rempli est donc remplacé par « Effacé (fiche anonymisée) », puis, depuis `0063`, par le choix « Autre » sans précision.

L'effacement et le rattachement sont eux aussi des déclencheurs, posés sur `contacts` (`anonymise_le`, `fusionne_dans_id`) : l'application n'a aucune fonction à appeler.

### Export, sauvegarde, restauration, remise à zéro

| Élément | À faire en J.1 |
| --- | --- |
| Export complet | Déclarer la table dans `TABLES` (non archivable) et `LIBELLES_TABLES` : elle entre alors seule dans le fichier |
| Export d'un contact (droit d'accès) | L'ajouter à `rassemblerDonneesContact` et au fichier, comme toute table liée aux contacts |
| Sauvegarde chiffrée | Rien : elle prend toutes les tables du schéma `public` |
| Restauration | Rien : elle suspend les déclencheurs (`session_replication_role = replica`), donc ne crée aucune ligne. À vérifier par un essai |
| Remise à zéro du projet de test | Vider `historique` **en dernier** dans `vider_donnees_test` : supprimer une tâche recalcule la fiche du contact, ce qui peut écrire une ligne |

## Informations écrasées laissées de côté

La relecture du code a relevé 16 informations écrasées absentes du premier inventaire. Les 11 premières (O1 à O11) ont été ajoutées le 31/12/2026, dans le même ordre : ce sont les lignes 47 à 57. Les cinq autres ne seront pas enregistrées, sauf avis contraire de votre part.

| N° | Information | Ce qui se perd | Raison |
| --- | --- | --- | --- |
| O12 | Rendez-vous : heure et durée | Un rendez-vous déplacé dans la même journée n'est pas un report | Utile à l'agenda, pas aux chiffres |
| O13 | Échange du journal corrigé ou retiré | L'ancien résultat ou l'ancienne date est remplacé, et l'effort de la semaine passée change | C'est une correction |
| O14 | Revue refaite la même semaine | La note et le plan sont remplacés | Ce sont des notes |
| O15 | Projet d'achat : critères écrits, origine de la demande, co-acquéreur ; bien : quote-part d'un propriétaire ; vente : notaires | L'ancienne valeur est remplacée | Peu utile aux chiffres |
| O16 | Dépenses, trajets et formations corrigés ; modèles de checklist ; actions du jour décochées | L'ancienne valeur est remplacée | Ce sont surtout des corrections |

## Écarts et points de vigilance relevés dans le plan

1. **Le test des trois dates de l'acte (J.3).** Le plan classe les dates parmi les valeurs, donc un changement par jour. Or le test demande que deux reports de suite gardent trois dates : fait le même jour, il échouerait. D'où la décision D9.
2. **Le test des honoraires (J.3).** Il se fait sur un mandat créé un jour précédent. Le jour de la création, une baisse est une correction et ne laisse pas de trace.
3. **La température saisie avec un échange (J.1).** Quand l'échange clôt une tâche, la base sait que la température en vient. Sinon, l'application la change par une demande à part, identique à celle de la fiche. J.1 a ajouté la fonction `changer_temperature_echange`, qui garde l'origine « échange ».
4. **L'anonymisation actuelle est incomplète.** Elle laisse sur les projets le motif de la vente, les agences consultées et les critères écrits. J.1 l'a corrigé (décision D12, confirmée). Le nom du portail d'où vient une demande reste : il ne dit rien de la personne.
5. **Les projets ne se restaurent pas.** La ligne 5 parle de leur retour d'archive, mais aucun écran ne le propose. L'archivage sera noté ; le retour le serait aussi s'il existait un jour.
6. **L'export d'un contact.** Le plan de J.1 cite l'export complet, pas celui remis à une personne qui demande ses données. Les deux sont nécessaires.
7. **Le Journal (J.8) a besoin de J.3 et J.5.** Le plan ne cite que J.2, J.4 et J.7. Suivre l'ordre des numéros suffit.

## Décisions à confirmer

Les huit premières viennent du plan, les quatre suivantes de cette étape. D12 est confirmée. Pour les autres, sans réponse, la recommandation s'applique.

| N° | Sujet | Choix proposé | Recommandation |
| --- | --- | --- | --- |
| D1 | Stockage | Une table commune `historique`, remplie par la base | **Confirmer.** Un seul mécanisme à tester, aucun écran oublié |
| D2 | Valeurs corrigées le même jour | Seule la dernière valeur du jour est gardée | **Confirmer**, sauf les dates de vente (D9) |
| D3 | Événements | Tous gardés, même le même jour ; les calculs ignorent un aller-retour du jour | **Confirmer** |
| D4 | Prix d'un bien et avenants | Leurs historiques actuels restent la référence | **Confirmer** |
| D5 | Photos régulières | À la première ouverture de la semaine ou du mois | **Confirmer.** Une période sans ouverture reste vide |
| D6 | Vie privée | Supprimer efface tout ; anonymiser efface les textes, garde dates et chiffres | **Confirmer** |
| D7 | Protection | L'application lit l'historique, sans pouvoir l'écrire | **Confirmer** |
| D8 | Passé | Rien n'est inventé | **Confirmer** |
| D9 | Reports des dates d'une vente (lignes 24 et 53) | Les traiter en événements : chaque report est gardé, même le même jour | **Accepter.** C'est ce que demande le test du plan ; une faute de frappe laissera une trace |
| D10 | Colonnes qui changent ensemble | Les garder en un groupe, dans une seule ligne | **Accepter.** Une perte reste liée à son motif et à son étape |
| D11 | Origine d'un changement dû à une fusion de fiches | Ajouter l'origine « fusion » aux trois du plan | **Accepter.** Une fusion ne passera pas pour un contact qui se réchauffe |
| D12 | Textes oubliés par l'anonymisation actuelle | Effacer aussi le motif de la vente, les agences consultées et les critères écrits des projets, dans la migration de J.1 | **Confirmée le 31/12/2026** |
