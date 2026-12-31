# Historique dans ImmoCRM : inventaire des évolutions

Version du 31/12/2026. Étapes et prompts : [plan de développement de la phase J](plan-developpement-historique.md).

## Synthèse

57 endroits du CRM peuvent gagner un historique. Les 46 premiers sont classés : 14 en priorité 1, 16 en priorité 2 et 16 en priorité 3. Les 11 autres (lignes 47 à 57) viennent de la relecture du code à l’étape J.0. Aujourd’hui, l’application remplace presque toujours l’ancienne valeur par la nouvelle, sans en garder la trace.

- **Priorité 1** : information perdue pour toujours et très utile aux visuels.
- **Priorité 2** : utile, à enregistrer en même temps si possible.
- **Priorité 3** : confort.

Toutes les priorités sont retenues. Le conseil est de les enregistrer avant de saisir le premier vrai dossier. Les écrans et les graphiques peuvent venir ensuite, car ils liront ce qui aura été gardé. Aucune de ces évolutions ne demande de saisie supplémentaire, sauf le motif facultatif de la ligne 7 et les tours de négociation de la ligne 20.

## Contacts

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 1 | Fiche contact, température (aussi dans la liste Contacts et la saisie d’un échange) | Seule la température actuelle est gardée. | Garder chaque changement avec sa date et son origine (fiche, échange, automatisation). Permet de voir qui se réchauffe et après quelle action. | 1 |
| 2 | Fiche contact, consentement aux appels | Seul le dernier accord est gardé. Revenir à « inconnu » efface la date et la preuve. | Garder la suite des accords, refus et oppositions avec leurs preuves. | 1 |
| 3 | Fiche contact, prochaine action, et liste « Sans prochaine action » | On sait depuis quand un contact est sans suite, mais cette date s’efface dès qu’une action est prévue. | Garder les périodes sans suite. Permet de mesurer les contacts laissés de côté. | 3 |
| 4 | Fiche contact, rôles et étiquettes | Seule la liste actuelle est gardée. | Dater l’ajout et le retrait. Permet de voir quand un acquéreur devient vendeur ou prescripteur. | 3 |
| 5 | Fiches archivées puis restaurées (contacts, biens, projets) | La date d’archivage s’efface à la restauration. | Garder les passages en archive et les retours. | 3 |

## Biens et carte

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 6 | Fiche bien, statut (aussi dans Biens et mandats) | Seul le statut actuel est gardé, sans date. | Dater chaque passage : repéré, en veille, en estimation, en mandat, sous offre, vendu. Donne la frise de vie du bien et la durée de chaque phase. | 1 |
| 7 | Fiche bien, Vue d’ensemble, historique des prix | Il existe déjà. Il garde le prix et le jour de saisie, sans la raison. | Ajouter l’origine (mandat, avenant, correction) et un motif facultatif. Évite de compter une faute de frappe comme une baisse. | 2 |
| 8 | Carte du secteur, onglet Prospection, couleur des biens | La carte montre la situation du jour. | Ajouter un curseur de date pour revoir le secteur à un moment passé. S’appuie sur la ligne 6. | 3 |
| 9 | Fiche bien, Détails et photos, DPE et GES | Un nouveau diagnostic remplace l’ancien. | Garder les diagnostics successifs. Permet un avant et après travaux. | 3 |

## Projets de vente

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 10 | Projets, onglet Vendeurs, et fiche projet, frise des étapes | Seule la date d’entrée dans l’étape actuelle est gardée. | Garder l’entrée et la sortie de chaque étape, retours en arrière compris. Donne la durée par étape et les points de blocage. | 1 |
| 11 | Fiche projet, « Perdu… », « À recontacter… » et « Remettre dans le pipeline » (aussi onglets Perdus et À recontacter) | Le jour de la perte n’est pas noté. Reprendre le projet efface le motif et la date de rappel. | Dater chaque sortie et chaque reprise, avec son motif et l’étape atteinte. Donne les pertes par mois et les projets récupérés. | 1 |
| 12 | Fiche projet, estimation basse et haute, prix espéré | Une nouvelle valeur remplace l’ancienne. | Garder chaque estimation et chaque prix espéré. Permet de comparer estimation, prix voulu et prix vendu. | 1 |
| 13 | Fiche projet, motif de la vente et échéance souhaitée | Une nouvelle valeur remplace l’ancienne. | Garder les échéances successives. Repère les projets qui glissent. | 2 |
| 14 | Fiche projet, autres agences et mandat ailleurs | Seule la dernière situation est gardée. | Dater l’arrivée et la fin de chaque concurrent connu. | 3 |

## Projets d’achat

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 15 | Projets, onglet Acquéreurs, et fiche projet, frise des étapes | Seule la date d’entrée dans l’étape actuelle est gardée. | Même évolution que la ligne 10 : délai entre demande, qualification, sélection et visites. | 1 |
| 16 | Fiche projet, « Perdu… », « À recontacter… » et reprise | Le jour de la perte n’est pas noté. La reprise efface le motif, la date de rappel et l’offre acceptée. | Même évolution que la ligne 11. | 1 |
| 17 | Fiche projet, onglet Sa recherche (budget, secteurs, types, surface, pièces, urgence) | Modifier la recherche remplace les critères. | Garder les versions successives. Montre les budgets qui montent et les critères qui s’assouplissent. | 2 |
| 18 | Fiche projet, financement, accord de principe et apport | L’accord de principe est une case sans date. | Dater l’accord et chaque changement. Donne le délai pour obtenir un financement. | 2 |
| 19 | Fiche projet, Biens proposés, réaction (aussi fiche bien, Acquéreurs) | Une seule réaction par bien : celle d’après la visite remplace la première, et la raison du refus peut s’effacer. | Garder les réactions successives. Mesure l’effet d’une visite, par exemple « intéressé » puis « refusé ». | 2 |

## Offres et mandats

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 20 | Offres (fiche projet d’achat et fiche bien), réponse du vendeur | Une seule contre-proposition peut être notée par offre. | Pouvoir noter plusieurs tours de négociation et les garder tous. Donne le chemin entre le prix affiché, l’offre et l’accord. | 2 |
| 21 | Fiche mandat, Le contrat, honoraires | Montant, pourcentage et payeur se remplacent. Un avenant ne trace que le prix et la date de fin. | Garder chaque changement d’honoraires. Mesure ce que vous cédez en négociant. | 1 |
| 22 | Fiche mandat, « Modifier le mandat… » (type, dates, reconduction) | Une prolongation par avenant est tracée. Une date de fin ou un type modifié ici ne l’est pas. | Garder les anciennes valeurs, par exemple un mandat simple devenu exclusif. | 2 |
| 23 | Fiche mandat, Mise en vente, étapes cochées | Décocher une étape efface sa date. Une échéance modifiée remplace l’ancienne. | Garder les échéances d’origine et les reprises. Montre ce qui retarde la mise en vente. | 3 |

## Ventes

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 24 | Fiche vente, Échéancier (prêt, conditions, acte) | Une date repoussée remplace l’ancienne. | Garder chaque report. Donne le retard moyen des prêts et des actes. | 1 |
| 25 | Fiche vente, Honoraires, et « Modifier » | Prix, honoraires prévus, votre part et date d’encaissement prévue se remplacent. Une correction de l’encaissement aussi. | Garder la prévision d’origine et ses révisions. Compare le prévu au réel. | 1 |
| 26 | Fiche vente, Pièces du dossier | La date de réception est gardée, mais s’efface si la pièce est décochée. | Garder les réceptions et les retours en arrière. | 3 |
| 27 | Page Ventes, colonnes, et fiche vente, étapes | Les grandes dates sont gardées (offre, compromis, prêt, acte, encaissement). Un retour en arrière ne l’est pas. | Garder tous les passages d’étape. | 3 |

## Tâches et journée

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 28 | Reports de tâches (Aujourd’hui, Tâches et agenda, onglet Tâches des fiches) | La nouvelle date remplace l’ancienne. | Garder la date d’origine et chaque report. Repère les relances sans cesse repoussées. | 1 |
| 29 | Tâches et agenda, onglet Terminées, « Rouvrir » | Rouvrir une tâche efface sa date de clôture. | Garder les clôtures et les réouvertures. | 3 |
| 30 | Aujourd’hui, onglet Alertes (traitée ou reportée) | Chaque alerte n’a qu’une ligne, remplacée à chaque report. | Garder chaque traitement. Montre les alertes toujours repoussées. | 3 |

## Prospection

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 31 | Pige, fiche annonce, prix | Modifier le prix remplace l’ancien. | Garder chaque prix noté et sa date. Une baisse est un bon moment pour appeler. | 1 |
| 32 | Pige, fiche annonce, réponse obtenue et date de rappel | Chaque appel est au journal, mais la réponse précise (rendez-vous, refus d’agence…) n’est gardée que pour le dernier. | Garder la réponse précise de chaque appel. Montre combien d’appels changent un refus en rendez-vous. | 2 |
| 33 | Fiche zone, contour sur la carte | Un nouveau tracé remplace l’ancien, et les biens de la zone sont recalculés. | Garder les tracés successifs. Évite de prendre un agrandissement pour une progression. | 3 |
| 34 | Zones et fiche zone, compteurs (biens, contacts, mandats, ventes) | Les compteurs montrent la situation du jour. | Garder une photo chaque mois. Donne la progression de chaque zone. | 2 |
| 35 | Fiche campagne, « Modifier » (dates, exemplaires, objectif) | Les nouvelles valeurs remplacent les anciennes. | Garder les valeurs de départ. Compare le prévu au réalisé. | 3 |

## Pilotage

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 36 | Tableau de bord, Effort, graphique des dernières semaines | L’objectif actuel est tracé sur toutes les semaines passées. | Comparer chaque semaine à l’objectif en vigueur à ce moment-là. | 2 |
| 37 | Objectifs (honoraires, taux, effort) | Une ligne par année, remplacée à chaque modification. | Garder les révisions et leur date. | 2 |
| 38 | Tableau de bord, Transformation | Le volet donne les taux, les motifs de perte et le délai moyen entre mandat et offre acceptée. | Ajouter la durée de chaque étape d’un projet, les pertes par mois et l’étape où l’on perd. S’appuie sur les lignes 10, 11, 15 et 16. | 1 |
| 39 | Tableau de bord, Revenu, encaissements attendus | La prévision est recalculée à chaque visite. Celle d’avant disparaît. | Garder une photo chaque semaine. Dit si vos prévisions étaient justes. | 2 |
| 40 | Tableau de bord, Hygiène (sans prochaine action, retards, vendeurs sans compte rendu) | Trois compteurs du jour, sans tendance. | Garder une photo chaque semaine et afficher la courbe. | 2 |
| 41 | Revue du vendredi et Revues passées | La revue garde la note, le plan et les créneaux, mais pas les chiffres affichés ce jour-là. | Figer les chiffres et les objectifs de la semaine avec la revue. | 2 |
| 42 | Journal et onglet Activité des fiches | On y voit les échanges, pas les changements d’étape, de prix ou de température. | Y afficher ces changements, avec un filtre pour les masquer. | 2 |

## Gestion et réglages

| N° | Page et élément | Aujourd’hui | Évolution | Priorité |
| --- | --- | --- | --- | --- |
| 43 | Commissions et frais, colonnes Prévu et Écart | L’écart se calcule avec la dernière prévision, pas avec celle d’origine. | Ajouter l’écart avec la première prévision. S’appuie sur la ligne 25. | 2 |
| 44 | Formation et échéances, « Reporter la date de fin » (assurance, habilitation) | La nouvelle date remplace l’ancienne. | Garder chaque renouvellement. | 3 |
| 45 | Réglages, délais de relance et automatisations | Seul le réglage actuel est gardé. | Dater chaque changement. Permet de voir si un nouveau rythme donne de meilleurs résultats. | 3 |
| 46 | Fiches inactives, « J’ai fait le tri » | Seule la date du dernier tri est gardée. | Garder chaque tri et le nombre de fiches traitées. | 3 |

## Lignes ajoutées après la relecture du code

Relevées à l’étape J.0, ajoutées avec votre accord du 31/12/2026. Elles n’ont pas de priorité : toutes sont retenues.

| N° | Page et élément | Aujourd’hui | Évolution |
| --- | --- | --- | --- |
| 47 | Fiche contact, source, détail, campagne d’origine et « recommandé par » (aussi « Rattacher un contact » sur la fiche campagne) | La nouvelle valeur remplace l’ancienne. Rattacher un contact à une autre campagne change le bilan des deux. | Garder chaque changement et sa date. |
| 48 | Fiche contact, « client existant » | Une case sans date, qui sert pourtant de motif pour appeler sans accord enregistré. | Dater chaque changement. |
| 49 | Campagnes, annonces de pige et zones retirées puis remises | La date de retrait s’efface quand on les remet. | Garder les retraits et les retours, comme à la ligne 5. |
| 50 | Fiche projet de vente, date de l’estimation et date de remise de l’avis de valeur | Une nouvelle date remplace l’ancienne. | Garder les dates successives, à côté des montants de la ligne 12. |
| 51 | Fiche projet d’achat, « doit vendre avant d’acheter » | Une case sans date. | Dater chaque changement. Montre combien de temps ce point bloque un achat. |
| 52 | Fiche projet d’achat, Biens proposés, date et prix de la proposition | Reproposer un bien après une baisse remplace les deux. | Garder chaque proposition, avec son prix. |
| 53 | Fiche vente, dates du compromis et de sa notification, case « sans prêt » | Une correction remplace l’ancienne valeur, alors que ces dates fixent le délai de rétractation. | Garder chaque changement. |
| 54 | Fiche vente, vigilance sur l’origine des fonds | Décocher la case efface la date du contrôle. | Garder les dates de contrôle et les retours en arrière, sans la note. |
| 55 | Fiche mandat, date de signature, « signé hors établissement » et demande expresse | La nouvelle valeur remplace l’ancienne. Décocher la demande expresse efface sa date. | Garder chaque changement : ces informations fixent le délai de rétractation du vendeur. |
| 56 | Fiche bien, prix effacé | Vider le prix ne laisse aucune trace dans l’historique des prix. | Dater l’effacement. |
| 57 | Réglages, durée d’inactivité, et Formation et échéances, objectif annuel d’heures | Seul le réglage actuel est gardé. | Dater chaque changement. |

## Listes de propositions ajoutées au lot

Trois textes libres deviennent des listes, avec une précision facultative. La [maquette des listes](maquettes/listes-de-propositions.html) les montre, avec celle de la ligne 7.

| Page et élément | Aujourd’hui | Évolution |
| --- | --- | --- |
| Fiche projet de vente, motif de la vente | Texte libre, avec sept raccourcis | Un choix parmi onze propositions |
| Compte rendu de visite, points négatifs | Texte libre | Plusieurs choix parmi seize propositions |
| Biens proposés, raison du refus | Texte libre facultatif | La même liste, déjà cochée d’après la visite |

## Ce qui ne change pas

**Déjà gardé dans le temps :** les échanges et les visites, les portes frappées, les prix d’un bien, les avenants de prix et de durée, les comptes rendus aux vendeurs, les annulations de vente avec leur motif, les dépenses, les trajets, les formations et les trois actions du jour.

**À laisser sans historique :** les corrections de nom, d’adresse ou de téléphone, les caractéristiques d’un bien (surface, pièces, charges), les notes, les photos, les modèles de messages et l’apparence. Leur ancienne valeur est surtout une erreur corrigée, et garder d’anciennes coordonnées sans utilité irait contre la protection des données.

## Règles proposées

- **Automatique :** la base note elle-même l’ancienne valeur, la nouvelle et la date.
- **Photos régulières :** l’application n’a pas de serveur. Les photos des lignes 34, 39 et 40 seraient prises à la première ouverture de la semaine ou du mois. Sans ouverture, il manquera un point.
- **Vie privée :** supprimer un contact supprime aussi son historique. L’anonymiser garde seulement les dates et les chiffres.
- **Sauvegarde :** l’historique entre dans l’export et dans la sauvegarde chiffrée.
- **Départ :** l’historique commence le jour de sa mise en service. Le passé ne peut pas être reconstitué.

## Décisions à valider

1. **Quelles lignes retenir ?** Validé le 31 décembre 2026 : les 46 premières lignes, toutes priorités, et les trois listes ; puis, le même jour, les 11 lignes ajoutées (47 à 57).
2. **Que faire d’une erreur corrigée le jour même ?** Conseil : ne garder que la dernière valeur de la journée, pour ne pas fausser les graphiques.
3. **Faut-il afficher l’historique tout de suite ?** Conseil : enregistrer d’abord, puis valider une maquette avant de toucher aux écrans.
